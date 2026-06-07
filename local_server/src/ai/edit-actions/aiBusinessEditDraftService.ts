import type {
  AiBusinessEditActionDefinition,
  AiBusinessEditFieldChange,
  AiBusinessEditFieldDefinition,
  AiBusinessEditValidationIssue,
  AiBusinessEditValidationResult,
} from "../../../../shared/ai";
import { AiBusinessEditRepository } from "../repositories";
import {
  AiBusinessEditRegistry,
  type AiBusinessEditAccessContext,
  type AiBusinessEditEntityConfig,
} from "./aiBusinessEditRegistry";
import { AiBusinessEntityResolver } from "./aiBusinessEntityResolver";
import { QuotationTemplateValidationService } from "../../services/quotationTemplateValidationService";

const asRecord = (value: unknown): Record<string, any> => {
  if (typeof value === "string" && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as Record<string, any>)
        : {};
    } catch {
      return {};
    }
  }
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, any>)
    : {};
};

const asString = (value: unknown): string | undefined =>
  typeof value === "string" && value.trim() ? value.trim() : undefined;

const toIso = (value: unknown): string | null => {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  const date = new Date(String(value));
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
};

const isSameValue = (before: unknown, after: unknown) =>
  JSON.stringify(before ?? null) === JSON.stringify(after ?? null);

const summarizeValue = (
  value: unknown,
  options: { sensitive?: boolean; maxLength?: number } = {},
): string | null => {
  if (value === null || value === undefined || value === "") return null;
  if (options.sensitive) return "[sensitive]";
  const raw = value instanceof Date ? value.toISOString() : value;
  const text =
    typeof raw === "string" ? raw : JSON.stringify(raw, (_key, item) => item);
  const maxLength = options.maxLength ?? 240;
  return text.length > maxLength ? `${text.slice(0, maxLength)}...` : text;
};

const issue = (
  code: string,
  message: string,
  fieldPath?: string,
  severity: "error" | "warning" = "error",
): AiBusinessEditValidationIssue => ({
  code,
  message,
  fieldPath,
  severity,
});

const dateTime = (value: unknown): number | null => {
  const iso = toIso(value);
  if (!iso) return null;
  const time = new Date(iso).getTime();
  return Number.isFinite(time) ? time : null;
};

const assertDateOrder = (
  payload: Record<string, unknown>,
  startField: string,
  endField: string,
  label: string,
  issues: AiBusinessEditValidationIssue[],
) => {
  const start = dateTime(payload[startField]);
  const end = dateTime(payload[endField]);
  if (start !== null && end !== null && start > end) {
    issues.push(
      issue(
        "invalid_date_range",
        `${label}的结束时间不能早于开始时间`,
        endField,
      ),
    );
  }
};

const DEVELOPMENT_TRANSITIONS: Record<string, string[]> = {
  not_started: [
    "not_started",
    "in_progress",
    "blocked",
    "delayed",
    "completed",
  ],
  in_progress: ["in_progress", "blocked", "delayed", "completed"],
  delayed: ["delayed", "in_progress", "blocked", "completed"],
  blocked: ["blocked", "in_progress", "delayed", "completed"],
  completed: ["completed"],
};

const MODIFICATION_TRANSITIONS: Record<string, string[]> = {
  pending: ["pending", "approved", "cancelled", "on_hold"],
  approved: ["approved", "in_progress", "on_hold", "cancelled"],
  in_progress: ["in_progress", "completed", "on_hold", "cancelled"],
  on_hold: ["on_hold", "approved", "in_progress", "cancelled"],
  completed: ["completed"],
  cancelled: ["cancelled"],
};

const QUOTATION_BASIC_INFO_FIELDS = new Set([
  "product_name",
  "product_size",
  "product_weight",
  "machine_tonnage",
  "mold_cavity_count",
  "delivery_date",
]);

const QUOTATION_AI_SUGGESTION_FIELDS = new Set([
  "field_suggestions",
  "item_suggestions",
  "estimated_total",
  "amount_rationale",
]);

