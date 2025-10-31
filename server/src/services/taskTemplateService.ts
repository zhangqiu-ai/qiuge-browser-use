import { PrismaClient } from "@prisma/client";
import {
  DEFAULT_JOB_TASK_TEMPLATES,
  ModuleType,
  RestoreDefaultTemplatesRequest,
  TaskTemplateCreate,
  TaskTemplateQuery,
  TaskTemplateUpdate,
  TemplateCategory,
} from "../models/taskTemplate";

export class TaskTemplateService {
  private prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  async getAll(params: TaskTemplateQuery) {
    try {
      const page = params.page ?? 1;
      const size = params.size ?? 20;

      const where: any = { is_active: true };
      if (params.category) where.category = params.category;
      if (params.module_type) where.module_type = params.module_type;
      if (typeof params.is_system === "boolean")
        where.is_system = params.is_system;
      if (typeof params.is_active === "boolean")
        where.is_active = params.is_active;
      if (params.search) {
        where.OR = [
          { name: { contains: params.search, mode: "insensitive" } },
          { description: { contains: params.search, mode: "insensitive" } },
        ];
      }

      const [items, count] = await Promise.all([
        (this.prisma as any).task_template.findMany({
          where,
          orderBy: [{ is_system: "desc" }, { created_at: "desc" }],
          skip: (page - 1) * size,
          take: size,
        }),
        (this.prisma as any).task_template.count({ where }),
      ]);

      return { data: items, count };
    } catch (_e) {
      // fallback to defaults (filter/paginate roughly)
      const all = DEFAULT_JOB_TASK_TEMPLATES.filter((t) => {
        if (params.module_type && t.module_type !== params.module_type)
          return false;
        if (
          typeof params.is_active === "boolean" &&
          t.is_active !== params.is_active
        )
          return false;
        if (
          typeof params.is_system === "boolean" &&
          t.is_system !== params.is_system
        )
          return false;
        if (params.category && t.category !== params.category) return false;
        if (params.search) {
          const s = params.search.toLowerCase();
          const nameHit = t.name.toLowerCase().includes(s);
          const descHit = (t.description || "").toLowerCase().includes(s);
          if (!nameHit && !descHit) return false;
        }
        return true;
      });
      const page = params.page ?? 1;
      const size = params.size ?? 20;
      const start = (page - 1) * size;
      const data = all.slice(start, start + size).map((t) => ({
        ...t,
        id: "default-" + Math.random().toString(36).slice(2),
        created_by_id: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }));
      return { data, count: all.length };
    }
  }

  async getOne(id: string) {
    return await (this.prisma as any).task_template.findUnique({
      where: { id },
    });
  }

  async create(data: TaskTemplateCreate, currentUserId?: string) {
    const now = new Date();
    const created = await (this.prisma as any).task_template.create({
      data: {
        name: data.name,
        description: data.description || null,
        category: data.category,
        module_type: data.module_type,
        template_data: data.template_data || {},
        is_system: false,
        is_active: true,
        created_by_id: currentUserId || null,
        created_at: now,
        updated_at: now,
      },
    });
    return created;
  }

  async update(id: string, data: TaskTemplateUpdate) {
    const now = new Date();
    return await (this.prisma as any).task_template.update({
      where: { id },
      data: {
        ...("name" in data ? { name: data.name } : {}),
        ...("description" in data
          ? { description: data.description ?? null }
          : {}),
        ...("category" in data ? { category: data.category } : {}),
        ...("template_data" in data
          ? { template_data: data.template_data || {} }
          : {}),
        ...("is_active" in data ? { is_active: data.is_active } : {}),
        updated_at: now,
      },
    });
  }

  async softDelete(id: string) {
    const now = new Date();
    await (this.prisma as any).task_template.update({
      where: { id },
      data: { is_active: false, updated_at: now },
    });
    return { message: "模板删除成功" };
  }

  async copy(id: string, name: string, currentUserId?: string) {
    const tpl = await this.getOne(id);
    if (!tpl) return null;
    const now = new Date();
    const created = await (this.prisma as any).task_template.create({
      data: {
        name,
        description: `复制自: ${tpl.name}`,
        category: tpl.category,
        module_type: tpl.module_type,
        template_data: tpl.template_data,
        is_system: false,
        is_active: true,
        created_by_id: currentUserId || null,
        created_at: now,
        updated_at: now,
      },
    });
    return created;
  }

  async restoreDefaults(
    payload: RestoreDefaultTemplatesRequest,
    currentUserId?: string,
  ) {
    if (!payload.confirm)
      return { message: "请确认恢复操作", created_count: 0 };
    if (payload.module_type !== ModuleType.JOB_TASK)
      return { message: "暂时只支持工作任务模板的恢复", created_count: 0 };

    // deactivate existing system templates
    await (this.prisma as any).task_template.updateMany({
      where: { module_type: ModuleType.JOB_TASK, is_system: true },
      data: { is_active: false, updated_at: new Date() },
    });

    // insert defaults
    let created_count = 0;
    for (const t of DEFAULT_JOB_TASK_TEMPLATES) {
      await (this.prisma as any).task_template.create({
        data: {
          ...t,
          created_by_id: currentUserId || null,
          created_at: new Date(),
          updated_at: new Date(),
        },
      });
      created_count += 1;
    }

    return {
      message: `恢复成功，已创建 ${created_count} 个默认模板`,
      created_count,
    };
  }

  getCategories() {
    return {
      categories: [
        { key: TemplateCategory.MOLD_DESIGN, label: "模具设计" },
        { key: TemplateCategory.PRODUCT_DESIGN, label: "产品设计" },
        { key: TemplateCategory.PROJECT_MANAGEMENT, label: "项目管理" },
        { key: TemplateCategory.QUALITY_CONTROL, label: "质量控制" },
      ],
    };
  }

  getModuleTypes() {
    return {
      module_types: [
        { key: ModuleType.JOB_TASK, label: "工作任务" },
        { key: ModuleType.PROJECT, label: "项目" },
        { key: ModuleType.MOLD, label: "模具" },
        { key: ModuleType.PRODUCT, label: "产品" },
      ],
    };
  }
}
