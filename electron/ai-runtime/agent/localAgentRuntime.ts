import type {
  AiAgentPlan,
  AiAgentPlanItem,
  AiToolRiskLevel,
  AiExecutionRequest,
  AiStreamEvent,
  AiToolCallRequest,
  AiToolCallResult,
  AiToolDefinition,
} from "../../../shared/ai";
import {
  AI_AGENT_DEFINITIONS,
  AI_TOOL_DEFINITIONS,
  AI_TOOL_IDS,
  assembleAgentPrompt,
  normalizeAiAgentPermissionMode,
  requiresAiToolApprovalForMode,
} from "../../../shared/ai";
import { localAiExecutor } from "../executors";
import { streamControllerRegistry } from "../streaming";

type SendStreamEvent = (streamId: string, event: AiStreamEvent) => void;

type ActiveAgentRunRecord = {
  streamId: string;
  runId: string;
  usageRecordId?: string;
  capability: string;
  localServerBaseUrl: string;
  localAuthToken: string;
  startedAt: number;
  sendEvent: SendStreamEvent;
};

const DEFAULT_INTERACTIVE_LIMITS = {
  maxSteps: 5,
  maxToolCalls: 3,
  maxModelCalls: 5,
  maxRuntimeSeconds: 180,
  maxStepSeconds: 60,
};

const AGENT_PLAN_VERSION = "agent-plan-v1";

const RISK_ORDER: AiToolRiskLevel[] = [
  "read-public",
  "read-sensitive",
  "external-network",
  "write-draft",
  "business-mutation",
  "local-file",
  "shell",
];

const activeAgentRuns = new Map<string, ActiveAgentRunRecord>();
const interruptedStreamIds = new Set<string>();
const pausedStreamIds = new Set<string>();

const resolveAgent = (agentId: string) =>
  AI_AGENT_DEFINITIONS.find((agent) => agent.id === agentId) ||
  AI_AGENT_DEFINITIONS.find((agent) => agent.id === "chat-agent") ||
  AI_AGENT_DEFINITIONS[0];

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

const asStringList = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];

const isBusinessEditToolId = (toolId: string) =>
  [
    AI_TOOL_IDS.prepareBusinessEditDraft,
    AI_TOOL_IDS.previewBusinessEditDraft,
    AI_TOOL_IDS.applyBusinessEditDraft,
  ].includes(toolId as any);

const stringifyForPrompt = (value: unknown): string => {
  const text = JSON.stringify(value);
  return text.length > 6000 ? `${text.slice(0, 6000)}...` : text;
};

const estimateTextTokens = (text: string): number =>
  Math.ceil([...text].length / 4);

const estimateMessagesTokens = (
  messages: Array<{ content?: string }>,
): number =>
  messages.reduce(
    (total, message) => total + estimateTextTokens(message.content || ""),
    0,
  );

const safeJsonParse = (text: string): Record<string, unknown> | null => {
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
};

const parseToolCallRequest = (text: string): AiToolCallRequest | null => {
  const trimmed = text.trim();
  const tagged = trimmed.match(/<tool_call>([\s\S]*?)<\/tool_call>/i)?.[1];
  const payload = safeJsonParse(tagged || trimmed);
  const toolId = payload?.toolId;
  const input = payload?.input;
  if (typeof toolId !== "string" || !input || typeof input !== "object") {
    return null;
  }
  return {
    toolId,
    input: input as Record<string, unknown>,
    metadata: {
      reason: typeof payload.reason === "string" ? payload.reason : undefined,
      impactSummary:
        typeof payload.impactSummary === "string"
          ? payload.impactSummary
          : undefined,
    },
  };
};

const resolveAllowedTools = (
  agentToolIds: string[],
  metadata: Record<string, unknown>,
): AiToolDefinition[] => {
  const requestedToolIds = asStringList(metadata.allowedToolIds);
  const allowedIds = new Set(
    requestedToolIds.length ? requestedToolIds : agentToolIds,
  );
  return AI_TOOL_DEFINITIONS.filter(
    (tool) =>
      allowedIds.has(tool.id) &&
      (tool.executionScope === "cloud" ||
        tool.executionScope === "local-or-cloud") &&
      tool.riskLevel !== "local-file" &&
      tool.riskLevel !== "shell",
  );
};

const buildToolPolicy = (
  tools: AiToolDefinition[],
  permissionMode: unknown,
): string[] =>
  tools.map((tool) =>
    [
      `${tool.id}: ${tool.description}`,
      `risk=${tool.riskLevel || "read-public"}`,
      `requiresConfirmation=${requiresAiToolApprovalForMode(tool, permissionMode)}`,
      `permissions=${tool.permissions.join(",") || "none"}`,
      `inputSchema=${JSON.stringify(tool.inputSchema)}`,
    ].join("; "),
  );

const normalizeBaseUrl = (url: string): string => url.replace(/\/+$/, "");

