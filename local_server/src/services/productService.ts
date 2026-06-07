import fs from "fs/promises";
import path from "path";
import { v4 as uuidv4 } from "uuid";
import {
  ProductCreate,
  ProductQuery,
  ProductUpdate,
  ProductStatus,
} from "../models/product";
import { UserSettingKeys } from "../models/userSetting";
import config from "../../../config";
import logger from "../utils/logger";
import { getLegacyUploadsRoot, getStorageLayout } from "../utils/storagePaths";
import {
  removeSearchIndexForEntity,
  searchIndexedEntityIds,
  sortRowsBySearchIds,
  syncSearchIndexForRow,
} from "./searchIndexService";

export class ProductService {
  private prisma: any;
  private userSettingService: any;

  constructor(prisma: any, userSettingService?: any) {
    this.prisma = prisma;
    this.userSettingService = userSettingService;
  }

  setUserSettingService(service: any) {
    this.userSettingService = service;
  }

  private parseImages(images: any): any[] {
    if (!images) return [];
    if (Array.isArray(images)) return images;
    if (typeof images === "string") {
      try {
        const parsed = JSON.parse(images);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }
    return [];
  }

  /**
   * 获取文件存储根路径
   * 注意：产品图片使用全局存储路径，不区分用户
   */
  async getStoragePath(): Promise<string> {
    let storagePath = String(process.env.APP_STORAGE_ROOT || "").trim()
      ? getStorageLayout().products
      : "";

    // 使用系统级别的存储设置
    if (!storagePath && this.userSettingService) {
      try {
        const setting = await this.userSettingService
          .getByKey("system", UserSettingKeys.GENERAL_STORAGE_SETTINGS)
          .catch(() => null);

        if (setting && setting.setting_value?.baseStoragePath) {
          storagePath = path.join(
            setting.setting_value.baseStoragePath,
            "products",
          );
        }
      } catch (err) {
        logger.warn("Failed to get storage settings, using default path");
      }
    }

    // 兜底默认路径
    if (!storagePath) {
      storagePath = getStorageLayout().products;
    }

    // 确保目录存在
    try {
      await fs.mkdir(storagePath, { recursive: true });
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      logger.error(`Failed to create storage directory: ${storagePath}`, error);
    }

    return storagePath;
  }

  /**
   * 获取可能的存储目录候选（兼容旧路径）
   */
  private async getStoragePathCandidates(): Promise<string[]> {
    try {
      const candidates = new Set<string>();

      const layout = getStorageLayout();
      candidates.add(layout.products);
      candidates.add(path.join(getLegacyUploadsRoot(), "products"));

      if (this.userSettingService) {
        try {
          const setting = await this.userSettingService
            .getByKey("system", UserSettingKeys.GENERAL_STORAGE_SETTINGS)
            .catch(() => null);

          const baseStoragePath = setting?.setting_value?.baseStoragePath;
          if (baseStoragePath) {
            candidates.add(path.join(baseStoragePath, "products"));
            candidates.add(baseStoragePath);
          }
        } catch (error) {
          const errMsg = error instanceof Error ? error.message : String(error);
          logger.warn(
            `Failed to get system storage settings for product images: ${errMsg}`,
          );
        }
      }

      return Array.from(candidates);
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      logger.warn(
        `Failed to build storage path candidates for products: ${errMsg}`,
      );
      return [await this.getStoragePath()];
    }
  }

  private async readImageFromCandidates(params: {
    fileNames: string[];
    directories: string[];
    mimeType?: string;
    productNumber?: string;
  }): Promise<{ buffer: Buffer; mimeType: string } | null> {
    try {
      const { fileNames, directories, mimeType, productNumber } = params;
      const candidatePaths = new Set<string>();

      fileNames.forEach((name) => {
        if (!name) return;
        if (path.isAbsolute(name)) {
          candidatePaths.add(name);
          return;
        }

        directories.forEach((dir) => {
          candidatePaths.add(path.join(dir, name));
        });
      });

      for (const filePath of candidatePaths) {
        try {
          const buffer = await fs.readFile(filePath);
          const resolvedMimeType = mimeType || "image/jpeg";
          logger.info(
            `getImage: Read file. Product: ${productNumber || "unknown"}, Path: ${filePath}`,
          );
          return { buffer, mimeType: resolvedMimeType };
        } catch (error) {
          const errMsg = error instanceof Error ? error.message : String(error);
          logger.warn(`getImage: File not found at ${filePath} - ${errMsg}`);
        }
      }

      return null;
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      logger.warn(
        `getImage: Failed to read image from candidate paths: ${errMsg}`,
      );
      return null;
    }
  }

  /**
   * 处理图片列表：将 base64 图片保存到磁盘，并返回更新后的图片元数据
   */
  private async processImages(images: any[]): Promise<any[]> {
    if (!images || !Array.isArray(images)) return [];

    const storagePath = await this.getStoragePath();

    return await Promise.all(
      images.map(async (img) => {
        // 如果没有 base64，说明已经是存储在磁盘的图片或不需要处理
        if (!img.base64) return img;

        try {
          const matches = img.base64.match(
            /^data:([A-Za-z0-9+/\-.]+);base64,(.+)$/,
          );
          const dataPart =
            matches?.[2] || img.base64.replace(/^data:[^;]+;base64,/, "");
          const buffer = Buffer.from(dataPart, "base64");

          // 生成唯一文件名
          const ext = img.type?.split("/")[1] || "jpg";
          const fileName = `${uuidv4()}.${ext}`;
          const filePath = path.join(storagePath, fileName);

          await fs.writeFile(filePath, buffer);

          // 返回不含 base64 的元数据，添加 path 字段描述磁盘位置
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { base64, ...rest } = img;
          return {
            ...rest,
            path: fileName, // 只存相对文件名
            uploaded_at: new Date().toISOString(),
          };
        } catch (err) {
          logger.error(
            "Failed to save image to disk",
            err instanceof Error ? err : new Error(String(err)),
          );
          return img; // 失败则保留一样（可能带 base64）
        }
      }),
    );
  }

  /**
   * 构建无 base64 的图片元数据，提供可访问的流式 URL
   */
  private buildImageMetadata(product: any) {
    const images = this.parseImages(product?.images);

    // Ensure we work with a copy and standardized images array
    const newProduct = { ...product };
    if (images.length === 0) {
      newProduct.images = [];
      return newProduct;
    }

    const imagePathTemplate =
      config.apiPaths.product.image || "/api/v1/products/{id}/images/{index}";

    newProduct.images = images.map((img: any, index: number) => {
      if (!img) return img;
      const { base64, ...rest } = img;

      const url = imagePathTemplate
        .replace("{id}", product.id)
        .replace("{index}", String(index));

      const metadata = {
        ...rest,
        url,
        has_image: !!(base64 || rest?.path || rest?.name || rest?.size),
      };

      return metadata;
    });

    return newProduct;
  }

  /**
   * 获取单张图片的二进制数据（支持磁盘读取和 Base64 回退）
   */
  async getImage(productId: string, imageIndex: number) {
    try {
      const product = await this.prisma.product.findUnique({
        where: { id: productId },
        select: { images: true, id: true, product_number: true },
      });

      const images = this.parseImages(product?.images);

      if (!product || images.length === 0) {
        logger.warn(
          `getImage: Product not found or no images. ID: ${productId}, Index: ${imageIndex}`,
        );
        return null;
      }

      const targetImage = images[imageIndex];
      if (!targetImage) {
        logger.warn(
          `getImage: Image index out of bounds. ID: ${productId}, Index: ${imageIndex}, Length: ${images.length}`,
        );
        return null;
      }

      // 1. 尝试从磁盘读取（兼容旧目录结构）
      if (targetImage.path) {
        const storageCandidates = await this.getStoragePathCandidates();
        const fileNames = [
          targetImage.path,
          path.basename(targetImage.path),
        ].filter(Boolean);

        const image = await this.readImageFromCandidates({
          fileNames,
          directories: storageCandidates,
          mimeType: targetImage.type,
          productNumber: product.product_number,
        });

        if (image) {
          return image;
        }
      }

      // 2. 回退到 Base64
      if (targetImage.base64) {
        logger.info(
          `getImage: Reading from Base64 fallback. Product: ${product.product_number}`,
        );
        const base64String = targetImage.base64;
        const matches = base64String.match(
          /^data:([A-Za-z0-9+/\\.-]+);base64,(.+)$/,
        );

        const mimeType = matches?.[1] || "image/jpeg";
        const dataPart =
          matches?.[2] || base64String.replace(/^data:[^;]+;base64,/, "");
        const buffer = Buffer.from(dataPart, "base64");

        return { buffer, mimeType };
      }

      logger.warn(`getImage: No path or base64 found for image.`);
      return null;
    } catch (error) {
      logger.error(
        "ProductService.getImage error:",
        error instanceof Error ? error : new Error(String(error)),
      );
      return null;
    }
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

      // 搜索功能：在多个字段中搜索关键词
      const searchIds = await searchIndexedEntityIds(
        this.prisma,
        "product",
        params.search,
      );
      if (searchIds) {
        if (searchIds.length === 0) return { data: [], count: 0 };
        where.id = { in: searchIds };
      } else if (params.search && params.search.trim()) {
        const searchKeyword = params.search.trim();
        const searchOrConditions = {
          OR: [
            { product_number: { contains: searchKeyword } },
            { product_name: { contains: searchKeyword } },
            { product_type: { contains: searchKeyword } },
            { quality_requirements: { contains: searchKeyword } },
            { notes: { contains: searchKeyword } },
          ],
        };

        if (Object.keys(where).length > 0) {
          const existingConditions = { ...where };
          Object.keys(where).forEach((key) => delete where[key]);
          Object.assign(where, {
            AND: [existingConditions, searchOrConditions],
          });
        } else {
          Object.assign(where, searchOrConditions);
        }
      }

      const [rawItems, count] = await Promise.all([
        this.prisma.product.findMany({
          where,
          ...(searchIds ? {} : { skip, take: limit }),
          orderBy: { created_at: "desc" },
        }),
        this.prisma.product.count({ where }),
      ]);
      const items = searchIds
        ? sortRowsBySearchIds(rawItems, searchIds).slice(skip, skip + limit)
        : rawItems;

      // 处理图片 URL
      const data = items.map((item: any) => this.buildImageMetadata(item));

      return { data, count };
    } catch {
      return { data: [], count: 0 };
    }
  }

