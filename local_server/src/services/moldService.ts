import fs from "fs/promises";
import path from "path";
import { v4 as uuidv4 } from "uuid";
import {
  GateType,
  HotRunnerType,
  MoldCreate,
  MoldQuery,
  MoldRequirementLevel,
  MoldStatus,
  MoldUpdate,
  RunnerType,
} from "../models/mold";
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

export class MoldService {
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
   * 注意：模具图片使用全局存储路径，不区分用户
   */
  async getStoragePath(): Promise<string> {
    let storagePath = String(process.env.APP_STORAGE_ROOT || "").trim()
      ? getStorageLayout().molds
      : "";

    // 对于模具图片，始终使用系统级别的存储设置，而不是用户特定的设置
    // 这确保所有用户都能访问相同的模具图片
    if (!storagePath && this.userSettingService) {
      try {
        // 尝试获取系统管理员的存储设置作为全局设置
        // 首先尝试 "system" 用户，如果不存在则使用传入的 userId
        const setting = await this.userSettingService
          .getByKey("system", UserSettingKeys.GENERAL_STORAGE_SETTINGS)
          .catch(() => null);

        if (setting && setting.setting_value?.baseStoragePath) {
          storagePath = path.join(
            setting.setting_value.baseStoragePath,
            "molds",
          );
        }
      } catch (err) {
        logger.warn("Failed to get storage settings, using default path");
      }
    }

    // 兜底默认路径
    if (!storagePath) {
      storagePath = getStorageLayout().molds;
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
      candidates.add(layout.molds);
      candidates.add(path.join(getLegacyUploadsRoot(), "molds"));

      if (this.userSettingService) {
        try {
          const setting = await this.userSettingService
            .getByKey("system", UserSettingKeys.GENERAL_STORAGE_SETTINGS)
            .catch(() => null);

          const baseStoragePath = setting?.setting_value?.baseStoragePath;
          if (baseStoragePath) {
            candidates.add(path.join(baseStoragePath, "molds"));
            candidates.add(baseStoragePath);
          }
        } catch (error) {
          const errMsg = error instanceof Error ? error.message : String(error);
          logger.warn(
            `Failed to get system storage settings for mold images: ${errMsg}`,
          );
        }
      }

      return Array.from(candidates);
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      logger.warn(
        `Failed to build storage path candidates for molds: ${errMsg}`,
      );
      return [await this.getStoragePath()];
    }
  }

  private async readImageFromCandidates(params: {
    fileNames: string[];
    directories: string[];
    mimeType?: string;
    moldNumber?: string;
  }): Promise<{ buffer: Buffer; mimeType: string } | null> {
    try {
      const { fileNames, directories, mimeType, moldNumber } = params;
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
            `getImage: Read file. Mold: ${moldNumber || "unknown"}, Path: ${filePath}`,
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
  private buildImageMetadata(mold: any) {
    const images = this.parseImages(mold?.images);

    // Ensure we work with a copy and standardized images array
    const newMold = { ...mold };
    if (images.length === 0) {
      newMold.images = [];
      return newMold;
    }

    const imagePathTemplate =
      config.apiPaths.mold.image || "/api/v1/molds/{id}/images/{index}";

    // #region agent log
    fetch("http://127.0.0.1:7242/ingest/6bdb34b7-ea44-4829-bf6f-2e670a816e45", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        location: "moldService.ts:141",
        message: "buildImageMetadata called",
        data: {
          moldId: mold.id,
          moldNumber: mold.mold_number,
          imagesCount: images.length,
          imagePathTemplate,
          firstImage: images[0],
        },
        timestamp: Date.now(),
        sessionId: "debug-session",
        hypothesisId: "H1,H2",
      }),
    }).catch(() => {});
    // #endregion