const registerActiveAgentRun = (
  request: AiExecutionRequest,
  runId: string,
  sendEvent: SendStreamEvent,
) => {
  const localServerBaseUrl = request.runtimeContext?.localServerBaseUrl;
  const localAuthToken = request.runtimeContext?.localAuthToken;
  const metadata = asRecord(request.metadata);
  if (!localServerBaseUrl || !localAuthToken || !runId) return;
  interruptedStreamIds.delete(request.streamId);
  pausedStreamIds.delete(request.streamId);
  activeAgentRuns.set(request.streamId, {
    streamId: request.streamId,
    runId,
    usageRecordId:
      typeof metadata.usageRecordId === "string"
        ? metadata.usageRecordId
        : undefined,
    capability: request.capability,
    localServerBaseUrl,
    localAuthToken,
    startedAt: Date.now(),
    sendEvent,
  });
};

const releaseActiveAgentRun = (
  streamId: string,
  options: { keepInterrupted?: boolean } = {},
) => {
  activeAgentRuns.delete(streamId);
  if (!options.keepInterrupted) {
    interruptedStreamIds.delete(streamId);
  }
  pausedStreamIds.delete(streamId);
};

const patchInterruptedAgentRun = async (
  record: ActiveAgentRunRecord,
  reason: string,
) => {
  const existingResponse = await fetch(
    `${normalizeBaseUrl(record.localServerBaseUrl)}/api/v1/ai/agent-runs/${encodeURIComponent(record.runId)}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${record.localAuthToken}`,
        "Access-Key": "xxx",
      },
    },
  ).catch(() => null);
  const existingBody =
    existingResponse?.ok === true
      ? await existingResponse.json().catch(() => null)
      : null;
  const existingMetadata = asRecord(existingBody?.metadata);
  const response = await fetch(
    `${normalizeBaseUrl(record.localServerBaseUrl)}/api/v1/ai/agent-runs/${encodeURIComponent(record.runId)}`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${record.localAuthToken}`,
        "Access-Key": "xxx",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        status: "interrupted",
        error: reason,
        completed_at: null,
        metadata: {
          ...existingMetadata,
          interruptedBy: "electron-main",
          interruptedAt: new Date().toISOString(),
          previousStreamId: record.streamId,
          capability: record.capability,
          runtimeMs: Date.now() - record.startedAt,
          requiresUserResume: true,
        },
      }),
    },
  );
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(text || `interrupt patch failed: ${response.status}`);
  }

  if (record.usageRecordId) {
    await fetch(
      `${normalizeBaseUrl(record.localServerBaseUrl)}/api/v1/ai/usage-records/${encodeURIComponent(record.usageRecordId)}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${record.localAuthToken}`,
          "Access-Key": "xxx",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          status: "failed",
          error: reason,
        }),
      },
    ).catch(() => undefined);
  }
};

const riskRank = (risk?: string | null) => {
  const index = RISK_ORDER.indexOf((risk || "read-public") as AiToolRiskLevel);
  return index >= 0 ? index : 0;
};

const highestRiskLevel = (tools: AiToolDefinition[]): AiToolRiskLevel => {
  const highest =
    tools.reduce(
      (current, tool) =>
        riskRank(tool.riskLevel) > riskRank(current)
          ? tool.riskLevel || current
          : current,
      "read-public",
    ) || "read-public";
  return highest as AiToolRiskLevel;
};

const resolveRequestObjective = (request: AiExecutionRequest) => {
  const lastUserMessage = [...request.messages]
    .reverse()
    .find((message) => message.role === "user")?.content;
  const objective = String(request.prompt || lastUserMessage || "").trim();
  return objective.length > 240 ? `${objective.slice(0, 240)}...` : objective;
};

const isBusinessMutationIntent = (objective: string) =>
  /(新建|新增|创建|编辑|修改|更新|改成|改为|调整|设置|删除|移除|作废|停用|启用|create|add|change|update|edit|delete|remove)/i.test(
    objective,
  );

const buildAgentPlan = ({
  request,
  tools,
  budget,
  metadata,
}: {
  request: AiExecutionRequest;
  tools: AiToolDefinition[];
  budget: Record<string, unknown>;
  metadata: Record<string, unknown>;
}): AiAgentPlan => {
  const objective = resolveRequestObjective(request) || request.capability;
  const readOnlyTools = tools.filter(
    (tool) =>
      tool.riskLevel === "read-public" || tool.riskLevel === "read-sensitive",
  );
  const shouldIncludeMutationTools =
    metadata.requirePlanConfirmation === true ||
    isBusinessMutationIntent(objective);
  const permissionMode = normalizeAiAgentPermissionMode(
    metadata.agentPermissionMode,
  );
  const plannedTools = shouldIncludeMutationTools
    ? tools
    : readOnlyTools.length
      ? readOnlyTools
      : tools.filter((tool) => tool.riskLevel === "read-public");
  const readTools = plannedTools.filter(
    (tool) =>
      tool.riskLevel === "read-public" || tool.riskLevel === "read-sensitive",
  );
  const draftTools = plannedTools.filter(
    (tool) =>
      tool.riskLevel === "write-draft" ||
      tool.riskLevel === "business-mutation",
  );
  const items: AiAgentPlanItem[] = [
    {
      id: "understand",
      title: "梳理目标和约束",
      objective,
      tools: [],
      risk_level: "read-public",
      estimated_cost: "1 model call",
      requires_confirmation: false,
      status: "pending",
    },
  ];

  if (readTools.length) {
    items.push({
      id: "collect-context",
      title: "按权限读取必要业务摘要",
      objective: "只读取回答任务所需的裁剪字段，不跨用户或工作台。",
      tools: readTools.map((tool) => tool.id),
      risk_level: highestRiskLevel(readTools),
      estimated_cost: `${Math.min(readTools.length, Number(budget.maxToolCalls || 3))} tool call(s)`,
      requires_confirmation: readTools.some((tool) =>
        requiresAiToolApprovalForMode(tool, permissionMode),
      ),
      status: "pending",
    });
  }

  if (draftTools.length) {
    items.push({
      id: "prepare-drafts",
      title: "生成业务草稿",
      objective: "仅生成草稿或变更摘要，不直接写入正式业务数据。",
      tools: draftTools.map((tool) => tool.id),
      risk_level: highestRiskLevel(draftTools),
      estimated_cost: `${Math.min(draftTools.length, Number(budget.maxToolCalls || 3))} tool call(s)`,
      requires_confirmation: draftTools.some((tool) =>
        requiresAiToolApprovalForMode(tool, permissionMode),
      ),
      status: "pending",
    });
  }

  items.push({
    id: "deliver-result",
    title: "汇总结果并说明限制",
    objective: "输出最终答复、草稿或无法继续的原因。",
    tools: [],
    risk_level: "read-public",
    estimated_cost: "1 model call",
    requires_confirmation: false,
    status: "pending",
  });

  const riskLevel = highestRiskLevel(
    plannedTools.length
      ? plannedTools
      : [{ riskLevel: "read-public" } as unknown as AiToolDefinition],
  );
  const requiresConfirmation =
    metadata.planApproved !== true &&
    items.some((item) => item.requires_confirmation);

  return {
    version: AGENT_PLAN_VERSION,
    status: metadata.planApproved === true ? "approved" : "proposed",
    objective,
    risk_level: riskLevel,
    requires_confirmation: requiresConfirmation,
    items,
    budget,
    created_at: new Date().toISOString(),
    metadata: {
      backgroundRun: Boolean(metadata.backgroundRun),
      workflowId:
        typeof metadata.workflowId === "string" ? metadata.workflowId : null,
      plannedToolIds: plannedTools.map((tool) => tool.id),
    },
  };
};

const callCloudTool = async (
  request: AiToolCallRequest,
  executionRequest: AiExecutionRequest,
): Promise<AiToolCallResult & { toolCallId?: string }> => {
  const baseUrl = executionRequest.runtimeContext?.localServerBaseUrl;
  const token = executionRequest.runtimeContext?.localAuthToken;
  if (!baseUrl || !token) {
    throw new Error("AI 业务工具需要本地服务地址和登录令牌");
  }

  const response = await fetch(
    `${normalizeBaseUrl(baseUrl)}/api/v1/ai/tools/call`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Access-Key": "xxx",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(request),
    },
  );
  const text = await response.text();
  const body = safeJsonParse(text) || { message: text };
  if (!response.ok) {
    throw new Error(
      String(
        body.message || body.error || `AI tool call failed: ${response.status}`,
      ),
    );
  }
  return body as unknown as AiToolCallResult & { toolCallId?: string };
};

const buildRuntimeRequest = (request: AiExecutionRequest) => {
  const agent = resolveAgent(request.agentId);
  const metadata = asRecord(request.metadata);
  const availableTools = resolveAllowedTools(agent.allowedToolIds, metadata);
  const budget: Record<string, unknown> = {
    ...DEFAULT_INTERACTIVE_LIMITS,
    ...asRecord(metadata.budget),
  };
  const explicitToolPolicy = asStringList(metadata.toolPolicy);
  const prompt = assembleAgentPrompt({
    agent,
    capability: request.capability,
    messages: request.messages,
    workspaceContext: asRecord(metadata.workspaceContext),
    conversationSummary:
      typeof metadata.conversationSummary === "string"
        ? metadata.conversationSummary
        : null,
    planSummary:
      typeof metadata.planSummary === "string" ? metadata.planSummary : null,
    memoryEntries: asStringList(metadata.memoryEntries),
    toolPolicy: explicitToolPolicy.length
      ? explicitToolPolicy
      : buildToolPolicy(availableTools, metadata.agentPermissionMode),
    budget,
    extraInstructions: asStringList(metadata.extraInstructions),
  });
  const plan = buildAgentPlan({
    request,
    tools: availableTools,
    budget,
    metadata,
  });

  return {
    agent,
    availableTools,
    plan,
    prompt,
    request: {
      ...request,
      messages:
        request.capability === "image" ? request.messages : prompt.messages,
      metadata: {
        ...metadata,
        promptVersion: prompt.version,
        promptHash: prompt.hash,
        agentLoop: {
          mode: metadata.backgroundRun ? "background" : "interactive",
          maxSteps: budget.maxSteps,
          maxToolCalls: budget.maxToolCalls,
          maxModelCalls: budget.maxModelCalls,
          maxRuntimeSeconds: budget.maxRuntimeSeconds,
          maxStepSeconds: budget.maxStepSeconds,
          maxInputTokens: budget.maxInputTokens,
          maxOutputTokens: budget.maxOutputTokens,
          maxCostMicros: budget.maxCostMicros,
        },
      },
    },
  };
};

export const localAgentRuntime = {
  execute(request: AiExecutionRequest, sendEvent: SendStreamEvent) {
    const runtime = buildRuntimeRequest(request);
    const requestMetadata = asRecord(runtime.request.metadata);
    const runId =
      typeof requestMetadata.runId === "string"
        ? requestMetadata.runId
        : runtime.request.streamId;
    const stepId = `${runId}:step:0`;
    registerActiveAgentRun(runtime.request, runId, sendEvent);

    if (request.capability !== "image") {
      const controller = streamControllerRegistry.create(request.streamId);
      void (async () => {
        let runtimeAbortReason: string | null = null;
        try {
          const loopConfig = asRecord(requestMetadata.agentLoop);
          const limit = (value: unknown, fallback: number) => {
            const numberValue = Number(value);
            return Number.isFinite(numberValue) && numberValue > 0
              ? numberValue
              : fallback;
          };
          const optionalLimit = (value: unknown) => {
            const numberValue = Number(value);
            return Number.isFinite(numberValue) && numberValue > 0
              ? numberValue
              : null;
          };
          const maxSteps = limit(loopConfig.maxSteps, 5);
          const maxToolCalls = limit(loopConfig.maxToolCalls, 3);
          const maxModelCalls = limit(loopConfig.maxModelCalls, 5);
          const maxRuntimeSeconds = limit(loopConfig.maxRuntimeSeconds, 180);
          const maxStepSeconds = limit(loopConfig.maxStepSeconds, 60);
          const maxInputTokens = optionalLimit(loopConfig.maxInputTokens);
          const maxOutputTokens = optionalLimit(loopConfig.maxOutputTokens);
          const maxCostMicros = optionalLimit(loopConfig.maxCostMicros);
          const startedAt = Date.now();
          let modelCalls = 0;
          let toolCalls = 0;
          let stepIndex = 0;
          let estimatedOutputTokens = 0;
          let estimatedCostMicros = 0;
          let loopMessages = [...runtime.prompt.messages];
          const assertRuntimeBudget = (
            messages: Array<{ content?: string }> = loopMessages,
          ) => {
            if (Date.now() - startedAt > maxRuntimeSeconds * 1000) {
              throw new Error("Agent Run 已超过最大运行时间");
            }
            const estimatedInputTokens = estimateMessagesTokens(messages);
            if (maxInputTokens && estimatedInputTokens > maxInputTokens) {
              throw new Error("Agent Run 已超过最大输入 token 预算");
            }
            if (maxOutputTokens && estimatedOutputTokens > maxOutputTokens) {
              throw new Error("Agent Run 已超过最大输出 token 预算");
            }
            if (maxCostMicros && estimatedCostMicros > maxCostMicros) {
              throw new Error("Agent Run 已超过最大费用预算");
            }
          };
          const addOutputBudgetUsage = (text: string) => {
            const tokens = estimateTextTokens(text);
            estimatedOutputTokens += tokens;
            estimatedCostMicros += tokens;
            assertRuntimeBudget();
          };
          const runWithStepTimeout = async <T>(
            label: string,
            action: () => Promise<T>,
          ): Promise<T> => {
            let timedOut = false;
            let timer: ReturnType<typeof setTimeout> | null = null;
            try {
              return await Promise.race([
                action(),
                new Promise<T>((_resolve, reject) => {
                  timer = setTimeout(() => {
                    timedOut = true;
                    runtimeAbortReason = `${label} 已超过单步超时`;
                    controller.abort();
                    reject(
                      new Error(runtimeAbortReason || "Agent Run 单步超时"),
                    );
                  }, maxStepSeconds * 1000);
                }),
              ]);
            } catch (error) {
              if (timedOut) {
                throw new Error(runtimeAbortReason || "Agent Run 单步超时");
              }
              throw error;
            } finally {
              if (timer) clearTimeout(timer);
            }
          };

          sendEvent(request.streamId, { type: "started" });
          sendEvent(request.streamId, {
            type: "run_started",
            runId,
            status: "running",
            metadata: {
              agentId: runtime.agent.id,
              capability: request.capability,
              promptVersion: runtime.prompt.version,
              promptHash: runtime.prompt.hash,
              availableToolIds: runtime.availableTools.map((tool) => tool.id),
              planVersion: runtime.plan.version,
            },
          });

          const planStepId = `${runId}:step:plan`;
          sendEvent(request.streamId, {
            type: "step_started",
            runId,
            stepId: planStepId,
            stepIndex: 0,
            stepType: "plan",
            status: "running",
            summary: runtime.plan.objective,
            metadata: {
              planVersion: runtime.plan.version,
              riskLevel: runtime.plan.risk_level,
            },
          });
          sendEvent(request.streamId, {
            type: "plan_proposed",
            runId,
            stepId: planStepId,
            stepIndex: 0,
            stepType: "plan",
            status: runtime.plan.requires_confirmation
              ? "waiting_confirmation"
              : "completed",
            summary: runtime.plan.objective,
            riskLevel: runtime.plan.risk_level,
            result: runtime.plan,
            metadata: {
              planVersion: runtime.plan.version,
              requiresConfirmation: runtime.plan.requires_confirmation,
            },
          });
          if (runtime.plan.requires_confirmation) {
            sendEvent(request.streamId, {
              type: "plan_waiting_confirmation",
              runId,
              stepId: planStepId,
              stepIndex: 0,
              stepType: "plan",
              status: "waiting_confirmation",
              summary: runtime.plan.objective,
              riskLevel: runtime.plan.risk_level,
              result: runtime.plan,
              metadata: {
                planVersion: runtime.plan.version,
                approvalKind: "plan",
                plannedToolIds: runtime.plan.items.flatMap(
                  (item) => item.tools,
                ),
                allowedApprovalScopes:
                  typeof requestMetadata.workflowId === "string"
                    ? ["once", "run", "workflow"]
                    : ["once", "run"],
              },
            });
            sendEvent(request.streamId, {
              type: "step_completed",
              runId,
              stepId: planStepId,
              stepIndex: 0,
              stepType: "plan",
              status: "waiting_confirmation",
              summary: runtime.plan.objective,
              result: runtime.plan,
            });
            sendEvent(request.streamId, {
              type: "text_delta",
              delta: "已生成高风险操作计划，请在弹窗中确认后继续执行。",
            });
            sendEvent(request.streamId, { type: "done" });
            return;
          }
          sendEvent(request.streamId, {
            type: "step_completed",
            runId,
            stepId: planStepId,
            stepIndex: 0,
            stepType: "plan",
            status: "completed",
            summary: runtime.plan.objective,
            result: runtime.plan,
          });
          loopMessages = [
            ...loopMessages,
            {
              role: "user",
              content: [
                "以下执行计划已进入本次 Agent Run 的审计记录。",
                "请按计划和预算执行；如需要新增更高风险动作，必须重新请求确认。",
                stringifyForPrompt(runtime.plan),
              ].join("\n"),
            },
          ];
          const rejectedToolId =
            typeof requestMetadata.rejectedToolId === "string"
              ? requestMetadata.rejectedToolId
              : null;
          if (rejectedToolId) {
            const rejectedObservation =
              typeof requestMetadata.rejectedToolObservation === "string"
                ? requestMetadata.rejectedToolObservation
                : "用户拒绝了该工具调用。";
            sendEvent(request.streamId, {
              type: "tool_call_rejected",
              runId,
              status: "completed",
              toolId: rejectedToolId,
              message: rejectedObservation,
              metadata: {
                approvalId:
                  typeof requestMetadata.rejectedApprovalId === "string"
                    ? requestMetadata.rejectedApprovalId
                    : null,
              },
            });
            loopMessages = [
              ...loopMessages,
              {
                role: "user",
                content: [
                  `用户已拒绝工具 ${rejectedToolId}。`,
                  "请把该拒绝视为工具观察结果，不要再次请求同一工具；请在不使用该工具结果的前提下继续答复、调整计划或说明无法完成。",
                  rejectedObservation,
                ].join("\n"),
              },
            ];
          }
          stepIndex = 1;

          while (stepIndex < maxSteps) {
            assertRuntimeBudget();
            if (modelCalls >= maxModelCalls) {
              throw new Error("Agent Run 已超过最大模型调用次数");
            }

            const modelStepId = `${runId}:step:${stepIndex}`;
            sendEvent(request.streamId, {
              type: "step_started",
              runId,
              stepId: modelStepId,
              stepIndex,
              stepType: stepIndex === 1 ? "model" : "final",
              status: "running",
              summary:
                stepIndex === 1
                  ? "判断是否需要业务工具并生成下一步动作"
                  : "基于工具观察结果继续执行或生成最终答复",
            });

            const canStreamModelText = runtime.availableTools.length === 0;
            const modelText = await runWithStepTimeout(
              "模型步骤",
              async () =>
                await localAiExecutor.collectText(
                  {
                    ...runtime.request,
                    messages: loopMessages,
                  },
                  controller.signal,
                  canStreamModelText
                    ? (delta) => {
                        sendEvent(request.streamId, {
                          type: "model_delta",
                          delta,
                        });
                        sendEvent(request.streamId, {
                          type: "text_delta",
                          delta,
                        });
                      }
                    : undefined,
                ),
            );
            modelCalls += 1;
            addOutputBudgetUsage(modelText);
            const toolCall = parseToolCallRequest(modelText);
            if (!toolCall) {
              if (!canStreamModelText) {
                sendEvent(request.streamId, {
                  type: "model_delta",
                  delta: modelText,
                });
                sendEvent(request.streamId, {
                  type: "text_delta",
                  delta: modelText,
                });
              }
              sendEvent(request.streamId, {
                type: "step_completed",
                runId,
                stepId: modelStepId,
                stepIndex,
                status: "completed",
              });
              sendEvent(request.streamId, {
                type: "run_completed",
                runId,
                status: "completed",
              });
              sendEvent(request.streamId, { type: "done" });
              return;
            }

            if (toolCalls >= maxToolCalls) {
              throw new Error("Agent Run 已超过最大工具调用次数");
            }
            const toolStepIndex = stepIndex + 1;
            if (toolStepIndex >= maxSteps) {
              throw new Error("Agent Run 已超过最大步骤数");
            }

            const allowedTool = runtime.availableTools.find(
              (tool) => tool.id === toolCall.toolId,
            );
            if (!allowedTool) {
              throw new Error(
                `工具不在当前 Agent 允许范围内：${toolCall.toolId}`,
              );
            }

            sendEvent(request.streamId, {
              type: "step_completed",
              runId,
              stepId: modelStepId,
              stepIndex,
              status: "completed",
              summary: `请求调用工具 ${toolCall.toolId}`,
            });

            const toolStepId = `${runId}:step:${toolStepIndex}`;
            const toolMetadata = asRecord(toolCall.metadata);
            const approvedToolId =
              typeof requestMetadata.approvedToolId === "string"
                ? requestMetadata.approvedToolId
                : null;
            const approvalId =
              typeof requestMetadata.approvalId === "string" &&
              (!approvedToolId || approvedToolId === toolCall.toolId)
                ? requestMetadata.approvalId
                : null;
            const toolRequest: AiToolCallRequest = {
              ...toolCall,
              executionMode:
                runtime.request.mode === "auto"
                  ? undefined
                  : runtime.request.mode,
              metadata: {
                ...toolMetadata,
                runId,
                stepId: toolStepId,
                approvalId,
                workflowId:
                  typeof requestMetadata.workflowId === "string"
                    ? requestMetadata.workflowId
                    : undefined,
                conversationId: request.conversationId || null,
                agentPermissionMode: requestMetadata.agentPermissionMode,
                inputSummary:
                  typeof toolMetadata.reason === "string"
                    ? toolMetadata.reason
                    : allowedTool.description,
                impactSummary:
                  typeof toolMetadata.impactSummary === "string"
                    ? toolMetadata.impactSummary
                    : allowedTool.description,
              },
            };

            sendEvent(request.streamId, {
              type: "step_started",
              runId,
              stepId: toolStepId,
              stepIndex: toolStepIndex,
              stepType: "tool",
              status: "running",
              toolId: toolCall.toolId,
              riskLevel: allowedTool.riskLevel,
              summary: allowedTool.description,
            });
            sendEvent(request.streamId, {
              type: "tool_call_requested",
              runId,
              stepId: toolStepId,
              stepIndex: toolStepIndex,
              toolId: toolCall.toolId,
              riskLevel: allowedTool.riskLevel,
              metadata: {
                input: toolCall.input,
                requiresConfirmation: requiresAiToolApprovalForMode(
                  allowedTool,
                  requestMetadata.agentPermissionMode,
                ),
              },
            });
            if (approvalId) {
              sendEvent(request.streamId, {
                type: "tool_call_approved",
                runId,
                stepId: toolStepId,
                stepIndex: toolStepIndex,
                toolId: toolCall.toolId,
                riskLevel: allowedTool.riskLevel,
                metadata: {
                  approvalId,
                  approvalScope:
                    typeof requestMetadata.approvalScope === "string"
                      ? requestMetadata.approvalScope
                      : "once",
                },
              });
            }

            toolCalls += 1;
            if (toolCall.toolId === AI_TOOL_IDS.applyBusinessEditDraft) {
              sendEvent(request.streamId, {
                type: "business_edit_apply_started",
                runId,
                stepId: toolStepId,
                stepIndex: toolStepIndex,
                toolId: toolCall.toolId,
                metadata: {
                  draftId: asRecord(toolCall.input).draftId,
                },
              });
            }
            const toolResult = await runWithStepTimeout(
              "工具步骤",
              async () => await callCloudTool(toolRequest, runtime.request),
            );
            if (toolResult.status === "waiting_confirmation") {
              if (toolCall.toolId === AI_TOOL_IDS.applyBusinessEditDraft) {
                sendEvent(request.streamId, {
                  type: "business_edit_waiting_confirmation",
                  runId,
                  stepId: toolStepId,
                  stepIndex: toolStepIndex,
                  status: "waiting_confirmation",
                  toolCallId: toolResult.toolCallId,
                  toolId: toolCall.toolId,
                  riskLevel: allowedTool.riskLevel,
                  metadata: {
                    draftId: asRecord(toolCall.input).draftId,
                    approvalId:
                      typeof (toolResult as any).approvalId === "string"
                        ? (toolResult as any).approvalId
                        : undefined,
                  },
                });
              }
              sendEvent(request.streamId, {
                type: "tool_call_waiting_confirmation",
                runId,
                stepId: toolStepId,
                stepIndex: toolStepIndex,
                status: "waiting_confirmation",
                toolCallId: toolResult.toolCallId,
                toolId: toolCall.toolId,
                riskLevel: allowedTool.riskLevel,
                result: toolResult.output,
              });
              sendEvent(request.streamId, {
                type: "text_delta",
                delta: "已生成高风险操作确认请求，请在弹窗中确认后继续执行。",
              });
              sendEvent(request.streamId, {
                type: "step_completed",
                runId,
                stepId: toolStepId,
                stepIndex: toolStepIndex,
                status: "waiting_confirmation",
              });
              sendEvent(request.streamId, { type: "done" });
              return;
            }
            if (!toolResult.success) {
              if (isBusinessEditToolId(toolCall.toolId)) {
                sendEvent(request.streamId, {
                  type: /conflict/i.test(toolResult.error || "")
                    ? "business_edit_conflict"
                    : "business_edit_failed",
                  runId,
                  stepId: toolStepId,
                  stepIndex: toolStepIndex,
                  status: "failed",
                  toolCallId: toolResult.toolCallId,
                  toolId: toolCall.toolId,
                  message: toolResult.error,
                  metadata: {
                    draftId: asRecord(toolCall.input).draftId,
                  },
                });
              }
              throw new Error(toolResult.error || "工具执行失败");
            }

            if (isBusinessEditToolId(toolCall.toolId)) {
              const output = asRecord(toolResult.output);
              if (toolCall.toolId === AI_TOOL_IDS.prepareBusinessEditDraft) {
                sendEvent(request.streamId, {
                  type: "business_edit_draft_created",
                  runId,
                  stepId: toolStepId,
                  stepIndex: toolStepIndex,
                  status: String(output.status || "draft"),
                  toolCallId: toolResult.toolCallId,
                  toolId: toolCall.toolId,
                  result: toolResult.output,
                  metadata: {
                    draftId: output.id,
                    actionId: output.action_id || output.actionId,
                    entityType: output.entity_type || output.entityType,
                  },
                });
              }
              if (
                toolCall.toolId === AI_TOOL_IDS.previewBusinessEditDraft ||
                toolCall.toolId === AI_TOOL_IDS.prepareBusinessEditDraft
              ) {
                sendEvent(request.streamId, {
                  type: "business_edit_preview_ready",
                  runId,
                  stepId: toolStepId,
                  stepIndex: toolStepIndex,
                  status: String(output.status || "draft"),
                  toolCallId: toolResult.toolCallId,
                  toolId: toolCall.toolId,
                  result: toolResult.output,
                  metadata: {
                    draftId: output.id,
                    validationResult: output.validation_result,
                  },
                });
              }
              if (toolCall.toolId === AI_TOOL_IDS.applyBusinessEditDraft) {
                const applyResult = asRecord(output.applyResult);
                const draft = asRecord(output.draft);
                sendEvent(request.streamId, {
                  type: "business_edit_applied",
                  runId,
                  stepId: toolStepId,
                  stepIndex: toolStepIndex,
                  status: "completed",
                  toolCallId: toolResult.toolCallId,
                  toolId: toolCall.toolId,
                  result: toolResult.output,
                  metadata: {
                    draftId: draft.id || asRecord(toolCall.input).draftId,
                    affectedEntityType: applyResult.affectedEntityType,
                    affectedEntityId: applyResult.affectedEntityId,
                  },
                });
              }
            }

            sendEvent(request.streamId, {
              type: "tool_call_result",
              runId,
              stepId: toolStepId,
              stepIndex: toolStepIndex,
              status: "completed",
              toolCallId: toolResult.toolCallId,
              toolId: toolCall.toolId,
              result: toolResult.output,
            });
            sendEvent(request.streamId, {
              type: "tool_result",
              runId,
              stepId: toolStepId,
              stepIndex: toolStepIndex,
              status: "completed",
              toolCallId: toolResult.toolCallId,
              toolId: toolCall.toolId,
              result: toolResult.output,
            });
            sendEvent(request.streamId, {
              type: "step_completed",
              runId,
              stepId: toolStepId,
              stepIndex: toolStepIndex,
              status: "completed",
            });

            loopMessages = [
              ...loopMessages,
              {
                role: "assistant",
                content: `<tool_call>${JSON.stringify(toolCall)}</tool_call>`,
              },
              {
                role: "user",
                content: [
                  `工具 ${toolCall.toolId} 已返回观察结果。`,
                  "你可以继续请求另一个必要工具，或基于观察结果直接给出最终答复。",
                  stringifyForPrompt(toolResult.output),
                ].join("\n"),
              },
            ];
            stepIndex = toolStepIndex + 1;
          }

          throw new Error("Agent Run 已超过最大步骤数");
        } catch (error: any) {
          const aborted = controller.signal.aborted;
          if (aborted && interruptedStreamIds.has(request.streamId)) {
            sendEvent(request.streamId, {
              type: "run_interrupted",
              runId,
              status: "interrupted",
              message: "Application quit while Agent Run was active.",
            });
            return;
          }
          if (aborted && pausedStreamIds.has(request.streamId)) {
            sendEvent(request.streamId, {
              type: "run_paused",
              runId,
              status: "paused",
              message: "Agent Run paused by user.",
            });
            return;
          }
          const cancelledByUser = aborted && !runtimeAbortReason;
          sendEvent(request.streamId, {
            type: cancelledByUser ? "run_cancelled" : "run_failed",
            runId,
            status: cancelledByUser ? "cancelled" : "failed",
            message: cancelledByUser
              ? "cancelled"
              : runtimeAbortReason || error?.message || "AI request failed",
          });
          sendEvent(request.streamId, {
            type: cancelledByUser ? "cancelled" : "error",
            message: cancelledByUser
              ? "cancelled"
              : runtimeAbortReason || error?.message || "AI request failed",
          });
        } finally {
          streamControllerRegistry.release(request.streamId);
          releaseActiveAgentRun(request.streamId);
        }
      })();
      return { success: true };
    }

    sendEvent(request.streamId, {
      type: "run_started",
      runId,
      status: "running",
      metadata: {
        agentId: runtime.agent.id,
        capability: request.capability,
        promptVersion: runtime.prompt.version,
        promptHash: runtime.prompt.hash,
      },
    });
    sendEvent(request.streamId, {
      type: "step_started",
      runId,
      stepId,
      stepIndex: 0,
      stepType: request.capability === "image" ? "tool" : "model",
      status: "running",
      summary:
        request.capability === "image" ? "生成或编辑图片" : "调用模型生成回复",
    });

    try {
      return localAiExecutor.execute(runtime.request, (streamId, event) => {
        if (
          interruptedStreamIds.has(streamId) &&
          (event.type === "cancelled" || event.type === "error")
        ) {
          sendEvent(streamId, {
            type: "run_interrupted",
            runId,
            status: "interrupted",
            message: "Application quit while Agent Run was active.",
          });
          releaseActiveAgentRun(streamId);
          return;
        }
        if (
          pausedStreamIds.has(streamId) &&
          (event.type === "cancelled" || event.type === "error")
        ) {
          sendEvent(streamId, {
            type: "run_paused",
            runId,
            status: "paused",
            message: "Agent Run paused by user.",
          });
          releaseActiveAgentRun(streamId);
          return;
        }
        if (event.type === "done") {
          sendEvent(streamId, {
            type: "step_completed",
            runId,
            stepId,
            stepIndex: 0,
            status: "completed",
          });
          sendEvent(streamId, {
            type: "run_completed",
            runId,
            status: "completed",
          });
          releaseActiveAgentRun(streamId);
        }
        if (event.type === "cancelled") {
          sendEvent(streamId, {
            type: "run_cancelled",
            runId,
            status: "cancelled",
            message: event.message,
          });
          releaseActiveAgentRun(streamId);
        }
        if (event.type === "error") {
          sendEvent(streamId, {
            type: "run_failed",
            runId,
            status: "failed",
            message: event.message,
          });
          releaseActiveAgentRun(streamId);
        }
        sendEvent(streamId, event);
      });
    } catch (error) {
      releaseActiveAgentRun(request.streamId);
      throw error;
    }
  },

  cancelStream(streamId: string) {
    return localAiExecutor.cancelStream(streamId);
  },

  pauseStream(streamId: string) {
    pausedStreamIds.add(streamId);
    localAiExecutor.cancelStream(streamId);
    return { success: true };
  },

  async interruptActiveRuns(reason = "Application quit") {
    const records = [...activeAgentRuns.values()];
    for (const record of records) {
      interruptedStreamIds.add(record.streamId);
      localAiExecutor.cancelStream(record.streamId);
    }
    await Promise.allSettled(
      records.map(async (record) => {
        await patchInterruptedAgentRun(record, reason);
        record.sendEvent(record.streamId, {
          type: "run_interrupted",
          runId: record.runId,
          status: "interrupted",
          message: reason,
        });
        releaseActiveAgentRun(record.streamId, { keepInterrupted: true });
      }),
    );
    return { success: true, interrupted: records.length };
  },
};
