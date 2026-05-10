import { aiApi } from "../../api";
import { cloudAuthApi } from "../../api/slice/cloud-auth";
import { rendererIpc } from "../../ipc";
import type { AiExecutionRequest } from "../../../shared/ai";
import { useAuthStore } from "../../stores";
import { aiExecutionClient } from "./aiExecutionClient";

type AiExecutionChannel = "ai" | "translation";

interface StartAiExecutionInput {
  request: AiExecutionRequest;
  channel?: AiExecutionChannel;
  onUsageRecord?: (usageRecordId: string) => void;
}

const getErrorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error || "AI request failed");

const capabilityToLeaseCapability = (capability: string) =>
  capability === "tool-call" ? "chat" : capability;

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

  let executionRequest = request;
  if (
    policy.executionMode === "managed-direct-unsafe" ||
    policy.credentialSource === "managed-lease"
  ) {
    const cloudToken = useAuthStore.getState().cloudToken;
    if (!cloudToken) {
      throw new Error("通用 AI 需要联网登录后使用");
    }
    const lease = await cloudAuthApi.createCredentialLease(cloudToken, {
      capability: capabilityToLeaseCapability(request.capability),
      sourceEventId: request.streamId,
    });
    executionRequest = {
      ...request,
      mode: "managed-direct-unsafe",
      provider: {
        id: lease.providerId,
        name: lease.providerName || "General AI",
        type: lease.providerType,
        baseUrl: lease.baseUrl,
        enabled: true,
        textModels:
          request.capability === "image" ? [] : [lease.model].filter(Boolean),
        imageModels:
          request.capability === "image" ? [lease.model].filter(Boolean) : [],
        capabilities: {
          text: request.capability !== "image",
          image: request.capability === "image",
        },
      },
      preferredModel: lease.model,
      imageModel: request.capability === "image" ? lease.model : undefined,
      managedCredential: {
        leaseId: lease.leaseId,
        providerId: lease.providerId,
        apiKey: lease.apiKey,
        expiresAt: lease.expiresAt,
      },
      metadata: {
        ...(request.metadata || {}),
        leaseId: lease.leaseId,
        credentialSource: "managed-lease",
      },
    };
  }

  const usage = await aiApi.createUsageRecord({
    execution_mode: policy.executionMode,
    capability: executionRequest.capability,
    provider_id: executionRequest.provider?.id || null,
    model: executionRequest.preferredModel || null,
    status: "started",
    metadata: {
      agentId: executionRequest.agentId,
      conversationId: executionRequest.conversationId,
      streamId: executionRequest.streamId,
      managedCloudEnabled: policy.managedCloudEnabled,
      credentialSource: policy.credentialSource,
      ...(executionRequest.metadata || {}),
    },
  });
  onUsageRecord?.(usage.id);

  try {
    if (channel === "translation") {
      return await rendererIpc.startTranslationStream(executionRequest);
    }
    return await rendererIpc.startAiStream(executionRequest);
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
