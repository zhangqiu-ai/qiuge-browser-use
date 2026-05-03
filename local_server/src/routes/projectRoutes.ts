import { Router, Request, Response } from "express";
import config from "../../../config";
import { ProjectService } from "../services/projectService";
import { ProjectCreate, ProjectQuery, ProjectUpdate } from "../models/project";
import { AuthMiddleware } from "../middleware/authMiddleware";
import { getServiceErrorPayload } from "../utils/serviceError";

const apiPaths = config.apiPaths;

export class ProjectRoutes {
  private router: Router;
  private service: ProjectService;
  private authMiddleware: AuthMiddleware;

  constructor(service: ProjectService, authMiddleware: AuthMiddleware) {
    this.router = Router();
    this.service = service;
    this.authMiddleware = authMiddleware;
    this.setupRoutes();
  }

  private setupRoutes() {
    // All routes require authentication
    const projectsBasePath = apiPaths.project.getAll;
    this.router.use(projectsBasePath, this.authMiddleware.authenticateToken);
    this.router.use(
      projectsBasePath,
      this.authMiddleware.requireLicensedModule("projects_management"),
    );

    // CRUD endpoints
    this.router.get(
      apiPaths.project.getAll,
      this.authMiddleware.requirePermission("data:view"),
      this.list.bind(this),
    );
    this.router.get(
      apiPaths.project.getStatuses,
      this.authMiddleware.requirePermission("data:view"),
      this.getStatuses.bind(this),
    );
    this.router.get(
      apiPaths.project.getTypes,
      this.authMiddleware.requirePermission("data:view"),
      this.getTypes.bind(this),
    );
    this.router.get(
      apiPaths.project.getOne.replace("{id}", ":id"),
      this.authMiddleware.requirePermission("data:view"),
      this.getOne.bind(this),
    );
    this.router.post(
      apiPaths.project.create,
      this.authMiddleware.requirePermission("data:manage"),
      this.create.bind(this),
    );
    this.router.put(
      apiPaths.project.update.replace("{id}", ":id"),
      this.authMiddleware.requirePermission("data:manage"),
      this.update.bind(this),
    );
    this.router.delete(
      apiPaths.project.delete.replace("{id}", ":id"),
      this.authMiddleware.requirePermission("data:manage"),
      this.remove.bind(this),
    );
  }

  private async list(req: Request, res: Response) {
    try {
      const params: ProjectQuery = {
        skip: req.query.skip ? parseInt(String(req.query.skip)) : undefined,
        limit: req.query.limit ? parseInt(String(req.query.limit)) : undefined,
        project_number: (req.query.project_number as string) || undefined,
        name: (req.query.name as string) || undefined,
        project_type: (req.query.project_type as string) || undefined,
        status: (req.query.status as string) || undefined,
        customer_id: (req.query.customer_id as string) || undefined,
        manager_id: (req.query.manager_id as string) || undefined,
        quotation_id: (req.query.quotation_id as string) || undefined,
        start_date: (req.query.start_date as string) || undefined,
        end_date: (req.query.end_date as string) || undefined,
      };
      const result = await this.service.list(params);
      res.json(result);
    } catch (e: any) {
      console.error("List projects error:", e);
      const { statusCode, payload } = getServiceErrorPayload(e);
      res.status(statusCode).json(payload);
    }
  }

  private async getOne(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const data = await this.service.getById(id);
      if (!data) return res.status(404).json({ error: "not found" });
      res.json(data);
    } catch (e: any) {
      const { statusCode, payload } = getServiceErrorPayload(e);
      res.status(statusCode).json(payload);
    }
  }

  private async create(req: Request, res: Response) {
    try {
      const body: ProjectCreate = req.body;
      const data = await this.service.create(body);
      res.status(201).json(data);
    } catch (e: any) {
      console.error("Create project error:", e);
      const { statusCode, payload } = getServiceErrorPayload(e);
      res.status(statusCode).json(payload);
    }
  }

  private async update(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const body: ProjectUpdate = req.body;
      const data = await this.service.update(id, body);
      res.json(data);
    } catch (e: any) {
      console.error("Update project error:", e);
      const { statusCode, payload } = getServiceErrorPayload(e);
      res.status(statusCode).json(payload);
    }
  }

  private async remove(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await this.service.remove(id);
      res.status(204).send();
    } catch (e: any) {
      console.error("Delete project error:", e);
      const { statusCode, payload } = getServiceErrorPayload(e);
      res.status(statusCode).json(payload);
    }
  }

  private async getStatuses(_: Request, res: Response) {
    try {
      const data = await this.service.getStatuses();
      res.json(data);
    } catch (e: any) {
      console.error("Get project statuses error:", e);
      const { statusCode, payload } = getServiceErrorPayload(e);
      res.status(statusCode).json(payload);
    }
  }

  private async getTypes(_: Request, res: Response) {
    try {
      const data = await this.service.getTypes();
      res.json(data);
    } catch (e: any) {
      console.error("Get project types error:", e);
      const { statusCode, payload } = getServiceErrorPayload(e);
      res.status(statusCode).json(payload);
    }
  }

  getRouter(): Router {
    return this.router;
  }
}
