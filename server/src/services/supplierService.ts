import { PrismaClient } from "@prisma/client";
import {
  SupplierCreate,
  SupplierQuery,
  SupplierUpdate,
} from "../models/supplier";

export class SupplierService {
  private prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  async list(params: SupplierQuery) {
    try {
      const skip = params.skip ?? 0;
      const limit = params.limit ?? 100;

      const where: any = {};

      // Active filter
      if (params.is_active !== undefined) {
        where.is_active = params.is_active;
      }

      // Search filter (name or contact_name)
      if (params.search) {
        where.OR = [
          { name: { contains: params.search } },
          { contact_name: { contains: params.search } },
        ];
      }

      const [items, count] = await Promise.all([
        (this.prisma as any).supplier.findMany({
          where,
          skip,
          take: limit,
          orderBy: { name: "asc" },
        }),
        (this.prisma as any).supplier.count({ where }),
      ]);

      return { data: items, count };
    } catch {
      return { data: [], count: 0 };
    }
  }

  async listSimple() {
    try {
      const items = await (this.prisma as any).supplier.findMany({
        where: { is_active: true },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          contact_name: true,
          email: true,
          phone: true,
        },
      });
      return items;
    } catch {
      return [];
    }
  }

  async getById(id: string) {
    try {
      return await (this.prisma as any).supplier.findUnique({ where: { id } });
    } catch {
      return null;
    }
  }

  async create(data: SupplierCreate) {
    const now = new Date();

    // Check if supplier name already exists
    try {
      const existing = await (this.prisma as any).supplier.findFirst({
        where: { name: data.name },
      });
      if (existing) {
        throw new Error("供应商名称已存在");
      }
    } catch (e: any) {
      if (e.message === "供应商名称已存在") throw e;
    }

    try {
      return await (this.prisma as any).supplier.create({
        data: {
          name: data.name,
          contact_name: data.contact_name || null,
          email: data.email || null,
          phone: data.phone || null,
          address: data.address || null,
          tax_id: data.tax_id || null,
          bank_name: data.bank_name || null,
          bank_account: data.bank_account || null,
          payment_terms: data.payment_terms || null,
          is_active: data.is_active ?? true,
          notes: data.notes || null,
          attributes: data.attributes || {},
          created_at: now,
          updated_at: now,
        },
      });
    } catch (e: any) {
      throw new Error(`Error creating supplier: ${e.message}`);
    }
  }

  async update(id: string, data: SupplierUpdate) {
    const now = new Date();

    // Check if supplier exists
    const existing = await this.getById(id);
    if (!existing) {
      throw new Error("供应商不存在");
    }

    // Check name uniqueness if changed
    if (data.name && data.name !== existing.name) {
      const duplicate = await (this.prisma as any).supplier.findFirst({
        where: { name: data.name, id: { not: id } },
      });
      if (duplicate) {
        throw new Error("供应商名称已存在");
      }
    }

    const updateData: any = {};
    if ("name" in data) updateData.name = data.name;
    if ("contact_name" in data)
      updateData.contact_name = data.contact_name || null;
    if ("email" in data) updateData.email = data.email || null;
    if ("phone" in data) updateData.phone = data.phone || null;
    if ("address" in data) updateData.address = data.address || null;
    if ("tax_id" in data) updateData.tax_id = data.tax_id || null;
    if ("bank_name" in data) updateData.bank_name = data.bank_name || null;
    if ("bank_account" in data)
      updateData.bank_account = data.bank_account || null;
    if ("payment_terms" in data)
      updateData.payment_terms = data.payment_terms || null;
    if ("is_active" in data) updateData.is_active = data.is_active ?? true;
    if ("notes" in data) updateData.notes = data.notes || null;
    if ("attributes" in data) updateData.attributes = data.attributes || {};

    updateData.updated_at = now;

    try {
      return await (this.prisma as any).supplier.update({
        where: { id },
        data: updateData,
      });
    } catch (e: any) {
      throw new Error(`Error updating supplier: ${e.message}`);
    }
  }

  async remove(id: string) {
    const existing = await this.getById(id);
    if (!existing) {
      throw new Error("供应商不存在");
    }

    try {
      await (this.prisma as any).supplier.delete({ where: { id } });
      return { message: "供应商删除成功" };
    } catch (e: any) {
      throw new Error(`Error deleting supplier: ${e.message}`);
    }
  }
}