const readQuotationVirtualField = (record: any, fieldPath: string) => {
  if (!record) return null;
  const attributes = asRecord(record.attributes);
  if (QUOTATION_BASIC_INFO_FIELDS.has(fieldPath)) {
    return asRecord(attributes.basic_info)[fieldPath] ?? null;
  }
  if (QUOTATION_AI_SUGGESTION_FIELDS.has(fieldPath)) {
    return asRecord(attributes.ai_suggestion)[fieldPath] ?? null;
  }
  return record[fieldPath] ?? null;
};

const readQuotationTemplateVirtualField = (record: any, fieldPath: string) => {
  if (!record) return null;
  if (fieldPath === "scope") return asRecord(record.template_data).scope ?? null;
  if (fieldPath === "schema") return asRecord(record.template_data).schema ?? null;
  return record[fieldPath] ?? null;
};

export class AiBusinessEditDraftService {
  private registry = new AiBusinessEditRegistry();
  private resolver: AiBusinessEntityResolver;
  private drafts: AiBusinessEditRepository;

  constructor(private prisma: any) {
    this.resolver = new AiBusinessEntityResolver(prisma);
    this.drafts = new AiBusinessEditRepository(prisma);
  }

  listActions(
    context: AiBusinessEditAccessContext,
    filters: {
      entityType?: string;
      operation?: string;
      moduleKey?: string;
    } = {},
  ) {
    const data = this.registry.listActions(context, filters).map((action) => ({
      id: action.id,
      entityType: action.entityType,
      operation: action.operation,
      title: action.title,
      description: action.description,
      moduleKeys: action.moduleKeys,
      requiredPermissions: action.requiredPermissions,
      riskLevel: action.riskLevel,
      canCreateDraftInBackground: action.canCreateDraftInBackground,
      canApplyInBackground: action.canApplyInBackground,
      allowWorkflowDraft: action.allowWorkflowDraft,
      requiresApproval: action.requiresApproval,
      conflictPolicy: action.conflictPolicy,
      highRiskFields: action.fieldPolicy.highRiskFields,
      sensitiveFields: action.fieldPolicy.sensitiveFields,
    }));
    return { data, count: data.length };
  }

  getSchema(actionId: string, context: AiBusinessEditAccessContext) {
    const action = this.requireAction(actionId, context);
    return {
      action,
      fieldPolicy: action.fieldPolicy,
      draftInputSchema: action.draftInputSchema,
      applyInputSchema: action.applyInputSchema,
    };
  }

  async resolveEntity(
    input: {
      entityType: string;
      entityId?: string;
      keyword?: string;
      fields?: Record<string, unknown>;
      limit?: number;
      includeInactive?: boolean;
    },
    context?: AiBusinessEditAccessContext,
  ) {
    if (context) {
      const allowedActions = this.registry
        .getActionsForEntity(input.entityType)
        .filter((action) => this.registry.canUseAction(action, context));
      if (!allowedActions.length) {
        throw new Error(
          `Missing business edit permissions for entity: ${input.entityType}`,
        );
      }
    }
    return await this.resolver.resolve(input);
  }

  async listDrafts(
    userId: string,
    filters: {
      status?: string;
      entity_type?: string;
      run_id?: string;
      created_from?: string;
      created_to?: string;
      limit?: number;
    } = {},
  ) {
    const data = await this.drafts.listByUser(userId, filters);
    return { data, count: data.length };
  }

  async getDraft(userId: string, draftId: string) {
    return await this.drafts.getByUser(userId, draftId);
  }

