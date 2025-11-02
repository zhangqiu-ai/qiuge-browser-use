import { PrismaClient } from "@prisma/client";
import {
  MoldDevelopmentCreate,
  MoldDevelopmentQuery,
  MoldDevelopmentUpdate,
  DevelopmentStage,
  DevelopmentStatus,
} from "../models/moldDevelopment";

export class MoldDevelopmentService {
  private prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  async list(params: MoldDevelopmentQuery) {
    try {
      const skip = params.skip ?? 0;
      const limit = params.limit ?? 100;

      const where: any = {};

      // Apply filters
      if (params.mold_id) {
        where.mold_id = params.mold_id;
      }
      if (params.project_id) {
        where.project_id = params.project_id;
      }
      if (params.stage) {
        where.stage = params.stage;
      }
      if (params.status) {
        where.status = params.status;
      }
      if (params.assigned_to_id) {
        where.assigned_to_id = params.assigned_to_id;
      }
      // Date range filter
      if (params.start_date || params.end_date) {
        where.created_at = {};
        if (params.start_date) {
          where.created_at.gte = new Date(params.start_date);
        }
        if (params.end_date) {
          where.created_at.lte = new Date(params.end_date);
        }
      }

      const [items, count] = await Promise.all([
        (this.prisma as any).mold_development.findMany({
          where,
          skip,
          take: limit,
          orderBy: { created_at: "desc" },
        }),
        (this.prisma as any).mold_development.count({ where }),
      ]);

      return { data: items, count };
    } catch {
      return { data: [], count: 0 };
    }
  }

  async getById(id: string) {
    try {
      return await (this.prisma as any).mold_development.findUnique({
        where: { id },
      });
    } catch {
      return null;
    }
  }

  async getStages() {
    return DevelopmentStage;
  }

  async getStatuses() {
    return DevelopmentStatus;
  }

  async create(data: MoldDevelopmentCreate) {
    const now = new Date();

    try {
      return await (this.prisma as any).mold_development.create({
        data: {
          stage: data.stage,
          status: data.status || DevelopmentStatus.NOT_STARTED,
          mold_id: data.mold_id,
          project_id: data.project_id,
          assigned_to_id: data.assigned_to_id || null,
          planned_start_date: data.planned_start_date
            ? new Date(data.planned_start_date)
            : null,
          planned_end_date: data.planned_end_date
            ? new Date(data.planned_end_date)
            : null,
          progress: 0,
          delay_days: 0,
          issues: [],
          attachments: [],
          notes: data.notes || null,
          attributes: {},
          created_at: now,
          updated_at: now,
        },
      });
    } catch (e: any) {
      throw new Error(`Error creating mold development: ${e.message}`);
    }
  }

  async update(id: string, data: MoldDevelopmentUpdate) {
    const now = new Date();

    // Check if development exists
    const existing = await this.getById(id);
    if (!existing) {
      throw new Error("模具开发记录不存在");
    }

    const updateData: any = {};
    if ("stage" in data) updateData.stage = data.stage;
    if ("status" in data) updateData.status = data.status;
    if ("mold_id" in data) updateData.mold_id = data.mold_id;
    if ("project_id" in data) updateData.project_id = data.project_id;
    if ("assigned_to_id" in data)
      updateData.assigned_to_id = data.assigned_to_id ?? null;
    if ("planned_start_date" in data)
      updateData.planned_start_date = data.planned_start_date
        ? new Date(data.planned_start_date)
        : null;
    if ("planned_end_date" in data)
      updateData.planned_end_date = data.planned_end_date
        ? new Date(data.planned_end_date)
        : null;
    if ("actual_start_date" in data)
      updateData.actual_start_date = data.actual_start_date
        ? new Date(data.actual_start_date)
        : null;
    if ("actual_end_date" in data)
      updateData.actual_end_date = data.actual_end_date
        ? new Date(data.actual_end_date)
        : null;
    if ("progress" in data) updateData.progress = data.progress ?? 0;
    if ("delay_days" in data) updateData.delay_days = data.delay_days ?? 0;
    if ("issues" in data) updateData.issues = data.issues ?? [];
    if ("attachments" in data) updateData.attachments = data.attachments ?? [];
    if ("notes" in data) updateData.notes = data.notes ?? null;
    if ("attributes" in data) updateData.attributes = data.attributes ?? {};

    updateData.updated_at = now;

    try {
      return await (this.prisma as any).mold_development.update({
        where: { id },
        data: updateData,
      });
    } catch (e: any) {
      throw new Error(`Error updating mold development: ${e.message}`);
    }
  }

  async remove(id: string) {
    const existing = await this.getById(id);
    if (!existing) {
      throw new Error("模具开发记录不存在");
    }

    try {
      await (this.prisma as any).mold_development.delete({ where: { id } });
      return { message: "模具开发记录删除成功" };
    } catch (e: any) {
      throw new Error(`Error deleting mold development: ${e.message}`);
    }
  }
}
