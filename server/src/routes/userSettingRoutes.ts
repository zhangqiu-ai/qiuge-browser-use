import { Router, Request, Response } from "express";
import config from "../../../config";
import { UserSettingService } from "../services/userSettingService";
import { JobTaskService } from "../services/jobTaskService";
import { MoldService } from "../services/moldService";
import { UserSettingCreate, UserSettingUpdate } from "../models/userSetting";
import { AuthMiddleware } from "../middleware/authMiddleware";

const apiPaths = config.apiPaths;

export class UserSettingRoutes {
  private router: Router;
  private service: UserSettingService;
  private jobTaskService: JobTaskService;
  private moldService: MoldService;
  private authMiddleware: AuthMiddleware;

  constructor(
    service: UserSettingService,
    jobTaskService: JobTaskService,
    moldService: MoldService,
    authMiddleware: AuthMiddleware,
  ) {
    this.router = Router();
    this.service = service;
    this.jobTaskService = jobTaskService;
    this.moldService = moldService;
    this.authMiddleware = authMiddleware;
    this.setupRoutes();
  }

  private setupRoutes() {
    // All routes require authentication
    this.router.use(this.authMiddleware.authenticateToken);

    // CRUD endpoints
    this.router.get(apiPaths.userSetting.getAll, this.getAll.bind(this));
    this.router.get(
      apiPaths.userSetting.getUserSetting.replace(
        "{settingKey}",
        ":settingKey",
      ),
      this.getOne.bind(this),
    );
    this.router.post(
      apiPaths.userSetting.createUserSetting,
      this.create.bind(this),
    );
    this.router.put(
      apiPaths.userSetting.updateUserSetting.replace(
        "{settingKey}",
        ":settingKey",
      ),
      this.update.bind(this),
    );
    this.router.delete(
      apiPaths.userSetting.deleteUserSetting.replace(
        "{settingKey}",
        ":settingKey",
      ),
      this.remove.bind(this),
    );

    // Job task table columns endpoints
    this.router.get(
      apiPaths.userSetting.getJobTaskTableColumns,
      this.getJobTaskTableColumns.bind(this),
    );
    this.router.put(
      apiPaths.userSetting.updateJobTaskTableColumns,
      this.updateJobTaskTableColumns.bind(this),
    );

    // Reminder settings endpoints
    this.router.get(
      apiPaths.userSetting.getReminderSettings,
      this.getReminderSettings.bind(this),
    );
    this.router.put(
      apiPaths.userSetting.updateReminderSettings,
      this.updateReminderSettings.bind(this),
    );

    // Storage and Migration endpoints
    this.router.get(
      "/api/v1/user-settings/job-task-storage",
      this.getStorageSettings.bind(this),
    );
    this.router.put(
      "/api/v1/user-settings/job-task-storage",
      this.updateStorageSettings.bind(this),
    );
    this.router.post(
      "/api/v1/user-settings/job-task-storage/migrate",
      this.migrateImages.bind(this),
    );
    this.router.post(
      "/api/v1/user-settings/mold-storage/migrate",
      this.migrateMoldImages.bind(this),
    );
  }

  private getCurrentUserId(req: Request): string {
    // req.user is set by authenticateToken middleware
    // The user ID is in req.user.sub
    return (req.user as any)?.sub || (req.user as any)?.id || "";
  }

