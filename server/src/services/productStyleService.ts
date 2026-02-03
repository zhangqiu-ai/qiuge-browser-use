import {
  ProductStyleCreate,
  ProductStyleQuery,
  ProductStyleUpdate,
  ProductStyleItemCreate,
  ProductStyleItemUpdate,
} from "../models/productStyle";
import logger from "../utils/logger";

export class ProductStyleService {
  private prisma: any;

  constructor(prisma: any) {
    this.prisma = prisma;
  }

  async list(params: ProductStyleQuery) {
    try {
      const skip = params.skip ?? 0;
      const limit = params.limit ?? 100;

      const where: any = {};

      // Apply filters
      if (params.style_code) {
        where.style_code = params.style_code;
      }
      if (params.year !== undefined) {
        where.year = params.year;
      }
      if (params.category) {
        where.category = params.category;
      }
      if (params.is_active !== undefined) {
        where.is_active = params.is_active;
      }

      // 默认不显示已删除的记录
      where.is_deleted = false;

      const [items, count] = await Promise.all([
        this.prisma.product_style.findMany({
          where,
          skip,
          take: limit,
          orderBy: { created_at: "desc" },
          include: {
            items: true, // 包含关联的产品项
          },
        }),
        this.prisma.product_style.count({ where }),
      ]);

      // 解析 images JSON 字符串
      const parsedItems = items.map((item: any) => ({
        ...item,
        images: item.images ? JSON.parse(item.images) : [],
        attributes: item.attributes ? JSON.parse(item.attributes) : {},
        items: (item.items || []).map((styleItem: any) => ({
          ...styleItem,
          versions: styleItem.versions ? JSON.parse(styleItem.versions) : [],
        })),
      }));

      return { data: parsedItems, count };
    } catch (error) {
      logger.error(
        "Error listing product styles",
        error instanceof Error ? error : new Error(String(error)),
      );
      return { data: [], count: 0 };
    }
  }

  async getById(id: string) {
    try {
      const style = await this.prisma.product_style.findUnique({
        where: { id },
        include: {
          items: {
            orderBy: { sort_order: "asc" },
          },
        },
      });

      if (!style) return null;

      // 解析 images JSON 字符串
      return {
        ...style,
        images: style.images ? JSON.parse(style.images) : [],
        attributes: style.attributes ? JSON.parse(style.attributes) : {},
        items: (style.items || []).map((styleItem: any) => ({
          ...styleItem,
          versions: styleItem.versions ? JSON.parse(styleItem.versions) : [],
        })),
      };
    } catch (error) {
      logger.error(
        "Error getting product style by id",
        error instanceof Error ? error : new Error(String(error)),
      );
      return null;
    }
  }

  async create(data: ProductStyleCreate) {
    const now = new Date();

    // 检查 style_code 是否已存在
    const existing = await this.prisma.product_style.findUnique({
      where: { style_code: data.style_code },
    });

    if (existing) {
      throw new Error("款式编号已存在");
    }

    try {
      const created = await this.prisma.product_style.create({
        data: {
          style_name: data.style_name,
          style_code: data.style_code,
          description: data.description || null,
          year: data.year || null,
          category: data.category || null,
          cover_image: data.cover_image || null,
          images: JSON.stringify(data.images || []),
          attributes: JSON.stringify(data.attributes || {}),
          is_active: data.is_active ?? true,
          is_deleted: false,
          created_at: now,
          updated_at: now,
        },
      });

      // 返回时解析 images
      return {
        ...created,
        images: created.images ? JSON.parse(created.images) : [],
        attributes: created.attributes ? JSON.parse(created.attributes) : {},
      };
    } catch (e: any) {
      logger.error(
        "Error creating product style",
        e instanceof Error ? e : new Error(String(e)),
      );
      throw new Error(`创建款式失败: ${e.message}`);
    }
  }

