export type AiStreamEventType =
  | "started"
  | "run_started"
  | "step_started"
  | "model_delta"
  | "text_delta"
  | "image_delta"
  | "image_final"
  | "plan_proposed"
  | "plan_waiting_confirmation"
  | "tool_call"
  | "tool_call_requested"
  | "tool_call_waiting_confirmation"
  | "tool_call_approved"
  | "tool_call_rejected"
  | "tool_call_result"
  | "tool_result"
  | "business_edit_draft_created"
  | "business_edit_preview_ready"
  | "business_edit_waiting_confirmation"
  | "business_edit_apply_started"
  | "business_edit_applied"
  | "business_edit_failed"
  | "business_edit_conflict"
  | "step_completed"
  | "run_completed"
  | "run_failed"
  | "run_cancelled"
  | "run_paused"
  | "run_interrupted"
  | "done"
  | "error"
  | "cancelled";

export interface AiStreamEvent {
  type: AiStreamEventType;
  delta?: string;
  imageBase64?: string;
  mimeType?: string;
  revisedPrompt?: string;
  runId?: string;
  stepId?: string;
  stepIndex?: number;
  stepType?: string;
  status?: string;
  summary?: string;
  toolCallId?: string;
  toolId?: string;
  riskLevel?: string;
  result?: unknown;
  message?: string;
  metadata?: Record<string, unknown>;
}

export interface AiStreamEventEnvelope {
  streamId: string;
  event: AiStreamEvent;
}
