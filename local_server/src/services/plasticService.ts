import { PlasticCreate, PlasticQuery, PlasticUpdate } from "../models/plastic";
import {
  searchIndexedEntityIds,
  sortRowsBySearchIds,
  syncSearchIndexForRow,
} from "./searchIndexService";

export class PlasticService {
  private prisma: any;

  constructor(prisma: any) {
    this.prisma = prisma;
  }

  async list(params: PlasticQuery) {
    try {
      const skip = params.skip ?? 0;
      const limit = params.limit ?? 100;

      const where: any = {};

      // Active filter
      if (params.is_active !== undefined) {
        where.is_active = params.is_active;
      } else {
        where.is_active = true; // Default to active only
      }

      const searchIds = await searchIndexedEntityIds(
        this.prisma,
        "plastic",
        params.search,
      );

      if (searchIds) {
        if (searchIds.length === 0) return { data: [], count: 0 };
        where.id = { in: searchIds };
      } else if (params.search) {
        where.OR = [
          { material_code: { contains: params.search } },
          { material_name: { contains: params.search } },
        ];
      }

      if (params.material_code) where.material_code = params.material_code;
      if (params.material_name)
        where.material_name = { contains: params.material_name };
      if (params.plastic_type) where.plastic_type = params.plastic_type;
      if (params.supplier_id) where.supplier_id = params.supplier_id;
      if (params.status) where.status = params.status;

      const [rawItems, count] = await Promise.all([
        this.prisma.plastic.findMany({
          where,
          ...(searchIds ? {} : { skip, take: limit }),
          orderBy: { created_at: "desc" },
        }),
        this.prisma.plastic.count({ where }),
      ]);

      const items = searchIds
        ? sortRowsBySearchIds(rawItems, searchIds).slice(skip, skip + limit)
        : rawItems;

      return { data: items, count };
    } catch {
      return { data: [], count: 0 };
    }
  }

  async getById(id: string) {
    try {
      return await this.prisma.plastic.findUnique({ where: { id } });
    } catch {
      return null;
    }
  }

  async create(data: PlasticCreate) {
    const now = new Date();

    // Check if material_code already exists
    try {
      const existing = await this.prisma.plastic.findFirst({
        where: { material_code: data.material_code },
      });
      if (existing) {
        throw new Error("材料编码已存在");
      }
    } catch (e: any) {
      if (e.message === "材料编码已存在") throw e;
    }

    // Validate supplier exists (if supplier table exists)
    if (data.supplier_id) {
      try {
        const supplier = await this.prisma.supplier.findUnique({
          where: { id: data.supplier_id },
        });
        if (!supplier) {
          throw new Error("Supplier not found");
        }
      } catch (e: any) {
        if (e.message === "Supplier not found") throw e;
        // Table might not exist yet, continue
      }
    }

    try {
      const created = await this.prisma.plastic.create({
        data: {
          material_code: data.material_code,
          material_name: data.material_name,
          plastic_type: data.plastic_type || null,
          density: data.density || null,
          material_standard: data.material_standard || null,
          color: data.color || null,
          unit_price: data.unit_price || null,
          status: data.status || "available",
          notes: data.notes || null,
          is_active: data.is_active ?? true,
          supplier_id: data.supplier_id || null,
          attributes: data.attributes || {},
          created_at: now,
          updated_at: now,
        },
      });
      await syncSearchIndexForRow(this.prisma, "plastic", created);
      return created;
    } catch (e: any) {
      throw new Error(`Error creating plastic: ${e.message}`);
    }
  }

  async update(id: string, data: PlasticUpdate) {
    const now = new Date();

    // Check if plastic exists
    const existing = await this.getById(id);
    if (!existing) {
      throw new Error("塑料材料不存在");
    }

    // Check material_code uniqueness if changed
    if (data.material_code && data.material_code !== existing.material_code) {
      const duplicate = await this.prisma.plastic.findFirst({
        where: { material_code: data.material_code, id: { not: id } },
      });
      if (duplicate) {
        throw new Error("材料编码已存在");
      }
    }

    const updateData: any = {};
    if ("material_code" in data) updateData.material_code = data.material_code;
    if ("material_name" in data) updateData.material_name = data.material_name;
    if ("plastic_type" in data)
      updateData.plastic_type = data.plastic_type || null;
    if ("density" in data) updateData.density = data.density || null;
    if ("material_standard" in data)
      updateData.material_standard = data.material_standard || null;
    if ("color" in data) updateData.color = data.color || null;
    if ("unit_price" in data) updateData.unit_price = data.unit_price || null;
    if ("status" in data) updateData.status = data.status || null;
    if ("notes" in data) updateData.notes = data.notes || null;
    if ("is_active" in data) updateData.is_active = data.is_active ?? true;
    if ("supplier_id" in data)
      updateData.supplier_id = data.supplier_id || null;
    if ("attributes" in data) updateData.attributes = data.attributes || {};

    updateData.updated_at = now;

    try {
      const updated = await this.prisma.plastic.update({
        where: { id },
        data: updateData,
      });
      await syncSearchIndexForRow(this.prisma, "plastic", updated);
      return updated;
    } catch (e: any) {
      throw new Error(`Error updating plastic: ${e.message}`);
    }
  }

  async remove(id: string) {
    const existing = await this.getById(id);
    if (!existing) {
      throw new Error("塑料材料不存在");
    }

    try {
      // Soft delete by setting is_active to false
      const updated = await this.prisma.plastic.update({
        where: { id },
        data: {
          is_active: false,
          updated_at: new Date(),
        },
      });
      await syncSearchIndexForRow(this.prisma, "plastic", updated);
      return { message: "塑料材料删除成功" };
    } catch (e: any) {
      throw new Error(`Error deleting plastic: ${e.message}`);
    }
  }
}