  async getById(id: string) {
    try {
      const product = await this.prisma.product.findUnique({ where: { id } });
      return this.buildImageMetadata(product);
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
      const existing = await this.prisma.product.findFirst({
        where: { product_number: data.product_number },
      });
      if (existing) {
        throw new Error("产品编号已存在");
      }
    } catch (e: any) {
      if (e.message === "产品编号已存在") throw e;
    }

    // 处理图片：如果是 base64 则保存到磁盘
    const processedImages = await this.processImages(data.images || []);

    try {
      const newItem = await this.prisma.product.create({
        data: {
          product_number: data.product_number,
          product_name: data.product_name,
          product_type: data.product_type,
          customer_id: data.customer_id,
          quotation_id: data.quotation_id || null,
          mold_id: data.mold_id || null,
          plastic_id: data.plastic_id || null,
          images: processedImages,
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
      await syncSearchIndexForRow(this.prisma, "product", newItem);
      return this.buildImageMetadata(newItem);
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
      const duplicate = await this.prisma.product.findFirst({
        where: { product_number: data.product_number, id: { not: id } },
      });
      if (duplicate) {
        throw new Error("产品编号已存在");
      }
    }

    // 处理图片：如果是 base64 则保存到磁盘
    const processedImages =
      "images" in data
        ? await this.processImages(data.images || [])
        : undefined;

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
    if (processedImages !== undefined) updateData.images = processedImages;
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
      const updatedItem = await this.prisma.product.update({
        where: { id },
        data: updateData,
      });
      await syncSearchIndexForRow(this.prisma, "product", updatedItem);
      return this.buildImageMetadata(updatedItem);
    } catch (e: any) {
      throw new Error(`Error updating product: ${e.message}`);
    }
  }

  async remove(id: string) {
    const existing = await this.prisma.product.findUnique({
      where: { id },
      select: { images: true },
    });
    if (!existing) {
      throw new Error("产品不存在");
    }

    // 删除磁盘文件
    const images = this.parseImages(existing.images);
    if (images.length > 0) {
      const storagePath = await this.getStoragePath();

      for (const img of images) {
        if (img.path) {
          const filePath = path.join(storagePath, img.path);
          try {
            await fs.unlink(filePath);
            logger.info(`Deleted image file: ${filePath}`);
          } catch (err) {
            const errMsg = err instanceof Error ? err.message : String(err);
            logger.warn(
              `Failed to delete image file during product removal: ${filePath} - ${errMsg}`,
            );
          }
        }
      }
    }

    try {
      // Note: In the Python version, there was cascade deletion logic
      // for related assemblies and projects. For now, we'll just delete the product.
      // TODO: Add cascade deletion logic if needed
      await this.prisma.product.delete({ where: { id } });
      await removeSearchIndexForEntity(this.prisma, "product", id);
      return { message: "产品删除成功" };
    } catch (e: any) {
      throw new Error(`Error deleting product: ${e.message}`);
    }
  }

  // ==================== Version Management ====================

  /**
   * 自动递增版本号
   */
  private incrementVersion(currentVersion: string): string {
    const parts = currentVersion.split(".");
    if (parts.length === 2) {
      const major = parseInt(parts[0], 10);
      const minor = parseInt(parts[1], 10);
      return `${major}.${minor + 1}`;
    }
    // 默认递增
    return `${parseFloat(currentVersion) + 0.1}`;
  }

  /**
   * 创建产品版本快照
   */
  async createVersion(
    productId: string,
    params: {
      change_description?: string;
      change_type?: string;
      custom_version?: string;
      images?: any[];
    },
    userId?: string,
  ) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
    });

