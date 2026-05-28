import { Router, Request, Response } from "express";
import { JobTaskService } from "../services/jobTaskService";
import { AuthMiddleware } from "../middleware/authMiddleware";
import config from "../../../config";
import {
  JobTaskCreate,
  JobTaskMoveRequest,
  JobTaskUpdate,
} from "../models/jobTask";

const apiPaths = config.apiPaths;

export class JobTaskRoutes {
  private router: Router;
  private service: JobTaskService;
  private authMiddleware: AuthMiddleware;

  constructor(service: JobTaskService, authMiddleware: AuthMiddleware) {
    this.router = Router();
    this.service = service;
    this.authMiddleware = authMiddleware;
    this.setupRoutes();
  }

  private setupRoutes() {
    const jobTasksBasePath = apiPaths.JobTask.getAll;
    const imageRoute = (
      apiPaths.JobTask.image || "/api/v1/job-tasks/{id}/images/{index}"
    )
      .replace("{id}", ":id")
      .replace("{index}", ":index");

    // 图片流接口（允许通过 query token 或 Authorization header）
    this.router.get(
      imageRoute,
      this.attachQueryToken.bind(this),
      this.authMiddleware.authenticateToken,
      this.authMiddleware.requireLicensedModule("regular_tasks"),
      this.getImage.bind(this),
    );

    // enums endpoints (不需要认证)
    this.router.get(apiPaths.JobTask.getStatuses, this.getStatuses.bind(this));
    this.router.get(
      apiPaths.JobTask.getProductUpdateStatuses,
      this.getProductUpdateStatuses.bind(this),
    );
    this.router.get(
      apiPaths.JobTask.getDrawingUploadStatuses,
      this.getDrawingUploadStatuses.bind(this),
    );
    this.router.get(
      apiPaths.JobTask.getPriorities,
      this.getPriorities.bind(this),
    );
    this.router.get(
      apiPaths.JobTask.getTaskTypes,
      this.getTaskTypes.bind(this),
    );

    // All routes below require authentication
    this.router.use(jobTasksBasePath, this.authMiddleware.authenticateToken);
    this.router.use(
      jobTasksBasePath,
      this.authMiddleware.requireLicensedModule("regular_tasks"),
    );

    // list and tree
    this.router.get(apiPaths.JobTask.getAll, this.list.bind(this));
    this.router.get(apiPaths.JobTask.getTree, this.listTree.bind(this));

    // batch update (must be before :id routes)
    this.router.post(
      apiPaths.JobTask.batchUpdate || "/batch-update",
      this.batchUpdate.bind(this),
    );

    // CRUD
    this.router.get(
      apiPaths.JobTask.getOne.replace("{id}", ":id"),
      this.getOne.bind(this),
    );
    this.router.post(apiPaths.JobTask.create, this.create.bind(this));
    this.router.put(
      apiPaths.JobTask.update.replace("{id}", ":id"),
      this.update.bind(this),
    );
    this.router.delete(
      apiPaths.JobTask.delete.replace("{id}", ":id"),
      this.remove.bind(this),
    );

    // actions
    this.router.post(
      apiPaths.JobTask.accept.replace("{id}", ":id"),
      this.accept.bind(this),
    );
    this.router.post(
      apiPaths.JobTask.complete.replace("{id}", ":id"),
      this.complete.bind(this),
    );
    this.router.post(
      apiPaths.JobTask.archive.replace("{id}", ":id"),
      this.archive.bind(this),
    );
    this.router.post(
      apiPaths.JobTask.move.replace("{id}", ":id"),
      this.move.bind(this),
    );

    // unread and mark read
    this.router.get(apiPaths.JobTask.getUnread, this.getUnread.bind(this));
    this.router.post(
      apiPaths.JobTask.markRead.replace("{id}", ":id"),
      this.markRead.bind(this),
    );

    // deadline reminders
    this.router.get(
      apiPaths.JobTask.getDeadlineReminders,
      this.getDeadlineReminders.bind(this),
    );
    this.router.get(
      apiPaths.JobTask.getDeadlineSummary,
      this.getDeadlineSummary.bind(this),
    );
  }

  private async getStatuses(_: Request, res: Response) {
    try {
      res.json(this.service.getStatuses());
    } catch (e) {
      res.status(500).json({ error: "failed" });
    }
  }

