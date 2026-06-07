import {
  DEFAULT_PLASTIC_MOLD_TEMPLATE,
  QuotationCalculatePreviewRequest,
  QuotationTemplateCreate,
  QuotationTemplateQuery,
  QuotationTemplateUpdate,
  QuotationTemplateValidationResult,
} from "../models/quotation";
import { evaluateQuotationFormulas } from "./quotationFormulaEngine";
import { QuotationTemplateValidationService } from "./quotationTemplateValidationService";
import {
  searchIndexedEntityIds,
  sortRowsBySearchIds,
  syncSearchIndexForRow,
} from "./searchIndexService";

const MODULE_TYPE = "quotation";
const CATEGORY = "报价模板";

type TemplateScope = "tenant_shared" | "user_only";

const getTemplateScope = (item: any): TemplateScope => {
  const scope = item?.template_data?.scope;
  return scope === "user_only" ? "user_only" : "tenant_shared";
};

const canReadTemplate = (item: any, userId?: string): boolean => {
  if (item.is_system) return true;
  const scope = getTemplateScope(item);
  if (scope === "tenant_shared") return true;
  return Boolean(userId) && item.created_by_id === userId;
};

export class QuotationTemplateService {
  private prisma: any;
  private validationService: QuotationTemplateValidationService;

  constructor(prisma: any) {
    this.prisma = prisma;
    this.validationService = new QuotationTemplateValidationService();
  }

  validateTemplateSchema(schema: any): QuotationTemplateValidationResult {
    return this.validationService.validateSchema(schema);
  }

  async calculatePreview(
    payload: QuotationCalculatePreviewRequest,
    currentUserId?: string,
  ) {
    const template = await this.getOne(payload.template_id, currentUserId);
    if (!template) throw new Error("模板不存在");
    const schema = template.template_data?.schema;
    const itemSubtotal = (payload.items || []).reduce(
      (sum, item) => sum + Number(item.total_price || 0),
      0,
    );
    const result = evaluateQuotationFormulas({
      schema,
      fieldValues: payload.field_values || {},
      itemSubtotal,
    });
    return {
      template_id: template.id,
      total_field_id: schema.total_field_id,
      total: result.calculated[schema.total_field_id] ?? itemSubtotal,
      calculated: result.calculated,
      errors: result.errors,
    };
  }

  async ensureSystemDefaultTemplate(): Promise<void> {
    const existingRows = await this.prisma.task_template.findMany({
      where: {
        module_type: MODULE_TYPE,
        is_system: true,
      },
      orderBy: { created_at: "asc" },
    });
    if (existingRows.length === 0) {
      const created = await this.prisma.task_template.create({
        data: {
          name: DEFAULT_PLASTIC_MOLD_TEMPLATE.schema.name,
          description: "系统默认塑胶模具报价模板",
          category: CATEGORY,
          module_type: MODULE_TYPE,
          template_data: DEFAULT_PLASTIC_MOLD_TEMPLATE,
          is_system: true,
          is_active: true,
          created_by_id: null,
          created_at: new Date(),
          updated_at: new Date(),
        },
      });
      await syncSearchIndexForRow(this.prisma, "task_template", created);
      return;
    }

    // Force rebuild system template to keep fields/formulas aligned with product rules.
    const primary = existingRows[0];
    const updated = await this.prisma.task_template.update({
      where: { id: primary.id },
      data: {
        name: DEFAULT_PLASTIC_MOLD_TEMPLATE.schema.name,
        description: "系统默认塑胶模具报价模板",
        category: CATEGORY,
        module_type: MODULE_TYPE,
        template_data: DEFAULT_PLASTIC_MOLD_TEMPLATE,
        is_system: true,
        is_active: true,
        updated_at: new Date(),
      },
    });
    await syncSearchIndexForRow(this.prisma, "task_template", updated);

    if (existingRows.length > 1) {
      const redundantIds = existingRows.slice(1).map((item: any) => item.id);
      await this.prisma.task_template.updateMany({
        where: { id: { in: redundantIds } },
        data: { is_active: false, updated_at: new Date() },
      });
    }
  }

  async getAll(params: QuotationTemplateQuery, currentUserId?: string) {
    await this.ensureSystemDefaultTemplate();

    const page = params.page ?? 1;
    const size = params.size ?? 20;
    const keyword = params.keyword?.trim().toLowerCase();
    const searchIds = await searchIndexedEntityIds(
      this.prisma,
      "task_template",
      keyword,
    );

    const rows = await this.prisma.task_template.findMany({
      where: {
        module_type: MODULE_TYPE,
        is_active: true,
        ...(searchIds ? { id: { in: searchIds } } : {}),
      },
      orderBy: [{ is_system: "desc" }, { created_at: "desc" }],
    });

    const orderedRows = searchIds ? sortRowsBySearchIds(rows, searchIds) : rows;
    const filtered = orderedRows.filter((item: any) => {
      if (!canReadTemplate(item, currentUserId)) return false;
      if (params.scope && getTemplateScope(item) !== params.scope) return false;
      if (!keyword) return true;
      if (searchIds) return true;
      const searchable =
        `${item.name || ""} ${item.description || ""}`.toLowerCase();
      return searchable.includes(keyword);
    });

    const start = (page - 1) * size;
    return {
      data: filtered.slice(start, start + size),
      count: filtered.length,
    };
  }

