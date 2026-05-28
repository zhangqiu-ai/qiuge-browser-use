import { myAxios } from "../../../common/utils";
import type {
  AiAsset,
  AiAgentApproval,
  AiAgentApprovalCreate,
  AiAgentApprovalDecision,
  AiAgentRun,
  AiAgentRunCreate,
  AiAgentRunUpdate,
  AiAgentStep,
  AiAgentStepCreate,
  AiAgentStepUpdate,
  AiAgentWorkflow,
  AiAgentWorkflowCreate,
  AiAgentWorkflowRun,
  AiAgentWorkflowRunCreate,
  AiAgentWorkflowUpdate,
  AiBusinessEditActionDefinition,
  AiBusinessEditDraftSummary,
  AiMemoryEntry,
  AiMemoryEntryCreate,
  AiMemoryEntryUpdate,
  AiConversation,
  AiConversationMode,
  AiMessage,
  AiMessageRole,
  AiMessageStatus,
  AiToolCallRequest,
  AiToolCallResult,
  AiToolDefinition,
  AiUsageCreate,
  AiUsageUpdate,
} from "../../../types";

export interface AiConversationListResponse {
  data: AiConversation[];
  count: number;
}

export interface AiAssetListResponse {
  data: AiAsset[];
  count: number;
}

export interface AiListResponse<T> {
  data: T[];
  count: number;
}

export interface AiBusinessEditActionListItem {
  id: string;
  entityType: string;
  operation: string;
  title: string;
  description: string;
  moduleKeys: string[];
  requiredPermissions: string[];
  riskLevel: string;
  canCreateDraftInBackground: boolean;
  canApplyInBackground: false;
  allowWorkflowDraft: boolean;
  requiresApproval: true;
  conflictPolicy: string;
  highRiskFields: string[];
  sensitiveFields: string[];
}

