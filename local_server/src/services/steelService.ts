import {
  SteelCreate,
  SteelQuery,
  SteelStatus,
  SteelUpdate,
} from "../models/steel";
import {
  removeSearchIndexForEntity,
  searchIndexedEntityIds,
  sortRowsBySearchIds,
  syncSearchIndexForRow,
} from "./searchIndexService";

export class SteelService {
  private prisma: any;

  constructor(prisma: any) {
    this.prisma = prisma;
  }

  // Enum endpoints
  getSteelTypes(): string[] {
    return [
      "工具钢",
      "合金钢",
      "碳素钢",
      "不锈钢",
      "弹簧钢",
      "轴承钢",
      "NAK80",
      "P20",
      "718H",
      "H13",
      "S136",
      "SKD61",
      "SKD11",
      "DC53",
      "D2",
      "O1",
      "A2",
      "M2",
      "T1",
      "W1",
      "L6",
    ];
  }

  getStatuses(): SteelStatus[] {
    return [
      { value: "available", label: "可用" },
      { value: "reserved", label: "预留" },
      { value: "used", label: "已使用" },
      { value: "scrapped", label: "报废" },
      { value: "maintenance", label: "维护中" },
    ];
  }

  async list(params: SteelQuery) {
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
        "steel",
        params.search,
      );

      // Search filter (material_code or material_name)
      if (searchIds) {
        if (searchIds.length === 0) return { data: [], count: 0 };
        where.id = { in: searchIds };
      } else if (params.search) {
        where.OR = [
          { material_code: { contains: params.search } },
          { material_name: { contains: params.search } },
        ];
      }

      if (params.steel_type) where.steel_type = params.steel_type;
      if (params.status) where.status = params.status;
      if (params.supplier_id) where.supplier_id = params.supplier_id;

      const [rawItems, count] = await Promise.all([
        this.prisma.steel.findMany({
          where,
          ...(searchIds ? {} : { skip, take: limit }),
          orderBy: { created_at: "desc" },
        }),
        this.prisma.steel.count({ where }),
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
      return await this.prisma.steel.findUnique({ where: { id } });
    } catch {
      return null;
    }
  }

  async create(data: SteelCreate) {
    const now = new Date();

    // Check if material_code already exists
    try {
      const existing = await this.prisma.steel.findFirst({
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
      const created = await this.prisma.steel.create({
        data: {
          material_code: data.material_code,
          material_name: data.material_name,
          steel_type: data.steel_type || null,
          density: data.density || null,
          material_standard: data.material_standard || null,
          surface_treatment: data.surface_treatment || null,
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
      await syncSearchIndexForRow(this.prisma, "steel", created);
      return created;
    } catch (e: any) {
      throw new Error(`Error creating steel: ${e.message}`);
    }
  }

  async update(id: string, data: SteelUpdate) {
    const now = new Date();

    // Check if steel exists
    const existing = await this.getById(id);
    if (!existing) {
      throw new Error("钢料不存在");
    }

    // Check material_code uniqueness if changed
    if (data.material_code && data.material_code !== existing.material_code) {
      const duplicate = await this.prisma.steel.findFirst({
        where: { material_code: data.material_code, id: { not: id } },
      });
      if (duplicate) {
        throw new Error("材料编码已存在");
      }
    }

    const updateData: any = {};
    if ("material_code" in data) updateData.material_code = data.material_code;
    if ("material_name" in data) updateData.material_name = data.material_name;
    if ("steel_type" in data) updateData.steel_type = data.steel_type || null;
    if ("density" in data) updateData.density = data.density || null;
    if ("material_standard" in data)
      updateData.material_standard = data.material_standard || null;
    if ("surface_treatment" in data)
      updateData.surface_treatment = data.surface_treatment || null;
    if ("unit_price" in data) updateData.unit_price = data.unit_price || null;
    if ("status" in data) updateData.status = data.status || null;
    if ("notes" in data) updateData.notes = data.notes || null;
    if ("is_active" in data) updateData.is_active = data.is_active ?? true;
    if ("supplier_id" in data)
      updateData.supplier_id = data.supplier_id || null;
    if ("attributes" in data) updateData.attributes = data.attributes || {};

    updateData.updated_at = now;

    try {
      const updated = await this.prisma.steel.update({
        where: { id },
        data: updateData,
      });
      await syncSearchIndexForRow(this.prisma, "steel", updated);
      return updated;
    } catch (e: any) {
      throw new Error(`Error updating steel: ${e.message}`);
    }
  }

  async remove(id: string) {
    const existing = await this.getById(id);
    if (!existing) {
      throw new Error("钢料不存在");
    }

    try {
      await this.prisma.steel.delete({ where: { id } });
      await removeSearchIndexForEntity(this.prisma, "steel", id);
      return { message: "钢料删除成功" };
    } catch (e: any) {
      throw new Error(`Error deleting steel: ${e.message}`);
    }
  }
}