  async prepareDraft(
    userId: string,
    input: Record<string, unknown>,
    context: AiBusinessEditAccessContext,
    metadata: Record<string, unknown> = {},
  ) {
    const actionId = String(input.actionId || "");
    const action = this.requireAction(actionId, context);
    const idempotencyKey = asString(input.idempotencyKey);
    const existing = await this.drafts.findByIdempotencyKey(
      userId,
      idempotencyKey,
    );
    if (existing) return existing;

    const fields = asRecord(input.fields);
    const state = await this.buildDraftState(action, fields, {
      entityId: asString(input.entityId) || null,
      userGoal: asString(input.userGoal) || null,
    });
    const draftMetadata = asRecord(input.metadata);

    const now = Date.now();
    const draft = await this.drafts.createDraft(userId, {
      idempotency_key: idempotencyKey || null,
      workspace_id:
        typeof metadata.workspaceId === "string" ? metadata.workspaceId : null,
      server_profile_id:
        typeof metadata.serverProfileId === "string"
          ? metadata.serverProfileId
          : null,
      run_id: typeof metadata.runId === "string" ? metadata.runId : null,
      step_id: typeof metadata.stepId === "string" ? metadata.stepId : null,
      tool_call_id:
        typeof metadata.toolCallId === "string" ? metadata.toolCallId : null,
      action_id: action.id,
      entity_type: action.entityType,
      entity_id: state.entityId,
      operation: action.operation,
      status: "draft",
      risk_level: action.riskLevel,
      required_permissions: action.requiredPermissions,
      input: {
        actionId: action.id,
        entityId: state.entityId,
        fields,
        userGoal: asString(input.userGoal) || null,
      },
      normalized_payload: state.normalizedPayload,
      field_diff: state.fieldDiff,
      validation_result: state.validationResult,
      base_snapshot: state.baseSnapshot,
      base_updated_at: state.baseUpdatedAt,
      base_version: state.baseVersion,
      metadata: {
        ...draftMetadata,
        ...metadata,
        impactSummary: state.impactSummary,
        highRiskFields: state.highRiskFields,
        resolvedRelations: {
          ...asRecord(draftMetadata.resolvedRelations),
          ...state.resolvedRelations,
        },
      },
      expires_at: new Date(now + 7 * 24 * 60 * 60 * 1000).toISOString(),
    });
    await this.drafts.replaceChanges(draft.id, this.toChangeRows(draft));
    return await this.drafts.getByUser(userId, draft.id);
  }

  async previewDraft(
    userId: string,
    draftId: string,
    context: AiBusinessEditAccessContext,
  ) {
    const draft = await this.drafts.getByUser(userId, draftId);
    const action = this.requireAction(draft.action_id, context);
    const input = asRecord(draft.input);
    const state = await this.buildDraftState(action, asRecord(input.fields), {
      entityId: draft.entity_id || asString(input.entityId) || null,
      userGoal: asString(input.userGoal) || null,
    });
    const draftMetadata = asRecord(draft.metadata);
    const updated = await this.drafts.updateDraftByUser(userId, draftId, {
      entity_id: state.entityId,
      normalized_payload: state.normalizedPayload,
      field_diff: state.fieldDiff,
      validation_result: state.validationResult,
      base_snapshot: state.baseSnapshot,
      base_updated_at: state.baseUpdatedAt,
      base_version: state.baseVersion,
      error: null,
      metadata: {
        ...draftMetadata,
        impactSummary: state.impactSummary,
        highRiskFields: state.highRiskFields,
        previewedAt: new Date().toISOString(),
        resolvedRelations: {
          ...asRecord(draftMetadata.resolvedRelations),
          ...state.resolvedRelations,
        },
      },
    });
    await this.drafts.replaceChanges(updated.id, this.toChangeRows(updated));
    return await this.drafts.getByUser(userId, updated.id);
  }

  async updateDraft(
    userId: string,
    draftId: string,
    input: Record<string, unknown>,
    context: AiBusinessEditAccessContext,
  ) {
    const draft = await this.drafts.getByUser(userId, draftId);
    this.requireAction(draft.action_id, context);
    const nextStatus = asString(input.status);
    if (nextStatus === "rejected" || nextStatus === "cancelled") {
      return await this.drafts.updateDraftByUser(userId, draftId, {
        status: nextStatus,
        approval_id: null,
        error: null,
        metadata: {
          ...asRecord(draft.metadata),
          userDecisionAt: new Date().toISOString(),
        },
      });
    }

    if (input.fields !== undefined) {
      if (draft.status === "applied" || draft.status === "applying") {
        throw new Error("business edit draft cannot be modified after apply");
      }
      const previousInput = asRecord(draft.input);
      const mergedFields = {
        ...asRecord(previousInput.fields),
        ...asRecord(input.fields),
      };
      await this.drafts.updateDraftByUser(userId, draftId, {
        input: {
          ...previousInput,
          fields: mergedFields,
          userGoal: asString(input.userGoal) || previousInput.userGoal || null,
        },
        approval_id: null,
        status: "draft",
        metadata: {
          ...asRecord(draft.metadata),
          modifiedAt: new Date().toISOString(),
          approvalInvalidated: true,
        },
      });
      return await this.previewDraft(userId, draftId, context);
    }

    return draft;
  }

