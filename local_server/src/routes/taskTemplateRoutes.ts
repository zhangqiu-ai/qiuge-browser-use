import { Router, Request, Response } from "express";
import config from "../../../config";
import { TaskTemplateService } from "../services/taskTemplateService";
import {
  RestoreDefaultTemplatesRequest,
  TaskTemplateCreate,
  TaskTemplateQuery,
  TaskTemplateUpdate,
} from "../models/taskTemplate";
import { AuthMiddleware } from "../middleware/authMiddleware";

const apiPaths = config.apiPaths;

export class TaskTemplateRoutes {
  private router: Router;
  private service: TaskTemplateService;
  private authMiddleware: AuthMiddleware;

  constructor(service: TaskTemplateService, authMiddleware: AuthMiddleware) {
    this.router = Router();
    this.service = service;
    this.authMiddleware = authMiddleware;
    this.setupRoutes();
  }

  private setupRoutes() {
    const taskTemplatesBasePath = apiPaths.taskTemplate.getAll;
    this.router.use(
      taskTemplatesBasePath,
      this.authMiddleware.authenticateToken,
    );
    this.router.use(
      taskTemplatesBasePath,
      this.authMiddleware.requireLicensedModule("regular_tasks"),
    );

    this.router.get(apiPaths.taskTemplate.getAll, this.getAll.bind(this));
    this.router.get(
      apiPaths.taskTemplate.getOne.replace("{id}", ":id"),
      this.getOne.bind(this),
    );
    this.router.post(apiPaths.taskTemplate.create, this.create.bind(this));
    this.router.put(
      apiPaths.taskTemplate.update.replace("{id}", ":id"),
      this.update.bind(this),
    );
    this.router.delete(
      apiPaths.taskTemplate.delete.replace("{id}", ":id"),
      this.remove.bind(this),
    );
    this.router.post(
      apiPaths.taskTemplate.copy.replace("{id}", ":id"),
      this.copy.bind(this),
    );
    this.router.post(
      apiPaths.taskTemplate.restoreDefaults,
      this.restoreDefaults.bind(this),
    );
    this.router.get(
      apiPaths.taskTemplate.getCategories,
      this.getCategories.bind(this),
    );
    this.router.get(
      apiPaths.taskTemplate.getModuleTypes,
      this.getModuleTypes.bind(this),
    );
  }

  private async getAll(req: Request, res: Response) {
    try {
      const params: TaskTemplateQuery = {
        page: req.query.page ? parseInt(String(req.query.page)) : undefined,
        size: req.query.size ? parseInt(String(req.query.size)) : undefined,
        category: (req.query.category as string) || undefined,
        module_type: (req.query.module_type as string) || undefined,
        is_system:
          req.query.is_system !== undefined
            ? String(req.query.is_system) === "true"
            : undefined,
        is_active:
          req.query.is_active !== undefined
            ? String(req.query.is_active) === "true"
            : undefined,
        search: (req.query.search as string) || undefined,
      };
      const result = await this.service.getAll(params);
      res.json(result);
    } catch (e) {
      res.status(500).json({ error: "failed" });
    }
  }

  private async getOne(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const tpl = await this.service.getOne(id);
      if (!tpl) return res.status(404).json({ error: "not found" });
      res.json(tpl);
    } catch (e) {
      res.status(500).json({ error: "failed" });
    }
  }

  private async create(req: Request, res: Response) {
    try {
      const body: TaskTemplateCreate = req.body;
      const currentUserId = (req as any).user?.sub;
      const created = await this.service.create(body, currentUserId);
      res.status(201).json(created);
    } catch (e) {
      res.status(400).json({ error: "create failed" });
    }
  }

  private async update(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const body: TaskTemplateUpdate = req.body;
      const updated = await this.service.update(id, body);
      res.json(updated);
    } catch (e) {
      res.status(400).json({ error: "update failed" });
    }
  }

  private async remove(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const result = await this.service.softDelete(id);
      res.json(result);
    } catch (e) {
      res.status(400).json({ error: "delete failed" });
    }
  }

  private async copy(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const name = String(req.query.name || "");
      const currentUserId = (req as any).user?.sub;
      if (!name) return res.status(400).json({ error: "name required" });
      const result = await this.service.copy(id, name, currentUserId);
      if (!result) return res.status(404).json({ error: "not found" });
      res.json(result);
    } catch (e) {
      res.status(400).json({ error: "copy failed" });
    }
  }

  private async restoreDefaults(req: Request, res: Response) {
    try {
      const body: RestoreDefaultTemplatesRequest = req.body;
      const currentUserId = (req as any).user?.sub;
      const result = await this.service.restoreDefaults(body, currentUserId);
      res.json(result);
    } catch (e) {
      res.status(400).json({ error: "restore failed" });
    }
  }

  private async getCategories(_: Request, res: Response) {
    res.json(this.service.getCategories());
  }

  private async getModuleTypes(_: Request, res: Response) {
    res.json(this.service.getModuleTypes());
  }

  getRouter(): Router {
    return this.router;
  }
}
