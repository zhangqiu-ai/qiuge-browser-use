export type AiProviderType =
  | "openai"
  | "anthropic"
  | "gemini"
  | "openai-compatible";

export type AiGenerationMode = "chat" | "image";
export type AiConversationMode = AiGenerationMode | "translation";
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
  mode: AiGenerationMode;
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

export type TranslationLanguage =
  | "auto"
  | "zh-CN"
  | "en-US"
  | "ja-JP"
  | "ko-KR";

export type TranslationTargetRule = "auto-zh-en" | "always-zh" | "last-used";

export interface TranslationAgentSettings {
  globalSelectionEnabled: boolean;
  globalShortcut: string;
  defaultTargetRule: TranslationTargetRule;
  defaultProviderId: string;
  defaultModel: string;
  cacheEnabled: boolean;
  cacheMaxEntries: number;
  lastTargetLanguage?: Exclude<TranslationLanguage, "auto">;
}

export interface TranslationRecord {
  id: string;
  user_id: string;
  source_text: string;
  translated_text: string;
  source_language?: string | null;
  target_language: TranslationLanguage;
  provider_id?: string | null;
  model?: string | null;
  from_cache: boolean;
  metadata?: Record<string, any>;
  created_at: string;
}

export interface TranslationCacheEntry {
  id: string;
  user_id: string;
  cache_key: string;
  source_text: string;
  translated_text: string;
  source_language?: string | null;
  target_language: TranslationLanguage;
  provider_id: string;
  model: string;
  prompt_version: string;
  hit_count: number;
  metadata?: Record<string, any>;
  created_at: string;
  updated_at: string;
  last_used_at: string;
}