  private requireAction(
    actionId: string,
    context: AiBusinessEditAccessContext,
  ) {
    const action = this.registry.getAction(actionId);
    if (!action)
      throw new Error(`unsupported business edit action: ${actionId}`);
    this.registry.assertCanUseAction(action, context);
    return action;
  }

  private async buildDraftState(
    action: AiBusinessEditActionDefinition,
    rawFields: Record<string, unknown>,
    options: {
      entityId?: string | null;
      userGoal?: string | null;
    },
  ): Promise<{
    entityId: string | null;
    normalizedPayload: Record<string, unknown>;
    fieldDiff: AiBusinessEditFieldChange[];
    validationResult: AiBusinessEditValidationResult;
    baseSnapshot: Record<string, unknown>;
    baseUpdatedAt: string | null;
    baseVersion: string | null;
    impactSummary: string;
    highRiskFields: string[];
    resolvedRelations: Record<string, unknown>;
  }> {
    const config = this.registry.getEntityConfig(action.entityType);
    if (!config) {
      throw new Error(`unsupported business entity: ${action.entityType}`);
    }

    const issues: AiBusinessEditValidationIssue[] = [];
    const relationCandidates: Record<string, any[]> = {};
    const resolvedRelations: Record<string, unknown> = {};
    const editable = new Set(action.fieldPolicy.editableFields);
    const blocked = new Set(action.fieldPolicy.blockedFields);
    const fieldMap = new Map(action.fields.map((field) => [field.path, field]));
    const normalizedPayload: Record<string, unknown> =
      action.operation === "create"
        ? { ...action.fieldPolicy.defaultValues }
        : {};

    let baseRecord: any = null;
    if (action.operation !== "create") {
      if (!options.entityId) {
        issues.push(issue("missing_entity", "编辑动作必须提供目标记录 ID"));
      } else {
        baseRecord = await this.resolver.findById(
          action.entityType,
          options.entityId,
        );
        if (!baseRecord) {
          issues.push(
            issue("entity_not_found", "目标记录不存在或已不可访问", "entityId"),
          );
        }
      }
    }

    for (const [key, value] of Object.entries(rawFields)) {
      if (blocked.has(key)) {
        issues.push(
          issue("blocked_field", `字段 ${key} 不允许由 Agent 编辑`, key),
        );
        continue;
      }
      if (!editable.has(key)) {
        issues.push(
          issue("unknown_field", `字段 ${key} 不在编辑白名单内`, key),
        );
        continue;
      }
      const field = fieldMap.get(key);
      if (!field) continue;
      const normalized = await this.normalizeField(field, value, issues);
      if (field.valueType === "relation" && normalized !== null) {
        const target = await this.resolver.findCandidateById(
          field.relation!.entityType,
          String(normalized),
        );
        if (!target) {
          const resolved = await this.resolver.resolve({
            entityType: field.relation!.entityType,
            keyword: String(value),
            limit: 5,
          });
          relationCandidates[key] = resolved.candidates || [];
          issues.push(
            issue(
              "relation_not_found",
              `关联字段 ${field.label} 未解析到有效记录`,
              key,
            ),
          );
        } else {
          resolvedRelations[key] = target;
        }
      }
      normalizedPayload[key] = normalized;
    }

    if (action.operation === "create") {
      for (const field of action.fields) {
        if (
          field.requiredForCreate &&
          normalizedPayload[field.path] === undefined
        ) {
          issues.push(
            issue(
              "missing_required_field",
              `新建${action.title}缺少必填字段：${field.label}`,
              field.path,
            ),
          );
        }
      }
    }
    if (action.operation === "append-note" && !normalizedPayload.notes) {
      issues.push(issue("missing_note", "追加备注必须提供备注内容", "notes"));
    }
    this.addBusinessValidationIssues(
      action,
      normalizedPayload,
      baseRecord,
      issues,
    );

    const duplicateCandidates =
      action.operation === "create"
        ? await this.resolver.findDuplicates(
            action.entityType,
            normalizedPayload,
          )
        : [];
    if (duplicateCandidates.length) {
      issues.push(
        issue(
          "possible_duplicate",
          "检测到疑似重复记录，应用前需要用户确认。",
          undefined,
          "warning",
        ),
      );
    }

    const fieldDiff = await this.buildFieldDiff(
      action,
      baseRecord,
      normalizedPayload,
    );
    const highRiskFields = fieldDiff
      .filter((change) => change.highRisk)
      .map((change) => change.fieldPath);

    const validationResult: AiBusinessEditValidationResult = {
      ok: !issues.some((item) => item.severity === "error"),
      issues,
      duplicateCandidates,
      relationCandidates,
    };

    return {
      entityId: options.entityId || null,
      normalizedPayload,
      fieldDiff,
      validationResult,
      baseSnapshot: this.sanitizeSnapshot(action, baseRecord),
      baseUpdatedAt: toIso(baseRecord?.updated_at),
      baseVersion: this.baseVersion(config, baseRecord),
      impactSummary: this.impactSummary(action, fieldDiff, highRiskFields),
      highRiskFields,
      resolvedRelations,
    };
  }

