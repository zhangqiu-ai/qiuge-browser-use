import { aiApi } from "../../api";
import { rendererIpc } from "../../ipc";
import type { AiExecutionRequest } from "../../../shared/ai";
import { aiExecutionClient } from "./aiExecutionClient";

type AiExecutionChannel = "ai" | "translation";

interface StartAiExecutionInput {
  request: AiExecutionRequest;
  channel?: AiExecutionChannel;
  onUsageRecord?: (usageRecordId: string) => void;
}

const getErrorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error || "AI request failed");

export const startAiExecution = async ({
  request,
  channel = "ai",
  onUsageRecord,
}: StartAiExecutionInput) => {
  const policy = await aiExecutionClient.resolvePolicy({
    mode: request.mode || "auto",
    capability: request.capability,
  });
  if (!policy.allowed) {
    throw new Error(policy.reason || policy.errorCode || "AI execution denied");
  }

  const usage = await aiApi.createUsageRecord({
    execution_mode: policy.executionMode,
    capability: request.capability,
    provider_id: request.provider?.id || null,
    model: request.preferredModel || null,
    status: "started",
    metadata: {
      agentId: request.agentId,
      conversationId: request.conversationId,
      streamId: request.streamId,
      managedCloudEnabled: policy.managedCloudEnabled,
      ...(request.metadata || {}),
    },
  });
  onUsageRecord?.(usage.id);

  try {
    if (channel === "translation") {
      return await rendererIpc.startTranslationStream(request);
    }
    return await rendererIpc.startAiStream(request);
  } catch (error) {
    try {
      await aiApi.updateUsageRecord(usage.id, {
        status: "failed",
        error: getErrorMessage(error),
      });
    } catch (usageError) {
      console.error("[AI] Failed to update usage record", usageError);
    }
    throw error;
  }
};
