import { Router, Request, Response } from "express";
import config from "../../../config";
import { MoldDevelopmentService } from "../services/moldDevelopmentService";
import {
  MoldDevelopmentCreate,
  MoldDevelopmentQuery,
  MoldDevelopmentUpdate,
} from "../models/moldDevelopment";
import { AuthMiddleware } from "../middleware/authMiddleware";
import { getServiceErrorPayload } from "../utils/serviceError";

const apiPaths = config.apiPaths;

export class MoldDevelopmentRoutes {
  private router: Router;
  private service: MoldDevelopmentService;
  private authMiddleware: AuthMiddleware;

  constructor(service: MoldDevelopmentService, authMiddleware: AuthMiddleware) {
    this.router = Router();
    this.service = service;
    this.authMiddleware = authMiddleware;
    this.setupRoutes();
  }

  private setupRoutes() {
    const basePath = apiPaths.moldDevelopment.getAll;
    this.router.use(
      basePath,
      this.authMiddleware.authenticateToken,
      this.authMiddleware.requireLicensedModule("mold_developments"),
    );

    this.router.get(
      apiPaths.moldDevelopment.getAll,
      this.authMiddleware.requirePermission("mold:development:read"),
      this.list.bind(this),
    );
    this.router.get(
      apiPaths.moldDevelopment.getStages,
      this.authMiddleware.requirePermission("mold:development:read"),
      this.getStages.bind(this),
    );
    this.router.get(
      apiPaths.moldDevelopment.getStatuses,
      this.authMiddleware.requirePermission("mold:development:read"),
      this.getStatuses.bind(this),
    );
    this.router.get(
      apiPaths.moldDevelopment.getOne.replace("{id}", ":id"),
      this.authMiddleware.requirePermission("mold:development:read"),
      this.getOne.bind(this),
    );
    this.router.post(
      apiPaths.moldDevelopment.create,
      this.authMiddleware.requirePermission("mold:development:create"),
      this.create.bind(this),
    );
    this.router.put(
      apiPaths.moldDevelopment.update.replace("{id}", ":id"),
      this.authMiddleware.requirePermission("mold:development:update"),
      this.update.bind(this),
    );
    this.router.delete(
      apiPaths.moldDevelopment.delete.replace("{id}", ":id"),
      this.authMiddleware.requirePermission("mold:development:delete"),
      this.remove.bind(this),
    );
  }

  private async list(req: Request, res: Response) {
    try {
      const params: MoldDevelopmentQuery = {
        skip: req.query.skip ? parseInt(String(req.query.skip)) : undefined,
        limit: req.query.limit ? parseInt(String(req.query.limit)) : undefined,
        keyword: (req.query.keyword as string) || undefined,
        mold_id: (req.query.mold_id as string) || undefined,
        project_id: (req.query.project_id as string) || undefined,
        stage: (req.query.stage as string) || undefined,
        status: (req.query.status as string) || undefined,
        assigned_to_id: (req.query.assigned_to_id as string) || undefined,
        start_date: (req.query.start_date as string) || undefined,
        end_date: (req.query.end_date as string) || undefined,
      };
      const result = await this.service.list(params);
      res.json(result);
    } catch (e: any) {
      console.error("List mold developments error:", e);
      const { statusCode, payload } = getServiceErrorPayload(e);
      res.status(statusCode).json(payload);
    }
  }

  private async getOne(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const data = await this.service.getById(id);
      if (!data) {
        res.status(404).json({ error: "记录不存在", message: "记录不存在" });
        return;
      }
      res.json(data);
    } catch (e: any) {
      const { statusCode, payload } = getServiceErrorPayload(e);
      res.status(statusCode).json(payload);
    }
  }

  private async create(req: Request, res: Response) {
    try {
      const body: MoldDevelopmentCreate = req.body;
      const data = await this.service.create(body, req.user?.sub);
      res.status(201).json(data);
    } catch (e: any) {
      console.error("Create mold development error:", e);
      const { statusCode, payload } = getServiceErrorPayload(e);
      res.status(statusCode).json(payload);
    }
  }

  private async update(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const body: MoldDevelopmentUpdate = req.body;
      const data = await this.service.update(id, body, req.user?.sub);
      res.json(data);
    } catch (e: any) {
      console.error("Update mold development error:", e);
      const { statusCode, payload } = getServiceErrorPayload(e);
      res.status(statusCode).json(payload);
    }
  }

  private async remove(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await this.service.remove(id, req.user?.sub);
      res.status(204).send();
    } catch (e: any) {
      console.error("Delete mold development error:", e);
      const { statusCode, payload } = getServiceErrorPayload(e);
      res.status(statusCode).json(payload);
    }
  }

  private async getStages(_: Request, res: Response) {
    try {
      const data = await this.service.getStages();
      res.json(data);
    } catch (e: any) {
      console.error("Get development stages error:", e);
      const { statusCode, payload } = getServiceErrorPayload(e);
      res.status(statusCode).json(payload);
    }
  }

  private async getStatuses(_: Request, res: Response) {
    try {
      const data = await this.service.getStatuses();
      res.json(data);
    } catch (e: any) {
      console.error("Get development statuses error:", e);
      const { statusCode, payload } = getServiceErrorPayload(e);
      res.status(statusCode).json(payload);
    }
  }

  getRouter(): Router {
    return this.router;
  }
}