  private addBusinessValidationIssues(
    action: AiBusinessEditActionDefinition,
    payload: Record<string, unknown>,
    baseRecord: any,
    issues: AiBusinessEditValidationIssue[],
  ) {
    if (action.entityType === "quotation") {
      if (
        payload.total !== undefined &&
        (!Number.isFinite(Number(payload.total)) || Number(payload.total) < 0)
      ) {
        issues.push(issue("invalid_total", "报价总额必须大于等于 0", "total"));
      }
      return;
    }

    if (action.entityType === "quotationTemplate") {
      if (action.operation !== "create" && baseRecord?.is_system) {
        issues.push(
          issue(
            "system_template_readonly",
            "系统报价模板不允许直接编辑，请先复制模板。",
            "entityId",
          ),
        );
      }
      const schema = payload.schema ?? baseRecord?.template_data?.schema;
      if (schema !== undefined) {
        const validation = new QuotationTemplateValidationService().validateSchema(
          schema as any,
        );
        for (const message of validation.errors) {
          issues.push(issue("invalid_quotation_template_schema", message, "schema"));
        }
        for (const message of validation.warnings) {
          issues.push(
            issue(
              "quotation_template_schema_warning",
              message,
              "schema",
              "warning",
            ),
          );
        }
      }
      return;
    }

    if (action.entityType === "productAssembly") {
      const parent =
        payload.parent_product_id ?? baseRecord?.parent_product_id ?? null;
      const child =
        payload.child_product_id ?? baseRecord?.child_product_id ?? null;
      if (parent && child && parent === child) {
        issues.push(
          issue(
            "invalid_product_assembly",
            "父产品和子产品不能是同一个产品",
            "child_product_id",
          ),
        );
      }
      return;
    }

    if (action.entityType === "moldDevelopment") {
      assertDateOrder(
        payload,
        "planned_start_date",
        "planned_end_date",
        "计划时间",
        issues,
      );
      assertDateOrder(
        payload,
        "actual_start_date",
        "actual_end_date",
        "实际时间",
        issues,
      );
      const nextStatus = String(
        payload.status ?? baseRecord?.status ?? "not_started",
      );
      const previousStatus = String(baseRecord?.status ?? nextStatus);
      const nextProgress = Number(
        payload.progress ?? baseRecord?.progress ?? 0,
      );
      if (
        action.operation !== "create" &&
        nextStatus !== previousStatus &&
        !DEVELOPMENT_TRANSITIONS[previousStatus]?.includes(nextStatus)
      ) {
        issues.push(
          issue("invalid_status_transition", "不允许的开发状态流转", "status"),
        );
      }
      if (nextStatus === "completed" && nextProgress < 100) {
        issues.push(
          issue(
            "invalid_progress",
            "开发状态为已完成时，进度必须为 100%",
            "progress",
          ),
        );
      }
      if (nextStatus !== "completed" && nextProgress === 100) {
        issues.push(
          issue(
            "invalid_progress",
            "进度为 100% 时，请同步将状态改为已完成",
            "status",
          ),
        );
      }
      return;
    }

    if (action.entityType === "moldModification") {
      assertDateOrder(
        payload,
        "planned_start_date",
        "planned_end_date",
        "计划时间",
        issues,
      );
      assertDateOrder(
        payload,
        "actual_start_date",
        "actual_end_date",
        "实际时间",
        issues,
      );
      const nextStatus = String(
        payload.status ?? baseRecord?.status ?? "pending",
      );
      const previousStatus = String(baseRecord?.status ?? nextStatus);
      if (
        action.operation !== "create" &&
        nextStatus !== previousStatus &&
        !MODIFICATION_TRANSITIONS[previousStatus]?.includes(nextStatus)
      ) {
        issues.push(
          issue("invalid_status_transition", "不允许的修模状态流转", "status"),
        );
      }
      return;
    }

    if (action.entityType === "position" && payload.user_id !== undefined) {
      issues.push(
        issue("blocked_field", "职务草稿不允许修改成员关系", "user_id"),
      );
    }
  }

