export type AiProviderType =
  | "openai"
  | "anthropic"
  | "gemini"
  | "openai-compatible";

export type AiConversationMode = "chat" | "image";
export type AiMessageRole = "system" | "user" | "assistant";
export type AiMessageStatus =
  | "pending"
  | "streaming"
  | "completed"
  | "failed"
  | "cancelled";

export interface AiProviderModelConfig {
  id: string;
  name?: string;
  enabled: boolean;
  contextWindow?: string;
}

export interface AiProviderConfig {
  id: string;
  name: string;
  type: AiProviderType;
  baseUrl: string;
  enabled: boolean;
  textModels: string[];
  imageModels: string[];
  fetchedModels?: AiProviderModelConfig[];
  capabilities: {
    text: boolean;
    image: boolean;
  };
  isCustom?: boolean;
}

export interface AiModelSettings {
  defaultTextProviderId: string;
  defaultTextModel: string;
  defaultImageProviderId: string;
  defaultImageModel: string;
  providers: AiProviderConfig[];
}

export interface AiChatMessage {
  role: AiMessageRole;
  content: string;
  attachments?: AiInputAttachment[];
}

export interface AiInputAttachment {
  mimeType: string;
  data: string;
  fileName?: string;
}

export interface AiStreamRequest {
  streamId: string;
  provider: AiProviderConfig;
  model: string;
  imageModel?: string;
  mode: AiConversationMode;
  prompt: string;
  messages: AiChatMessage[];
}

export interface AiConversation {
  id: string;
  user_id: string;
  title: string;
  provider_id?: string | null;
  model?: string | null;
  mode: AiConversationMode;
  status: string;
  is_archived: boolean;
  metadata?: Record<string, any>;
  created_at: string;
  updated_at: string;
  messages?: AiMessage[];
  assets?: AiAsset[];
}

export interface AiMessage {
  id: string;
  conversation_id: string;
  role: AiMessageRole;
  content: string;
  status: AiMessageStatus;
  provider_id?: string | null;
  model?: string | null;
  metadata?: Record<string, any>;
  created_at: string;
  updated_at: string;
  assets?: AiAsset[];
}

export interface AiAsset {
  id: string;
  conversation_id: string;
  message_id?: string | null;
  user_id: string;
  asset_type: "image";
  mime_type: string;
  file_name: string;
  relative_path: string;
  prompt?: string | null;
  provider_id?: string | null;
  model?: string | null;
  metadata?: Record<string, any>;
  created_at: string;
}

export interface AiConversationSession {
  conversation: AiConversation | null;
  messages: AiMessage[];
  isStreaming: boolean;
  streamId: string | null;
  selectedProviderId: string;
  selectedModel: string;
  mode: AiConversationMode;
}
