import type { AiExecutionRequest, AiStreamEvent } from "../../../shared/ai";
import { AI_SKILL_DEFINITIONS, AiRuntimeError } from "../../../shared/ai";
import { validateAiToolInput } from "../../../shared/ai/tools";
import { localAgentRuntime } from "../agent";

const normalizeBaseUrl = (url: string) => url.replace(/\/+$/, "");

const postSkillRunAudit = async (
  executionRequest: Partial<AiExecutionRequest>,
  payload: Record<string, unknown>,
) => {
  const baseUrl = executionRequest.runtimeContext?.localServerBaseUrl;
  const token = executionRequest.runtimeContext?.localAuthToken;
  if (!baseUrl || !token) return null;
  const response = await fetch(
    `${normalizeBaseUrl(baseUrl)}/api/v1/ai/skill-runs`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Access-Key": "xxx",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    },
  );
  if (!response.ok) return null;
  return (await response.json()) as { id?: string };
};

const patchSkillRunAudit = async (
  executionRequest: Partial<AiExecutionRequest>,
  skillRunId: string | null,
  payload: Record<string, unknown>,
) => {
  const baseUrl = executionRequest.runtimeContext?.localServerBaseUrl;
  const token = executionRequest.runtimeContext?.localAuthToken;
  if (!baseUrl || !token || !skillRunId) return;
  await fetch(
    `${normalizeBaseUrl(baseUrl)}/api/v1/ai/skill-runs/${skillRunId}`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        "Access-Key": "xxx",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    },
  ).catch(() => undefined);
};

export const localSkillRunner = {
  async runSkill(
    request: {
      skillId?: string;
      input?: Record<string, unknown>;
      executionRequest?: Partial<AiExecutionRequest>;
      allowHiddenLocalSkill?: boolean;
    } = {},
    sendEvent: (streamId: string, event: AiStreamEvent) => void,
  ) {
    const skillId =
      request.skillId || request.executionRequest?.metadata?.skillId;
    if (typeof skillId !== "string") {
      throw new AiRuntimeError(
        "AI_VALIDATION_ERROR",
        "AI skill id is required.",
      );
    }
    const skill = AI_SKILL_DEFINITIONS.find((item) => item.id === skillId);
    if (!skill) {
      throw new AiRuntimeError(
        "AI_VALIDATION_ERROR",
        `AI skill is not defined: ${skillId}`,
      );
    }
    if (skill.executionScope === "local" && !request.allowHiddenLocalSkill) {
      throw new AiRuntimeError(
        "AI_PERMISSION_DENIED",
        "This local file skill is hidden and cannot run automatically.",
      );
    }

    const input = request.input || {};
    const validation = validateAiToolInput(skill.inputSchema, input);
    if (!validation.ok) {
      throw new AiRuntimeError(
        "AI_VALIDATION_ERROR",
        validation.errors.join("; "),
      );
    }

    const executionRequest = request.executionRequest;
    if (!executionRequest?.streamId || !executionRequest.provider) {
      throw new AiRuntimeError(
        "AI_VALIDATION_ERROR",
        "AI skill execution requires streamId and provider.",
      );
    }

    const prompt =
      executionRequest.prompt ||
      (typeof input.prompt === "string"
        ? input.prompt
        : typeof input.goal === "string"
          ? input.goal
          : typeof input.question === "string"
            ? input.question
            : JSON.stringify(input));
    const capability =
      skill.id === "translation"
        ? "translation"
        : skill.id === "image-generation"
          ? "image"
          : "chat";
    const messages =
      executionRequest.messages && executionRequest.messages.length
        ? executionRequest.messages
        : [{ role: "user" as const, content: prompt }];

    const skillRun = await postSkillRunAudit(executionRequest, {
      skill_id: skill.id,
      execution_mode:
        executionRequest.mode === "auto" || !executionRequest.mode
          ? "byok-local"
          : executionRequest.mode,
      status: "started",
      input,
      metadata: {
        streamId: executionRequest.streamId,
        agentId: executionRequest.agentId || skill.defaultAgentId,
        capability,
      },
    });
    const skillRunId = skillRun?.id || null;

    const result = localAgentRuntime.execute(
      {
        ...(executionRequest as AiExecutionRequest),
        streamId: executionRequest.streamId,
        mode: executionRequest.mode || "auto",
        agentId: executionRequest.agentId || skill.defaultAgentId,
        capability,
        provider: executionRequest.provider,
        preferredModel: executionRequest.preferredModel,
        imageModel: executionRequest.imageModel,
        prompt,
        messages,
        metadata: {
          ...(executionRequest.metadata || {}),
          skillId: skill.id,
          allowedToolIds: skill.allowedToolIds,
          skillInput: input,
        },
      },
      (streamId, event) => {
        if (event.type === "run_completed") {
          void patchSkillRunAudit(executionRequest, skillRunId, {
            status: "completed",
            output: {
              runId: event.runId,
              streamId,
            },
          });
        }
        if (
          event.type === "run_failed" ||
          event.type === "run_cancelled" ||
          event.type === "run_paused" ||
          event.type === "run_interrupted"
        ) {
          void patchSkillRunAudit(executionRequest, skillRunId, {
            status:
              event.type === "run_cancelled" || event.type === "run_paused"
                ? "cancelled"
                : "failed",
            error: event.message || null,
            output: {
              runId: event.runId,
              streamId,
            },
          });
        }
        sendEvent(streamId, event);
      },
    );

    return {
      ...result,
      skillId: skill.id,
      skillRunId,
      streamId: executionRequest.streamId,
    };
  },
};
