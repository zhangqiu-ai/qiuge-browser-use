export const AI_MANAGED_CLOUD_DISABLED = "AI_MANAGED_CLOUD_DISABLED";
export const AI_TOOL_EXECUTION_DISABLED = "AI_TOOL_EXECUTION_DISABLED";
export const AI_SKILL_EXECUTION_DISABLED = "AI_SKILL_EXECUTION_DISABLED";
export const AI_MCP_EXECUTION_DISABLED = "AI_MCP_EXECUTION_DISABLED";

export type AiErrorCode =
  | typeof AI_MANAGED_CLOUD_DISABLED
  | typeof AI_TOOL_EXECUTION_DISABLED
  | typeof AI_SKILL_EXECUTION_DISABLED
  | typeof AI_MCP_EXECUTION_DISABLED
  | "AI_PROVIDER_ERROR"
  | "AI_PERMISSION_DENIED"
  | "AI_VALIDATION_ERROR";

export class AiRuntimeError extends Error {
  code: AiErrorCode;

  constructor(code: AiErrorCode, message: string) {
    super(message);
    this.name = "AiRuntimeError";
    this.code = code;
  }
}
