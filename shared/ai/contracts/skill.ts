import type { AiToolExecutionScope } from "./tool";

export interface AiSkillDefinition {
  id: string;
  name: string;
  description: string;
  defaultAgentId: string;
  allowedToolIds: string[];
  inputSchema: Record<string, unknown>;
  executionScope: AiToolExecutionScope;
  allowedScopes?: string[];
  allowBackgroundRun?: boolean;
  allowWorkflowTrigger?: boolean;
  auditStrategy?: "summary-only" | "step-and-tool-summary";
}
