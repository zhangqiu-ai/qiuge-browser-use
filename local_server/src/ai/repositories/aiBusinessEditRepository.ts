import {
  normalizeJsonFields,
  normalizeJsonRecords,
  toDate,
} from "./jsonRecordHelpers";

const DRAFT_JSON_FIELDS = [
  "required_permissions",
  "input",
  "normalized_payload",
  "field_diff",
  "validation_result",
  "base_snapshot",
  "apply_result",
  "metadata",
];
const CHANGE_JSON_FIELDS = ["metadata"];
const APPLY_LOG_JSON_FIELDS = ["metadata"];

const normalizeDraft = (record: any) => {
  const draft = normalizeJsonFields(record, DRAFT_JSON_FIELDS);
  if (draft?.changes) {
    draft.changes = normalizeJsonRecords(draft.changes, CHANGE_JSON_FIELDS);
  }
  if (draft?.apply_logs) {
    draft.apply_logs = normalizeJsonRecords(
      draft.apply_logs,
      APPLY_LOG_JSON_FIELDS,
    );
  }
  return draft;
};

const normalizeApplyLog = (record: any) =>
  normalizeJsonFields(record, APPLY_LOG_JSON_FIELDS);

const parseFilterDate = (value: unknown): Date | undefined => {
  const date = toDate(value);
  if (!(date instanceof Date) || !Number.isFinite(date.getTime())) {
    return undefined;
  }
  return date;
};

const buildDraftData = (userId: string, input: Record<string, any>) => ({
  idempotency_key: input.idempotency_key ?? null,
  user_id: userId,
  workspace_id: input.workspace_id ?? null,
  server_profile_id: input.server_profile_id ?? null,
  run_id: input.run_id ?? null,
  step_id: input.step_id ?? null,
  tool_call_id: input.tool_call_id ?? null,
  approval_id: input.approval_id ?? null,
  action_id: input.action_id,
  entity_type: input.entity_type,
  entity_id: input.entity_id ?? null,
  operation: input.operation,
  status: input.status || "draft",
  risk_level: input.risk_level || "write-draft",
  required_permissions: input.required_permissions || [],
  input: input.input || {},
  normalized_payload: input.normalized_payload || {},
  field_diff: input.field_diff || [],
  validation_result: input.validation_result || { ok: true, issues: [] },
  base_snapshot: input.base_snapshot || {},
  base_updated_at: toDate(input.base_updated_at),
  base_version: input.base_version ?? null,
  apply_result: input.apply_result || {},
  error: input.error ?? null,
  locked_at: toDate(input.locked_at),
  locked_by: input.locked_by ?? null,
  metadata: input.metadata || {},
  applied_at: toDate(input.applied_at),
  expires_at: toDate(input.expires_at),
});

const buildDraftUpdateData = (input: Record<string, any>) => {
  const data: Record<string, any> = {};
  for (const key of [
    "approval_id",
    "entity_id",
    "status",
    "risk_level",
    "required_permissions",
    "input",
    "normalized_payload",
    "field_diff",
    "validation_result",
    "base_snapshot",
    "base_version",
    "apply_result",
    "error",
    "locked_by",
    "metadata",
  ]) {
    if (input[key] !== undefined) data[key] = input[key];
  }
  for (const key of [
    "base_updated_at",
    "locked_at",
    "applied_at",
    "expires_at",
  ]) {
    if (input[key] !== undefined) data[key] = toDate(input[key]);
  }
  return data;
};

export class AiBusinessEditRepository {
  constructor(private prisma: any) {}

  async listByUser(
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
    const limit = Math.min(Math.max(Number(filters.limit || 50), 1), 200);
    const createdFrom = parseFilterDate(filters.created_from);
    const createdTo = parseFilterDate(filters.created_to);
    const records = await this.prisma.ai_business_edit_draft.findMany({
      where: {
        user_id: userId,
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.entity_type ? { entity_type: filters.entity_type } : {}),
        ...(filters.run_id ? { run_id: filters.run_id } : {}),
        ...(createdFrom || createdTo
          ? {
              created_at: {
                ...(createdFrom ? { gte: createdFrom } : {}),
                ...(createdTo ? { lte: createdTo } : {}),
              },
            }
          : {}),
      },
      orderBy: { created_at: "desc" },
      take: limit,
      include: { changes: { orderBy: { created_at: "asc" } } },
    });
    return records.map(normalizeDraft);
  }

  async getByUser(userId: string, draftId: string) {
    const record = await this.prisma.ai_business_edit_draft.findFirst({
      where: { id: draftId, user_id: userId },
      include: {
        changes: { orderBy: { created_at: "asc" } },
        apply_logs: { orderBy: { created_at: "desc" } },
      },
    });
    if (!record) throw new Error("business edit draft not found");
    return normalizeDraft(record);
  }

  async findByIdempotencyKey(userId: string, idempotencyKey?: string | null) {
    if (!idempotencyKey) return null;
    const record = await this.prisma.ai_business_edit_draft.findFirst({
      where: { user_id: userId, idempotency_key: idempotencyKey },
      include: {
        changes: { orderBy: { created_at: "asc" } },
        apply_logs: { orderBy: { created_at: "desc" } },
      },
    });
    return normalizeDraft(record);
  }

  async createDraft(userId: string, input: Record<string, any>) {
    const record = await this.prisma.ai_business_edit_draft.create({
      data: buildDraftData(userId, input),
    });
    return normalizeDraft(record);
  }

  async updateDraftByUser(
    userId: string,
    draftId: string,
    input: Record<string, any>,
  ) {
    const result = await this.prisma.ai_business_edit_draft.updateMany({
      where: { id: draftId, user_id: userId },
      data: buildDraftUpdateData(input),
    });
    if (!result.count) throw new Error("business edit draft not found");
    return await this.getByUser(userId, draftId);
  }

  async replaceChanges(draftId: string, changes: Record<string, any>[]) {
    await this.prisma.$transaction(async (tx: any) => {
      await tx.ai_business_edit_change.deleteMany({
        where: { draft_id: draftId },
      });
      if (changes.length) {
        await tx.ai_business_edit_change.createMany({
          data: changes.map((change) => ({
            draft_id: draftId,
            entity_type: change.entity_type,
            entity_id: change.entity_id ?? null,
            operation: change.operation,
            field_path: change.field_path,
            field_label: change.field_label ?? null,
            before_value_summary: change.before_value_summary ?? null,
            after_value_summary: change.after_value_summary ?? null,
            status: change.status || "pending",
            metadata: change.metadata || {},
          })),
        });
      }
    });
  }

  async createApplyLog(userId: string, input: Record<string, any>) {
    const record = await this.prisma.ai_business_edit_apply_log.create({
      data: {
        draft_id: input.draft_id,
        user_id: userId,
        run_id: input.run_id ?? null,
        approval_id: input.approval_id ?? null,
        status: input.status,
        transaction_group_id: input.transaction_group_id ?? null,
        affected_entity_type: input.affected_entity_type ?? null,
        affected_entity_id: input.affected_entity_id ?? null,
        service_name: input.service_name ?? null,
        handler_name: input.handler_name ?? null,
        error: input.error ?? null,
        metadata: input.metadata || {},
      },
    });
    return normalizeApplyLog(record);
  }
}
