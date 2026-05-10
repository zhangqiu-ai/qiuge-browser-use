export type AiToolExecutionScope = "local" | "cloud" | "local-or-cloud" | "mcp";

export interface AiToolDefinition {
  id: string;
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  outputSchema?: Record<string, unknown>;
  executionScope: AiToolExecutionScope;
  permissions: string[];
  requiresConfirmation?: boolean;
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
  output?: unknown;
  error?: string;
}
