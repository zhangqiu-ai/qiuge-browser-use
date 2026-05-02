export type AiGenerationMode = "chat" | "image";
export type AiConversationMode = AiGenerationMode | "translation";
export type AiMessageRole = "user" | "assistant" | "system";
export type AiMessageStatus =
  | "pending"
  | "streaming"
  | "completed"
  | "failed"
  | "cancelled";

export interface AiConversationCreate {
  title?: string;
  provider_id?: string;
  model?: string;
  mode?: AiConversationMode;
  metadata?: Record<string, any>;
}

export interface AiConversationUpdate {
  title?: string;
  is_archived?: boolean;
  provider_id?: string | null;
  model?: string | null;
  mode?: AiConversationMode;
  status?: string;
  metadata?: Record<string, any>;
}

export interface AiMessageCreate {
  conversation_id: string;
  role: AiMessageRole;
  content: string;
  status?: AiMessageStatus;
  provider_id?: string;
  model?: string;
  metadata?: Record<string, any>;
}

export interface AiMessageUpdate {
  content?: string;
  status?: AiMessageStatus;
  provider_id?: string | null;
  model?: string | null;
  metadata?: Record<string, any>;
  truncate_after?: boolean;
}

export interface AiAssetCreate {
  conversation_id: string;
  message_id?: string | null;
  asset_type?: "image";
  mime_type: string;
  file_name: string;
  relative_path: string;
  prompt?: string | null;
  provider_id?: string | null;
  model?: string | null;
  metadata?: Record<string, any>;
}
