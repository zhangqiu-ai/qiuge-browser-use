import { PrismaClient } from "@prisma/client";
import {
  MoldModificationCreate,
  MoldModificationQuery,
  MoldModificationUpdate,
  ModificationStatus,
  ModificationReasonType,
  ModificationRoleType,
  AssigneeCreate,
  AssigneeUpdate,
} from "../models/moldModification";

export class MoldModificationService {
  private prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  async list(params: MoldModificationQuery) {
    try {
      const skip = params.skip ?? 0;
      const limit = params.limit ?? 100;

      const where: any = {};

      // Apply filters
      if (params.mold_id) {
        where.mold_id = params.mold_id;
      }
      if (params.development_id) {
        where.development_id = params.development_id;
      }
      if (params.reason_type) {
        where.reason_type = params.reason_type;
      }
      if (params.status) {
        where.status = params.status;
      }
      // Keyword search (search in modification_number or reason_description)
      if (params.keyword) {
        where.OR = [
          { modification_number: { contains: params.keyword } },
          { reason_description: { contains: params.keyword } },
        ];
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
        (this.prisma as any).mold_modification.findMany({
          where,
          skip,
          take: limit,
          orderBy: { created_at: "desc" },
        }),
        (this.prisma as any).mold_modification.count({ where }),
      ]);

      // Load assignees for each modification
      const itemsWithAssignees = await Promise.all(
        items.map(async (item: any) => {
          const assignees = await (
            this.prisma as any
          ).mold_modification_assignee.findMany({
            where: { modification_id: item.id },
          });
          return { ...item, assignees };
        }),
      );

      return { data: itemsWithAssignees, count };
    } catch {
      return { data: [], count: 0 };
    }
  }

  async getById(id: string) {
    try {
      const modification = await (
        this.prisma as any
      ).mold_modification.findUnique({
        where: { id },
      });

      if (!modification) {
        return null;
      }

      // Load assignees
      const assignees = await (
        this.prisma as any
      ).mold_modification_assignee.findMany({
        where: { modification_id: id },
      });

      return { ...modification, assignees };
    } catch {
      return null;
    }
  }

  async getStatuses() {
    return ModificationStatus;
  }

  async getReasonTypes() {
    return ModificationReasonType;
  }

  async getRoleTypes() {
    return ModificationRoleType;
  }

  async create(data: MoldModificationCreate) {
    const now = new Date();

    try {
      return await (this.prisma as any).mold_modification.create({
        data: {
          modification_number: data.modification_number,
          reason_type: data.reason_type,
          reason_description: data.reason_description,
          mold_id: data.mold_id,
          development_id: data.development_id || null,
          assigned_to_id: data.assigned_to_id || null,
          modification_details: data.modification_details || [],
          planned_start_date: data.planned_start_date
            ? new Date(data.planned_start_date)
            : null,
          planned_end_date: data.planned_end_date
            ? new Date(data.planned_end_date)
            : null,
          estimated_cost: data.estimated_cost || null,
          priority: data.priority ?? 0,
          status: ModificationStatus.PENDING,
          attachments: [],
          notes: data.notes || null,
          attributes: {},
          created_at: now,
          updated_at: now,
        },
      });
    } catch (e: any) {
      throw new Error(`Error creating mold modification: ${e.message}`);
    }
  }

  async update(id: string, data: MoldModificationUpdate) {
    const now = new Date();

    // Check if modification exists
    const existing = await this.getById(id);
    if (!existing) {
      throw new Error("模具改模记录不存在");
    }

    const updateData: any = {};
    if ("modification_number" in data)
      updateData.modification_number = data.modification_number;
    if ("reason_type" in data) updateData.reason_type = data.reason_type;
    if ("reason_description" in data)
      updateData.reason_description = data.reason_description;
    if ("mold_id" in data) updateData.mold_id = data.mold_id;
    if ("development_id" in data)
      updateData.development_id = data.development_id ?? null;
    if ("assigned_to_id" in data)
      updateData.assigned_to_id = data.assigned_to_id ?? null;
    if ("modification_details" in data)
      updateData.modification_details = data.modification_details ?? [];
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
    if ("estimated_cost" in data)
      updateData.estimated_cost = data.estimated_cost ?? null;
    if ("actual_cost" in data)
      updateData.actual_cost = data.actual_cost ?? null;
    if ("status" in data) updateData.status = data.status;
    if ("priority" in data) updateData.priority = data.priority ?? 0;
    if ("verification_method" in data)
      updateData.verification_method = data.verification_method ?? null;
    if ("verification_result" in data)
      updateData.verification_result = data.verification_result ?? null;
    if ("attachments" in data) updateData.attachments = data.attachments ?? [];
    if ("notes" in data) updateData.notes = data.notes ?? null;
    if ("technical_requirements" in data)
      updateData.technical_requirements = data.technical_requirements ?? null;
    if ("quality_standards" in data)
      updateData.quality_standards = data.quality_standards ?? null;
    if ("attributes" in data) updateData.attributes = data.attributes ?? {};

    updateData.updated_at = now;

    try {
      return await (this.prisma as any).mold_modification.update({
        where: { id },
        data: updateData,
      });
    } catch (e: any) {
      throw new Error(`Error updating mold modification: ${e.message}`);
    }
  }

  async remove(id: string) {
    const existing = await this.getById(id);
    if (!existing) {
      throw new Error("模具改模记录不存在");
    }

    try {
      // Delete all assignees first
      await (this.prisma as any).mold_modification_assignee.deleteMany({
        where: { modification_id: id },
      });

      // Delete the modification
      await (this.prisma as any).mold_modification.delete({ where: { id } });
      return { message: "模具改模记录删除成功" };
    } catch (e: any) {
      throw new Error(`Error deleting mold modification: ${e.message}`);
    }
  }

  async addAssignee(modificationId: string, data: AssigneeCreate) {
    const now = new Date();

    // Check if modification exists
    const modification = await this.getById(modificationId);
    if (!modification) {
      throw new Error("模具改模记录不存在");
    }

    try {
      await (this.prisma as any).mold_modification_assignee.create({
        data: {
          modification_id: modificationId,
          user_id: data.user_id,
          position_id: data.position_id,
          is_primary: data.is_primary ?? false,
          notes: data.notes || null,
          created_at: now,
          updated_at: now,
        },
      });

      return await this.getById(modificationId);
    } catch (e: any) {
      throw new Error(`Error adding assignee: ${e.message}`);
    }
  }

  async updateAssignee(
    modificationId: string,
    assigneeId: string,
    data: AssigneeUpdate,
  ) {
    const now = new Date();

    // Check if assignee exists
    const assignee = await (
      this.prisma as any
    ).mold_modification_assignee.findUnique({
      where: { id: assigneeId },
    });

    if (!assignee || assignee.modification_id !== modificationId) {
      throw new Error("负责人记录不存在");
    }

    const updateData: any = {};
    if ("position_id" in data) updateData.position_id = data.position_id;
    if ("is_primary" in data) updateData.is_primary = data.is_primary;
    if ("notes" in data) updateData.notes = data.notes ?? null;
    updateData.updated_at = now;

    try {
      await (this.prisma as any).mold_modification_assignee.update({
        where: { id: assigneeId },
        data: updateData,
      });

      return await this.getById(modificationId);
    } catch (e: any) {
      throw new Error(`Error updating assignee: ${e.message}`);
    }
  }

  async removeAssignee(modificationId: string, assigneeId: string) {
    // Check if assignee exists
    const assignee = await (
      this.prisma as any
    ).mold_modification_assignee.findUnique({
      where: { id: assigneeId },
    });

    if (!assignee || assignee.modification_id !== modificationId) {
      throw new Error("负责人记录不存在");
    }

    try {
      await (this.prisma as any).mold_modification_assignee.delete({
        where: { id: assigneeId },
      });

      return await this.getById(modificationId);
    } catch (e: any) {
      throw new Error(`Error deleting assignee: ${e.message}`);
    }
  }
}
