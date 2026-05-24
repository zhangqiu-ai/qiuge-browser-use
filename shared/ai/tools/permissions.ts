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

export const requiresAiToolApproval = (tool: {
  id: string;
  requiresConfirmation?: boolean;
  riskLevel?: string;
}) =>
  tool.requiresConfirmation === true &&
  (FILE_MUTATION_TOOL_IDS.has(tool.id) ||
    tool.riskLevel === "business-mutation");