  private async getProductUpdateStatuses(_: Request, res: Response) {
    try {
      res.json(this.service.getProductUpdateStatuses());
    } catch (e) {
      res.status(500).json({ error: "failed" });
    }
  }

  private async getDrawingUploadStatuses(_: Request, res: Response) {
    try {
      res.json(this.service.getDrawingUploadStatuses());
    } catch (e) {
      res.status(500).json({ error: "failed" });
    }
  }

  /**
   * 获取图片流
   */
  private async getImage(req: Request, res: Response) {
    try {
      const { id, index } = req.params;
      const imageIndex = parseInt(index, 10);
      if (Number.isNaN(imageIndex)) {
        res.status(400).send("Invalid image index");
        return;
      }

      const currentUserId = (req as any).user?.sub;
      const image = await this.service.getImage(id, imageIndex, currentUserId);
      if (!image) {
        res.status(404).send("Image not found");
        return;
      }

      res.setHeader("Content-Type", image.mimeType);
      res.setHeader("Cache-Control", "public, max-age=86400");
      res.send(image.buffer);
    } catch (error) {
      console.error("Get image error:", error);
      res.status(500).send("failed");
    }
  }

  /**
   * 为 img 请求提供 token（优先 query.token）
   */
  private attachQueryToken(req: Request, _: Response, next: () => void) {
    if (!req.headers.authorization && req.query.token) {
      req.headers.authorization = `Bearer ${req.query.token}` as string;
    }
    next();
  }

  private async getPriorities(_: Request, res: Response) {
    try {
      res.json(this.service.getPriorities());
    } catch (e) {
      res.status(500).json({ error: "failed" });
    }
  }

  private async getTaskTypes(_: Request, res: Response) {
    try {
      res.json(this.service.getTaskTypes());
    } catch (e) {
      res.status(500).json({ error: "failed" });
    }
  }

  private async list(req: Request, res: Response) {
    try {
      const skip = parseInt((req.query.skip as string) || "0");
      const limit = parseInt((req.query.limit as string) || "100");
      const currentUserId = (req as any).user?.sub;
      const isAdmin =
        (req as any).user?.is_admin || (req as any).user?.is_superuser || false;

      const result = await this.service.list({
        skip,
        limit,
        mold_id: (req.query.mold_id as string) || undefined,
        product_id: (req.query.product_id as string) || undefined,
        assigned_to_id: (req.query.assigned_to_id as string) || undefined,
        handover_user_id: (req.query.handover_user_id as string) || undefined,
        status: (req.query.status as string) || undefined,
        show_archived:
          req.query.show_archived === undefined
            ? undefined
            : String(req.query.show_archived) === "true"
              ? true
              : false,
        search: (req.query.search as string) || undefined,
        currentUserId,
        isAdmin,
      });
      res.json(result);
    } catch (e) {
      res.status(500).json({ error: "failed" });
    }
  }

  private async listTree(req: Request, res: Response) {
    try {
      const currentUserId = (req as any).user?.sub;
      const isAdmin =
        (req as any).user?.is_admin || (req as any).user?.is_superuser || false;

      const result = await this.service.listTree({
        mold_id: (req.query.mold_id as string) || undefined,
        product_id: (req.query.product_id as string) || undefined,
        assigned_to_id: (req.query.assigned_to_id as string) || undefined,
        handover_user_id: (req.query.handover_user_id as string) || undefined,
        status: (req.query.status as string) || undefined,
        show_archived:
          req.query.show_archived === undefined
            ? undefined
            : String(req.query.show_archived) === "true"
              ? true
              : false,
        search: (req.query.search as string) || undefined,
        currentUserId,
        isAdmin,
      });
      res.json(result);
    } catch (e) {
      res.status(500).json({ error: "failed" });
    }
  }

