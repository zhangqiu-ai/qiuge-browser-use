import type { AiCapability, AiExecutionMode } from "./execution";

export type AiAgentRunStatus =
  | "queued"
  | "running"
  | "waiting_confirmation"
  | "paused"
  | "completed"
  | "failed"
  | "cancelled"
  | "expired"
  | "interrupted";

export type AiAgentTriggerSource =
  | "manual"
  | "chat"
  | "background"
  | "workflow"
  | "event";

export type AiAgentStepType = "model" | "tool" | "approval" | "plan" | "final";

export type AiAgentStepStatus =
  | "pending"
  | "running"
  | "waiting_confirmation"
  | "completed"
  | "failed"
  | "cancelled"
  | "skipped";

export type AiAgentApprovalStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "expired"
  | "cancelled";

export type AiAgentApprovalScope = "once" | "run" | "workflow";

export type AiToolRiskLevel =
  | "read-public"
  | "read-sensitive"
  | "external-network"
  | "write-draft"
  | "business-mutation"
  | "local-file"
  | "shell";

export type AiAgentWorkflowStatus = "active" | "paused" | "archived";
export type AiAgentWorkflowTriggerType = "manual" | "schedule" | "event";

export type AiMemoryScope = "user" | "workspace";
export type AiMemoryStatus =
  | "candidate"
  | "active"
  | "disabled"
  | "rejected"
  | "deleted";
export type AiMemorySensitivity = "normal" | "sensitive";

export interface AiAgentRunBudget {
  maxSteps?: number;
  maxToolCalls?: number;
  maxModelCalls?: number;
  maxRuntimeSeconds?: number;
  maxStepSeconds?: number;
  maxInputTokens?: number;
  maxOutputTokens?: number;
  maxCostMicros?: number;
  dailyRunLimit?: number;
}

export type AiAgentPlanStatus =
  | "proposed"
  | "approved"
  | "running"
  | "completed"
  | "cancelled";

export type AiAgentPlanItemStatus =
  | "pending"
  | "running"
  | "completed"
  | "skipped";

export interface AiAgentPlanItem {
  id: string;
  title: string;
  objective: string;
  tools: string[];
  risk_level: AiToolRiskLevel | string;
  estimated_cost?: string | null;
  requires_confirmation?: boolean;
  status?: AiAgentPlanItemStatus | string;
}

export interface AiAgentPlan {
  version: string;
  status: AiAgentPlanStatus | string;
  objective: string;
  risk_level: AiToolRiskLevel | string;
  requires_confirmation: boolean;
  items: AiAgentPlanItem[];
  budget?: AiAgentRunBudget;
  approval_id?: string | null;
  created_at?: string;
  metadata?: Record<string, unknown>;
}

export interface AiAgentRun {
  id: string;
  user_id: string;
  conversation_id?: string | null;
  workflow_id?: string | null;
  workflow_run_id?: string | null;
  title?: string | null;
  agent_id: string;
  capability: AiCapability | string;
  execution_mode: AiExecutionMode | string;
  trigger_source: AiAgentTriggerSource | string;
  status: AiAgentRunStatus | string;
  stream_id?: string | null;
  provider_id?: string | null;
  model?: string | null;
  workspace_id?: string | null;
  server_profile_id?: string | null;
  budget?: AiAgentRunBudget;
  input?: Record<string, unknown>;
  output?: Record<string, unknown>;
  plan?: AiAgentPlanItem[];
  summary?: string | null;
  error?: string | null;
  metadata?: Record<string, unknown>;
  started_at?: string | null;
  completed_at?: string | null;
  expires_at?: string | null;
  created_at: string;
  updated_at: string;
  steps?: AiAgentStep[];
  approvals?: AiAgentApproval[];
}

export interface AiAgentRunCreate {
  conversation_id?: string | null;
  workflow_id?: string | null;
  workflow_run_id?: string | null;
  title?: string | null;
  agent_id: string;
  capability: AiCapability | string;
  execution_mode?: AiExecutionMode | string;
  trigger_source?: AiAgentTriggerSource | string;
  status?: AiAgentRunStatus | string;
  stream_id?: string | null;
  provider_id?: string | null;
  model?: string | null;
  workspace_id?: string | null;
  server_profile_id?: string | null;
  budget?: AiAgentRunBudget;
  input?: Record<string, unknown>;
  output?: Record<string, unknown>;
  plan?: AiAgentPlanItem[];
  summary?: string | null;
  error?: string | null;
  metadata?: Record<string, unknown>;
  started_at?: string | null;
  completed_at?: string | null;
  expires_at?: string | null;
}

export interface AiAgentRunUpdate
  extends Partial<Omit<AiAgentRunCreate, "agent_id" | "capability">> {
  status?: AiAgentRunStatus | string;
}

