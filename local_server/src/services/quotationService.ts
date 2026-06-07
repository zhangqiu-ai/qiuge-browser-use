import crypto from "crypto";
import {
  QuotationCreate,
  QuotationItem,
  QuotationQuery,
  QuotationStatus,
  QuotationUpdate,
} from "../models/quotation";
import type {
  QuotationAttachment,
  QuotationAttributes,
  QuotationFieldValue,
  QuotationTemplateSchema,
} from "../../../shared/quotation/types";
import { evaluateQuotationFormulas } from "./quotationFormulaEngine";
import type { StoredQuotationFile } from "./quotationFileService";
import {
  removeSearchIndexForEntity,
  searchIndexedEntityIds,
  sortRowsBySearchIds,
  syncSearchIndexForRow,
} from "./searchIndexService";

const TERMINAL_STATUSES = new Set([
  QuotationStatus.ACCEPTED,
  QuotationStatus.EXPIRED,
  QuotationStatus.CANCELLED,
]);

const toFiniteNumber = (value: unknown): number => {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : 0;
};

const sumItems = (items: QuotationItem[] = []) =>
  items.reduce((sum, item) => sum + toFiniteNumber(item.total_price), 0);

const expressionReferencesField = (expression: string, fieldId: string) =>
  new RegExp(`\\b${fieldId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(
    expression,
  );

const totalFormulaIncludesItemSubtotal = (schema: QuotationTemplateSchema) => {
  const formulaByTarget = new Map(
    schema.formulas.map((formula) => [formula.target_field_id, formula]),
  );
  const visited = new Set<string>();

  const referencesItems = (targetFieldId: string): boolean => {
    if (visited.has(targetFieldId)) return false;
    visited.add(targetFieldId);
    const formula = formulaByTarget.get(targetFieldId);
    if (!formula) return false;
    if (expressionReferencesField(formula.expression, "items_subtotal")) {
      return true;
    }
    return schema.formulas.some((candidate) => {
      if (
        !expressionReferencesField(
          formula.expression,
          candidate.target_field_id,
        )
      ) {
        return false;
      }
      return referencesItems(candidate.target_field_id);
    });
  };

  return referencesItems(schema.total_field_id);
};

const normalizeItems = (items: QuotationItem[] = []): QuotationItem[] =>
  items.map((item, index) => {
    const quantity = toFiniteNumber(item.quantity);
    const unitPrice = toFiniteNumber(item.unit_price);
    return {
      ...item,
      id: item.id || crypto.randomUUID(),
      quantity,
      unit: item.unit || "项",
      unit_price: unitPrice,
      total_price: quantity * unitPrice,
      sort_order: item.sort_order ?? index,
    };
  });

const assertRequiredTemplateFields = (
  schema: QuotationTemplateSchema,
  fieldValues: Record<string, QuotationFieldValue>,
) => {
  const missingFields = schema.fields.filter((field) => {
    if (!field.required) return false;
    const value = fieldValues[field.id] ?? field.default_value;
    return value === undefined || value === null || String(value).trim() === "";
  });
  if (missingFields.length > 0) {
    throw new Error(
      `请填写必填报价字段: ${missingFields
        .map((field) => field.label || field.id)
        .join("、")}`,
    );
  }
};

const assertCalculationReady = (attributes: QuotationAttributes) => {
  if (attributes.formula_errors?.length) {
    throw new Error(
      `报价公式计算失败: ${attributes.formula_errors.join("；")}`,
    );
  }
};

const flattenHistorySnapshot = (
  value: unknown,
  prefix = "",
  depth = 0,
): Record<string, unknown> => {
  if (
    value == null ||
    typeof value !== "object" ||
    value instanceof Date ||
    Array.isArray(value) ||
    depth >= 3
  ) {
    return prefix ? { [prefix]: value } : {};
  }
  return Object.entries(value as Record<string, unknown>).reduce<
    Record<string, unknown>
  >((acc, [key, nestedValue]) => {
    const nextPrefix = prefix ? `${prefix}.${key}` : key;
    Object.assign(
      acc,
      flattenHistorySnapshot(nestedValue, nextPrefix, depth + 1),
    );
    return acc;
  }, {});
};

const buildHistorySnapshot = (quotation: any) => {
  const attributes = (quotation.attributes || {}) as QuotationAttributes;
  return {
    title: quotation.title,
    customer_id: quotation.customer_id,
    currency: quotation.currency,
    quotation_type: quotation.quotation_type,
    plastic_type: quotation.plastic_type,
    steel_type: quotation.steel_type,
    total: quotation.total,
    notes: quotation.notes,
    terms_and_conditions: quotation.terms_and_conditions,
    runner_type: quotation.runner_type,
    items: quotation.items,
    attributes: {
      basic_info: attributes.basic_info,
      field_values: attributes.field_values,
      manual_total_override: attributes.manual_total_override,
      manual_total_reason: attributes.manual_total_reason,
    },
  };
};

const getChangedHistoryFields = (before: any, after: any) => {
  const beforeFlat = flattenHistorySnapshot(buildHistorySnapshot(before));
  const afterFlat = flattenHistorySnapshot(buildHistorySnapshot(after));
  const keys = new Set([...Object.keys(beforeFlat), ...Object.keys(afterFlat)]);
  return Array.from(keys).filter(
    (key) => JSON.stringify(beforeFlat[key]) !== JSON.stringify(afterFlat[key]),
  );
};

export class QuotationService {
  private prisma: any;

  constructor(prisma: any) {
    this.prisma = prisma;
  }

  async list(params: QuotationQuery & { page?: number; size?: number }) {
    const page = params.page && params.page > 0 ? params.page : 1;
    const limit = params.limit ?? params.size ?? 100;
    const skip = params.skip ?? (page - 1) * limit;
    const where: any = {};

    if (params.customer_id) where.customer_id = params.customer_id;
    if (params.status) where.status = params.status;
    const searchIds = await searchIndexedEntityIds(
      this.prisma,
      "quotation",
      params.keyword,
    );
    if (searchIds) {
      if (searchIds.length === 0) return { data: [], count: 0 };
      where.id = { in: searchIds };
    } else if (params.keyword) {
      const text = params.keyword.trim();
      where.OR = [
        { title: { contains: text } },
        { quotation_number: { contains: text } },
        { quotation_type: { contains: text } },
        { notes: { contains: text } },
      ];
    }
    if (params.start_date || params.end_date) {
      where.created_at = {};
      if (params.start_date) where.created_at.gte = new Date(params.start_date);
      if (params.end_date) where.created_at.lte = new Date(params.end_date);
    }

    const [rawItems, count] = await Promise.all([
      this.prisma.quotation.findMany({
        where,
        ...(searchIds ? {} : { skip, take: limit }),
        orderBy: { created_at: "desc" },
      }),
      this.prisma.quotation.count({ where }),
    ]);
    const items = searchIds
      ? sortRowsBySearchIds(rawItems, searchIds).slice(skip, skip + limit)
      : rawItems;

    return {
      data: await this.attachCustomers(items),
      count,
    };
  }

  async getById(id: string) {
    const quotation = await this.prisma.quotation.findUnique({ where: { id } });
    if (!quotation) return null;
    const [withCustomer] = await this.attachCustomers([quotation]);
    const [molds, projects, products, history, exports] = await Promise.all([
      this.prisma.mold.findMany({ where: { quotation_id: id } }),
      this.prisma.project.findMany({ where: { quotation_id: id } }),
      this.prisma.product.findMany({ where: { quotation_id: id } }),
      this.getHistory(id),
      this.getExports(id),
    ]);
    return { ...withCustomer, molds, projects, products, history, exports };
  }

  async getStatuses() {
    return QuotationStatus;
  }

  async calculate(data: {
    template_id?: string;
    field_values?: Record<string, QuotationFieldValue>;
    items?: QuotationItem[];
    attributes?: QuotationAttributes;
    total?: number;
    manual_total_override?: boolean;
    manual_total_reason?: string;
  }) {
    const items = normalizeItems(data.items || []);
    const attrs = (data.attributes || {}) as QuotationAttributes;
    const templateId = data.template_id || attrs.template_id;
    const fieldValues = data.field_values || attrs.field_values || {};
    const manualOverride =
      data.manual_total_override ?? attrs.manual_total_override ?? false;

    if (!templateId) {
      const total =
        data.total !== undefined ? toFiniteNumber(data.total) : sumItems(items);
      return {
        total,
        items,
        attributes: {
          ...attrs,
          manual_total_override: true,
          manual_total_reason:
            data.manual_total_reason ||
            attrs.manual_total_reason ||
            "legacy manual total",
        } as QuotationAttributes,
      };
    }

    const template = await this.prisma.task_template.findUnique({
      where: { id: templateId },
    });
    if (!template) throw new Error("报价模板不存在");
    const schema = template.template_data?.schema as QuotationTemplateSchema;
    assertRequiredTemplateFields(schema, fieldValues);
    const itemSubtotal = sumItems(items);
    const result = evaluateQuotationFormulas({
      schema,
      fieldValues,
      itemSubtotal,
    });
    const formulaTotal = result.calculated[schema.total_field_id];
    const itemSubtotalTotalAdjustment = totalFormulaIncludesItemSubtotal(schema)
      ? 0
      : itemSubtotal;
    const calculatedTotal =
      (formulaTotal ?? 0) +
      (formulaTotal === undefined ? itemSubtotal : itemSubtotalTotalAdjustment);
    const total =
      manualOverride && data.total !== undefined
        ? toFiniteNumber(data.total)
        : calculatedTotal;

    if (
      manualOverride &&
      !data.manual_total_reason &&
      !attrs.manual_total_reason
    ) {
      throw new Error("手动覆盖总价时必须填写原因");
    }

    return {
      total,
      items,
      attributes: {
        ...attrs,
        template_id: template.id,
        template_name: template.name,
        template_version: schema.version,
        template_schema_snapshot: schema,
        field_values: fieldValues,
        calculated: {
          ...result.calculated,
          items_subtotal: itemSubtotal,
          [schema.total_field_id]: total,
        },
        formula_errors: result.errors,
        manual_total_override: manualOverride,
        manual_total_reason:
          data.manual_total_reason || attrs.manual_total_reason || undefined,
      } as QuotationAttributes,
    };
  }

  async create(data: QuotationCreate, actorId?: string) {
    const now = new Date();
    const calculated = await this.calculate(data);
    assertCalculationReady(calculated.attributes);
    const quotationNumber =
      data.quotation_number || `QT-${now.getTime().toString().slice(-8)}`;
    const created = await this.prisma.quotation.create({
      data: {
        quotation_number: quotationNumber,
        title: data.title,
        status: QuotationStatus.DRAFT,
        currency: data.currency || "CNY",
        quotation_type: data.quotation_type || null,
        plastic_type: data.plastic_type || null,
        steel_type: data.steel_type || null,
        total: calculated.total,
        notes: data.notes || null,
        terms_and_conditions: data.terms_and_conditions || null,
        items: calculated.items,
        attributes: calculated.attributes,
        customer_id: data.customer_id,
        mold_type: data.mold_type || null,
        requirement_level: data.requirement_level || null,
        mold_life_shots: data.mold_life_shots || null,
        runner_type: data.runner_type || null,
        gate_type: data.gate_type || null,
        gate_count: data.gate_count || null,
        hot_runner_type: data.hot_runner_type || null,
        created_at: now,
        updated_at: now,
      },
    });
    await this.recordHistory(created.id, "created", "创建报价单", actorId, {
      total: created.total,
      status: created.status,
      changed_fields: ["title", "customer_id", "total"],
    });
    await syncSearchIndexForRow(this.prisma, "quotation", created);
    return created;
  }

  async update(id: string, data: QuotationUpdate, actorId?: string) {
    const existing = await this.prisma.quotation.findUnique({ where: { id } });
    if (!existing) throw new Error("报价单不存在");
    if (TERMINAL_STATUSES.has(existing.status)) {
      throw new Error("终态报价单不允许编辑");
    }

    const merged = {
      ...existing,
      ...data,
      attributes: {
        ...(existing.attributes || {}),
        ...(data.attributes || {}),
      },
    };
    const calculated = await this.calculate(merged);
    assertCalculationReady(calculated.attributes);
    const updateData: any = {
      updated_at: new Date(),
      total: calculated.total,
      items: calculated.items,
      attributes: calculated.attributes,
    };

    const nullableFields = [
      "quotation_type",
      "plastic_type",
      "steel_type",
      "notes",
      "terms_and_conditions",
      "mold_type",
      "requirement_level",
      "runner_type",
      "gate_type",
      "hot_runner_type",
    ];
    for (const field of ["title", "currency", "customer_id"]) {
      if (field in data) updateData[field] = (data as any)[field];
    }
    for (const field of nullableFields) {
      if (field in data) updateData[field] = (data as any)[field] ?? null;
    }
    for (const field of ["mold_life_shots", "gate_count"]) {
      if (field in data) updateData[field] = (data as any)[field] ?? null;
    }

    const updated = await this.prisma.quotation.update({
      where: { id },
      data: updateData,
    });
    const changedFields = getChangedHistoryFields(existing, updated);
    await this.recordHistory(id, "updated", "更新报价单", actorId, {
      before: { total: existing.total, status: existing.status },
      after: { total: updated.total, status: updated.status },
      changed_fields: changedFields,
    });
    await syncSearchIndexForRow(this.prisma, "quotation", updated);
    return updated;
  }

  async remove(id: string, actorId?: string) {
    const existing = await this.prisma.quotation.findUnique({ where: { id } });
    if (!existing) throw new Error("报价单不存在");
    const [molds, projects, products] = await Promise.all([
      this.prisma.mold.count({ where: { quotation_id: id } }),
      this.prisma.project.count({ where: { quotation_id: id } }),
      this.prisma.product.count({ where: { quotation_id: id } }),
    ]);
    if (molds || projects || products) {
      throw new Error("报价单已关联模具、项目或产品，不能删除");
    }
    await this.recordHistory(id, "deleted", "删除报价单", actorId, {
      quotation_number: existing.quotation_number,
    });
    await this.prisma.quotation.delete({ where: { id } });
    await removeSearchIndexForEntity(this.prisma, "quotation", id);
    return { message: "报价单删除成功" };
  }

  async submit(id: string, actorId?: string) {
    return this.transition(id, QuotationStatus.DRAFT, QuotationStatus.PENDING, {
      action: "submitted",
      summary: "提交审核",
      actorId,
    });
  }

  async approve(id: string, actorId?: string) {
    return this.transition(
      id,
      QuotationStatus.PENDING,
      QuotationStatus.APPROVED,
      {
        action: "approved",
        summary: "审核通过",
        actorId,
      },
    );
  }

  async reject(id: string, reason: string, actorId?: string) {
    if (!reason?.trim()) throw new Error("拒绝原因不能为空");
    const quotation = await this.transition(
      id,
      QuotationStatus.PENDING,
      QuotationStatus.REJECTED,
      {
        action: "rejected",
        summary: "审核拒绝",
        actorId,
        details: { reason },
      },
    );
    const updated = await this.prisma.quotation.update({
      where: { id },
      data: {
        notes: quotation.notes
          ? `${quotation.notes}\n拒绝原因: ${reason}`
          : `拒绝原因: ${reason}`,
      },
    });
    await syncSearchIndexForRow(this.prisma, "quotation", updated);
    return updated;
  }

  async accept(id: string, actorId?: string) {
    return this.transition(
      id,
      QuotationStatus.APPROVED,
      QuotationStatus.ACCEPTED,
      {
        action: "accepted",
        summary: "客户接受报价",
        actorId,
      },
    );
  }

  async expire(id: string, actorId?: string) {
    const quotation = await this.prisma.quotation.findUnique({ where: { id } });
    if (!quotation) throw new Error("报价单不存在");
    if (
      ![QuotationStatus.PENDING, QuotationStatus.APPROVED].includes(
        quotation.status,
      )
    ) {
      throw new Error("只有待审核或已审核报价单可以标记过期");
    }
    return this.setStatus(
      id,
      QuotationStatus.EXPIRED,
      "expired",
      "报价过期",
      actorId,
    );
  }

  async cancel(id: string, reason?: string, actorId?: string) {
    const quotation = await this.prisma.quotation.findUnique({ where: { id } });
    if (!quotation) throw new Error("报价单不存在");
    if (TERMINAL_STATUSES.has(quotation.status)) {
      throw new Error("终态报价单不能取消");
    }
    return this.setStatus(
      id,
      QuotationStatus.CANCELLED,
      "cancelled",
      "取消报价",
      actorId,
      {
        reason,
      },
    );
  }

  async addAttachment(
    id: string,
    file: StoredQuotationFile,
    actorId?: string,
  ): Promise<QuotationAttachment> {
    const quotation = await this.prisma.quotation.findUnique({ where: { id } });
    if (!quotation) throw new Error("报价单不存在");
    const attachment: QuotationAttachment = {
      id: crypto.randomUUID(),
      ...file,
      uploaded_at: new Date().toISOString(),
      uploaded_by: actorId || "",
    };
    const attrs = (quotation.attributes || {}) as QuotationAttributes;
    await this.prisma.quotation.update({
      where: { id },
      data: {
        attributes: {
          ...attrs,
          attachments: [...(attrs.attachments || []), attachment],
        },
        updated_at: new Date(),
      },
    });
    await this.recordHistory(id, "attachment_added", "新增附件", actorId, {
      attachment,
      changed_fields: ["attachments"],
    });
    return attachment;
  }

  async removeAttachment(id: string, attachmentId: string, actorId?: string) {
    const quotation = await this.prisma.quotation.findUnique({ where: { id } });
    if (!quotation) throw new Error("报价单不存在");
    const attrs = (quotation.attributes || {}) as QuotationAttributes;
    const attachment = (attrs.attachments || []).find(
      (item) => item.id === attachmentId,
    );
    if (!attachment) throw new Error("附件不存在");
    await this.prisma.quotation.update({
      where: { id },
      data: {
        attributes: {
          ...attrs,
          attachments: (attrs.attachments || []).filter(
            (item) => item.id !== attachmentId,
          ),
        },
        updated_at: new Date(),
      },
    });
    await this.recordHistory(id, "attachment_removed", "删除附件", actorId, {
      attachment,
      changed_fields: ["attachments"],
    });
    return attachment;
  }

  async getAttachment(id: string, objectPath: string) {
    const quotation = await this.prisma.quotation.findUnique({ where: { id } });
    if (!quotation) return null;
    const attrs = (quotation.attributes || {}) as QuotationAttributes;
    return (
      (attrs.attachments || []).find(
        (attachment) => attachment.object_path === objectPath,
      ) || null
    );
  }

  async createExportRecord(
    id: string,
    exportType: "pdf" | "excel",
    fileName?: string,
    actorId?: string,
  ) {
    const quotation = await this.getById(id);
    if (!quotation) throw new Error("报价单不存在");
    const record = await this.prisma.quotation_export.create({
      data: {
        quotation_id: id,
        export_type: exportType,
        file_name: fileName || null,
        snapshot: quotation,
        created_by_id: actorId || null,
      },
    });
    await this.recordHistory(id, "exported", "导出报价单", actorId, {
      export_type: exportType,
      file_name: fileName,
      changed_fields: ["exports"],
    });
    return record;
  }

  async getHistory(id: string) {
    const histories = await this.prisma.quotation_history.findMany({
      where: { quotation_id: id },
      orderBy: { created_at: "desc" },
    });
    return this.attachHistoryActors(histories);
  }

  async getExports(id: string) {
    return this.prisma.quotation_export.findMany({
      where: { quotation_id: id },
      orderBy: { created_at: "desc" },
    });
  }

  private async transition(
    id: string,
    from: string,
    to: string,
    options: {
      action: string;
      summary: string;
      actorId?: string;
      details?: Record<string, unknown>;
    },
  ) {
    const quotation = await this.prisma.quotation.findUnique({ where: { id } });
    if (!quotation) throw new Error("报价单不存在");
    if (quotation.status !== from) {
      throw new Error(`当前状态不能执行该操作: ${quotation.status}`);
    }
    return this.setStatus(
      id,
      to,
      options.action,
      options.summary,
      options.actorId,
      {
        from,
        to,
        ...(options.details || {}),
      },
    );
  }

  private async setStatus(
    id: string,
    status: string,
    action: string,
    summary: string,
    actorId?: string,
    details: Record<string, unknown> = {},
  ) {
    const updated = await this.prisma.quotation.update({
      where: { id },
      data: { status, updated_at: new Date() },
    });
    await this.recordHistory(id, action, summary, actorId, {
      status,
      changed_fields: ["status"],
      ...details,
    });
    await syncSearchIndexForRow(this.prisma, "quotation", updated);
    return updated;
  }

  private async attachCustomers(items: any[]) {
    const customerIds = Array.from(
      new Set(items.map((item) => item.customer_id).filter(Boolean)),
    );
    const customers = customerIds.length
      ? await this.prisma.customer.findMany({
          where: { id: { in: customerIds } },
        })
      : [];
    const customerMap = new Map(customers.map((item: any) => [item.id, item]));
    const withCustomers = items.map((item) => ({
      ...item,
      customer: customerMap.get(item.customer_id) || null,
    }));
    return this.attachCreators(withCustomers);
  }

  private async attachCreators(items: any[]) {
    const quotationIds = items.map((item) => item.id).filter(Boolean);
    if (!quotationIds.length) return items;
    const histories = await this.prisma.quotation_history.findMany({
      where: {
        quotation_id: { in: quotationIds },
        action: "created",
      },
      orderBy: { created_at: "asc" },
    });
    const creatorByQuotationId = new Map<string, string>();
    histories.forEach((history: any) => {
      if (!history.quotation_id || !history.actor_id) return;
      if (!creatorByQuotationId.has(history.quotation_id)) {
        creatorByQuotationId.set(history.quotation_id, history.actor_id);
      }
    });
    const creatorIds = Array.from(new Set(creatorByQuotationId.values()));
    const users = creatorIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: creatorIds } },
          select: {
            id: true,
            username: true,
            nickname: true,
            employee_id: true,
          },
        })
      : [];
    const userMap = new Map(users.map((user: any) => [user.id, user]));
    return items.map((item) => ({
      ...item,
      created_by_id: creatorByQuotationId.get(item.id) || null,
      creator: userMap.get(creatorByQuotationId.get(item.id)) || null,
    }));
  }

  private async attachHistoryActors(histories: any[]) {
    const actorIds = Array.from(
      new Set(histories.map((history) => history.actor_id).filter(Boolean)),
    );
    const users = actorIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: actorIds } },
          select: {
            id: true,
            username: true,
            nickname: true,
            employee_id: true,
          },
        })
      : [];
    const userMap = new Map(users.map((user: any) => [user.id, user]));
    return histories.map((history) => ({
      ...history,
      actor: userMap.get(history.actor_id) || null,
    }));
  }

  private async recordHistory(
    quotationId: string,
    action: string,
    summary?: string,
    actorId?: string,
    details: Record<string, unknown> = {},
  ) {
    try {
      await this.prisma.quotation_history.create({
        data: {
          quotation_id: quotationId,
          action,
          summary: summary || null,
          actor_id: actorId || null,
          details,
        },
      });
    } catch (error) {
      console.warn("Failed to write quotation history", error);
    }
  }
}