  async update(id: string, data: ProductStyleUpdate) {
    const now = new Date();

    // Check if style exists
    const existing = await this.getById(id);
    if (!existing) {
      throw new Error("款式不存在");
    }

    // 如果更新 style_code，检查是否与其他记录冲突
    if (data.style_code && data.style_code !== existing.style_code) {
      const duplicate = await this.prisma.product_style.findUnique({
        where: { style_code: data.style_code },
      });
      if (duplicate) {
        throw new Error("款式编号已存在");
      }
    }

    const updateData: any = {};
    if ("style_name" in data) updateData.style_name = data.style_name;
    if ("style_code" in data) updateData.style_code = data.style_code;
    if ("description" in data)
      updateData.description = data.description ?? null;
    if ("year" in data) updateData.year = data.year ?? null;
    if ("category" in data) updateData.category = data.category ?? null;
    if ("cover_image" in data)
      updateData.cover_image = data.cover_image ?? null;
    if ("images" in data) updateData.images = JSON.stringify(data.images ?? []);
    if ("attributes" in data)
      updateData.attributes = JSON.stringify(data.attributes ?? {});
    if ("is_active" in data) updateData.is_active = data.is_active;

    updateData.updated_at = now;

    try {
      const updated = await this.prisma.product_style.update({
        where: { id },
        data: updateData,
      });

      // 返回时解析 images
      return {
        ...updated,
        images: updated.images ? JSON.parse(updated.images) : [],
        attributes: updated.attributes ? JSON.parse(updated.attributes) : {},
      };
    } catch (e: any) {
      logger.error(
        "Error updating product style",
        e instanceof Error ? e : new Error(String(e)),
      );
      throw new Error(`更新款式失败: ${e.message}`);
    }
  }

  async remove(id: string) {
    const existing = await this.getById(id);
    if (!existing) {
      throw new Error("款式不存在");
    }

    // Soft delete: set is_deleted = true and is_active = false
    const now = new Date();

    try {
      return await this.prisma.product_style.update({
        where: { id },
        data: {
          is_deleted: true,
          is_active: false,
          updated_at: now,
        },
      });
    } catch (e: any) {
      logger.error(
        "Error deleting product style",
        e instanceof Error ? e : new Error(String(e)),
      );
      throw new Error(`删除款式失败: ${e.message}`);
    }
  }

  // 添加产品到款式
  async addProducts(styleId: string, products: ProductStyleItemCreate[]) {
    // 检查款式是否存在
    const style = await this.getById(styleId);
    if (!style) {
      throw new Error("款式不存在");
    }

    const now = new Date();

    try {
      // 批量创建
      const createdItems = await Promise.all(
        products.map((product) =>
          this.prisma.product_style_item.create({
            data: {
              style_id: styleId,
              product_id: product.product_id,
              versions: JSON.stringify(product.versions || []),
              sort_order: product.sort_order ?? 0,
              is_primary: product.is_primary ?? false,
              quantity: product.quantity ?? null,
              notes: product.notes ?? null,
              created_at: now,
              updated_at: now,
            },
          }),
        ),
      );

      return createdItems;
    } catch (e: any) {
      logger.error(
        "Error adding products to style",
        e instanceof Error ? e : new Error(String(e)),
      );
      throw new Error(`添加产品失败: ${e.message}`);
    }
  }

  // 从款式中移除产品
  async removeProduct(styleId: string, productId: string) {
    try {
      const item = await this.prisma.product_style_item.findFirst({
        where: {
          style_id: styleId,
          product_id: productId,
        },
      });

      if (!item) {
        throw new Error("产品不在该款式中");
      }

      await this.prisma.product_style_item.delete({
        where: { id: item.id },
      });

      return { success: true };
    } catch (e: any) {
      logger.error(
        "Error removing product from style",
        e instanceof Error ? e : new Error(String(e)),
      );
      throw new Error(`移除产品失败: ${e.message}`);
    }
  }

  // 更新产品在款式中的属性
  async updateProductInStyle(
    styleId: string,
    productId: string,
    data: Partial<ProductStyleItemUpdate>,
  ) {
    try {
      const item = await this.prisma.product_style_item.findFirst({
        where: {
          style_id: styleId,
          product_id: productId,
        },
      });

      if (!item) {
        throw new Error("产品不在该款式中");
      }

      const updateData: any = {
        updated_at: new Date(),
      };

      if ("versions" in data) {
        updateData.versions = JSON.stringify(data.versions || []);
      }
      if ("sort_order" in data) updateData.sort_order = data.sort_order;
      if ("is_primary" in data) updateData.is_primary = data.is_primary;
      if ("quantity" in data) updateData.quantity = data.quantity ?? null;
      if ("notes" in data) updateData.notes = data.notes ?? null;

      return await this.prisma.product_style_item.update({
        where: { id: item.id },
        data: updateData,
      });
    } catch (e: any) {
      logger.error(
        "Error updating product in style",
        e instanceof Error ? e : new Error(String(e)),
      );
      throw new Error(`更新产品失败: ${e.message}`);
    }
  }
}
