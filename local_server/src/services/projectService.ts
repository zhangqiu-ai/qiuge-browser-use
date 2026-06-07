import {
  ProjectCreate,
  ProjectQuery,
  ProjectUpdate,
  ProjectStatus,
  ProjectType,
} from "../models/project";
import { ServiceError } from "../utils/serviceError";
import {
  removeSearchIndexForEntity,
  searchIndexedEntityIds,
  sortRowsBySearchIds,
  syncSearchIndexForRow,
} from "./searchIndexService";

export class ProjectService {
  private prisma: any;

  constructor(prisma: any) {
    this.prisma = prisma;
  }

  async list(params: ProjectQuery) {
    const skip = params.skip ?? 0;
    const limit = params.limit ?? 100;
    const where: Record<string, any> = {};

    const keyword = params.project_number?.trim() || params.name?.trim();
    const searchIds = await searchIndexedEntityIds(
      this.prisma,
      "project",
      keyword,
    );
    if (searchIds) {
      if (searchIds.length === 0) return { data: [], count: 0 };
      where.id = { in: searchIds };
    } else if (keyword) {
      where.OR = [
        { project_number: { contains: keyword } },
        { name: { contains: keyword } },
      ];
    }

    if (params.project_type) {
      where.project_type = params.project_type;
    }
    if (params.status) {
      where.status = params.status;
    }
    if (params.customer_id) {
      where.customer_id = params.customer_id;
    }
    if (params.manager_id) {
      where.manager_id = params.manager_id;
    }
    if (params.quotation_id) {
      where.quotation_id = params.quotation_id;
    }
    if (params.start_date || params.end_date) {
      where.created_at = {};
      if (params.start_date) {
        where.created_at.gte = new Date(params.start_date);
      }
      if (params.end_date) {
        where.created_at.lte = new Date(params.end_date);
      }
    }

    const [rawItems, count] = await Promise.all([
      this.prisma.project.findMany({
        where,
        ...(searchIds ? {} : { skip, take: limit }),
        orderBy: { created_at: "desc" },
      }),
      this.prisma.project.count({ where }),
    ]);
    const items = searchIds
      ? sortRowsBySearchIds(rawItems, searchIds).slice(skip, skip + limit)
      : rawItems;

    return { data: items, count };
  }

  async getById(id: string) {
    return this.prisma.project.findUnique({ where: { id } });
  }

  async getStatuses() {
    return ProjectStatus;
  }

  async getTypes() {
    return ProjectType;
  }

  async create(data: ProjectCreate) {
    const now = new Date();
    await this.validateProjectPayload(data, false);

    const duplicate = await this.prisma.project.findFirst({
      where: { project_number: data.project_number.trim() },
    });
    if (duplicate) {
      throw new ServiceError("项目编号已存在", 409);
    }

    const created = await this.prisma.project.create({
      data: {
        project_number: data.project_number.trim(),
        name: data.name.trim(),
        project_type: data.project_type,
        customer_id: data.customer_id,
        manager_id: data.manager_id || null,
        quotation_id: data.quotation_id || null,
        status: data.status || ProjectStatus.PLANNING,
        description: data.description || null,
        planned_start_date: this.toDate(data.planned_start_date),
        planned_end_date: this.toDate(data.planned_end_date),
        actual_start_date: null,
        actual_end_date: null,
        product_ids: this.normalizeIdList(data.product_ids),
        mold_ids: this.normalizeIdList(data.mold_ids),
        attributes: data.attributes || {},
        created_at: now,
        updated_at: now,
      },
    });
    await syncSearchIndexForRow(this.prisma, "project", created);
    return created;
  }