export interface AiAgentStep {
  id: string;
  run_id: string;
  user_id: string;
  step_index: number;
  step_type: AiAgentStepType | string;
  status: AiAgentStepStatus | string;
  title?: string | null;
  summary?: string | null;
  tool_call_id?: string | null;
  input?: Record<string, unknown>;
  output?: Record<string, unknown>;
  error?: string | null;
  metadata?: Record<string, unknown>;
  started_at?: string | null;
  completed_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface AiAgentStepCreate {
  run_id: string;
  step_index?: number;
  step_type?: AiAgentStepType | string;
  status?: AiAgentStepStatus | string;
  title?: string | null;
  summary?: string | null;
  tool_call_id?: string | null;
  input?: Record<string, unknown>;
  output?: Record<string, unknown>;
  error?: string | null;
  metadata?: Record<string, unknown>;
  started_at?: string | null;
  completed_at?: string | null;
}

export interface AiAgentStepUpdate
  extends Partial<Omit<AiAgentStepCreate, "run_id" | "step_index">> {
  status?: AiAgentStepStatus | string;
}

export interface AiAgentApproval {
  id: string;
  run_id: string;
  step_id?: string | null;
  user_id: string;
  workflow_id?: string | null;
  tool_call_id?: string | null;
  tool_id?: string | null;
  status: AiAgentApprovalStatus | string;
  scope: AiAgentApprovalScope | string;
  risk_level: AiToolRiskLevel | string;
  input_summary?: string | null;
  impact_summary?: string | null;
  expires_at?: string | null;
  decided_at?: string | null;
  decision_note?: string | null;
  metadata?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface AiAgentApprovalCreate {
  run_id: string;
  step_id?: string | null;
  workflow_id?: string | null;
  tool_call_id?: string | null;
  tool_id?: string | null;
  status?: AiAgentApprovalStatus | string;
  scope?: AiAgentApprovalScope | string;
  risk_level?: AiToolRiskLevel | string;
  input_summary?: string | null;
  impact_summary?: string | null;
  expires_at?: string | null;
  metadata?: Record<string, unknown>;
}

export interface AiAgentApprovalDecision {
  status: "approved" | "rejected" | "cancelled";
  scope?: AiAgentApprovalScope | string;
  decision_note?: string | null;
  metadata?: Record<string, unknown>;
}

export interface AiAgentWorkflow {
  id: string;
  user_id: string;
  name: string;
  description?: string | null;
  enabled: boolean;
  trigger_type: AiAgentWorkflowTriggerType | string;
  trigger_config?: Record<string, unknown>;
  agent_id: string;
  capability: AiCapability | string;
  input_template?: Record<string, unknown>;
  tool_scope?: string[];
  risk_level: AiToolRiskLevel | string;
  execution_budget?: AiAgentRunBudget;
  approval_policy?: Record<string, unknown>;
  notification_policy?: Record<string, unknown>;
  status: AiAgentWorkflowStatus | string;
  last_run_at?: string | null;
  next_run_at?: string | null;
  metadata?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface AiAgentWorkflowCreate {
  name: string;
  description?: string | null;
  enabled?: boolean;
  trigger_type?: AiAgentWorkflowTriggerType | string;
  trigger_config?: Record<string, unknown>;
  agent_id: string;
  capability: AiCapability | string;
  input_template?: Record<string, unknown>;
  tool_scope?: string[];
  risk_level?: AiToolRiskLevel | string;
  execution_budget?: AiAgentRunBudget;
  approval_policy?: Record<string, unknown>;
  notification_policy?: Record<string, unknown>;
  status?: AiAgentWorkflowStatus | string;
  last_run_at?: string | null;
  next_run_at?: string | null;
  metadata?: Record<string, unknown>;
}

export interface AiAgentWorkflowUpdate extends Partial<AiAgentWorkflowCreate> {}

export interface AiAgentWorkflowRun {
  id: string;
  workflow_id: string;
  run_id?: string | null;
  agent_run?: AiAgentRun;
  user_id: string;
  status: AiAgentRunStatus | string;
  trigger_source: AiAgentTriggerSource | string;
  trigger_payload?: Record<string, unknown>;
  started_at?: string | null;
  completed_at?: string | null;
  error?: string | null;
  metadata?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface AiAgentWorkflowRunCreate {
  workflow_id: string;
  run_id?: string | null;
  status?: AiAgentRunStatus | string;
  trigger_source?: AiAgentTriggerSource | string;
  trigger_payload?: Record<string, unknown>;
  started_at?: string | null;
  completed_at?: string | null;
  error?: string | null;
  metadata?: Record<string, unknown>;
}

export interface AiMemoryEntry {
  id: string;
  user_id: string;
  workspace_id?: string | null;
  server_profile_id?: string | null;
  scope: AiMemoryScope | string;
  category: string;
  status: AiMemoryStatus | string;
  content_text: string;
  structured_value?: Record<string, unknown>;
  source_type?: string | null;
  source_id?: string | null;
  conversation_id?: string | null;
  message_id?: string | null;
  sensitivity: AiMemorySensitivity | string;
  tags?: string[];
  confirmed_at?: string | null;
  last_used_at?: string | null;
  expires_at?: string | null;
  metadata?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface AiMemoryEntryCreate {
  workspace_id?: string | null;
  server_profile_id?: string | null;
  scope?: AiMemoryScope | string;
  category: string;
  status?: AiMemoryStatus | string;
  content_text: string;
  structured_value?: Record<string, unknown>;
  source_type?: string | null;
  source_id?: string | null;
  conversation_id?: string | null;
  message_id?: string | null;
  sensitivity?: AiMemorySensitivity | string;
  tags?: string[];
  confirmed_at?: string | null;
  last_used_at?: string | null;
  expires_at?: string | null;
  metadata?: Record<string, unknown>;
}

export interface AiMemoryEntryUpdate extends Partial<AiMemoryEntryCreate> {
  status?: AiMemoryStatus | string;
}
