import { PrismaClient } from "@prisma/client";
import {
  AssemblyCreate,
  AssemblyQuery,
  AssemblyUpdate,
} from "../models/assembly";

export class AssemblyService {
  private prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  async list(params: AssemblyQuery) {
    try {
      const skip = params.skip ?? 0;
      const limit = params.limit ?? 100;

      const where: any = {};

      // Apply filters
      if (params.parent_product_id) {
        where.parent_product_id = params.parent_product_id;
      }
      if (params.child_product_id) {
        where.child_product_id = params.child_product_id;
      }
      if (params.is_active !== undefined) {
        where.is_active = params.is_active;
      }

      const [items, count] = await Promise.all([
        (this.prisma as any).product_assembly.findMany({
          where,
          skip,
          take: limit,
          orderBy: { created_at: "desc" },
        }),
        (this.prisma as any).product_assembly.count({ where }),
      ]);

      return { data: items, count };
    } catch {
      return { data: [], count: 0 };
    }
  }

  async getById(id: string) {
    try {
      return await (this.prisma as any).product_assembly.findUnique({
        where: { id },
      });
    } catch {
      return null;
    }
  }

  async create(data: AssemblyCreate) {
    const now = new Date();

    try {
      return await (this.prisma as any).product_assembly.create({
        data: {
          assembly_name: data.assembly_name || null,
          parent_product_id: data.parent_product_id,
          child_product_id: data.child_product_id,
          quantity: data.quantity ?? 1,
          position: data.position || null,
          notes: data.notes || null,
          is_active: data.is_active ?? true,
          is_deleted: data.is_deleted ?? false,
          attributes: data.attributes || {},
          created_at: now,
          updated_at: now,
        },
      });
    } catch (e: any) {
      throw new Error(`Error creating assembly: ${e.message}`);
    }
  }

  async update(id: string, data: AssemblyUpdate) {
    const now = new Date();

    // Check if assembly exists
    const existing = await this.getById(id);
    if (!existing) {
      throw new Error("组装关系不存在");
    }

    const updateData: any = {};
    if ("assembly_name" in data)
      updateData.assembly_name = data.assembly_name ?? null;
    if ("parent_product_id" in data)
      updateData.parent_product_id = data.parent_product_id;
    if ("child_product_id" in data)
      updateData.child_product_id = data.child_product_id;
    if ("quantity" in data) updateData.quantity = data.quantity ?? 1;
    if ("position" in data) updateData.position = data.position ?? null;
    if ("notes" in data) updateData.notes = data.notes ?? null;
    if ("is_active" in data) updateData.is_active = data.is_active;
    if ("is_deleted" in data) updateData.is_deleted = data.is_deleted;
    if ("attributes" in data) updateData.attributes = data.attributes ?? {};

    updateData.updated_at = now;

    try {
      return await (this.prisma as any).product_assembly.update({
        where: { id },
        data: updateData,
      });
    } catch (e: any) {
      throw new Error(`Error updating assembly: ${e.message}`);
    }
  }

  async remove(id: string) {
    const existing = await this.getById(id);
    if (!existing) {
      throw new Error("组装关系不存在");
    }

    // Soft delete: set is_deleted = true and is_active = false
    const now = new Date();

    try {
      return await (this.prisma as any).product_assembly.update({
        where: { id },
        data: {
          is_deleted: true,
          is_active: false,
          updated_at: now,
        },
      });
    } catch (e: any) {
      throw new Error(`Error deleting assembly: ${e.message}`);
    }
  }
}