    newMold.images = images.map((img: any, index: number) => {
      if (!img) return img;
      const { base64, ...rest } = img;

      const url = imagePathTemplate
        .replace("{id}", mold.id)
        .replace("{index}", String(index));

      const metadata = {
        ...rest,
        url,
        has_image: !!(base64 || rest?.path || rest?.name || rest?.size),
      };

      // #region agent log
      fetch(
        "http://127.0.0.1:7242/ingest/6bdb34b7-ea44-4829-bf6f-2e670a816e45",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            location: "moldService.ts:169",
            message: "Image metadata built",
            data: {
              index,
              url,
              has_image: metadata.has_image,
              hasPath: !!rest?.path,
              hasBase64: !!base64,
              imgKeys: Object.keys(img),
            },
            timestamp: Date.now(),
            sessionId: "debug-session",
            hypothesisId: "H1,H2",
          }),
        },
      ).catch(() => {});
      // #endregion

      return metadata;
    });

    return newMold;
  }

  /**
   * 获取单张图片的二进制数据（支持磁盘读取和 Base64 回退）
   */
  async getImage(moldId: string, imageIndex: number) {
    try {
      const mold = await this.prisma.mold.findUnique({
        where: { id: moldId },
        select: { images: true, id: true, mold_number: true },
      });

      const images = this.parseImages(mold?.images);

      if (!mold || images.length === 0) {
        logger.warn(
          `getImage: Mold not found or no images. ID: ${moldId}, Index: ${imageIndex}`,
        );
        return null;
      }

      const targetImage = images[imageIndex];
      if (!targetImage) {
        logger.warn(
          `getImage: Image index out of bounds. ID: ${moldId}, Index: ${imageIndex}, Length: ${images.length}`,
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
          moldNumber: mold.mold_number,
        });

        if (image) {
          return image;
        }
      }

      // 2. 回退到 Base64
      if (targetImage.base64) {
        logger.info(
          `getImage: Reading from Base64 fallback. Mold: ${mold.mold_number}`,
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
        "MoldService.getImage error:",
        error instanceof Error ? error : new Error(String(error)),
      );
      return null;
    }
  }

  // Enum endpoints
  getStatuses(): string[] {
    return [
      MoldStatus.PLANNING,
      MoldStatus.IN_PROGRESS,
      MoldStatus.COMPLETED,
      MoldStatus.DELIVERED,
      MoldStatus.SCRAPPED,
    ];
  }

  getRequirementLevels(): string[] {
    return [
      MoldRequirementLevel.HIGH,
      MoldRequirementLevel.MEDIUM,
      MoldRequirementLevel.LOW,
    ];
  }

  getRunnerTypes(): string[] {
    return [RunnerType.COLD_RUNNER, RunnerType.HOT_RUNNER];
  }

  getGateTypes(): string[] {
    return [
      GateType.SPRUE_GATE,
      GateType.PIN_POINT_GATE,
      GateType.SUBMARINE_GATE,
      GateType.EDGE_GATE,
      GateType.FAN_GATE,
      GateType.OTHER,
    ];
  }

  getHotRunnerTypes(): string[] {
    return [
      HotRunnerType.VALVE,
      HotRunnerType.SEQUENCE,
      HotRunnerType.PIN_POINT,
      HotRunnerType.OPEN,
      HotRunnerType.OTHER,
    ];
  }

  async list(params: MoldQuery) {
    try {
      const page = params.page ?? 1;
      const size = params.size ?? 100;
      const skip = (page - 1) * size;

      const where: any = {};

      // Search filter
      const search = params.search || params.q;
      const searchIds = await searchIndexedEntityIds(
        this.prisma,
        "mold",
        search,
      );
      if (searchIds) {
        if (searchIds.length === 0) return { data: [], count: 0 };
        where.id = { in: searchIds };
      } else if (search && search.trim()) {
        const searchKeyword = search.trim();
        const searchOrConditions = {
          OR: [
            { mold_number: { contains: searchKeyword } },
            { mold_name: { contains: searchKeyword } },
            { mold_type: { contains: searchKeyword } },
            { location: { contains: searchKeyword } },
            { technical_requirements: { contains: searchKeyword } },
            { shared_info: { contains: searchKeyword } },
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

      if (params.status) where.status = params.status;
      if (params.customer_id) where.customer_id = params.customer_id;
      if (params.quotation_id) where.quotation_id = params.quotation_id;
      if (params.steel_id) where.steel_id = params.steel_id;
      if (params.plastic_id) where.plastic_id = params.plastic_id;
      if (params.requirement_level)
        where.requirement_level = params.requirement_level;

      if (params.start_date) {
        where.created_at = { gte: new Date(params.start_date) };
      }
      if (params.end_date) {
        where.created_at = {
          ...where.created_at,
          lte: new Date(params.end_date),
        };
      }

      const [rawItems, count] = await Promise.all([
        this.prisma.mold.findMany({
          where,
          ...(searchIds ? {} : { skip, take: size }),
          orderBy: { created_at: "desc" },
        }),
        this.prisma.mold.count({ where }),
      ]);
      const items = searchIds
        ? sortRowsBySearchIds(rawItems, searchIds).slice(skip, skip + size)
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
      const mold = await this.prisma.mold.findUnique({ where: { id } });
      return this.buildImageMetadata(mold);
    } catch {
      return null;
    }
  }

  async create(data: MoldCreate) {
    const now = new Date();

    // Validate customer exists (if customer table exists)
    if (data.customer_id) {
      try {
        const customer = await this.prisma.customer.findUnique({
          where: { id: data.customer_id },
        });
        if (!customer) {
          throw new Error("Customer not found");
        }
      } catch (e: any) {
        if (e.message === "Customer not found") throw e;
        // Table might not exist yet, continue
      }
    }

    // Check if mold_number already exists
    try {
      const existing = await this.prisma.mold.findFirst({
        where: { mold_number: data.mold_number },
      });
      if (existing) {
        throw new Error("Mold with this number already exists");
      }
    } catch (e: any) {
      if (e.message === "Mold with this number already exists") throw e;
    }

    // 处理图片：如果是 base64 则保存到磁盘
    const processedImages = await this.processImages(data.images || []);

    try {
      const newItem = await this.prisma.mold.create({
        data: {
          mold_number: data.mold_number,
          mold_name: data.mold_name,
          mold_year: data.mold_year ?? new Date().getFullYear(),
          mold_type: data.mold_type || null,
          requirement_level: data.requirement_level || null,
          customer_id: data.customer_id,
          quotation_id: data.quotation_id || null,
          steel_id: data.steel_id || null,
          plastic_id: data.plastic_id || null,
          project_start_date: data.project_start_date
            ? new Date(data.project_start_date)
            : null,
          planned_delivery_date: data.planned_delivery_date
            ? new Date(data.planned_delivery_date)
            : null,
          actual_delivery_date: data.actual_delivery_date
            ? new Date(data.actual_delivery_date)
            : null,
          mold_transfer_date: data.mold_transfer_date
            ? new Date(data.mold_transfer_date)
            : null,
          cavity_number: data.cavity_number || null,
          mold_size: data.mold_size || null,
          mold_material: data.mold_material || null,
          mold_life_shots: data.mold_life_shots || null,
          runner_type: data.runner_type || null,
          gate_type: data.gate_type || null,
          gate_count: data.gate_count || null,
          hot_runner_type: data.hot_runner_type || null,
          status: data.status || MoldStatus.PLANNING,
          location: data.location || null,
          maintenance_cycle: data.maintenance_cycle || null,
          last_maintenance_date: data.last_maintenance_date
            ? new Date(data.last_maintenance_date)
            : null,
          technical_requirements: data.technical_requirements || null,
          design_files: data.design_files || [],
          estimated_cost: data.estimated_cost || null,
          actual_cost: data.actual_cost || null,
          shared_info: data.shared_info || null,
          notes: data.notes || null,
          is_active: data.is_active ?? true,
          attributes: data.attributes || {},
          images: processedImages,
          created_at: now,
          updated_at: now,
        },
      });
      await syncSearchIndexForRow(this.prisma, "mold", newItem);
      return this.buildImageMetadata(newItem);
    } catch (e: any) {
      throw new Error(`Error creating mold: ${e.message}`);
    }
  }

  async update(id: string, data: MoldUpdate) {
    const now = new Date();

    // Check if mold exists
    const existing = await this.prisma.mold.findUnique({ where: { id } });
    if (!existing) {
      throw new Error("Mold not found");
    }

    // Check mold_number uniqueness if changed
    if (data.mold_number && data.mold_number !== existing.mold_number) {
      const duplicate = await this.prisma.mold.findFirst({
        where: { mold_number: data.mold_number, id: { not: id } },
      });
      if (duplicate) {
        throw new Error("Mold with this number already exists");
      }
    }

    const updateData: any = {};
    if ("mold_name" in data) updateData.mold_name = data.mold_name;
    if ("mold_number" in data) updateData.mold_number = data.mold_number;
    if ("mold_year" in data) updateData.mold_year = data.mold_year;
    if ("mold_type" in data) updateData.mold_type = data.mold_type || null;
    if ("requirement_level" in data)
      updateData.requirement_level = data.requirement_level || null;
    if ("customer_id" in data) updateData.customer_id = data.customer_id;
    if ("quotation_id" in data)
      updateData.quotation_id = data.quotation_id || null;
    if ("steel_id" in data) updateData.steel_id = data.steel_id || null;
    if ("plastic_id" in data) updateData.plastic_id = data.plastic_id || null;
    if ("project_start_date" in data)
      updateData.project_start_date = data.project_start_date
        ? new Date(data.project_start_date)
        : null;
    if ("planned_delivery_date" in data)
      updateData.planned_delivery_date = data.planned_delivery_date
        ? new Date(data.planned_delivery_date)
        : null;
    if ("actual_delivery_date" in data)
      updateData.actual_delivery_date = data.actual_delivery_date
        ? new Date(data.actual_delivery_date)
        : null;
    if ("mold_transfer_date" in data)
      updateData.mold_transfer_date = data.mold_transfer_date
        ? new Date(data.mold_transfer_date)
        : null;
    if ("cavity_number" in data)
      updateData.cavity_number = data.cavity_number || null;
    if ("mold_size" in data) updateData.mold_size = data.mold_size || null;
    if ("mold_material" in data)
      updateData.mold_material = data.mold_material || null;
    if ("mold_life_shots" in data)
      updateData.mold_life_shots = data.mold_life_shots || null;
    if ("runner_type" in data)
      updateData.runner_type = data.runner_type || null;
    if ("gate_type" in data) updateData.gate_type = data.gate_type || null;
    if ("gate_count" in data) updateData.gate_count = data.gate_count || null;
    if ("hot_runner_type" in data)
      updateData.hot_runner_type = data.hot_runner_type || null;
    if ("status" in data) updateData.status = data.status;
    if ("location" in data) updateData.location = data.location || null;
    if ("maintenance_cycle" in data)
      updateData.maintenance_cycle = data.maintenance_cycle || null;
    if ("last_maintenance_date" in data)
      updateData.last_maintenance_date = data.last_maintenance_date
        ? new Date(data.last_maintenance_date)
        : null;
    if ("technical_requirements" in data)
      updateData.technical_requirements = data.technical_requirements || null;
    if ("design_files" in data)
      updateData.design_files = data.design_files || [];
    if ("estimated_cost" in data)
      updateData.estimated_cost = data.estimated_cost || null;
    if ("actual_cost" in data)
      updateData.actual_cost = data.actual_cost || null;
    if ("shared_info" in data)
      updateData.shared_info = data.shared_info || null;
    if ("notes" in data) updateData.notes = data.notes || null;
    if ("is_active" in data) updateData.is_active = data.is_active ?? true;
    if ("attributes" in data) updateData.attributes = data.attributes || {};

    // 处理图片更新
    if ("images" in data) {
      updateData.images = await this.processImages(data.images || []);
    }

    updateData.updated_at = now;

    try {
      const updatedItem = await this.prisma.mold.update({
        where: { id },
        data: updateData,
      });
      await syncSearchIndexForRow(this.prisma, "mold", updatedItem);
      return this.buildImageMetadata(updatedItem);
    } catch (e: any) {
      throw new Error(`Error updating mold: ${e.message}`);
    }
  }

  async remove(id: string) {
    const existing = await this.prisma.mold.findUnique({
      where: { id },
      select: { images: true },
    });
    if (!existing) {
      throw new Error("Mold not found");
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
              `Failed to delete image file during mold removal: ${filePath} - ${errMsg}`,
            );
          }
        }
      }
    }

    try {
      await this.prisma.mold.delete({ where: { id } });
      await removeSearchIndexForEntity(this.prisma, "mold", id);
      return { message: "Mold deleted successfully" };
    } catch (e: any) {
      throw new Error(`Error deleting mold: ${e.message}`);
    }
  }

  async getMoldProducts(moldId: string) {
    try {
      const mold = await this.getById(moldId);
      if (!mold) {
        throw new Error("Mold not found");
      }

      const products = await this.prisma.product.findMany({
        where: { mold_id: moldId },
      });

      return {
        mold: {
          id: mold.id,
          mold_name: mold.mold_name,
          mold_number: mold.mold_number,
          images: mold.images,
        },
        products,
        count: products.length,
      };
    } catch (e: any) {
      throw new Error(`Error getting mold products: ${e.message}`);
    }
  }

  /**
   * 迁移图片数据：
   * 1. 将 image_data (Base64) 转换为文件并存入 images 数组
   * 2. 将 images 数组中的 Base64 图片存入磁盘
   * 3. 如果提供了 newPath，将旧路径文件移动到新路径
   */
  async migrateImages(_userId: string, targetPath?: string) {
    const currentPath = await this.getStoragePath();
    const destinationPath = targetPath || currentPath;

    const isMovingDirectory = !!(targetPath && targetPath !== currentPath);
    if (isMovingDirectory) {
      await fs.mkdir(destinationPath, { recursive: true });
    }

    // 获取所有模具
    const molds = await this.prisma.mold.findMany();

    let migratedCount = 0;
    let fileMovedCount = 0;

    for (const mold of molds) {
      let moldChanged = false;
      const images = [...this.parseImages(mold.images)];

      // 1. 处理旧版 image_data (Base64 string)
      if (mold.image_data) {
        try {
          const base64Str = mold.image_data;
          const matches = base64Str.match(
            /^data:([A-Za-z0-9+/\\.-]+);base64,(.+)$/,
          );
          const dataPart =
            matches?.[2] || base64Str.replace(/^data:[^;]+;base64,/, "");
          const buffer = Buffer.from(dataPart, "base64");
          const fileName = `${uuidv4()}.jpg`; // 默认为jpg
          const filePath = path.join(destinationPath, fileName);

          await fs.writeFile(filePath, buffer);

          images.push({
            name: "image.jpg",
            path: fileName,
            type: "image/jpeg",
            size: buffer.length,
            upload_time: new Date().toISOString(),
          });
          moldChanged = true;
        } catch (e) {
          logger.error(
            `Migration Failed (Legacy Base64 -> Disk) for mold ${mold.id}`,
            e instanceof Error ? e : new Error(String(e)),
          );
        }
      }

      // 2. 处理 images 数组中的 Base64 和文件移动
      const updatedImages = await Promise.all(
        images.map(async (img: any) => {
          const currentImg = { ...img };

          // A: Base64 -> Disk
          if (currentImg.base64) {
            try {
              const matches = currentImg.base64.match(
                /^data:([A-Za-z0-9+/\\.-]+);base64,(.+)$/,
              );
              const dataPart =
                matches?.[2] ||
                currentImg.base64.replace(/^data:[^;]+;base64,/, "");
              const buffer = Buffer.from(dataPart, "base64");

              const ext = currentImg.type?.split("/")[1] || "jpg";
              const fileName = `${uuidv4()}.${ext}`;
              const filePath = path.join(destinationPath, fileName);

              await fs.writeFile(filePath, buffer);

              delete currentImg.base64;
              currentImg.path = fileName;
              moldChanged = true;
            } catch (e) {
              logger.error(
                `Migration Failed (Array Base64 -> Disk) for mold ${mold.id}`,
                e instanceof Error ? e : new Error(String(e)),
              );
            }
          }
          // B: 旧路径 -> 新路径
          else if (isMovingDirectory && currentImg.path) {
            const oldFile = path.join(currentPath, currentImg.path);
            const newFile = path.join(destinationPath, currentImg.path);

            try {
              await fs.access(oldFile);
              await fs.copyFile(oldFile, newFile);
              // await fs.unlink(oldFile); // Optional: delete old file
              fileMovedCount++;
              moldChanged = true;
            } catch (e) {
              logger.warn(
                `Migration Warn (Move File) for mold ${mold.id}: file ${oldFile} not found`,
              );
            }
          }

          return currentImg;
        }),
      );

      if (moldChanged) {
        await this.prisma.mold.update({
          where: { id: mold.id },
          data: {
            image_data: null, // Clear legacy data
            images: updatedImages,
          },
        });
        migratedCount++;
      }
    }

    return {
      success: true,
      moldsAffected: migratedCount,
      filesMoved: fileMovedCount,
      newPath: destinationPath,
    };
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
   * 创建模具版本快照
   */
  async createVersion(
    moldId: string,
    params: {
      change_description?: string;
      change_type?: string;
      custom_version?: string;
      images?: any[];
    },
    userId?: string,
  ) {
    const mold = await this.prisma.mold.findUnique({
      where: { id: moldId },
    });

    if (!mold) {
      throw new Error("模具不存在");
    }

    // 处理版本号：使用自定义版本号或自动递增
    const newVersion = params.custom_version
      ? params.custom_version.trim()
      : this.incrementVersion(mold.current_version);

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
              const filename = `${moldId}_v${newVersion.replace(/\./g, "_")}_${Date.now()}_${index}.${ext}`;
              const filepath = path.join(versionImagePath, filename);
              await fs.writeFile(filepath, base64Data, "base64");
              return {
                filename,
                path: `/api/v1/molds/${moldId}/versions/images/${filename}`,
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
      mold_id: moldId,
      version: newVersion,
      revision: mold.revision,
      change_type: params.change_type || "manual",
      change_description: params.change_description,
      changed_fields: "[]",
      snapshot_data: JSON.stringify(mold),
      images: JSON.stringify(imageMetadata),
      created_by: userId,
    };

    const version = await this.prisma.mold_version.create({
      data: versionData,
    });

    // 更新主记录的revision和current_version
    await this.prisma.mold.update({
      where: { id: moldId },
      data: {
        revision: mold.revision + 1,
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
   * 获取模具版本历史列表
   */
  async getVersionHistory(moldId: string) {
    const versions = await this.prisma.mold_version.findMany({
      where: { mold_id: moldId },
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
    const version = await this.prisma.mold_version.findUnique({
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
   * 从版本快照恢复模具数据（不包含id、created_at等系统字段）
   */
  async restoreFromVersion(moldId: string, versionId: string, userId?: string) {
    const version = await this.getVersionById(versionId);
    if (!version) {
      throw new Error("版本不存在");
    }

    // 创建当前版本快照（恢复前备份）
    await this.createVersion(
      moldId,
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
    return await this.update(moldId, restoreData);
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
