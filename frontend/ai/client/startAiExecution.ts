import { aiApi } from "../../api";
import {
  cloudAuthApi,
  type CloudCredentialLease,
} from "../../api/slice/cloud-auth";
import { getEnvironment } from "../../common/utils";
import { rendererIpc } from "../../ipc";
import type { AiCapability, AiExecutionRequest } from "../../../shared/ai";
import { AI_AGENT_DEFINITIONS, assembleAgentPrompt } from "../../../shared/ai";
import {
  useAuthStore,
  useBackendServerStore,
} from "../../stores";
import { aiExecutionClient } from "./aiExecutionClient";
import { getManagedQuotaAccountId } from "./managedQuotaRuntime";

type AiExecutionChannel = "ai" | "translation";

interface StartAiExecutionInput {
  request: AiExecutionRequest;
  channel?: AiExecutionChannel;
  onUsageRecord?: (usageRecordId: string) => void;
  onAgentRunRecord?: (agentRunId: string) => void;
}

const getErrorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error || "AI request failed");

const capabilityToLeaseCapability = (capability: string) =>
  capability === "tool-call" ? "chat" : capability;

const requestHasImageAttachments = (request: AiExecutionRequest) =>
  (request.attachments || []).some((attachment) =>
    attachment.mimeType.startsWith("image/"),
  ) ||
  request.messages.some((message) =>
    (message.attachments || []).some((attachment) =>
      attachment.mimeType.startsWith("image/"),
    ),
  );

const resolveManagedLeaseCapability = (request: AiExecutionRequest) => {
  const capability = capabilityToLeaseCapability(request.capability);
  if (capability === "chat" && requestHasImageAttachments(request)) {
    return "vision";
  }
  return capability;
};

const MANAGED_LEASE_EXPIRY_GUARD_MS = 60 * 1000;
const managedLeaseCache = new Map<string, CloudCredentialLease>();

const getManagedLeaseCacheKey = (capability: string) => {
  const userInfo = useAuthStore.getState().userInfo;
  return `${getManagedQuotaAccountId(userInfo)}:${capability}`;
};

const isManagedLeaseUsable = (lease?: CloudCredentialLease) =>
  Boolean(
    lease?.apiKey &&
      new Date(lease.expiresAt).getTime() - Date.now() >
        MANAGED_LEASE_EXPIRY_GUARD_MS,
  );

const isUnavailableProviderLeaseError = (error: unknown) => {
  const item = error as { code?: string; message?: string };
  return (
    item?.code === "CLOUD_PROVIDER_KEY_UNAVAILABLE" ||
    item?.code === "CLOUD_PROVIDER_MODEL_UNAVAILABLE" ||
    /No active provider key|No model is configured/i.test(item?.message || "")
  );
};

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

const asStringList = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];

const getAgentDefinition = (agentId: string) =>
  AI_AGENT_DEFINITIONS.find((agent) => agent.id === agentId) ||
  AI_AGENT_DEFINITIONS.find((agent) => agent.id === "chat-agent") ||
  AI_AGENT_DEFINITIONS[0];

const buildAgentPromptMetadata = (request: AiExecutionRequest) => {
  const metadata = asRecord(request.metadata);
  const prompt = assembleAgentPrompt({
    agent: getAgentDefinition(request.agentId),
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
    toolPolicy: asStringList(metadata.toolPolicy),
    budget: asRecord(metadata.budget),
    extraInstructions: asStringList(metadata.extraInstructions),
  });
  return {
    promptVersion: prompt.version,
    promptHash: prompt.hash,
  };
};

const createAgentRunTitle = (request: AiExecutionRequest) => {
  const prompt =
    request.prompt ||
    [...request.messages].reverse().find((message) => message.role === "user")
      ?.content ||
    request.capability;
  return prompt.trim().slice(0, 80) || `${request.agentId} run`;
};

const getActiveWorkspaceScope = () => {
  const profile = useBackendServerStore.getState().getActiveProfile();
  return {
    workspaceId:
      profile.workspaceInstanceId || profile.workspaceFingerprint || profile.id,
    serverProfileId: profile.id,
    workspaceFingerprint: profile.workspaceFingerprint || null,
  };
};

const getManagedCredentialLease = async (
  cloudToken: string,
  capability: string,
) => {
  const cacheKey = getManagedLeaseCacheKey(capability);
  const cached = managedLeaseCache.get(cacheKey);
  if (isManagedLeaseUsable(cached)) {
    return cached as CloudCredentialLease;
  }

  const lease = await cloudAuthApi.createCredentialLease(cloudToken, {
    capability,
  });
  managedLeaseCache.set(cacheKey, lease);
  return lease;
};

export const prewarmManagedCredentialLease = async (
  capability: AiCapability,
) => {
  const cloudToken = useAuthStore.getState().cloudToken;
  if (!cloudToken) return;
  try {
    await getManagedCredentialLease(
      cloudToken,
      capabilityToLeaseCapability(capability),
    );
  } catch (error) {
    console.warn("[AI] Failed to prewarm managed credential lease", error);
  }
};

