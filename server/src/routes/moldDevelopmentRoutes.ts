import { Router, Request, Response } from "express";
import config from "../../../config";
import { MoldDevelopmentService } from "../services/moldDevelopmentService";
import {
  MoldDevelopmentCreate,
  MoldDevelopmentQuery,
  MoldDevelopmentUpdate,
} from "../models/moldDevelopment";
import { AuthMiddleware } from "../middleware/authMiddleware";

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
    // All routes require authentication
    const moldDevelopmentsBasePath = apiPaths.moldDevelopment.getAll;
    this.router.use(
      moldDevelopmentsBasePath,
      this.authMiddleware.authenticateToken,
    );
    this.router.use(
      moldDevelopmentsBasePath,
      this.authMiddleware.requireLicensedModule("mold_management"),
    );

    // CRUD endpoints
    this.router.get(apiPaths.moldDevelopment.getAll, this.list.bind(this));
    this.router.get(
      apiPaths.moldDevelopment.getOne.replace("{id}", ":id"),
      this.getOne.bind(this),
    );
    this.router.post(apiPaths.moldDevelopment.create, this.create.bind(this));
    this.router.put(
      apiPaths.moldDevelopment.update.replace("{id}", ":id"),
      this.update.bind(this),
    );
    this.router.delete(
      apiPaths.moldDevelopment.delete.replace("{id}", ":id"),
      this.remove.bind(this),
    );

    // Stages and Statuses endpoints
    this.router.get(
      apiPaths.moldDevelopment.getStages,
      this.getStages.bind(this),
    );
    this.router.get(
      apiPaths.moldDevelopment.getStatuses,
      this.getStatuses.bind(this),
    );
  }

  private async list(req: Request, res: Response) {
    try {
      const params: MoldDevelopmentQuery = {
        skip: req.query.skip ? parseInt(String(req.query.skip)) : undefined,
        limit: req.query.limit ? parseInt(String(req.query.limit)) : undefined,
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
      res.status(500).json({ error: e.message || "failed" });
    }
  }

  private async getOne(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const data = await this.service.getById(id);
      if (!data) return res.status(404).json({ error: "not found" });
      res.json(data);
    } catch (e: any) {
      res.status(500).json({ error: e.message || "failed" });
    }
  }

  private async create(req: Request, res: Response) {
    try {
      const body: MoldDevelopmentCreate = req.body;
      const data = await this.service.create(body);
      res.status(201).json(data);
    } catch (e: any) {
      console.error("Create mold development error:", e);
      res.status(400).json({ error: e.message || "create failed" });
    }
  }

  private async update(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const body: MoldDevelopmentUpdate = req.body;
      const data = await this.service.update(id, body);
      res.json(data);
    } catch (e: any) {
      console.error("Update mold development error:", e);
      res.status(400).json({ error: e.message || "update failed" });
    }
  }

  private async remove(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await this.service.remove(id);
      res.status(204).send();
    } catch (e: any) {
      console.error("Delete mold development error:", e);
      res.status(400).json({ error: e.message || "delete failed" });
    }
  }

  private async getStages(_: Request, res: Response) {
    try {
      const data = await this.service.getStages();
      res.json(data);
    } catch (e: any) {
      console.error("Get development stages error:", e);
      res.status(500).json({ error: e.message || "failed" });
    }
  }

  private async getStatuses(_: Request, res: Response) {
    try {
      const data = await this.service.getStatuses();
      res.json(data);
    } catch (e: any) {
      console.error("Get development statuses error:", e);
      res.status(500).json({ error: e.message || "failed" });
    }
  }

  getRouter(): Router {
    return this.router;
  }
}
