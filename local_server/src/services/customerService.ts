import {
  CustomerCreate,
  CustomerQuery,
  CustomerUpdate,
} from "../models/customer";
import {
  removeSearchIndexForEntity,
  searchIndexedEntityIds,
  sortRowsBySearchIds,
  syncSearchIndexForRow,
} from "./searchIndexService";

export class CustomerService {
  private prisma: any;

  constructor(prisma: any) {
    this.prisma = prisma;
  }

  async list(params: CustomerQuery) {
    try {
      const skip = params.skip ?? 0;
      const limit = params.limit ?? 100;

      const where: any = {};

      const searchIds = await searchIndexedEntityIds(
        this.prisma,
        "customer",
        params.keyword,
      );

      // Keyword search (search in name, contact_name, phone, email)
      if (searchIds) {
        if (searchIds.length === 0) return { data: [], count: 0 };
        where.id = { in: searchIds };
      } else if (params.keyword) {
        where.OR = [
          { name: { contains: params.keyword } },
          { contact_name: { contains: params.keyword } },
          { phone: { contains: params.keyword } },
          { email: { contains: params.keyword } },
        ];
      }

      const [rawItems, count] = await Promise.all([
        this.prisma.customer.findMany({
          where,
          ...(searchIds ? {} : { skip, take: limit }),
          orderBy: { created_at: "desc" },
        }),
        this.prisma.customer.count({ where }),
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
      return await this.prisma.customer.findUnique({ where: { id } });
    } catch {
      return null;
    }
  }

  async create(data: CustomerCreate) {
    const now = new Date();

    try {
      const created = await this.prisma.customer.create({
        data: {
          name: data.name,
          contact_name: data.contact_name || null,
          email: data.email || null,
          phone: data.phone || null,
          address: data.address || null,
          tax_id: data.tax_id || null,
          is_active: data.is_active ?? true,
          notes: data.notes || null,
          attributes: data.attributes || {},
          created_at: now,
          updated_at: now,
        },
      });
      await syncSearchIndexForRow(this.prisma, "customer", created);
      return created;
    } catch (e: any) {
      throw new Error(`Error creating customer: ${e.message}`);
    }
  }

  async update(id: string, data: CustomerUpdate) {
    const now = new Date();

    // Check if customer exists
    const existing = await this.getById(id);
    if (!existing) {
      throw new Error("客户不存在");
    }

    const updateData: any = {};
    if ("name" in data) updateData.name = data.name;
    if ("contact_name" in data)
      updateData.contact_name = data.contact_name ?? null;
    if ("email" in data) updateData.email = data.email ?? null;
    if ("phone" in data) updateData.phone = data.phone ?? null;
    if ("address" in data) updateData.address = data.address ?? null;
    if ("tax_id" in data) updateData.tax_id = data.tax_id ?? null;
    if ("is_active" in data) updateData.is_active = data.is_active;
    if ("notes" in data) updateData.notes = data.notes ?? null;
    if ("attributes" in data) updateData.attributes = data.attributes ?? {};

    updateData.updated_at = now;

    try {
      const updated = await this.prisma.customer.update({
        where: { id },
        data: updateData,
      });
      await syncSearchIndexForRow(this.prisma, "customer", updated);
      return updated;
    } catch (e: any) {
      throw new Error(`Error updating customer: ${e.message}`);
    }
  }

  async remove(id: string) {
    const existing = await this.getById(id);
    if (!existing) {
      throw new Error("客户不存在");
    }

    // TODO: Check if customer has associated molds, quotations, products, or projects
    // If there are associated data, may need to decide whether to allow deletion

    try {
      await this.prisma.customer.delete({ where: { id } });
      await removeSearchIndexForEntity(this.prisma, "customer", id);
      return { message: "客户删除成功" };
    } catch (e: any) {
      throw new Error(`Error deleting customer: ${e.message}`);
    }
  }
}
