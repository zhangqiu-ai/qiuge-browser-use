import type { AiToolRiskLevel } from "./agentRun";

export type AiBusinessEditOperation =
  | "create"
  | "update"
  | "status-change"
  | "append-note"
  | "link"
  | "unlink";

export type AiBusinessEditConflictPolicy = "updated-at" | "version" | "none";
export type AiBusinessEditAuditStrategy = "field-diff" | "summary-and-payload";
export type AiBusinessEditIdempotencyScope = "draft" | "draft-and-entity";
export type AiBusinessEditFieldValueType =
  | "string"
  | "integer"
  | "number"
  | "boolean"
  | "date"
  | "enum"
  | "relation"
  | "json";

export type AiBusinessEditDraftStatus =
  | "draft"
  | "waiting_confirmation"
  | "approved"
  | "applying"
  | "applied"
  | "rejected"
  | "cancelled"
  | "failed"
  | "expired"
  | "conflict";

export interface AiBusinessEditEnumValue {
  value: string | number | boolean;
  label: string;
}

export interface AiBusinessEditRelationDefinition {
  entityType: string;
  targetActionIds?: string[];
  displayField?: string;
  searchFields?: string[];
}

export interface AiBusinessEditFieldDefinition {
  path: string;
  label: string;
  valueType: AiBusinessEditFieldValueType;
  description?: string;
  requiredForCreate?: boolean;
  nullable?: boolean;
  maxLength?: number;
  minimum?: number;
  maximum?: number;
  sensitive?: boolean;
  highRisk?: boolean;
  readonly?: boolean;
  blocked?: boolean;
  enumValues?: AiBusinessEditEnumValue[];
  relation?: AiBusinessEditRelationDefinition;
}

export interface AiBusinessEditFieldPolicy {
  editableFields: string[];
  readonlyFields: string[];
  sensitiveFields: string[];
  highRiskFields: string[];
  relationFields: Record<string, AiBusinessEditRelationDefinition>;
  enumFields: Record<string, AiBusinessEditEnumValue[]>;
  defaultValues: Record<string, unknown>;
  blockedFields: string[];
}

export interface AiBusinessEditActionDefinition {
  id: string;
  entityType: string;
  operation: AiBusinessEditOperation;
  title: string;
  description: string;
  moduleKeys: string[];
  requiredPermissions: string[];
  riskLevel: Extract<AiToolRiskLevel, "write-draft" | "business-mutation">;
  draftInputSchema: Record<string, unknown>;
  applyInputSchema: Record<string, unknown>;
  canCreateDraftInBackground: boolean;
  canApplyInBackground: false;
  allowWorkflowDraft: boolean;
  requiresApproval: true;
  conflictPolicy: AiBusinessEditConflictPolicy;
  idempotencyScope: AiBusinessEditIdempotencyScope;
  auditStrategy: AiBusinessEditAuditStrategy;
  fields: AiBusinessEditFieldDefinition[];
  fieldPolicy: AiBusinessEditFieldPolicy;
}

export interface AiBusinessEditFieldChange {
  fieldPath: string;
  fieldLabel: string;
  beforeValueSummary: string | null;
  afterValueSummary: string | null;
  highRisk: boolean;
  sensitive: boolean;
  status?: string;
}

export interface AiBusinessEditValidationIssue {
  fieldPath?: string;
  code: string;
  message: string;
  severity: "error" | "warning";
}

export interface AiBusinessEditValidationResult {
  ok: boolean;
  issues: AiBusinessEditValidationIssue[];
  duplicateCandidates?: AiBusinessEntityCandidate[];
  relationCandidates?: Record<string, AiBusinessEntityCandidate[]>;
}

export interface AiBusinessEntityCandidate {
  entityType: string;
  id: string;
  displayName: string;
  summary?: Record<string, unknown>;
  confidence: number;
}

export interface AiBusinessEditDraftSummary {
  id: string;
  actionId: string;
  entityType: string;
  entityId?: string | null;
  operation: AiBusinessEditOperation;
  status: AiBusinessEditDraftStatus;
  riskLevel: AiToolRiskLevel;
  fieldDiff: AiBusinessEditFieldChange[];
  validationResult: AiBusinessEditValidationResult;
  impactSummary: string;
  createdAt: string;
  updatedAt: string;
  expiresAt?: string | null;
}