    if (!product) {
      throw new Error("产品不存在");
    }

    // 处理版本号：使用自定义版本号或自动递增
    const newVersion = params.custom_version
      ? params.custom_version.trim()
      : this.incrementVersion(product.current_version);

    // 处理图片保存到磁盘
    let imageMetadata: any[] = [];
    if (params.images && params.images.length > 0) {
      const storagePath = await this.getStoragePath();
      const versionImagePath = path.join(storagePath, "versions");
      await fs.mkdir(versionImagePath, { recursive: true });

      imageMetadata = await Promise.all(
        params.images.map(async (img, index) => {
          if (typeof img === "string" && img.startsWith("data:image/")) {
            // Base64图片
            const matches = img.match(/^data:image\/(\w+);base64,(.+)$/);
            if (matches) {
              const ext = matches[1];
              const base64Data = matches[2];
              const filename = `${productId}_v${newVersion.replace(/\./g, "_")}_${Date.now()}_${index}.${ext}`;
              const filepath = path.join(versionImagePath, filename);
              await fs.writeFile(filepath, base64Data, "base64");
              return {
                filename,
                path: `/api/v1/products/${productId}/versions/images/${filename}`,
                size: Buffer.from(base64Data, "base64").length,
                mimeType: `image/${ext}`,
              };
            }
          }
          return null;
        }),
      );
      imageMetadata = imageMetadata.filter((img) => img !== null);
    }

