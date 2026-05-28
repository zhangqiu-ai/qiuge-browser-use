import type { AiProviderConfig } from "./provider";

export type AiExecutionMode =
  | "byok-local"
  | "managed-direct-unsafe"
  | "managed-cloud";
export type AiExecutionModePreference = AiExecutionMode | "auto";

export type AiGenerationMode = "chat" | "image";
export type AiConversationMode = AiGenerationMode | "translation";
export type AiMessageRole = "system" | "user" | "assistant";
export type AiMessageStatus =
  | "pending"
  | "streaming"
  | "completed"
  | "failed"
  | "cancelled";

export type AiCapability = "chat" | "image" | "translation" | "tool-call";

export interface AiInputAttachment {
  mimeType: string;
  data: string;
  fileName?: string;
}

export interface AiChatMessage {
  role: AiMessageRole;
  content: string;
  attachments?: AiInputAttachment[];
}

export interface AiManagedCredentialLease {
  leaseId: string;
  providerId: string;
  apiKey: string;
  expiresAt: string;
}

export interface AiExecutionRequest {
  mode?: AiExecutionModePreference;
  streamId: string;
  agentId: string;
  capability: AiCapability;
  conversationId?: string;
  provider?: AiProviderConfig;
  messages: AiChatMessage[];
  attachments?: AiInputAttachment[];
  preferredModel?: string;
  imageModel?: string;
  prompt?: string;
  managedCredential?: AiManagedCredentialLease;
  metadata?: Record<string, unknown>;
  runtimeContext?: {
    localServerBaseUrl?: string;
    localAuthToken?: string;
  };
}

export interface AiExecutionPolicyResult {
  allowed: boolean;
  executionMode: AiExecutionMode;
  managedCloudEnabled: boolean;
  credentialSource?: "byok" | "managed-lease";
  requiresOnlineLogin?: boolean;
  capability?: AiCapability;
  reason: string;
  errorCode?: string;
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