  private async getAll(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      if (!userId) {
        return res.status(401).json({ error: "未认证" });
      }

      const result = await this.service.getAll(userId);
      res.json(result);
    } catch (e: any) {
      console.error("Get user settings error:", e);
      res.status(500).json({ error: e.message || "failed" });
    }
  }

  private async getOne(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      if (!userId) {
        return res.status(401).json({ error: "未认证" });
      }

      const { settingKey } = req.params;
      const data = await this.service.getByKey(userId, settingKey);
      if (!data) {
        return res.status(404).json({
          error: `Setting '${settingKey}' not found`,
        });
      }
      res.json(data);
    } catch (e: any) {
      res.status(500).json({ error: e.message || "failed" });
    }
  }

  private async create(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      if (!userId) {
        return res.status(401).json({ error: "未认证" });
      }

      const body: UserSettingCreate = req.body;
      const data = await this.service.create(userId, body);
      res.status(201).json(data);
    } catch (e: any) {
      console.error("Create user setting error:", e);
      res.status(400).json({ error: e.message || "create failed" });
    }
  }

  private async update(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      if (!userId) {
        return res.status(401).json({ error: "未认证" });
      }

      const { settingKey } = req.params;
      const body: UserSettingUpdate = req.body;
      const data = await this.service.update(userId, settingKey, body);
      res.json(data);
    } catch (e: any) {
      console.error("Update user setting error:", e);
      res.status(400).json({ error: e.message || "update failed" });
    }
  }

  private async remove(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      if (!userId) {
        return res.status(401).json({ error: "未认证" });
      }

      const { settingKey } = req.params;
      await this.service.remove(userId, settingKey);
      res.json({
        message: `Setting '${settingKey}' deleted successfully`,
      });
    } catch (e: any) {
      console.error("Delete user setting error:", e);
      res.status(400).json({ error: e.message || "delete failed" });
    }
  }

  private async getJobTaskTableColumns(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      if (!userId) {
        return res.status(401).json({ error: "未认证" });
      }

      const data = await this.service.getJobTaskTableColumns(userId);
      res.json(data);
    } catch (e: any) {
      console.error("Get job task table columns error:", e);
      res.status(500).json({ error: e.message || "failed" });
    }
  }

  private async updateJobTaskTableColumns(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      if (!userId) {
        return res.status(401).json({ error: "未认证" });
      }

      const columnsConfig = req.body;
      const result = await this.service.updateJobTaskTableColumns(
        userId,
        columnsConfig,
      );
      res.json(result);
    } catch (e: any) {
      console.error("Update job task table columns error:", e);
      res.status(400).json({ error: e.message || "update failed" });
    }
  }

  private async getReminderSettings(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      if (!userId) {
        return res.status(401).json({ error: "未认证" });
      }

      const data = await this.service.getReminderSettings(userId);
      res.json(data);
    } catch (e: any) {
      console.error("Get reminder settings error:", e);
      res.status(500).json({ error: e.message || "failed" });
    }
  }

  private async updateReminderSettings(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      if (!userId) {
        return res.status(401).json({ error: "未认证" });
      }

      const reminderSettings = req.body;
      const result = await this.service.updateReminderSettings(
        userId,
        reminderSettings,
      );
      res.json(result);
    } catch (e: any) {
      console.error("Update reminder settings error:", e);
      res.status(400).json({ error: e.message || "update failed" });
    }
  }

  private async getStorageSettings(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      if (!userId) return res.status(401).json({ error: "未认证" });

      const systemData = await this.service.getStorageSettings("system");
      res.json(systemData);
    } catch (e: any) {
      res.status(500).json({ error: e.message || "failed" });
    }
  }

  private async updateStorageSettings(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      if (!userId) return res.status(401).json({ error: "未认证" });

      const storageSettings = req.body;
      const result = await this.service.updateStorageSettings(
        "system",
        storageSettings,
      );
      res.json(result);
    } catch (e: any) {
      res.status(400).json({ error: e.message || "update failed" });
    }
  }

  private async migrateImages(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      if (!userId) return res.status(401).json({ error: "未认证" });

      // 可以从 body 中传入指定的路径，否则使用当前已保存的设置路径
      const { targetPath } = req.body;
      const result = await this.jobTaskService.migrateImages(
        userId,
        targetPath,
      );
      res.json(result);
    } catch (e: any) {
      console.error("Image migration error:", e);
      res.status(500).json({ error: e.message || "migration failed" });
    }
  }

  private async migrateMoldImages(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      if (!userId) return res.status(401).json({ error: "未认证" });

      const { targetPath } = req.body;
      const result = await this.moldService.migrateImages(userId, targetPath);
      res.json(result);
    } catch (e: any) {
      console.error("Mold image migration error:", e);
      res.status(500).json({ error: e.message || "migration failed" });
    }
  }

  getRouter(): Router {
    return this.router;
  }
}
