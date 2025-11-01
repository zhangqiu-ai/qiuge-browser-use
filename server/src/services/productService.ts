import { PrismaClient } from "@prisma/client";
import {
  ProductCreate,
  ProductQuery,
  ProductUpdate,
  ProductStatus,
} from "../models/product";

export class ProductService {
  private prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  async list(params: ProductQuery) {
    try {
      const skip = params.skip ?? 0;
      const limit = params.limit ?? 100;

      const where: any = {};

      // Apply filters
      if (params.product_number) {
        where.product_number = params.product_number;
      }
      if (params.product_name) {
        where.product_name = { contains: params.product_name };
      }
      if (params.product_type) {
        where.product_type = params.product_type;
      }
      if (params.customer_id) {
        where.customer_id = params.customer_id;
      }
      if (params.quotation_id) {
        where.quotation_id = params.quotation_id;
      }
      if (params.mold_id) {
        where.mold_id = params.mold_id;
      }
      if (params.plastic_id) {
        where.plastic_id = params.plastic_id;
      }
      if (params.status) {
        where.status = params.status;
      }
      if (params.is_active !== undefined) {
        where.is_active = params.is_active;
      } else {
        where.is_active = true;
      }

      const [items, count] = await Promise.all([
        (this.prisma as any).product.findMany({
          where,
          skip,
          take: limit,
          orderBy: { created_at: "desc" },
        }),
        (this.prisma as any).product.count({ where }),
      ]);

      return { data: items, count };
    } catch {
      return { data: [], count: 0 };
    }
  }

  async getById(id: string) {
    try {
      return await (this.prisma as any).product.findUnique({ where: { id } });
    } catch {
      return null;
    }
  }

  async getStatuses() {
    return ProductStatus;
  }

  async create(data: ProductCreate) {
    const now = new Date();

    // Check if product_number already exists
    try {
      const existing = await (this.prisma as any).product.findFirst({
        where: { product_number: data.product_number },
      });
      if (existing) {
        throw new Error("产品编号已存在");
      }
    } catch (e: any) {
      if (e.message === "产品编号已存在") throw e;
    }

    try {
      return await (this.prisma as any).product.create({
        data: {
          product_number: data.product_number,
          product_name: data.product_name,
          product_type: data.product_type,
          customer_id: data.customer_id,
          quotation_id: data.quotation_id || null,
          mold_id: data.mold_id || null,
          plastic_id: data.plastic_id || null,
          image_data: data.image_data || null,
          specifications: data.specifications || {},
          technical_parameters: data.technical_parameters || {},
          packaging_info: data.packaging_info || {},
          quality_requirements: data.quality_requirements || null,
          production_cycle: data.production_cycle || null,
          min_order_quantity: data.min_order_quantity || null,
          annual_demand: data.annual_demand || null,
          unit_cost: data.unit_cost || null,
          target_price: data.target_price || null,
          design_files: data.design_files || [],
          status: data.status || ProductStatus.PLANNING,
          is_active: data.is_active ?? true,
          notes: data.notes || null,
          attributes: data.attributes || {},
          created_at: now,
          updated_at: now,
        },
      });
    } catch (e: any) {
      throw new Error(`Error creating product: ${e.message}`);
    }
  }

  async update(id: string, data: ProductUpdate) {
    const now = new Date();

    // Check if product exists
    const existing = await this.getById(id);
    if (!existing) {
      throw new Error("产品不存在");
    }

    // Check product_number uniqueness if changed
    if (
      data.product_number &&
      data.product_number !== existing.product_number
    ) {
      const duplicate = await (this.prisma as any).product.findFirst({
        where: { product_number: data.product_number, id: { not: id } },
      });
      if (duplicate) {
        throw new Error("产品编号已存在");
      }
    }

    const updateData: any = {};
    if ("product_number" in data)
      updateData.product_number = data.product_number;
    if ("product_name" in data) updateData.product_name = data.product_name;
    if ("product_type" in data) updateData.product_type = data.product_type;
    if ("customer_id" in data) updateData.customer_id = data.customer_id;
    if ("quotation_id" in data)
      updateData.quotation_id = data.quotation_id ?? null;
    if ("mold_id" in data) updateData.mold_id = data.mold_id ?? null;
    if ("plastic_id" in data) updateData.plastic_id = data.plastic_id ?? null;
    if ("image_data" in data) updateData.image_data = data.image_data ?? null;
    if ("specifications" in data)
      updateData.specifications = data.specifications ?? {};
    if ("technical_parameters" in data)
      updateData.technical_parameters = data.technical_parameters ?? {};
    if ("packaging_info" in data)
      updateData.packaging_info = data.packaging_info ?? {};
    if ("quality_requirements" in data)
      updateData.quality_requirements = data.quality_requirements ?? null;
    if ("production_cycle" in data)
      updateData.production_cycle = data.production_cycle ?? null;
    if ("min_order_quantity" in data)
      updateData.min_order_quantity = data.min_order_quantity ?? null;
    if ("annual_demand" in data)
      updateData.annual_demand = data.annual_demand ?? null;
    if ("unit_cost" in data) updateData.unit_cost = data.unit_cost ?? null;
    if ("target_price" in data)
      updateData.target_price = data.target_price ?? null;
    if ("design_files" in data)
      updateData.design_files = data.design_files ?? [];
    if ("status" in data) updateData.status = data.status;
    if ("is_active" in data) updateData.is_active = data.is_active ?? true;
    if ("notes" in data) updateData.notes = data.notes ?? null;
    if ("attributes" in data) updateData.attributes = data.attributes ?? {};

    updateData.updated_at = now;

    try {
      return await (this.prisma as any).product.update({
        where: { id },
        data: updateData,
      });
    } catch (e: any) {
      throw new Error(`Error updating product: ${e.message}`);
    }
  }

  async remove(id: string) {
    const existing = await this.getById(id);
    if (!existing) {
      throw new Error("产品不存在");
    }

    try {
      // Note: In the Python version, there was cascade deletion logic
      // for related assemblies and projects. For now, we'll just delete the product.
      // TODO: Add cascade deletion logic if needed
      await (this.prisma as any).product.delete({ where: { id } });
      return { message: "产品删除成功" };
    } catch (e: any) {
      throw new Error(`Error deleting product: ${e.message}`);
    }
  }
}