  private async getOne(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const data = await this.service.getById(id);
      if (!data) return res.status(404).json({ error: "not found" });
      res.json(data);
    } catch (e) {
      res.status(500).json({ error: "failed" });
    }
  }

  private async create(req: Request, res: Response) {
    try {
      const body: JobTaskCreate = req.body;
      const currentUserId = (req as any).user?.sub;
      const data = await this.service.create(body, currentUserId);
      res.status(201).json(data);
    } catch (e) {
      res.status(400).json({ error: "create failed" });
    }
  }

  private async update(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const body: JobTaskUpdate = req.body;
      const currentUserId = (req as any).user?.sub;
      const data = await this.service.update(id, body, currentUserId);
      res.json(data);
    } catch (e) {
      res.status(400).json({ error: "update failed" });
    }
  }

  private async remove(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const currentUserId = (req as any).user?.sub;
      await this.service.remove(id, currentUserId);
      res.json({ message: "deleted" });
    } catch (e) {
      res.status(400).json({ error: "delete failed" });
    }
  }

  private async accept(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const currentUserId = (req as any).user?.sub;
      const data = await this.service.accept(id, currentUserId);
      res.json(data);
    } catch (e) {
      res.status(400).json({ error: "accept failed" });
    }
  }

  private async complete(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const currentUserId = (req as any).user?.sub;
      const data = await this.service.complete(id, currentUserId);
      res.json(data);
    } catch (e) {
      res.status(400).json({ error: "complete failed" });
    }
  }

  private async archive(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const currentUserId = (req as any).user?.sub;
      const data = await this.service.archive(id, currentUserId);
      res.json(data);
    } catch (e) {
      res.status(400).json({ error: "archive failed" });
    }
  }

  private async move(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const body: JobTaskMoveRequest = req.body;
      const data = await this.service.move(id, body);
      res.json(data);
    } catch (e) {
      res.status(400).json({ error: "move failed" });
    }
  }

  private async getUnread(req: Request, res: Response) {
    try {
      const currentUserId = (req as any).user?.sub;
      if (!currentUserId) return res.json([]);
      const data = await this.service.listUnreadForUser(currentUserId);
      res.json(data);
    } catch (e) {
      res.status(500).json({ error: "failed" });
    }
  }

  private async markRead(req: Request, res: Response) {
    try {
      const currentUserId = (req as any).user?.sub;
      if (!currentUserId) return res.json({ message: "no state" });
      const { id } = req.params;
      const data = await this.service.markRead(id, currentUserId);
      res.json(data);
    } catch (e) {
      res.status(500).json({ error: "failed" });
    }
  }

  private async getDeadlineReminders(req: Request, res: Response) {
    try {
      const currentUserId = (req as any).user?.sub;
      const approachingDays = parseInt(
        (req.query.approaching_days as string) || "3",
      );
      const urgentDays = parseInt((req.query.urgent_days as string) || "1");

      const data = await this.service.getTasksNearDeadline({
        approachingDays,
        urgentDays,
        userId: currentUserId || undefined,
      });
      res.json({ data, count: data.length });
    } catch (e) {
      console.error("Get deadline reminders error:", e);
      res.status(500).json({ error: "failed" });
    }
  }

  private async getDeadlineSummary(req: Request, res: Response) {
    try {
      const currentUserId = (req as any).user?.sub;
      if (!currentUserId) {
        return res.json({
          total: 0,
          approaching: { count: 0, tasks: [] },
          urgent: { count: 0, tasks: [] },
          overdue: { count: 0, tasks: [] },
        });
      }

      const approachingDays = parseInt(
        (req.query.approaching_days as string) || "3",
      );
      const urgentDays = parseInt((req.query.urgent_days as string) || "1");

      const data = await this.service.getDeadlineReminderSummary(
        currentUserId,
        {
          approachingDays,
          urgentDays,
        },
      );
      res.json(data);
    } catch (e) {
      console.error("Get deadline summary error:", e);
      res.status(500).json({ error: "failed" });
    }
  }

  private async batchUpdate(req: Request, res: Response) {
    try {
      const { ids, updates } = req.body;

      if (!ids || !Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({
          success: false,
          message: "请提供要更新的任务ID列表",
        });
      }

      if (!updates || Object.keys(updates).length === 0) {
        return res.status(400).json({
          success: false,
          message: "请提供要更新的字段",
        });
      }

      const result = await this.service.batchUpdate(ids, updates);
      res.json(result);
    } catch (e: any) {
      console.error("Batch update error:", e?.message);
      res.status(400).json({
        success: false,
        message: e?.message || "批量更新失败",
      });
    }
  }

  getRouter(): Router {
    return this.router;
  }
}
