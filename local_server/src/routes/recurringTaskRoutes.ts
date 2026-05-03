import { Router, Request, Response } from "express";
import { RecurringTaskService } from "../services/recurringTaskService";
import {
  RecurringTaskCreate,
  RecurringTaskUpdate,
} from "../models/recurringTask";
import config from "../../../config";
import { AuthMiddleware } from "../middleware/authMiddleware";

const apiPaths = config.apiPaths;

export class RecurringTaskRoutes {
  private router: Router;
  private service: RecurringTaskService;
  private authMiddleware: AuthMiddleware;

  constructor(service: RecurringTaskService, authMiddleware: AuthMiddleware) {
    this.router = Router();
    this.service = service;
    this.authMiddleware = authMiddleware;
    this.setupRoutes();
  }

  private setupRoutes() {
    const recurringTasksBasePath = apiPaths.RecurringTask.getAll;
    const recurringTaskInstancesBasePath = "/api/v1/recurring-task-instances";
    // 枚举接口
    this.router.get(
      apiPaths.RecurringTask.getRecurrenceTypes,
      this.getRecurrenceTypes.bind(this),
    );
    this.router.get(
      apiPaths.RecurringTask.getStatuses,
      this.getStatuses.bind(this),
    );

    // All routes require authentication
    this.router.use(
      recurringTasksBasePath,
      this.authMiddleware.authenticateToken,
    );
    this.router.use(
      recurringTasksBasePath,
      this.authMiddleware.requireLicensedModule("recurring_tasks"),
    );
    this.router.use(
      recurringTaskInstancesBasePath,
      this.authMiddleware.authenticateToken,
    );
    this.router.use(
      recurringTaskInstancesBasePath,
      this.authMiddleware.requireLicensedModule("recurring_tasks"),
    );

    // 静态路径查询接口（必须放在参数化路由之前）
    this.router.get(
      apiPaths.RecurringTask.getUpcoming,
      this.getUpcoming.bind(this),
    );
    this.router.get(
      apiPaths.RecurringTask.getStatistics,
      this.getStatistics.bind(this),
    );

    // CRUD 接口
    this.router.get(apiPaths.RecurringTask.getAll, this.list.bind(this));
    this.router.get(
      apiPaths.RecurringTask.getOne.replace("{id}", ":id"),
      this.getOne.bind(this),
    );
    this.router.post(apiPaths.RecurringTask.create, this.create.bind(this));
    this.router.put(
      apiPaths.RecurringTask.update.replace("{id}", ":id"),
      this.update.bind(this),
    );
    this.router.delete(
      apiPaths.RecurringTask.delete.replace("{id}", ":id"),
      this.remove.bind(this),
    );

    // 状态操作接口
    this.router.post(
      apiPaths.RecurringTask.pause.replace("{id}", ":id"),
      this.pause.bind(this),
    );
    this.router.post(
      apiPaths.RecurringTask.resume.replace("{id}", ":id"),
      this.resume.bind(this),
    );
    this.router.post(
      apiPaths.RecurringTask.cancel.replace("{id}", ":id"),
      this.cancel.bind(this),
    );
    this.router.post(
      apiPaths.RecurringTask.trigger.replace("{id}", ":id"),
      this.trigger.bind(this),
    );

    // 参数化查询接口
    this.router.get(
      apiPaths.RecurringTask.getInstances.replace("{id}", ":id"),
      this.getInstances.bind(this),
    );

    // 实例操作接口
    this.router.post(
      "/api/v1/recurring-task-instances/:instanceId/accept",
      this.acceptInstance.bind(this),
    );
    this.router.post(
      "/api/v1/recurring-task-instances/:instanceId/complete",
      this.completeInstance.bind(this),
    );
    this.router.post(
      "/api/v1/recurring-task-instances/:instanceId/skip",
      this.skipInstance.bind(this),
    );
  }

  // ====== 实例操作接口 ======

  private async acceptInstance(req: Request, res: Response) {
    try {
      const { instanceId } = req.params;
      const userId = (req as any).user?.id;

      if (!userId) {
        return res.status(401).json({ error: "未授权" });
      }

      const result = await this.service.acceptInstance(instanceId, userId);
      res.json(result);
    } catch (error: any) {
      console.error("Accept instance error:", error);
      res.status(500).json({ error: error.message || "接受任务失败" });
    }
  }

  private async completeInstance(req: Request, res: Response) {
    try {
      const { instanceId } = req.params;
      const { result_notes } = req.body;

      const result = await this.service.completeInstance(
        instanceId,
        result_notes,
      );
      res.json(result);
    } catch (error: any) {
      console.error("Complete instance error:", error);
      res.status(500).json({ error: error.message || "完成任务失败" });
    }
  }

  private async skipInstance(req: Request, res: Response) {
    try {
      const { instanceId } = req.params;
      const { skip_reason } = req.body;

      if (!skip_reason) {
        return res.status(400).json({ error: "请提供跳过原因" });
      }

      const result = await this.service.skipInstance(instanceId, skip_reason);
      res.json(result);
    } catch (error: any) {
      console.error("Skip instance error:", error);
      res.status(500).json({ error: error.message || "跳过任务失败" });
    }
  }

  // ====== 枚举接口 ======

  private async getRecurrenceTypes(_: Request, res: Response) {
    try {
      res.json(this.service.getRecurrenceTypes());
    } catch (e) {
      console.error("Get recurrence types error:", e);
      res.status(500).json({ error: "获取循环类型失败" });
    }
  }

