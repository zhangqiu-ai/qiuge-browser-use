import { Router, Request, Response } from "express";
import config from "../../../config";
import { PlasticService } from "../services/plasticService";
import { PlasticCreate, PlasticQuery, PlasticUpdate } from "../models/plastic";
import { AuthMiddleware } from "../middleware/authMiddleware";

const apiPaths = config.apiPaths;

export class PlasticRoutes {
  private router: Router;
  private service: PlasticService;
  private authMiddleware: AuthMiddleware;

  constructor(service: PlasticService, authMiddleware: AuthMiddleware) {
    this.router = Router();
    this.service = service;
    this.authMiddleware = authMiddleware;
    this.setupRoutes();
  }

  private setupRoutes() {
    const plasticsBasePath = apiPaths.plastic.getAll;
    this.router.use(plasticsBasePath, this.authMiddleware.authenticateToken);
    this.router.use(
      plasticsBasePath,
      this.authMiddleware.requireLicensedModule("plastics_management"),
    );

    // CRUD endpoints
    this.router.get(apiPaths.plastic.getAll, this.list.bind(this));
    this.router.get(
      apiPaths.plastic.getOne.replace("{id}", ":id"),
      this.getOne.bind(this),
    );
    this.router.post(apiPaths.plastic.create, this.create.bind(this));
    this.router.put(
      apiPaths.plastic.update.replace("{id}", ":id"),
      this.update.bind(this),
    );
    this.router.delete(
      apiPaths.plastic.delete.replace("{id}", ":id"),
      this.remove.bind(this),
    );
  }

  private async list(req: Request, res: Response) {
    try {
      const params: PlasticQuery = {
        skip: req.query.skip ? parseInt(String(req.query.skip)) : undefined,
        limit: req.query.limit ? parseInt(String(req.query.limit)) : undefined,
        search: (req.query.search as string) || undefined,
        material_code: (req.query.material_code as string) || undefined,
        material_name: (req.query.material_name as string) || undefined,
        plastic_type: (req.query.plastic_type as string) || undefined,
        supplier_id: (req.query.supplier_id as string) || undefined,
        status: (req.query.status as string) || undefined,
        is_active:
          req.query.is_active === undefined
            ? undefined
            : String(req.query.is_active) === "true",
      };
      const result = await this.service.list(params);
      res.json(result);
    } catch (e: any) {
      console.error("List plastics error:", e);
      res.status(500).json({ error: e.message || "failed" });
    }
  }

  private async getOne(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const data = await this.service.getById(id);
      if (!data) return res.status(404).json({ error: "not found" });
      res.json({ data });
    } catch (e: any) {
      res.status(500).json({ error: e.message || "failed" });
    }
  }

  private async create(req: Request, res: Response) {
    try {
      const body: PlasticCreate = req.body;
      const data = await this.service.create(body);
      res.status(201).json({ data });
    } catch (e: any) {
      console.error("Create plastic error:", e);
      res.status(400).json({ error: e.message || "create failed" });
    }
  }

  private async update(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const body: PlasticUpdate = req.body;
      const data = await this.service.update(id, body);
      res.json({ data });
    } catch (e: any) {
      console.error("Update plastic error:", e);
      res.status(400).json({ error: e.message || "update failed" });
    }
  }

  private async remove(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await this.service.remove(id);
      res.json({ data: null });
    } catch (e: any) {
      console.error("Delete plastic error:", e);
      res.status(400).json({ error: e.message || "delete failed" });
    }
  }

  getRouter(): Router {
    return this.router;
  }
}