  async update(id: string, data: ProjectUpdate) {
    const existing = await this.getById(id);
    if (!existing) {
      throw new ServiceError("项目不存在", 404);
    }

    await this.validateProjectPayload(data, true);

    if (
      data.project_number &&
      data.project_number.trim() !== existing.project_number
    ) {
      const duplicate = await this.prisma.project.findFirst({
        where: {
          project_number: data.project_number.trim(),
          id: { not: id },
        },
      });
      if (duplicate) {
        throw new ServiceError("项目编号已存在", 409);
      }
    }

    const updateData: Record<string, any> = {
      updated_at: new Date(),
    };

    if ("project_number" in data && data.project_number !== undefined) {
      updateData.project_number = data.project_number?.trim();
    }
    if ("name" in data && data.name !== undefined) {
      updateData.name = data.name?.trim();
    }
    if ("project_type" in data) {
      updateData.project_type = data.project_type;
    }
    if ("status" in data) {
      updateData.status = data.status;
    }
    if ("description" in data) {
      updateData.description = data.description ?? null;
    }
    if ("customer_id" in data) {
      updateData.customer_id = data.customer_id;
    }
    if ("manager_id" in data) {
      updateData.manager_id = data.manager_id ?? null;
    }
    if ("quotation_id" in data) {
      updateData.quotation_id = data.quotation_id ?? null;
    }
    if ("planned_start_date" in data) {
      updateData.planned_start_date = this.toDate(data.planned_start_date);
    }
    if ("planned_end_date" in data) {
      updateData.planned_end_date = this.toDate(data.planned_end_date);
    }
    if ("actual_start_date" in data) {
      updateData.actual_start_date = this.toDate(data.actual_start_date);
    }
    if ("actual_end_date" in data) {
      updateData.actual_end_date = this.toDate(data.actual_end_date);
    }
    if ("product_ids" in data) {
      updateData.product_ids = this.normalizeIdList(data.product_ids);
    }
    if ("mold_ids" in data) {
      updateData.mold_ids = this.normalizeIdList(data.mold_ids);
    }
    if ("attributes" in data) {
      updateData.attributes = data.attributes ?? {};
    }

    const updated = await this.prisma.project.update({
      where: { id },
      data: updateData,
    });
    await syncSearchIndexForRow(this.prisma, "project", updated);
    return updated;
  }

  async remove(id: string) {
    const existing = await this.getById(id);
    if (!existing) {
      throw new ServiceError("项目不存在", 404);
    }

    await this.prisma.project.delete({ where: { id } });
    await removeSearchIndexForEntity(this.prisma, "project", id);
    return { message: "项目删除成功" };
  }

  private async validateProjectPayload(
    data: Partial<
      ProjectCreate & {
        actual_start_date?: string | null;
        actual_end_date?: string | null;
      }
    >,
    isUpdate: boolean,
  ) {
    if (!isUpdate) {
      if (!data.project_number?.trim()) {
        throw new ServiceError("项目编号不能为空");
      }
      if (!data.name?.trim()) {
        throw new ServiceError("项目名称不能为空");
      }
      if (!data.customer_id) {
        throw new ServiceError("请选择客户");
      }
      if (!data.project_type) {
        throw new ServiceError("请选择项目类型");
      }
    }

    if (
      data.project_type &&
      !Object.values(ProjectType).includes(data.project_type as any)
    ) {
      throw new ServiceError("项目类型无效");
    }
    if (
      data.status &&
      !Object.values(ProjectStatus).includes(data.status as any)
    ) {
      throw new ServiceError("项目状态无效");
    }

    this.ensureDateOrder(
      data.planned_start_date,
      data.planned_end_date,
      "计划结束日期不能早于计划开始日期",
    );
    this.ensureDateOrder(
      data.actual_start_date,
      data.actual_end_date,
      "实际结束日期不能早于实际开始日期",
    );

    if (data.customer_id) {
      const customer = await this.prisma.customer.findUnique({
        where: { id: data.customer_id },
      });
      if (!customer) {
        throw new ServiceError("客户不存在", 404);
      }
    }

    if (data.manager_id) {
      const manager = await this.prisma.user.findUnique({
        where: { id: data.manager_id },
      });
      if (!manager) {
        throw new ServiceError("项目负责人不存在", 404);
      }
    }

    await this.ensureEntitiesExist(
      "产品",
      "product",
      this.normalizeIdList(data.product_ids),
    );
    await this.ensureEntitiesExist(
      "模具",
      "mold",
      this.normalizeIdList(data.mold_ids),
    );
  }

  private normalizeIdList(ids?: string[] | null) {
    if (!Array.isArray(ids)) return [];
    return Array.from(new Set(ids.filter(Boolean)));
  }

  private toDate(value?: string | null) {
    return value ? new Date(value) : null;
  }

  private ensureDateOrder(
    start?: string | null,
    end?: string | null,
    message = "结束日期不能早于开始日期",
  ) {
    if (!start || !end) return;
    if (new Date(end).getTime() < new Date(start).getTime()) {
      throw new ServiceError(message);
    }
  }

  private async ensureEntitiesExist(
    label: string,
    model: "product" | "mold",
    ids: string[],
  ) {
    if (ids.length === 0) return;
    const items = await this.prisma[model].findMany({
      where: { id: { in: ids } },
      select: { id: true },
    });
    if (items.length !== ids.length) {
      throw new ServiceError(`${label}关联数据不存在`, 404);
    }
  }
}
