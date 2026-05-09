import type { AiExecutionMode } from "./execution";

export type AiUsageStatus =
  | "reserved"
  | "started"
  | "completed"
  | "failed"
  | "cancelled";

export interface AiUsageRecord {
  id: string;
  userId: string;
  executionMode: AiExecutionMode;
  providerId?: string | null;
  model?: string | null;
  capability: string;
  inputTokens?: number | null;
  outputTokens?: number | null;
  costMicros?: number | null;
  status?: AiUsageStatus;
  error?: string | null;
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt?: string | null;
}

export interface AiUsageCreate {
  execution_mode?: AiExecutionMode;
  capability: string;
  provider_id?: string | null;
  model?: string | null;
  status?: AiUsageStatus;
  metadata?: Record<string, unknown>;
}

export interface AiUsageUpdate {
  status: Exclude<AiUsageStatus, "reserved" | "started"> | AiUsageStatus;
  input_tokens?: number | null;
  output_tokens?: number | null;
  cost_micros?: number | null;
  error?: string | null;
  metadata?: Record<string, unknown>;
}
