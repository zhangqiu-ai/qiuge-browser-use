import { myAxios } from "../../../common/utils";
import type {
  AiAsset,
  AiConversation,
  AiConversationMode,
  AiMessage,
  AiMessageRole,
  AiMessageStatus,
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
