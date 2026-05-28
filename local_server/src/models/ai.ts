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

export interface AiUsageCreate {
  execution_mode?: "byok-local" | "managed-direct-unsafe" | "managed-cloud";
  capability: string;
  provider_id?: string | null;
  model?: string | null;
  status?: "reserved" | "started" | "completed" | "failed" | "cancelled";
  metadata?: Record<string, any>;
}

export interface AiUsageUpdate {
  status: "reserved" | "started" | "completed" | "failed" | "cancelled";
  input_tokens?: number | null;
  output_tokens?: number | null;
  cost_micros?: number | null;
  error?: string | null;
  metadata?: Record<string, any>;
}

export interface AiSkillRunCreate {
  skill_id: string;
  execution_mode?: "byok-local" | "managed-direct-unsafe" | "managed-cloud";
  status?: "reserved" | "started" | "completed" | "failed" | "cancelled";
  input?: Record<string, any>;
  output?: Record<string, any>;
  error?: string | null;
  metadata?: Record<string, any>;
}

export interface AiSkillRunUpdate {
  status: "reserved" | "started" | "completed" | "failed" | "cancelled";
  output?: Record<string, any>;
  error?: string | null;
  metadata?: Record<string, any>;
}

export type {
  AiAgentApprovalCreate,
  AiAgentApprovalDecision,
  AiAgentRunCreate,
  AiAgentRunUpdate,
  AiAgentStepCreate,
  AiAgentStepUpdate,
  AiAgentWorkflowCreate,
  AiAgentWorkflowRunCreate,
  AiAgentWorkflowUpdate,
  AiMemoryEntryCreate,
  AiMemoryEntryUpdate,
} from "../../../shared/ai";
