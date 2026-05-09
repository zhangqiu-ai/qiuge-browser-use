import { Router, Request, Response } from "express";
import config from "../../../config";
import { AssemblyService } from "../services/assemblyService";
import {
  AssemblyCreate,
  AssemblyQuery,
  AssemblyUpdate,
} from "../models/assembly";
import { AuthMiddleware } from "../middleware/authMiddleware";

const apiPaths = config.apiPaths;

export class AssemblyRoutes {
  private router: Router;
  private service: AssemblyService;
  private authMiddleware: AuthMiddleware;

  constructor(service: AssemblyService, authMiddleware: AuthMiddleware) {
    this.router = Router();
    this.service = service;
    this.authMiddleware = authMiddleware;
    this.setupRoutes();
  }

  private setupRoutes() {
    // All routes require authentication
    const assembliesBasePath = apiPaths.assembly.getAll;
    this.router.use(assembliesBasePath, this.authMiddleware.authenticateToken);
    this.router.use(
      assembliesBasePath,
      this.authMiddleware.requireLicensedModule("assembly_management"),
    );

    // CRUD endpoints
    this.router.get(apiPaths.assembly.getAll, this.list.bind(this));
    this.router.get(
      apiPaths.assembly.getOne.replace("{id}", ":id"),
      this.getOne.bind(this),
    );
    this.router.post(apiPaths.assembly.create, this.create.bind(this));
    this.router.put(
      apiPaths.assembly.update.replace("{id}", ":id"),
      this.update.bind(this),
    );
    this.router.delete(
      apiPaths.assembly.delete.replace("{id}", ":id"),
      this.remove.bind(this),
    );
  }

  private async list(req: Request, res: Response) {
    try {
      const params: AssemblyQuery = {
        skip: req.query.skip ? parseInt(String(req.query.skip)) : undefined,
        limit: req.query.limit ? parseInt(String(req.query.limit)) : undefined,
        parent_product_id: (req.query.parent_product_id as string) || undefined,
        child_product_id: (req.query.child_product_id as string) || undefined,
        is_active:
          req.query.is_active === undefined
            ? undefined
            : String(req.query.is_active) === "true",
      };
      const result = await this.service.list(params);
      res.json(result);
    } catch (e: any) {
      console.error("List assemblies error:", e);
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
      const body: AssemblyCreate = req.body;
      const data = await this.service.create(body);
      res.status(201).json(data);
    } catch (e: any) {
      console.error("Create assembly error:", e);
      res.status(400).json({ error: e.message || "create failed" });
    }
  }

  private async update(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const body: AssemblyUpdate = req.body;
      const data = await this.service.update(id, body);
      res.json(data);
    } catch (e: any) {
      console.error("Update assembly error:", e);
      res.status(400).json({ error: e.message || "update failed" });
    }
  }

  private async remove(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await this.service.remove(id);
      res.status(204).send();
    } catch (e: any) {
      console.error("Delete assembly error:", e);
      res.status(400).json({ error: e.message || "delete failed" });
    }
  }

  getRouter(): Router {
    return this.router;
  }
}
