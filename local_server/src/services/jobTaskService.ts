import fs from "fs/promises";
import path from "path";
import { v4 as uuidv4 } from "uuid";
import {
  DrawingUploadStatus,
  JobTaskCreate,
  JobTaskMoveRequest,
  JobTaskPriority,
  JobTaskStatus,
  JobTaskType,
  JobTaskUpdate,
  ProductUpdateStatus,
} from "../models/jobTask";
import { UserSettingKeys } from "../models/userSetting";
import config from "../../../config";
import logger from "../utils/logger";
import type { MoldService } from "./moldService";
import { getStorageLayout } from "../utils/storagePaths";
import {
  removeSearchIndexForEntity,
  searchIndexedEntityIds,
  sortRowsBySearchIds,
  syncSearchIndexForRow,
} from "./searchIndexService";

type AiWorkflowEventEmitter = (
  userId: string,
  eventType: string,
  payload: Record<string, any>,
) => void | Promise<void>;

export class JobTaskService {
  private prisma: any; // Use any to support extended client
  private userSettingService: any; // Added for storage path settings
  private moldService?: MoldService; // Added for mold version creation
  private aiWorkflowEventEmitter: AiWorkflowEventEmitter | null = null;

  constructor(
    prisma: any,
    userSettingService?: any,
    moldService?: MoldService,
  ) {
    this.prisma = prisma;
    this.userSettingService = userSettingService;
    this.moldService = moldService;
  }

  setUserSettingService(service: any) {
    this.userSettingService = service;
  }

  setAiWorkflowEventEmitter(emitter: AiWorkflowEventEmitter) {
    this.aiWorkflowEventEmitter = emitter;
  }