  private async normalizeField(
    field: AiBusinessEditFieldDefinition,
    value: unknown,
    issues: AiBusinessEditValidationIssue[],
  ): Promise<unknown> {
    if (value === null || value === undefined || value === "") {
      if (field.nullable || !field.requiredForCreate) return null;
      issues.push(
        issue("empty_required_field", `${field.label}不能为空`, field.path),
      );
      return null;
    }

    if (field.valueType === "integer") {
      const numberValue = Number(value);
      if (!Number.isInteger(numberValue)) {
        issues.push(
          issue("invalid_integer", `${field.label}必须是整数`, field.path),
        );
        return value;
      }
      if (field.minimum !== undefined && numberValue < field.minimum) {
        issues.push(
          issue("below_minimum", `${field.label}低于最小值`, field.path),
        );
      }
      if (field.maximum !== undefined && numberValue > field.maximum) {
        issues.push(
          issue("above_maximum", `${field.label}超过最大值`, field.path),
        );
      }
      return numberValue;
    }

    if (field.valueType === "number") {
      const numberValue = Number(value);
      if (!Number.isFinite(numberValue)) {
        issues.push(
          issue("invalid_number", `${field.label}必须是数字`, field.path),
        );
        return value;
      }
      if (field.minimum !== undefined && numberValue < field.minimum) {
        issues.push(
          issue("below_minimum", `${field.label}低于最小值`, field.path),
        );
      }
      if (field.maximum !== undefined && numberValue > field.maximum) {
        issues.push(
          issue("above_maximum", `${field.label}超过最大值`, field.path),
        );
      }
      return numberValue;
    }

    if (field.valueType === "boolean") {
      if (typeof value === "boolean") return value;
      issues.push(
        issue("invalid_boolean", `${field.label}必须是布尔值`, field.path),
      );
      return value;
    }

    if (field.valueType === "date") {
      const iso = toIso(value);
      if (!iso) {
        issues.push(
          issue("invalid_date", `${field.label}必须是有效日期`, field.path),
        );
        return value;
      }
      return iso;
    }

    if (field.valueType === "enum") {
      const allowed = new Set(
        field.enumValues?.map((item) => item.value) || [],
      );
      if (!allowed.has(value as any)) {
        issues.push(
          issue("invalid_enum", `${field.label}不是允许的枚举值`, field.path),
        );
      }
      return value;
    }

    if (field.valueType === "json") {
      if (typeof value === "object") return value;
      issues.push(
        issue("invalid_json", `${field.label}必须是结构化对象`, field.path),
      );
      return value;
    }

    if (field.valueType === "relation") {
      if (typeof value === "string" && value.trim()) return value.trim();
      issues.push(
        issue("invalid_relation", `${field.label}必须是记录 ID`, field.path),
      );
      return value;
    }

    const text = String(value).trim();
    if (field.maxLength && text.length > field.maxLength) {
      issues.push(
        issue("max_length", `${field.label}超过长度限制`, field.path),
      );
    }
    return text;
  }

