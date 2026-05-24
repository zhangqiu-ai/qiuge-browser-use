import type { AiAgentApprovalScope, AiToolRiskLevel } from "./agentRun";

export type AiToolExecutionScope = "local" | "cloud" | "local-or-cloud" | "mcp";

export interface AiToolDefinition {
  id: string;
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  outputSchema?: Record<string, unknown>;
  executionScope: AiToolExecutionScope;
  permissions: string[];
  moduleKeys?: string[];
  requiresConfirmation?: boolean;
  riskLevel?: AiToolRiskLevel;
  canRunInBackground?: boolean;
  allowedApprovalScopes?: AiAgentApprovalScope[];
  auditStrategy?: "summary-only" | "input-output-summary";
}

export interface AiToolCallRequest {
  toolId: string;
  input: Record<string, unknown>;
  executionMode?: "byok-local" | "managed-direct-unsafe" | "managed-cloud";
  metadata?: Record<string, unknown>;
}

export interface AiToolCallResult {
  toolId: string;
  success: boolean;
  status?: "completed" | "waiting_confirmation" | "failed" | "rejected";
  requiresConfirmation?: boolean;
  output?: unknown;
  error?: string;
}