  async getOne(id: string, currentUserId?: string) {
    await this.ensureSystemDefaultTemplate();
    const item = await this.prisma.task_template.findUnique({ where: { id } });
    if (!item) return null;
    if (!canReadTemplate(item, currentUserId)) return null;
    return item;
  }

  async create(payload: QuotationTemplateCreate, currentUserId?: string) {
    const validation = this.validationService.validateSchema(payload.schema);
    if (!validation.valid) {
      throw new Error(validation.errors.join("；"));
    }
    const now = new Date();
    const created = await this.prisma.task_template.create({
      data: {
        name: payload.name,
        description: payload.description || null,
        category: CATEGORY,
        module_type: MODULE_TYPE,
        template_data: {
          scope: payload.scope,
          schema: payload.schema,
        },
        is_system: false,
        is_active: true,
        created_by_id: currentUserId || null,
        created_at: now,
        updated_at: now,
      },
    });
    await syncSearchIndexForRow(this.prisma, "task_template", created);
    return created;
  }

  async update(
    id: string,
    payload: QuotationTemplateUpdate,
    currentUserId?: string,
  ) {
    const existing = await this.prisma.task_template.findUnique({
      where: { id },
    });
    if (!existing) throw new Error("模板不存在");
    if (existing.is_system) throw new Error("系统模板不允许编辑");
    if (existing.created_by_id && existing.created_by_id !== currentUserId) {
      throw new Error("无权限修改该模板");
    }

    const data: any = {
      updated_at: new Date(),
    };
    if ("name" in payload) data.name = payload.name;
    if ("description" in payload)
      data.description = payload.description ?? null;
    if ("is_active" in payload) data.is_active = payload.is_active;
    if ("scope" in payload || "schema" in payload) {
      const nextSchema = payload.schema || existing.template_data?.schema;
      if (nextSchema) {
        const validation = this.validationService.validateSchema(nextSchema);
        if (!validation.valid) {
          throw new Error(validation.errors.join("；"));
        }
      }
      data.template_data = {
        ...(existing.template_data || {}),
        ...(payload.scope ? { scope: payload.scope } : {}),
        ...(payload.schema ? { schema: payload.schema } : {}),
      };
    }
    const updated = await this.prisma.task_template.update({
      where: { id },
      data,
    });
    await syncSearchIndexForRow(this.prisma, "task_template", updated);
    return updated;
  }

  async remove(id: string, currentUserId?: string) {
    const existing = await this.prisma.task_template.findUnique({
      where: { id },
    });
    if (!existing) throw new Error("模板不存在");
    if (existing.is_system) throw new Error("系统模板不允许删除");
    if (existing.created_by_id && existing.created_by_id !== currentUserId) {
      throw new Error("无权限删除该模板");
    }
    const updated = await this.prisma.task_template.update({
      where: { id },
      data: {
        is_active: false,
        updated_at: new Date(),
      },
    });
    await syncSearchIndexForRow(this.prisma, "task_template", updated);
    return { message: "模板删除成功" };
  }

  async copy(id: string, name: string, currentUserId?: string) {
    const existing = await this.getOne(id, currentUserId);
    if (!existing) return null;
    const now = new Date();
    const created = await this.prisma.task_template.create({
      data: {
        name,
        description: `复制自: ${existing.name}`,
        category: CATEGORY,
        module_type: MODULE_TYPE,
        template_data: {
          ...(existing.template_data || {}),
          scope: "user_only",
        },
        is_system: false,
        is_active: true,
        created_by_id: currentUserId || null,
        created_at: now,
        updated_at: now,
      },
    });
    await syncSearchIndexForRow(this.prisma, "task_template", created);
    return created;
  }

  async restoreDefaults(currentUserId?: string) {
    await this.prisma.task_template.updateMany({
      where: { module_type: MODULE_TYPE, is_system: true },
      data: { is_active: false, updated_at: new Date() },
    });

    const created = await this.prisma.task_template.create({
      data: {
        name: DEFAULT_PLASTIC_MOLD_TEMPLATE.schema.name,
        description: "系统默认塑胶模具报价模板",
        category: CATEGORY,
        module_type: MODULE_TYPE,
        template_data: DEFAULT_PLASTIC_MOLD_TEMPLATE,
        is_system: true,
        is_active: true,
        created_by_id: currentUserId || null,
        created_at: new Date(),
        updated_at: new Date(),
      },
    });
    await syncSearchIndexForRow(this.prisma, "task_template", created);
    return { message: "默认模板已恢复", template_id: created.id };
  }
}
