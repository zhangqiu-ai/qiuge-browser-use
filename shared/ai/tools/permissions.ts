import { AI_TOOL_IDS } from "./toolIds";

export const AI_TOOL_PERMISSIONS = {
  fileSearch: "file:search",
  fileRead: "file:read",
  fileWrite: "file:write",
  fileOpen: "file:open",
  imageGenerate: "ai:image:generate",
  textGenerate: "ai:text:generate",
  businessCustomerRead: "data:view",
  businessMoldRead: "data:view",
  businessDataManage: "data:manage",
  businessQuotationRead: "mold:quotation:read",
  businessTaskRead: "job_task:read",
  businessTaskCreate: "job_task:create",
  businessTaskUpdate: "job_task:update",
  businessReminderCreate: "recurring_task:create",
  businessQuotationCreate: "mold:quotation:create",
  businessQuotationUpdate: "mold:quotation:update",
  businessQuotationDelete: "mold:quotation:delete",
  businessMoldDevelopmentCreate: "mold:development:create",
  businessMoldDevelopmentUpdate: "mold:development:update",
  businessMoldModificationCreate: "mold:modification:create",
  businessMoldModificationUpdate: "mold:modification:update",
  businessSteelManage: "steel_management:manage",
  businessPlasticManage: "plastics_management:manage",
  businessPositionManage: "users:manage",
} as const;

const FILE_MUTATION_TOOL_IDS = new Set<string>([
  AI_TOOL_IDS.writeFile,
  "deleteFile",
]);

export const AI_AGENT_PERMISSION_MODES = [
  "full-access",
  "smart",
  "manual",
] as const;

export type AiAgentPermissionMode = (typeof AI_AGENT_PERMISSION_MODES)[number];

export const DEFAULT_AI_AGENT_PERMISSION_MODE: AiAgentPermissionMode = "manual";

export const normalizeAiAgentPermissionMode = (
  value: unknown,
): AiAgentPermissionMode =>
  AI_AGENT_PERMISSION_MODES.includes(value as AiAgentPermissionMode)
    ? (value as AiAgentPermissionMode)
    : DEFAULT_AI_AGENT_PERMISSION_MODE;

export const requiresAiToolApproval = (tool: {
  id: string;
  requiresConfirmation?: boolean;
  riskLevel?: string;
}) =>
  tool.requiresConfirmation === true &&
  (FILE_MUTATION_TOOL_IDS.has(tool.id) ||
    tool.riskLevel === "business-mutation");

export const requiresAiToolApprovalForMode = (
  tool: {
    id: string;
    permissions?: string[];
    requiresConfirmation?: boolean;
    riskLevel?: string;
  },
  modeValue: unknown,
) => {
  const mode = normalizeAiAgentPermissionMode(modeValue);
  if (mode === "full-access") return false;
  if (mode === "manual") {
    return (
      requiresAiToolApproval(tool) ||
      (tool.riskLevel !== "read-public" && (tool.permissions || []).length > 0)
    );
  }
  return requiresAiToolApproval(tool);
};
