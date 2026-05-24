import type { AiToolDefinition } from "../../contracts";
import {
  applyBusinessEditDraftInputSchema,
  getBusinessEditSchemaInputSchema,
  listBusinessEditActionsInputSchema,
  prepareBusinessEditDraftInputSchema,
  previewBusinessEditDraftInputSchema,
  resolveBusinessEntityInputSchema,
} from "../schemas";
import { AI_TOOL_IDS } from "../toolIds";

export const businessEditToolDefinitions: AiToolDefinition[] = [
  {
    id: AI_TOOL_IDS.listBusinessEditActions,
    name: "List business edit actions",
    description:
      "List the business edit actions available to the current user. The action registry controls entity, field, permission, and module boundaries.",
    inputSchema: listBusinessEditActionsInputSchema,
    executionScope: "cloud",
    permissions: [],
    riskLevel: "read-sensitive",
    canRunInBackground: true,
    allowedApprovalScopes: ["once", "run", "workflow"],
    auditStrategy: "summary-only",
  },
  {
    id: AI_TOOL_IDS.getBusinessEditSchema,
    name: "Get business edit schema",
    description:
      "Return the field whitelist, validation schema, enum values, relation rules, and risk policy for a business edit action.",
    inputSchema: getBusinessEditSchemaInputSchema,
    executionScope: "cloud",
    permissions: [],
    riskLevel: "read-sensitive",
    canRunInBackground: true,
    allowedApprovalScopes: ["once", "run", "workflow"],
    auditStrategy: "summary-only",
  },
  {
    id: AI_TOOL_IDS.resolveBusinessEntity,
    name: "Resolve business entity",
    description:
      "Resolve business records by id, number, name, status, or field hints before preparing an editable draft.",
    inputSchema: resolveBusinessEntityInputSchema,
    executionScope: "cloud",
    permissions: [],
    riskLevel: "read-sensitive",
    canRunInBackground: true,
    allowedApprovalScopes: ["once", "run", "workflow"],
    auditStrategy: "input-output-summary",
  },
  {
    id: AI_TOOL_IDS.prepareBusinessEditDraft,
    name: "Prepare business edit draft",
    description:
      "Create a persistent business edit draft after validating the action registry and field-level whitelist. It does not write formal business tables.",
    inputSchema: prepareBusinessEditDraftInputSchema,
    executionScope: "cloud",
    permissions: [],
    riskLevel: "write-draft",
    canRunInBackground: true,
    allowedApprovalScopes: ["once", "run", "workflow"],
    auditStrategy: "input-output-summary",
  },
  {
    id: AI_TOOL_IDS.previewBusinessEditDraft,
    name: "Preview business edit draft",
    description:
      "Re-read the current record and return field diffs, validation issues, conflict status, and risk summary for a business edit draft.",
    inputSchema: previewBusinessEditDraftInputSchema,
    executionScope: "cloud",
    permissions: [],
    riskLevel: "write-draft",
    canRunInBackground: true,
    allowedApprovalScopes: ["once", "run", "workflow"],
    auditStrategy: "input-output-summary",
  },
  {
    id: AI_TOOL_IDS.applyBusinessEditDraft,
    name: "Apply business edit draft",
    description:
      "Apply an approved business edit draft to formal business tables after re-validating permissions, conflicts, idempotency, and action policy.",
    inputSchema: applyBusinessEditDraftInputSchema,
    executionScope: "cloud",
    permissions: [],
    requiresConfirmation: true,
    riskLevel: "business-mutation",
    canRunInBackground: false,
    allowedApprovalScopes: ["once", "run"],
    auditStrategy: "input-output-summary",
  },
];