  private emitAiWorkflowEvent(
    userId: string | undefined,
    eventType: string,
    payload: Record<string, any>,
  ) {
    if (!userId || !this.aiWorkflowEventEmitter) return;
    void Promise.resolve(
      this.aiWorkflowEventEmitter(userId, eventType, payload),
    ).catch((error) => {
      logger.warn(
        `[JobTaskService] Failed to emit AI workflow event ${eventType}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    });
  }

  private emitTaskStatusChanged(
    userId: string | undefined,
    before: any,
    after: any,
  ) {
    if (!before || !after || before.status === after.status) return;
    this.emitAiWorkflowEvent(userId, "task_status_changed", {
      taskId: after.id,
      title: after.title,
      fromStatus: before.status,
      toStatus: after.status,
      assignedToId: after.assigned_to_id || null,
      updatedAt: after.updated_at,
      source: "job-task-service",
    });
  }

  /**
   * 获取文件存储根路径
   */
  async getStoragePath(userId: string): Promise<string> {
    let storagePath = String(process.env.APP_STORAGE_ROOT || "").trim()
      ? getStorageLayout().jobTasks
      : "";

    if (!storagePath && this.userSettingService) {
      const setting = await this.userSettingService.getByKey(
        userId,
        UserSettingKeys.GENERAL_STORAGE_SETTINGS,
      );
      if (setting && setting.setting_value?.baseStoragePath) {
        storagePath = path.join(
          setting.setting_value.baseStoragePath,
          "job-tasks",
        );
      }
    }

    // 兜底默认路径: 生产环境使用 userData 持久化目录
    if (!storagePath) {
      storagePath = getStorageLayout().jobTasks;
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

  // Enums as maps
  getStatuses() {
    return {
      IN_PROGRESS: JobTaskStatus.IN_PROGRESS,
      PENDING: JobTaskStatus.PENDING,
      PAUSED: JobTaskStatus.PAUSED,
      COMPLETED: JobTaskStatus.COMPLETED,
      ARCHIVED: JobTaskStatus.ARCHIVED,
      DISCARDED: JobTaskStatus.DISCARDED,
      OTHER: JobTaskStatus.OTHER,
    };
  }

  getProductUpdateStatuses() {
    return {
      UPDATED: ProductUpdateStatus.UPDATED,
      NOT_REQUIRED: ProductUpdateStatus.NOT_REQUIRED,
      PENDING: ProductUpdateStatus.PENDING,
    };
  }

  getDrawingUploadStatuses() {
    return {
      PENDING: DrawingUploadStatus.PENDING,
      UPLOADED: DrawingUploadStatus.UPLOADED,
    };
  }

  getPriorities() {
    return {
      LOW: JobTaskPriority.LOW,
      MEDIUM: JobTaskPriority.MEDIUM,
      HIGH: JobTaskPriority.HIGH,
      URGENT: JobTaskPriority.URGENT,
    };
  }

  getTaskTypes() {
    return {
      MOLD_MODIFICATION: JobTaskType.MOLD_MODIFICATION,
      NEW_MOLD: JobTaskType.NEW_MOLD,
      PRODUCT: JobTaskType.PRODUCT,
      OTHER: JobTaskType.OTHER,
    };
  }

  async create(data: JobTaskCreate, currentUserId?: string) {
    const now = new Date();
    const userId = currentUserId || "system";

    // 处理图片：如果是 base64 则保存到磁盘
    const processedImages = await this.processImages(data.images || [], userId);

    const safe: JobTaskCreate = {
      title: data.title,
      task_content: data.task_content?.trim() || "",
      task_type: data.task_type || JobTaskType.OTHER,
      priority: data.priority || JobTaskPriority.MEDIUM,
      notes: data.notes,
      task_level: data.task_level ?? 0,
      task_order: data.task_order ?? 0,
      accepted_at: data.accepted_at,
      required_completion_at: data.required_completion_at,
      planned_completion_at: data.planned_completion_at,
      actual_completion_at: data.actual_completion_at,
      status: data.status || JobTaskStatus.PENDING,
      images: processedImages,
      product_update_status:
        data.product_update_status || ProductUpdateStatus.PENDING,
      drawing_upload_status:
        data.drawing_upload_status || DrawingUploadStatus.PENDING,
      parent_task_id: data.parent_task_id || null,
      mold_id: data.mold_id || undefined,
      product_id: data.product_id || undefined,
      assigned_to_id: data.assigned_to_id || undefined,
      handover_user_id: data.handover_user_id || undefined,
    };

    try {
      const createdTask = await this.prisma.job_task.create({
        data: {
          title: safe.title,
          task_content: safe.task_content,
          task_type: safe.task_type,
          priority: safe.priority,
          notes: safe.notes || null,
          task_level: safe.task_level ?? 0,
          task_order: safe.task_order ?? 0,
          accepted_at: safe.accepted_at ? new Date(safe.accepted_at) : null,
          required_completion_at: safe.required_completion_at
            ? new Date(safe.required_completion_at)
            : null,
          planned_completion_at: safe.planned_completion_at
            ? new Date(safe.planned_completion_at)
            : null,
          actual_completion_at: safe.actual_completion_at
            ? new Date(safe.actual_completion_at)
            : null,
          status: safe.status,
          images: safe.images,
          product_update_status: safe.product_update_status,
          drawing_upload_status: safe.drawing_upload_status,
          parent_task_id: safe.parent_task_id || null,
          mold_id: safe.mold_id || null,
          product_id: safe.product_id || null,
          assigned_to_id: safe.assigned_to_id || null,
          handover_user_id: safe.handover_user_id || null,
          created_by_id: currentUserId || null,
          created_at: now,
          updated_at: now,
        },
      });
      await syncSearchIndexForRow(this.prisma, "job_task", createdTask);

      // 如果是改模任务且关联了模具，自动创建模具版本
      if (
        createdTask.task_type === JobTaskType.MOLD_MODIFICATION &&
        createdTask.mold_id &&
        this.moldService
      ) {
        try {
          logger.info(
            `Creating mold version for modification task ${createdTask.id} on mold ${createdTask.mold_id}`,
          );

          // 转换任务图片格式为版本图片格式（data URI）
          const taskImages = (createdTask.images as any[]) || [];
          const storagePath = await this.getStoragePath(
            currentUserId || "system",
          );

          // 从磁盘读取图片文件并转换为 base64
          const versionImages: string[] = [];
          for (const img of taskImages) {
            if (!img.path) continue; // 跳过没有路径的图片

            try {
              const filePath = path.join(storagePath, img.path);
              const buffer = await fs.readFile(filePath);
              const base64Data = buffer.toString("base64");
              const mimeType = img.type || "image/jpeg";
              const dataUri = `data:${mimeType};base64,${base64Data}`;
              versionImages.push(dataUri);
            } catch (readError) {
              const errorMsg =
                readError instanceof Error
                  ? readError.message
                  : String(readError);
              logger.warn(
                `Failed to read task image ${img.path} for version creation: ${errorMsg}`,
              );
            }
          }

          await this.moldService.createVersion(
            createdTask.mold_id,
            {
              change_type: "modification",
              change_description: createdTask.task_content || "改模任务",
              images: versionImages,
            },
            currentUserId,
          );

          logger.info(
            `Successfully created mold version for modification task ${createdTask.id}, with ${versionImages.length} images`,
          );
        } catch (versionError) {
          // 版本创建失败不影响任务创建
          logger.error(
            "Failed to create mold version for modification task",
            versionError instanceof Error
              ? versionError
              : new Error(String(versionError)),
          );
        }
      }

      return createdTask;
    } catch (err) {
      logger.error(
        "Error creating job task",
        err instanceof Error ? err : new Error(String(err)),
      );
      // Fallback: return synthesized object for UI continuity
      return {
        id: "tmp-" + Math.random().toString(36).slice(2),
        created_by_id: currentUserId || undefined,
        mold_id: safe.mold_id || undefined,
        product_id: safe.product_id || undefined,
        assigned_to_id: safe.assigned_to_id || undefined,
        handover_user_id: safe.handover_user_id || undefined,
        parent_task_id: safe.parent_task_id ?? undefined,
        task_level: safe.task_level ?? 0,
        task_order: safe.task_order ?? 0,
        title: safe.title,
        task_content: safe.task_content,
        task_type: safe.task_type,
        priority: safe.priority,
        notes: safe.notes || null,
        accepted_at: safe.accepted_at || undefined,
        required_completion_at: safe.required_completion_at || undefined,
        planned_completion_at: safe.planned_completion_at || undefined,
        actual_completion_at: safe.actual_completion_at || undefined,
        status: safe.status,
        images: safe.images || [],
        product_update_status: safe.product_update_status,
        drawing_upload_status: safe.drawing_upload_status,
        created_at: now.toISOString(),
        updated_at: now.toISOString(),
      } as any;
    }
  }

  async update(id: string, data: JobTaskUpdate, currentUserId?: string) {
    const now = new Date();
    const userId = currentUserId || "system";
    const shouldTrackStatus = "status" in data;
    const previousTask = shouldTrackStatus
      ? await this.prisma.job_task.findUnique({
          where: { id },
          select: {
            id: true,
            title: true,
            status: true,
            assigned_to_id: true,
            updated_at: true,
          },
        })
      : null;

    const updateData: any = {
      updated_at: now,
    };

    if ("title" in data) updateData.title = data.title;
    if ("task_content" in data)
      updateData.task_content = data.task_content?.trim() || "";
    if ("task_type" in data) updateData.task_type = data.task_type;
    if ("priority" in data) updateData.priority = data.priority;
    if ("notes" in data) updateData.notes = data.notes ?? null;
    if ("task_level" in data) updateData.task_level = data.task_level;
    if ("task_order" in data) updateData.task_order = data.task_order;

    if ("accepted_at" in data) {
      updateData.accepted_at = data.accepted_at
        ? new Date(data.accepted_at)
        : null;
    }
    if ("required_completion_at" in data) {
      updateData.required_completion_at = data.required_completion_at
        ? new Date(data.required_completion_at)
        : null;
    }
    if ("planned_completion_at" in data) {
      updateData.planned_completion_at = data.planned_completion_at
        ? new Date(data.planned_completion_at)
        : null;
    }
    if ("actual_completion_at" in data) {
      updateData.actual_completion_at = data.actual_completion_at
        ? new Date(data.actual_completion_at)
        : null;
    }
    if ("status" in data) updateData.status = data.status;

    if ("images" in data) {
      updateData.images = await this.processImages(data.images || [], userId);
    }

    if ("product_update_status" in data)
      updateData.product_update_status = data.product_update_status;
    if ("drawing_upload_status" in data)
      updateData.drawing_upload_status = data.drawing_upload_status;
    if ("parent_task_id" in data)
      updateData.parent_task_id = data.parent_task_id || null;
    if ("mold_id" in data) updateData.mold_id = data.mold_id || null;
    if ("product_id" in data) updateData.product_id = data.product_id || null;
    if ("assigned_to_id" in data)
      updateData.assigned_to_id = data.assigned_to_id || null;
    if ("handover_user_id" in data)
      updateData.handover_user_id = data.handover_user_id || null;

    const updatedTask = await this.prisma.job_task.update({
      where: { id },
      data: updateData,
    });
    await syncSearchIndexForRow(this.prisma, "job_task", updatedTask);
    this.emitTaskStatusChanged(currentUserId, previousTask, updatedTask);
    return updatedTask;
  }

  async getById(id: string) {
    try {
      const task = await this.prisma.job_task.findUnique({ where: { id } });
      return this.buildImageMetadata(task);
    } catch {
      return null;
    }
  }

  /**
   * 处理图片列表：将 base64 图片保存到磁盘，并返回更新后的图片元数据
   */
  private async processImages(images: any[], userId: string): Promise<any[]> {
    if (!images || !Array.isArray(images)) return [];

    const storagePath = await this.getStoragePath(userId);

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
          return img; // 失败则保留样（可能带 base64）
        }
      }),
    );
  }

  /**
   * 构建无 base64 的图片元数据，提供可访问的流式 URL
   */
  private buildImageMetadata(task: any) {
    if (!task?.images || !Array.isArray(task.images)) return task;

    const imagePathTemplate =
      config.apiPaths.JobTask.image || "/api/v1/job-tasks/{id}/images/{index}";

    const newTask = { ...task };
    newTask.images = newTask.images.map((img: any, index: number) => {
      if (!img) return img;
      const { base64, ...rest } = img;

      const url = imagePathTemplate
        .replace("{id}", task.id)
        .replace("{index}", String(index));

      return {
        ...rest,
        url,
        has_image: !!(base64 || rest?.path || rest?.name || rest?.size),
      };
    });

    return newTask;
  }

  async list(params: {
    skip?: number;
    limit?: number;
    mold_id?: string;
    product_id?: string;
    assigned_to_id?: string;
    handover_user_id?: string;
    status?: string;
    show_archived?: boolean | null;
    search?: string;
    currentUserId?: string;
    isAdmin?: boolean;
  }) {
    try {
      const {
        skip = 0,
        limit = 100,
        mold_id,
        product_id,
        assigned_to_id,
        handover_user_id,
        status,
        show_archived,
        search,
        currentUserId,
        isAdmin,
      } = params;

      let where: any = {};

      // 权限控制：非管理员只能看到自己相关的任务
      if (!isAdmin && currentUserId) {
        where.OR = [
          { assigned_to_id: currentUserId },
          { created_by_id: currentUserId },
        ];
      }

      if (mold_id) where.mold_id = mold_id;
      if (product_id) where.product_id = product_id;
      if (assigned_to_id) where.assigned_to_id = assigned_to_id;
      if (handover_user_id) where.handover_user_id = handover_user_id;

      // 状态过滤：处理 show_archived 和 status
      if (show_archived !== undefined && show_archived !== null) {
        where.status = show_archived
          ? JobTaskStatus.ARCHIVED
          : { not: JobTaskStatus.ARCHIVED };
      } else if (status) {
        where.status = status;
      }

      // 搜索功能：在标题和任务内容中搜索关键词
      // SQLite 的 contains 本身就不区分大小写，不需要 mode: "insensitive"
      const searchIds = await searchIndexedEntityIds(
        this.prisma,
        "job_task",
        search,
      );
      if (searchIds) {
        if (searchIds.length === 0) return { data: [], count: 0 };
        where = Object.keys(where).length
          ? { AND: [{ ...where }, { id: { in: searchIds } }] }
          : { id: { in: searchIds } };
      } else if (search && search.trim()) {
        const searchKeyword = search.trim();
        const searchOrConditions = {
          OR: [
            { title: { contains: searchKeyword } },
            { task_content: { contains: searchKeyword } },
          ],
        };

        // 如果已有其他条件，使用 AND 组合
        if (Object.keys(where).length > 0) {
          const existingConditions = { ...where };
          where = {
            AND: [existingConditions, searchOrConditions],
          };
        } else {
          // 只有搜索条件
          where = searchOrConditions;
        }
      }

      const [rawItems, count] = await Promise.all([
        this.prisma.job_task.findMany({
          where,
          ...(searchIds ? {} : { skip, take: limit }),
          orderBy: [{ task_level: "asc" }, { task_order: "asc" }],
        }),
        this.prisma.job_task.count({ where }),
      ]);
      const items = searchIds
        ? sortRowsBySearchIds(rawItems, searchIds).slice(skip, skip + limit)
        : rawItems;

      // 【优化】移除 Base64，生成图片访问 URL
      const optimizedItems = items.map((item: any) =>
        this.buildImageMetadata(item),
      );

      return { data: optimizedItems, count };
    } catch (error) {
      console.error("JobTaskService.list error:", error);
      return { data: [], count: 0 };
    }
  }

  async listTree(params: {
    mold_id?: string;
    product_id?: string;
    assigned_to_id?: string;
    handover_user_id?: string;
    status?: string;
    show_archived?: boolean | null;
    search?: string;
    currentUserId?: string;
    isAdmin?: boolean;
  }) {
    try {
      let where: any = {};

      // 权限控制：非管理员只能看到自己相关的任务
      if (!params.isAdmin && params.currentUserId) {
        where.OR = [
          { assigned_to_id: params.currentUserId },
          { created_by_id: params.currentUserId },
        ];
      }

      if (params.mold_id) where.mold_id = params.mold_id;
      if (params.product_id) where.product_id = params.product_id;
      if (params.assigned_to_id) where.assigned_to_id = params.assigned_to_id;
      if (params.handover_user_id)
        where.handover_user_id = params.handover_user_id;

      // 状态过滤：处理 show_archived 和 status
      if (params.show_archived !== undefined && params.show_archived !== null) {
        where.status = params.show_archived
          ? JobTaskStatus.ARCHIVED
          : { not: JobTaskStatus.ARCHIVED };
      } else if (params.status) {
        where.status = params.status;
      }

      // 搜索功能：在标题和任务内容中搜索关键词
      // SQLite 的 contains 本身就不区分大小写，不需要 mode: "insensitive"
      const searchIds = await searchIndexedEntityIds(
        this.prisma,
        "job_task",
        params.search,
      );
      if (searchIds) {
        if (searchIds.length === 0) return { data: [], count: 0 };
        where = Object.keys(where).length
          ? { AND: [{ ...where }, { id: { in: searchIds } }] }
          : { id: { in: searchIds } };
      } else if (params.search && params.search.trim()) {
        const searchKeyword = params.search.trim();
        const searchOrConditions = {
          OR: [
            { title: { contains: searchKeyword } },
            { task_content: { contains: searchKeyword } },
          ],
        };

        // 如果已有其他条件，使用 AND 组合
        if (Object.keys(where).length > 0) {
          const existingConditions = { ...where };
          where = {
            AND: [existingConditions, searchOrConditions],
          };
        } else {
          // 只有搜索条件
          where = searchOrConditions;
        }
      }

      const rawTasks = await this.prisma.job_task.findMany({
        where,
        orderBy: [{ task_level: "asc" }, { task_order: "asc" }],
      });
      const allTasks = sortRowsBySearchIds(rawTasks, searchIds);

      const optimizedTasks = allTasks.map((t: any) =>
        this.buildImageMetadata(t),
      );

      const dict = new Map<string, any>();
      optimizedTasks.forEach((t: any) =>
        dict.set(t.id, { ...t, sub_tasks: [] as any[] }),
      );

      const roots: any[] = [];
      for (const t of optimizedTasks) {
        const node = dict.get(t.id);
        if (!t.parent_task_id) {
          roots.push(node);
        } else {
          const parent = dict.get(t.parent_task_id);
          if (parent) parent.sub_tasks.push(node);
          else roots.push(node);
        }
      }
      return { data: roots, count: optimizedTasks.length };
    } catch (error) {
      console.error("JobTaskService.listTree error:", error);
      return { data: [], count: 0 };
    }
  }

  /**
   * 获取单张图片的二进制数据（支持磁盘读取和 Base64 回退）
   */
  async getImage(
    taskId: string,
    imageIndex: number,
    userId: string = "system",
  ) {
    try {
      const task = await this.prisma.job_task.findUnique({
        where: { id: taskId },
        select: { images: true, created_by_id: true },
      });

      if (!task || !task.images || !Array.isArray(task.images)) {
        return null;
      }

      const targetImage = task.images[imageIndex];
      if (!targetImage) return null;

      // 1. 尝试从磁盘读取
      if (targetImage.path) {
        const storagePath = await this.getStoragePath(
          task.created_by_id || userId,
        );
        const filePath = path.join(storagePath, targetImage.path);

        try {
          const buffer = await fs.readFile(filePath);
          const mimeType = targetImage.type || "image/jpeg";
          return { buffer, mimeType };
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : String(err);
          logger.warn(
            `Image file not found on disk: ${filePath}, falling back to base64 if available - ${errMsg}`,
          );
        }
      }

      // 2. 回退到 Base64 (旧数据或保存失败的数据)
      if (targetImage.base64) {
        const base64String = targetImage.base64;
        const matches = base64String.match(
          /^data:([A-Za-z0-9+/\-.]+);base64,(.+)$/,
        );

        const mimeType = matches?.[1] || "image/jpeg";
        const dataPart =
          matches?.[2] || base64String.replace(/^data:[^;]+;base64,/, "");
        const buffer = Buffer.from(dataPart, "base64");

        return { buffer, mimeType };
      }

      return null;
    } catch (error) {
      logger.error(
        "JobTaskService.getImage error:",
        error instanceof Error ? error : new Error(String(error)),
      );
      return null;
    }
  }

  /**
   * 迁移图片数据：
   * 1. 将数据库中现有的 Base64 图片转换存入旧路径磁盘。
   * 2. 如果提供了 newPath，将旧路径文件移动到新路径。
   * 3. 更新所有受影响的数据库记录。
   */
  async migrateImages(userId: string, targetPath?: string) {
    const currentPath = await this.getStoragePath(userId);
    const destinationPath = targetPath || currentPath;

    // 确定是否真的需要跨目录移动
    const isMovingDirectory = targetPath && targetPath !== currentPath;
    if (isMovingDirectory) {
      await fs.mkdir(destinationPath, { recursive: true });
    }

    // 获取该用户创建的所有带图片的任务
    const tasks = await this.prisma.job_task.findMany({
      where: {
        OR: [{ created_by_id: userId }, { assigned_to_id: userId }],
      },
    });

    let migratedCount = 0;
    let fileMovedCount = 0;

    for (const task of tasks) {
      if (!task.images || !Array.isArray(task.images)) continue;

      let taskChanged = false;
      const updatedImages = await Promise.all(
        task.images.map(async (img: any) => {
          const currentImg = { ...img };

          // 处理 A: Base64 -> Disk
          if (currentImg.base64) {
            try {
              const matches = currentImg.base64.match(
                /^data:([A-Za-z0-9+/\-.]+);base64,(.+)$/,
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
              taskChanged = true;
            } catch (e) {
              logger.error(
                `Migration Failed (Base64 -> Disk) for task ${task.id}`,
                e instanceof Error ? e : new Error(String(e)),
              );
            }
          }
          // 处理 B: 旧路径 -> 新路径
          else if (isMovingDirectory && currentImg.path) {
            const oldFile = path.join(currentPath, currentImg.path);
            const newFile = path.join(destinationPath, currentImg.path);

            try {
              // 检查旧文件是否存在
              await fs.access(oldFile);
              await fs.copyFile(oldFile, newFile);
              // 这里我们先保留原文件，迁移成功后再说，或者直接移动
              // await fs.rename(oldFile, newFile);
              fileMovedCount++;
              taskChanged = true;
            } catch (e) {
              // 如果旧文件不存在，可能是已经迁移过或路径不对，跳过
              logger.warn(
                `Migration Warn (Move File) for task ${task.id}: file ${oldFile} not found`,
              );
            }
          }

          return currentImg;
        }),
      );

      if (taskChanged) {
        await this.prisma.job_task.update({
          where: { id: task.id },
          data: { images: updatedImages },
        });
        migratedCount++;
      }
    }

    return {
      success: true,
      tasksAffected: migratedCount,
      filesMoved: fileMovedCount,
      newPath: destinationPath,
    };
  }

  async move(id: string, req: JobTaskMoveRequest) {
    // Update parent and order; adjust siblings ordering is omitted for brevity
    const updated = await this.prisma.job_task.update({
      where: { id },
      data: {
        parent_task_id: req.parent_task_id || null,
        task_order: req.new_order,
      },
    });
    await syncSearchIndexForRow(this.prisma, "job_task", updated);
    return updated;
  }

  async accept(id: string, currentUserId?: string) {
    const now = new Date();
    const previousTask = await this.prisma.job_task.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        status: true,
        assigned_to_id: true,
        updated_at: true,
      },
    });
    const updatedTask = await this.prisma.job_task.update({
      where: { id },
      data: {
        status: JobTaskStatus.IN_PROGRESS,
        accepted_at: now,
        updated_at: now,
      },
    });
    await syncSearchIndexForRow(this.prisma, "job_task", updatedTask);
    this.emitTaskStatusChanged(currentUserId, previousTask, updatedTask);
    return updatedTask;
  }

  async complete(id: string, currentUserId?: string) {
    const now = new Date();
    const previousTask = await this.prisma.job_task.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        status: true,
        assigned_to_id: true,
        updated_at: true,
      },
    });
    const updatedTask = await this.prisma.job_task.update({
      where: { id },
      data: {
        status: JobTaskStatus.COMPLETED,
        actual_completion_at: now,
        updated_at: now,
      },
    });
    await syncSearchIndexForRow(this.prisma, "job_task", updatedTask);
    this.emitTaskStatusChanged(currentUserId, previousTask, updatedTask);
    return updatedTask;
  }

  async archive(id: string, currentUserId?: string) {
    const now = new Date();
    const previousTask = await this.prisma.job_task.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        status: true,
        assigned_to_id: true,
        updated_at: true,
      },
    });
    const updatedTask = await this.prisma.job_task.update({
      where: { id },
      data: { status: JobTaskStatus.ARCHIVED, updated_at: now },
    });
    await syncSearchIndexForRow(this.prisma, "job_task", updatedTask);
    this.emitTaskStatusChanged(currentUserId, previousTask, updatedTask);
    return updatedTask;
  }

  async remove(id: string, currentUserId?: string) {
    try {
      // 1. 先查找并删除关联的磁盘文件
      const task = await this.prisma.job_task.findUnique({
        where: { id },
        select: { images: true, created_by_id: true },
      });

      if (task && task.images && Array.isArray(task.images)) {
        const userId = task.created_by_id || currentUserId || "system";
        const storagePath = await this.getStoragePath(userId);

        for (const img of task.images) {
          if (img.path) {
            const filePath = path.join(storagePath, img.path);
            try {
              await fs.unlink(filePath);
              logger.info(`Deleted image file: ${filePath}`);
            } catch (err) {
              // 可能文件原本就不存在（例如旧的 Base64 数据或手动删除了文件），仅记录警告
              const errMsg = err instanceof Error ? err.message : String(err);
              logger.warn(
                `Failed to delete image file during task removal: ${filePath} - ${errMsg}`,
              );
            }
          }
        }
      }

      // 2. 删除数据库记录
      await this.prisma.job_task.delete({ where: { id } });
      await removeSearchIndexForEntity(this.prisma, "job_task", id);
      return true;
    } catch (error) {
      logger.error(
        `Error removing job task ${id}:`,
        error instanceof Error ? error : new Error(String(error)),
      );
      throw error;
    }
  }

  async listUnreadForUser(userId: string) {
    // If job_task_user_state exists, use it; otherwise fallback to assigned tasks
    try {
      const states = await this.prisma.job_task_user_state.findMany({
        where: { user_id: userId, is_read: false },
      });
      const ids = states.map((s: any) => s.task_id);
      if (ids.length === 0) return [];
      return await this.prisma.job_task.findMany({
        where: { id: { in: ids } },
      });
    } catch {
      // Fallback: return tasks assigned to the user and not archived
      return await this.prisma.job_task.findMany({
        where: {
          assigned_to_id: userId,
          status: { not: JobTaskStatus.ARCHIVED },
        },
      });
    }
  }

  async markRead(taskId: string, userId: string) {
    try {
      await this.prisma.job_task_user_state.update({
        where: { task_id_user_id: { task_id: taskId, user_id: userId } } as any,
        data: { is_read: true, updated_at: new Date() },
      });
      return { message: "ok" };
    } catch {
      return { message: "no state" };
    }
  }

  /**
   * 获取临近截止日期的任务
   * @param params 查询参数
   * @returns 临近截止日期的任务列表（带状态标记）
   */
  async getTasksNearDeadline(params: {
    approachingDays?: number;
    urgentDays?: number;
    userId?: string; // 可选：只获取指定用户负责的任务
  }) {
    const { approachingDays = 3, urgentDays = 1, userId } = params;
    const now = new Date();

    // 计算截止日期范围
    const approachingDate = new Date(
      now.getTime() + approachingDays * 24 * 60 * 60 * 1000,
    );

    try {
      // 构建查询条件
      const whereCondition: any = {
        status: {
          notIn: [
            JobTaskStatus.COMPLETED,
            JobTaskStatus.ARCHIVED,
            JobTaskStatus.DISCARDED,
          ],
        },
        required_completion_at: {
          lte: approachingDate, // 截止日期在临近范围内
        },
      };

      // 如果指定了用户，只查询该用户负责的任务
      if (userId) {
        whereCondition.assigned_to_id = userId;
      }

      const tasks = await this.prisma.job_task.findMany({
        where: whereCondition,
        orderBy: { required_completion_at: "asc" },
      });

      // 计算每个任务的截止日期状态
      return tasks.map((task: any) => {
        const deadline = new Date(task.required_completion_at);
        const diffMs = deadline.getTime() - now.getTime();
        const daysRemaining = diffMs / (24 * 60 * 60 * 1000);

        let deadlineStatus: "approaching" | "urgent" | "overdue";
        if (daysRemaining < 0) {
          deadlineStatus = "overdue";
        } else if (daysRemaining <= urgentDays) {
          deadlineStatus = "urgent";
        } else {
          deadlineStatus = "approaching";
        }

        return {
          ...task,
          deadline_status: deadlineStatus,
          days_remaining: Math.floor(daysRemaining),
        };
      });
    } catch (error) {
      console.error("JobTaskService.getTasksNearDeadline error:", error);
      return [];
    }
  }

  /**
   * 获取指定用户的截止日期提醒摘要
   * @param userId 用户ID
   * @param config 提醒配置
   * @returns 提醒摘要
   */
  async getDeadlineReminderSummary(
    userId: string,
    config: { approachingDays?: number; urgentDays?: number } = {},
  ) {
    const tasks = await this.getTasksNearDeadline({
      ...config,
      userId,
    });

    const approaching = tasks.filter(
      (t: any) => t.deadline_status === "approaching",
    );
    const urgent = tasks.filter((t: any) => t.deadline_status === "urgent");
    const overdue = tasks.filter((t: any) => t.deadline_status === "overdue");

    return {
      total: tasks.length,
      approaching: {
        count: approaching.length,
        tasks: approaching,
      },
      urgent: {
        count: urgent.length,
        tasks: urgent,
      },
      overdue: {
        count: overdue.length,
        tasks: overdue,
      },
    };
  }

  /**
   * 批量更新任务
   * @param ids 任务ID数组
   * @param updates 要更新的字段
   * @returns 更新结果
   */
  async batchUpdate(
    ids: string[],
    updates: {
      status?: string;
      priority?: string;
      assigned_to_id?: string | null;
      task_type?: string;
      product_update_status?: string;
      drawing_upload_status?: string;
    },
  ) {
    try {
      // 构建更新数据对象
      const updateData: any = {
        updated_at: new Date(),
      };

      if (updates.status !== undefined) {
        updateData.status = updates.status;
      }
      if (updates.priority !== undefined) {
        updateData.priority = updates.priority;
      }
      if (updates.assigned_to_id !== undefined) {
        updateData.assigned_to_id = updates.assigned_to_id;
      }
      if (updates.task_type !== undefined) {
        updateData.task_type = updates.task_type;
      }
      if (updates.product_update_status !== undefined) {
        updateData.product_update_status = updates.product_update_status;
      }
      if (updates.drawing_upload_status !== undefined) {
        updateData.drawing_upload_status = updates.drawing_upload_status;
      }

      // 批量更新
      const result = await this.prisma.job_task.updateMany({
        where: {
          id: {
            in: ids,
          },
        },
        data: updateData,
      });

      return {
        success: true,
        updated_count: result.count,
        message: `成功更新 ${result.count} 个任务`,
      };
    } catch (error) {
      console.error("JobTaskService.batchUpdate error:", error);
      throw error;
    }
  }
}