export const startAiExecution = async ({
  request,
  channel = "ai",
  onUsageRecord,
  onAgentRunRecord,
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
    const leaseCapability = resolveManagedLeaseCapability(request);
    let lease: CloudCredentialLease;
    try {
      lease = await getManagedCredentialLease(cloudToken, leaseCapability);
    } catch (error) {
      if (
        leaseCapability === "vision" &&
        isUnavailableProviderLeaseError(error)
      ) {
        throw new Error("通用 AI 当前没有可用的图片理解模型，请稍后再试");
      }
      throw error;
    }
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
          vision: leaseCapability === "vision",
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
        leaseCapability,
        credentialSource: "managed-lease",
      },
    };
  }

  const promptMetadata = buildAgentPromptMetadata(executionRequest);
  const executionMetadata = asRecord(executionRequest.metadata);
  const existingAgentRunId =
    typeof executionMetadata.existingAgentRunId === "string"
      ? executionMetadata.existingAgentRunId
      : null;
  const workflowId =
    typeof executionMetadata.workflowId === "string"
      ? executionMetadata.workflowId
      : null;
  const workflowRunId =
    typeof executionMetadata.workflowRunId === "string"
      ? executionMetadata.workflowRunId
      : null;
  const workspaceScope = getActiveWorkspaceScope();
  const triggerSource = workflowId
    ? "workflow"
    : executionMetadata.backgroundRun
      ? "background"
      : "chat";
  const runBasePayload = {
    title: createAgentRunTitle(executionRequest),
    conversation_id: executionRequest.conversationId || null,
    workflow_id: workflowId,
    workflow_run_id: workflowRunId,
    execution_mode: policy.executionMode,
    trigger_source: triggerSource,
    status: "running",
    stream_id: executionRequest.streamId,
    provider_id: executionRequest.provider?.id || null,
    model: executionRequest.preferredModel || null,
    workspace_id: workspaceScope.workspaceId,
    server_profile_id: workspaceScope.serverProfileId,
    budget: asRecord(executionRequest.metadata?.budget),
    input: {
      prompt: executionRequest.prompt || null,
      messageCount: executionRequest.messages.length,
      attachmentCount:
        (executionRequest.attachments || []).length +
        executionRequest.messages.reduce(
          (count, message) => count + (message.attachments || []).length,
          0,
        ),
    },
    metadata: {
      managedCloudEnabled: policy.managedCloudEnabled,
      credentialSource: policy.credentialSource,
      workspaceFingerprint: workspaceScope.workspaceFingerprint,
      ...promptMetadata,
      ...(executionRequest.metadata || {}),
    },
    started_at: new Date().toISOString(),
    completed_at: null,
  };
  const run = existingAgentRunId
    ? await aiApi.updateAgentRun(existingAgentRunId, runBasePayload)
    : await aiApi.createAgentRun({
        ...runBasePayload,
        agent_id: executionRequest.agentId,
        capability: executionRequest.capability,
      });
  onAgentRunRecord?.(run.id);

  executionRequest = {
    ...executionRequest,
    runtimeContext: {
      ...(executionRequest.runtimeContext || {}),
      localServerBaseUrl: getEnvironment.getUrl() || undefined,
      localAuthToken: useAuthStore.getState().token || undefined,
    },
    metadata: {
      ...(executionRequest.metadata || {}),
      runId: run.id,
      ...promptMetadata,
    },
  };

  const usage = await aiApi.createUsageRecord({
    execution_mode: policy.executionMode,
    capability: executionRequest.capability,
    provider_id: executionRequest.provider?.id || null,
    model: executionRequest.preferredModel || null,
    status: "started",
    metadata: {
      agentId: executionRequest.agentId,
      conversationId: executionRequest.conversationId,
      runId: run.id,
      streamId: executionRequest.streamId,
      managedCloudEnabled: policy.managedCloudEnabled,
      credentialSource: policy.credentialSource,
      ...promptMetadata,
      ...(executionRequest.metadata || {}),
    },
  });
  onUsageRecord?.(usage.id);

  executionRequest = {
    ...executionRequest,
    metadata: {
      ...(executionRequest.metadata || {}),
      usageRecordId: usage.id,
    },
  };

  await aiApi
    .updateAgentRun(run.id, {
      metadata: {
        ...asRecord(run.metadata),
        usageRecordId: usage.id,
      },
    })
    .catch((error) => {
      console.warn("[AI] Failed to attach usage record to Agent Run", error);
    });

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
      await aiApi.updateAgentRun(run.id, {
        status: "failed",
        error: getErrorMessage(error),
        completed_at: new Date().toISOString(),
      });
    } catch (usageError) {
      console.error("[AI] Failed to update usage record", usageError);
    }
    throw error;
  }
};
