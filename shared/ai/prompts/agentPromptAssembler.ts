import type {
  AiAgentDefinition,
  AiAgentRunBudget,
  AiChatMessage,
} from "../contracts";

export const AGENT_PROMPT_VERSION = "agent-runtime-v1";

export interface AgentPromptAssemblerInput {
  agent: AiAgentDefinition;
  capability: string;
  messages: AiChatMessage[];
  workspaceContext?: Record<string, unknown>;
  conversationSummary?: string | null;
  planSummary?: string | null;
  memoryEntries?: string[];
  toolPolicy?: string[];
  budget?: AiAgentRunBudget;
  extraInstructions?: string[];
}

export interface AgentPromptAssembly {
  version: string;
  hash: string;
  messages: AiChatMessage[];
  systemPrompt: string;
}

const stableStringify = (value: unknown): string => {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(",")}]`;
  }
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
    .join(",")}}`;
};

const hashText = (value: string): string => {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
};

const renderJsonBlock = (label: string, value?: Record<string, unknown>) => {
  if (!value || Object.keys(value).length === 0) return [];
  return [`${label}:`, stableStringify(value)];
};

const renderList = (label: string, items?: string[]) => {
  const filtered = (items || []).map((item) => item.trim()).filter(Boolean);
  if (!filtered.length) return [];
  return [label, ...filtered.map((item) => `- ${item}`)];
};

const renderToolProtocol = (toolPolicy?: string[]) => {
  const hasTools = (toolPolicy || []).some((item) => item.trim());
  if (!hasTools) return [];
  return [
    "工具调用协议：",
    '如果必须调用工具，第一步只输出 `<tool_call>{"toolId":"工具ID","input":{...},"reason":"简短原因","impactSummary":"对业务影响"}</tool_call>`，不要混入其他正文。',
    "如果不需要工具，直接回答用户。工具执行结果会作为观察结果返回给你，然后你再生成最终答复。",
  ];
};

export const assembleAgentPrompt = (
  input: AgentPromptAssemblerInput,
): AgentPromptAssembly => {
  const sections = [
    "你是秋割助手中的业务 AI Agent。",
    `当前 Agent：${input.agent.name} (${input.agent.id})。`,
    `能力类型：${input.capability}。`,
    input.agent.description ? `Agent 说明：${input.agent.description}。` : "",
    "必须遵守用户权限、当前工作台隔离、工具审批和预算限制。",
    "需要工具时只请求允许范围内的工具；用户拒绝后必须在不使用该工具结果的前提下继续答复或说明无法完成。",
    "不要输出隐藏推理链路；只输出对用户有价值的结论、计划摘要、步骤状态或需要确认的事项。",
    ...renderJsonBlock("当前工作台上下文", input.workspaceContext),
    input.conversationSummary ? `会话摘要：${input.conversationSummary}` : "",
    input.planSummary ? `当前计划状态：${input.planSummary}` : "",
    ...renderList("已确认业务记忆：", input.memoryEntries),
    ...renderList("可用工具与权限策略：", input.toolPolicy),
    ...renderToolProtocol(input.toolPolicy),
    ...renderJsonBlock("本次运行预算", input.budget as Record<string, unknown>),
    ...renderList("额外指令：", input.extraInstructions),
  ].filter(Boolean);

  const systemPrompt = sections.join("\n");
  const hash = hashText(
    stableStringify({
      version: AGENT_PROMPT_VERSION,
      agentId: input.agent.id,
      capability: input.capability,
      systemPrompt,
    }),
  );

  return {
    version: AGENT_PROMPT_VERSION,
    hash,
    systemPrompt,
    messages: [{ role: "system", content: systemPrompt }, ...input.messages],
  };
};