export const aiApi = {
  listConversations: async (): Promise<AiConversationListResponse> => {
    const response = await myAxios.get("/api/v1/ai/conversations");
    return response.data;
  },

  listAssets: async (params?: {
    asset_type?: "image";
    source?: "generated" | "uploaded";
    limit?: number;
  }): Promise<AiAssetListResponse> => {
    const response = await myAxios.get("/api/v1/ai/assets", { params });
    return response.data;
  },

  listToolDefinitions: async (): Promise<AiListResponse<AiToolDefinition>> => {
    const response = await myAxios.get("/api/v1/ai/tools");
    return response.data;
  },

  callTool: async (
    payload: AiToolCallRequest,
  ): Promise<
    AiToolCallResult & { toolCallId?: string; approvalId?: string | null }
  > => {
    const response = await myAxios.post("/api/v1/ai/tools/call", payload);
    return response.data;
  },

  listBusinessEditActions: async (params?: {
    entityType?: string;
    operation?: string;
    moduleKey?: string;
  }): Promise<AiListResponse<AiBusinessEditActionListItem>> => {
    const response = await myAxios.get("/api/v1/ai/business-edit-actions", {
      params,
    });
    return response.data;
  },

  getBusinessEditSchema: async (
    actionId: string,
  ): Promise<{
    action: AiBusinessEditActionDefinition;
    fieldPolicy: AiBusinessEditActionDefinition["fieldPolicy"];
    draftInputSchema: Record<string, unknown>;
    applyInputSchema: Record<string, unknown>;
  }> => {
    const response = await myAxios.get(
      `/api/v1/ai/business-edit-actions/${encodeURIComponent(actionId)}/schema`,
    );
    return response.data;
  },

  resolveBusinessEntity: async (payload: {
    entityType: string;
    entityId?: string;
    keyword?: string;
    fields?: Record<string, unknown>;
    limit?: number;
    includeInactive?: boolean;
  }): Promise<any> => {
    const response = await myAxios.post(
      "/api/v1/ai/business-edit-entities/resolve",
      payload,
    );
    return response.data;
  },

  listBusinessEditDrafts: async (params?: {
    status?: string;
    entityType?: string;
    runId?: string;
    createdFrom?: string;
    createdTo?: string;
    limit?: number;
  }): Promise<
    AiListResponse<AiBusinessEditDraftSummary & Record<string, any>>
  > => {
    const response = await myAxios.get("/api/v1/ai/business-edit-drafts", {
      params,
    });
    return response.data;
  },

  getBusinessEditDraft: async (
    draftId: string,
  ): Promise<AiBusinessEditDraftSummary & Record<string, any>> => {
    const response = await myAxios.get(
      `/api/v1/ai/business-edit-drafts/${draftId}`,
    );
    return response.data;
  },

  prepareBusinessEditDraft: async (payload: {
    actionId: string;
    entityId?: string;
    userGoal?: string;
    fields: Record<string, unknown>;
    idempotencyKey?: string;
    metadata?: Record<string, unknown>;
  }): Promise<AiBusinessEditDraftSummary & Record<string, any>> => {
    const response = await myAxios.post(
      "/api/v1/ai/business-edit-drafts",
      payload,
    );
    return response.data;
  },

  previewBusinessEditDraft: async (
    draftId: string,
  ): Promise<AiBusinessEditDraftSummary & Record<string, any>> => {
    const response = await myAxios.post(
      `/api/v1/ai/business-edit-drafts/${draftId}/preview`,
    );
    return response.data;
  },

  updateBusinessEditDraft: async (
    draftId: string,
    payload: {
      status?: "rejected" | "cancelled";
      fields?: Record<string, unknown>;
      userGoal?: string;
    },
  ): Promise<AiBusinessEditDraftSummary & Record<string, any>> => {
    const response = await myAxios.patch(
      `/api/v1/ai/business-edit-drafts/${draftId}`,
      payload,
    );
    return response.data;
  },

  applyBusinessEditDraft: async (
    draftId: string,
    payload: {
      approvalId?: string;
      idempotencyKey?: string;
    } = {},
  ): Promise<any> => {
    const response = await myAxios.post(
      `/api/v1/ai/business-edit-drafts/${draftId}/apply`,
      payload,
    );
    return response.data;
  },

  cancelBusinessEditDraft: async (
    draftId: string,
  ): Promise<AiBusinessEditDraftSummary & Record<string, any>> => {
    const response = await myAxios.post(
      `/api/v1/ai/business-edit-drafts/${draftId}/cancel`,
    );
    return response.data;
  },

  createConversation: async (payload: {
    title?: string;
    provider_id?: string;
    model?: string;
    mode?: AiConversationMode;
    metadata?: Record<string, any>;
  }): Promise<AiConversation> => {
    const response = await myAxios.post("/api/v1/ai/conversations", payload);
    return response.data;
  },

  getConversation: async (id: string): Promise<AiConversation> => {
    const response = await myAxios.get(`/api/v1/ai/conversations/${id}`);
    return response.data;
  },

  updateConversation: async (
    id: string,
    payload: Partial<
      Pick<
        AiConversation,
        | "title"
        | "is_archived"
        | "mode"
        | "provider_id"
        | "model"
        | "status"
        | "metadata"
      >
    >,
  ): Promise<AiConversation> => {
    const response = await myAxios.put(
      `/api/v1/ai/conversations/${id}`,
      payload,
    );
    return response.data;
  },

  deleteConversation: async (id: string): Promise<void> => {
    await myAxios.delete(`/api/v1/ai/conversations/${id}`);
  },

  createUsageRecord: async (payload: AiUsageCreate): Promise<any> => {
    const response = await myAxios.post("/api/v1/ai/usage-records", payload);
    return response.data;
  },

  updateUsageRecord: async (
    id: string,
    payload: AiUsageUpdate,
  ): Promise<any> => {
    const response = await myAxios.patch(
      `/api/v1/ai/usage-records/${id}`,
      payload,
    );
    return response.data;
  },

  listAgentRuns: async (params?: {
    status?: string;
    trigger_source?: string;
    conversation_id?: string;
    workflow_id?: string;
    limit?: number;
  }): Promise<AiListResponse<AiAgentRun>> => {
    const response = await myAxios.get("/api/v1/ai/agent-runs", { params });
    return response.data;
  },

  getAgentRun: async (runId: string): Promise<AiAgentRun> => {
    const response = await myAxios.get(`/api/v1/ai/agent-runs/${runId}`);
    return response.data;
  },

  createAgentRun: async (payload: AiAgentRunCreate): Promise<AiAgentRun> => {
    const response = await myAxios.post("/api/v1/ai/agent-runs", payload);
    return response.data;
  },

  updateAgentRun: async (
    runId: string,
    payload: AiAgentRunUpdate,
  ): Promise<AiAgentRun> => {
    const response = await myAxios.patch(
      `/api/v1/ai/agent-runs/${runId}`,
      payload,
    );
    return response.data;
  },

  createAgentStep: async (
    runId: string,
    payload: Omit<AiAgentStepCreate, "run_id">,
  ): Promise<AiAgentStep> => {
    const response = await myAxios.post(
      `/api/v1/ai/agent-runs/${runId}/steps`,
      payload,
    );
    return response.data;
  },

  updateAgentStep: async (
    stepId: string,
    payload: AiAgentStepUpdate,
  ): Promise<AiAgentStep> => {
    const response = await myAxios.patch(
      `/api/v1/ai/agent-steps/${stepId}`,
      payload,
    );
    return response.data;
  },

  listAgentApprovals: async (params?: {
    limit?: number;
  }): Promise<AiListResponse<AiAgentApproval>> => {
    const response = await myAxios.get("/api/v1/ai/agent-approvals", {
      params,
    });
    return response.data;
  },

  createAgentApproval: async (
    payload: AiAgentApprovalCreate,
  ): Promise<AiAgentApproval> => {
    const response = await myAxios.post("/api/v1/ai/agent-approvals", payload);
    return response.data;
  },

  decideAgentApproval: async (
    approvalId: string,
    payload: AiAgentApprovalDecision,
  ): Promise<AiAgentApproval> => {
    const response = await myAxios.patch(
      `/api/v1/ai/agent-approvals/${approvalId}`,
      payload,
    );
    return response.data;
  },

  listAgentWorkflows: async (params?: {
    status?: string;
    enabled?: boolean;
    limit?: number;
  }): Promise<AiListResponse<AiAgentWorkflow>> => {
    const response = await myAxios.get("/api/v1/ai/agent-workflows", {
      params,
    });
    return response.data;
  },

  getAgentWorkflow: async (workflowId: string): Promise<AiAgentWorkflow> => {
    const response = await myAxios.get(
      `/api/v1/ai/agent-workflows/${workflowId}`,
    );
    return response.data;
  },

  createAgentWorkflow: async (
    payload: AiAgentWorkflowCreate,
  ): Promise<AiAgentWorkflow> => {
    const response = await myAxios.post("/api/v1/ai/agent-workflows", payload);
    return response.data;
  },

  updateAgentWorkflow: async (
    workflowId: string,
    payload: AiAgentWorkflowUpdate,
  ): Promise<AiAgentWorkflow> => {
    const response = await myAxios.patch(
      `/api/v1/ai/agent-workflows/${workflowId}`,
      payload,
    );
    return response.data;
  },

  deleteAgentWorkflow: async (workflowId: string): Promise<void> => {
    await myAxios.delete(`/api/v1/ai/agent-workflows/${workflowId}`);
  },

  listAgentWorkflowRuns: async (
    workflowId: string,
    params?: { limit?: number },
  ): Promise<AiListResponse<AiAgentWorkflowRun>> => {
    const response = await myAxios.get(
      `/api/v1/ai/agent-workflows/${workflowId}/runs`,
      { params },
    );
    return response.data;
  },

  createAgentWorkflowRun: async (
    workflowId: string,
    payload: Omit<AiAgentWorkflowRunCreate, "workflow_id">,
  ): Promise<AiAgentWorkflowRun> => {
    const response = await myAxios.post(
      `/api/v1/ai/agent-workflows/${workflowId}/runs`,
      payload,
    );
    return response.data;
  },

  triggerAgentWorkflowEvent: async (
    eventType: string,
    payload: Record<string, unknown> = {},
  ): Promise<AiListResponse<AiAgentWorkflowRun>> => {
    const response = await myAxios.post(
      `/api/v1/ai/agent-workflows/events/${encodeURIComponent(eventType)}`,
      payload,
    );
    return response.data;
  },

  listMemoryEntries: async (params?: {
    status?: string;
    category?: string;
    workspace_id?: string;
    server_profile_id?: string;
    limit?: number;
  }): Promise<AiListResponse<AiMemoryEntry>> => {
    const response = await myAxios.get("/api/v1/ai/memory-entries", {
      params,
    });
    return response.data;
  },

  createMemoryEntry: async (
    payload: AiMemoryEntryCreate,
  ): Promise<AiMemoryEntry> => {
    const response = await myAxios.post("/api/v1/ai/memory-entries", payload);
    return response.data;
  },

  updateMemoryEntry: async (
    memoryId: string,
    payload: AiMemoryEntryUpdate,
  ): Promise<AiMemoryEntry> => {
    const response = await myAxios.patch(
      `/api/v1/ai/memory-entries/${memoryId}`,
      payload,
    );
    return response.data;
  },

  confirmMemoryEntry: async (memoryId: string): Promise<AiMemoryEntry> => {
    const response = await myAxios.post(
      `/api/v1/ai/memory-entries/${memoryId}/confirm`,
    );
    return response.data;
  },

  deleteMemoryEntry: async (memoryId: string): Promise<void> => {
    await myAxios.delete(`/api/v1/ai/memory-entries/${memoryId}`);
  },

  createMessage: async (payload: {
    conversation_id: string;
    role: AiMessageRole;
    content: string;
    status?: AiMessageStatus;
    provider_id?: string;
    model?: string;
    metadata?: Record<string, any>;
  }): Promise<AiMessage> => {
    const response = await myAxios.post("/api/v1/ai/messages", payload);
    return response.data;
  },

  updateMessage: async (
    id: string,
    payload: {
      content?: string;
      status?: AiMessageStatus;
      provider_id?: string | null;
      model?: string | null;
      metadata?: Record<string, any>;
      truncate_after?: boolean;
    },
  ): Promise<AiMessage> => {
    const response = await myAxios.put(`/api/v1/ai/messages/${id}`, payload);
    return response.data;
  },

  uploadAsset: async (payload: {
    conversation_id: string;
    message_id?: string;
    file: Blob;
    file_name: string;
    mime_type: string;
    prompt?: string;
    provider_id?: string;
    model?: string;
    metadata?: Record<string, any>;
  }): Promise<AiAsset> => {
    const formData = new FormData();
    formData.append("conversation_id", payload.conversation_id);
    if (payload.message_id) formData.append("message_id", payload.message_id);
    formData.append("file", payload.file, payload.file_name);
    formData.append("file_name", payload.file_name);
    formData.append("mime_type", payload.mime_type);
    if (payload.prompt) formData.append("prompt", payload.prompt);
    if (payload.provider_id)
      formData.append("provider_id", payload.provider_id);
    if (payload.model) formData.append("model", payload.model);
    if (payload.metadata) {
      formData.append("metadata", JSON.stringify(payload.metadata));
    }
    const response = await myAxios.post("/api/v1/ai/assets", formData);
    return response.data;
  },

  deleteAsset: async (assetId: string): Promise<void> => {
    await myAxios.delete(`/api/v1/ai/assets/${assetId}`);
  },

  getAssetUrl: (assetId: string, token?: string): string => {
    const query = token ? `?token=${encodeURIComponent(token)}` : "";
    return `/api/v1/ai/assets/${assetId}/blob${query}`;
  },
};
