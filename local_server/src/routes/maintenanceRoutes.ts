import { Router, type Request, type Response } from "express";
import type { AuthMiddleware } from "../middleware/authMiddleware";
import type { MaintenanceTaskScheduler } from "../services/maintenance/maintenanceTaskScheduler";

export class MaintenanceRoutes {
  private router: Router;
  private scheduler: MaintenanceTaskScheduler;
  private authMiddleware: AuthMiddleware;

  constructor(
    scheduler: MaintenanceTaskScheduler,
    authMiddleware: AuthMiddleware,
  ) {
    this.router = Router();
    this.scheduler = scheduler;
    this.authMiddleware = authMiddleware;
    this.setupRoutes();
  }

  private setupRoutes(): void {
    const maintenanceBasePath = "/api/v1/maintenance";
    this.router.use(maintenanceBasePath, this.authMiddleware.authenticateToken);
    this.router.use(maintenanceBasePath, this.authMiddleware.requireAdmin);
    this.router.use(
      maintenanceBasePath,
      this.authMiddleware.requireLicensedModule("backend_scheduler"),
    );
    this.router.get(
      "/api/v1/maintenance/tasks",
      this.getTasksStatus.bind(this),
    );
    this.router.post(
      "/api/v1/maintenance/tasks/:taskName/trigger",
      this.triggerTask.bind(this),
    );
  }

  private async getTasksStatus(req: Request, res: Response) {
    try {
      this.getUserId(req);
      res.json(this.scheduler.getStatus());
    } catch (error: any) {
      if (error.message === "unauthorized") {
        return res.status(401).json({ error: "未认证" });
      }
      if (error.message === "forbidden") {
        return res.status(403).json({ error: "权限不足" });
      }
      res.status(500).json({ error: "获取维护任务状态失败" });
    }
  }

  private async triggerTask(req: Request, res: Response) {
    try {
      this.getUserId(req);
      const taskName = req.params.taskName;
      if (!taskName) {
        return res.status(400).json({ error: "taskName is required" });
      }
      const result = await this.scheduler.triggerTask(taskName);
      res.json({
        message: "triggered",
        task: taskName,
        result: result || {},
      });
    } catch (error: any) {
      if (error.message === "unauthorized") {
        return res.status(401).json({ error: "未认证" });
      }
      if (error.message === "forbidden") {
        return res.status(403).json({ error: "权限不足" });
      }
      if (error.message === "task not found") {
        return res.status(404).json({ error: "任务不存在" });
      }
      if (error.message === "task is running") {
        return res.status(409).json({ error: "任务正在运行中" });
      }
      res.status(500).json({ error: error.message || "触发维护任务失败" });
    }
  }

  private getUserId(req: Request): string {
    const userId = req.user?.sub;
    if (!userId) throw new Error("unauthorized");
    if (!req.user?.is_admin && !req.user?.is_superuser) {
      throw new Error("forbidden");
    }
    return userId;
  }

  getRouter(): Router {
    return this.router;
  }
}