    const versionData = {
      product_id: productId,
      version: newVersion,
      revision: product.revision,
      change_type: params.change_type || "manual",
      change_description: params.change_description,
      changed_fields: "[]",
      snapshot_data: JSON.stringify(product),
      images: JSON.stringify(imageMetadata),
      created_by: userId,
    };

    const version = await this.prisma.product_version.create({
      data: versionData,
    });

    // 更新主记录的revision和current_version
    await this.prisma.product.update({
      where: { id: productId },
      data: {
        revision: product.revision + 1,
        current_version: newVersion,
      },
    });

    return {
      ...version,
      changed_fields: JSON.parse(version.changed_fields),
      snapshot_data: JSON.parse(version.snapshot_data),
      images: JSON.parse(version.images),
    };
  }

  /**
   * 获取产品版本历史列表
   */
  async getVersionHistory(productId: string) {
    const versions = await this.prisma.product_version.findMany({
      where: { product_id: productId },
      orderBy: { created_at: "desc" },
    });

    return versions.map((v: any) => ({
      ...v,
      changed_fields: JSON.parse(v.changed_fields || "[]"),
      snapshot_data: JSON.parse(v.snapshot_data || "{}"),
      images: JSON.parse(v.images || "[]"),
    }));
  }

  /**
   * 获取单个版本详情
   */
  async getVersionById(versionId: string) {
    const version = await this.prisma.product_version.findUnique({
      where: { id: versionId },
    });

    if (!version) return null;

    return {
      ...version,
      changed_fields: JSON.parse(version.changed_fields || "[]"),
      snapshot_data: JSON.parse(version.snapshot_data || "{}"),
      images: JSON.parse(version.images || "[]"),
    };
  }

  /**
   * 从版本快照恢复产品数据（不包含id、created_at等系统字段）
   */
  async restoreFromVersion(
    productId: string,
    versionId: string,
    userId?: string,
  ) {
    const version = await this.getVersionById(versionId);
    if (!version) {
      throw new Error("版本不存在");
    }

    // 创建当前版本快照（恢复前备份）
    await this.createVersion(
      productId,
      {
        change_description: `恢复到版本 ${version.version}`,
        change_type: "restore",
      },
      userId,
    );

    const snapshotData = version.snapshot_data;
    // 排除系统字段
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { id, created_at, updated_at, versions, ...restoreData } =
      snapshotData;

    // 更新主记录
    return await this.update(productId, restoreData);
  }

  /**
   * 获取版本图片
   */
  async getVersionImage(filename: string): Promise<{
    buffer: Buffer;
    mimeType: string;
  } | null> {
    try {
      const storagePath = await this.getStoragePath();
      const versionImagePath = path.join(storagePath, "versions");
      const imagePath = path.join(versionImagePath, filename);

      // 检查文件是否存在
      try {
        await fs.access(imagePath);
      } catch {
        logger.warn(`Version image file not found: ${imagePath}`);
        return null;
      }

      const buffer = await fs.readFile(imagePath);

      // 根据文件扩展名确定MIME类型
      const ext = path.extname(filename).toLowerCase();
      const mimeTypes: Record<string, string> = {
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".png": "image/png",
        ".gif": "image/gif",
        ".webp": "image/webp",
      };
      const mimeType = mimeTypes[ext] || "image/jpeg";

      return { buffer, mimeType };
    } catch (error) {
      logger.error(
        "Error reading version image:",
        error instanceof Error ? error : new Error(String(error)),
      );
      return null;
    }
  }
}