  private async buildFieldDiff(
    action: AiBusinessEditActionDefinition,
    baseRecord: any,
    normalizedPayload: Record<string, unknown>,
  ): Promise<AiBusinessEditFieldChange[]> {
    const fieldMap = new Map(action.fields.map((field) => [field.path, field]));
    const diff: AiBusinessEditFieldChange[] = [];
    for (const [fieldPath, after] of Object.entries(normalizedPayload)) {
      const field = fieldMap.get(fieldPath);
      if (!field || field.blocked || field.readonly) continue;
      const before =
        action.operation === "create"
          ? null
          : action.entityType === "quotation"
            ? readQuotationVirtualField(baseRecord, fieldPath)
            : action.entityType === "quotationTemplate"
              ? readQuotationTemplateVirtualField(baseRecord, fieldPath)
            : baseRecord?.[fieldPath];
      if (action.operation !== "create" && isSameValue(before, after)) continue;
      diff.push({
        fieldPath,
        fieldLabel: field.label,
        beforeValueSummary: await this.summarizeFieldDiffValue(field, before),
        afterValueSummary: await this.summarizeFieldDiffValue(field, after),
        highRisk: Boolean(field.highRisk),
        sensitive: Boolean(field.sensitive),
        status: "pending",
      });
    }
    return diff;
  }

  private async summarizeFieldDiffValue(
    field: AiBusinessEditFieldDefinition,
    value: unknown,
  ) {
    if (
      field.valueType === "relation" &&
      typeof value === "string" &&
      value.trim() &&
      field.relation?.entityType
    ) {
      const candidate = await this.resolver.findCandidateById(
        field.relation.entityType,
        value.trim(),
      );
      if (candidate?.displayName) {
        return candidate.displayName;
      }
    }
    return summarizeValue(value, {
      sensitive: field.sensitive,
    });
  }

  private sanitizeSnapshot(
    action: AiBusinessEditActionDefinition,
    record: Record<string, any> | null,
  ) {
    if (!record) return {};
    const sensitive = new Set(action.fieldPolicy.sensitiveFields);
    const blocked = new Set(action.fieldPolicy.blockedFields);
    const snapshot: Record<string, unknown> = {
      id: record.id,
      updated_at: toIso(record.updated_at),
      current_version: record.current_version ?? null,
      revision: record.revision ?? null,
    };
    for (const field of action.fields) {
      if (blocked.has(field.path)) continue;
      snapshot[field.path] = sensitive.has(field.path)
        ? "[sensitive]"
        : action.entityType === "quotation"
          ? readQuotationVirtualField(record, field.path)
          : action.entityType === "quotationTemplate"
            ? readQuotationTemplateVirtualField(record, field.path)
          : (record[field.path] ?? null);
    }
    return snapshot;
  }

  private baseVersion(config: AiBusinessEditEntityConfig, record: any) {
    if (!record) return null;
    if (config.revisionField && record[config.revisionField] !== undefined) {
      return String(record[config.revisionField]);
    }
    if (config.versionField && record[config.versionField] !== undefined) {
      return String(record[config.versionField]);
    }
    return null;
  }

  private impactSummary(
    action: AiBusinessEditActionDefinition,
    diff: AiBusinessEditFieldChange[],
    highRiskFields: string[],
  ) {
    const changeCount = diff.length;
    const riskText = highRiskFields.length
      ? `，其中 ${highRiskFields.length} 个高风险字段需要确认`
      : "";
    return `${action.title}草稿包含 ${changeCount} 项字段变更${riskText}。确认前不会写入正式业务表。`;
  }

  private toChangeRows(draft: any) {
    const changes = Array.isArray(draft.field_diff) ? draft.field_diff : [];
    return changes.map((change: AiBusinessEditFieldChange) => ({
      entity_type: draft.entity_type,
      entity_id: draft.entity_id,
      operation: draft.operation,
      field_path: change.fieldPath,
      field_label: change.fieldLabel,
      before_value_summary: change.beforeValueSummary,
      after_value_summary: change.afterValueSummary,
      status: change.status || "pending",
      metadata: {
        highRisk: change.highRisk,
        sensitive: change.sensitive,
      },
    }));
  }
}