  private async getStatuses(_: Request, res: Response) {
    try {
      res.json(this.service.getStatuses());
    } catch (e) {
      console.error("Get statuses error:", e);
      res.status(500).json({ error: "获取状态列表失败" });
    }
  }

  // ====== CRUD 接口 ======

  private async list(req: Request, res: Response) {
    try {
      const skip = parseInt((req.query.skip as string) || "0");
      const limit = parseInt((req.query.limit as string) || "100");
      const currentUserId = (req as any).user?.sub;
      const isAdmin =
        (req as any).user?.is_admin || (req as any).user?.is_superuser || false;

      // 处理 created_by_id：如果是特殊值 "me" 或 "current_user"，替换为当前用户ID
      let createdById = req.query.created_by_id as string;
      if (createdById === "me" || createdById === "current_user") {
        createdById = currentUserId;
      }

      const result = await this.service.list({
        skip,
        limit,
        status: req.query.status as string,
        recurrence_type: req.query.recurrence_type as string,
        created_by_id: createdById,
        search: req.query.search as string,
        currentUserId,
        isAdmin,
      });

      res.json(result);
    } catch (e) {
      console.error("List recurring tasks error:", e);
      res.status(500).json({ error: "获取循环任务列表失败" });
    }
  }

  private async getOne(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const data = await this.service.getById(id);

      if (!data) {
        return res.status(404).json({ error: "循环任务不存在1" });
      }

      res.json(data);
    } catch (e) {
      console.error("Get recurring task error:", e);
      res.status(500).json({ error: "获取循环任务失败" });
    }
  }

  private async create(req: Request, res: Response) {
    try {
      const body: RecurringTaskCreate = req.body;
      const currentUserId = (req as any).user?.sub;

      // 验证必填字段
      if (
        !body.title ||
        !body.task_content ||
        !body.recurrence_type ||
        !body.start_date
      ) {
        return res.status(400).json({
          error: "缺少必填字段",
          required: ["title", "task_content", "recurrence_type", "start_date"],
        });
      }

      const data = await this.service.create(body, currentUserId);
      res.status(201).json(data);
    } catch (e) {
      console.error("Create recurring task error:", e);
      res.status(400).json({ error: "创建循环任务失败" });
    }
  }

  private async update(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const body: RecurringTaskUpdate = req.body;

      const data = await this.service.update(id, body);
      res.json(data);
    } catch (e: any) {
      console.error("Update recurring task error:", e);
      if (e.message === "Recurring task not found") {
        return res.status(404).json({ error: "循环任务不存在2" });
      }
      res.status(400).json({ error: "更新循环任务失败" });
    }
  }

  private async remove(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await this.service.remove(id);
      res.json({ message: "删除成功" });
    } catch (e) {
      console.error("Delete recurring task error:", e);
      res.status(400).json({ error: "删除循环任务失败" });
    }
  }

  // ====== 状态操作接口 ======

  private async pause(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const data = await this.service.pause(id);
      res.json(data);
    } catch (e) {
      console.error("Pause recurring task error:", e);
      res.status(400).json({ error: "暂停循环任务失败" });
    }
  }

  private async resume(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const data = await this.service.resume(id);
      res.json(data);
    } catch (e: any) {
      console.error("Resume recurring task error:", e);
      if (e.message === "Recurring task not found") {
        return res.status(404).json({ error: "循环任务不存在3" });
      }
      res.status(400).json({ error: "恢复循环任务失败" });
    }
  }

  private async cancel(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const data = await this.service.cancel(id);
      res.json(data);
    } catch (e) {
      console.error("Cancel recurring task error:", e);
      res.status(400).json({ error: "取消循环任务失败" });
    }
  }

  private async trigger(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const data = await this.service.trigger(id);
      res.json(data);
    } catch (e: any) {
      console.error("Trigger recurring task error:", e);
      if (e.message === "Recurring task not found") {
        return res.status(404).json({ error: "循环任务不存在4" });
      }
      res.status(400).json({ error: "手动触发失败" });
    }
  }

  // ====== 查询接口 ======

  private async getInstances(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const skip = parseInt((req.query.skip as string) || "0");
      const limit = parseInt((req.query.limit as string) || "100");

      const result = await this.service.listInstances({
        recurring_task_id: id,
        skip,
        limit,
        status: req.query.status as string,
        from_date: req.query.from_date as string,
        to_date: req.query.to_date as string,
      });

      res.json(result);
    } catch (e) {
      console.error("Get instances error:", e);
      res.status(500).json({ error: "获取执行记录失败" });
    }
  }

  private async getUpcoming(req: Request, res: Response) {
    try {
      const hours = parseInt((req.query.hours as string) || "24");
      const data = await this.service.getUpcoming(hours);
      res.json({ data, count: data.length });
    } catch (e) {
      console.error("Get upcoming tasks error:", e);
      res.status(500).json({ error: "获取即将执行的任务失败" });
    }
  }

  private async getStatistics(req: Request, res: Response) {
    try {
      const currentUserId = (req as any).user?.sub;
      const data = await this.service.getStatistics(currentUserId);
      console.log("data", data);
      res.json(data);
    } catch (e) {
      console.error("Get statistics error:", e);
      res.status(500).json({ error: "获取统计信息失败" });
    }
  }

  getRouter(): Router {
    return this.router;
  }
}
