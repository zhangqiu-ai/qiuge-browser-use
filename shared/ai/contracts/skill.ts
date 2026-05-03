import type { AiToolExecutionScope } from "./tool";

export interface AiSkillDefinition {
  id: string;
  name: string;
  description: string;
  defaultAgentId: string;
  allowedToolIds: string[];
  inputSchema: Record<string, unknown>;
  executionScope: AiToolExecutionScope;
}
