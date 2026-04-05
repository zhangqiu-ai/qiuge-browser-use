import { Router, Request, Response } from "express";
import config from "../../../config";
import { SteelService } from "../services/steelService";
import { SteelCreate, SteelQuery, SteelUpdate } from "../models/steel";
import { AuthMiddleware } from "../middleware/authMiddleware";

const apiPaths = config.apiPaths;

export class SteelRoutes {
  private router: Router;
  private service: SteelService;
  private authMiddleware: AuthMiddleware;

  constructor(service: SteelService, authMiddleware: AuthMiddleware) {
    this.router = Router();
    this.service = service;
    this.authMiddleware = authMiddleware;
    this.setupRoutes();
  }

  private setupRoutes() {
    const steelsBasePath = "/api/v1/steels";
    this.router.use(steelsBasePath, this.authMiddleware.authenticateToken);
    this.router.use(
      steelsBasePath,
      this.authMiddleware.requireLicensedModule("steels_management"),
    );

    // Enum endpoints
    this.router.get(
      apiPaths.steel.getSteelTypes,
      this.getSteelTypes.bind(this),
    );
    this.router.get(
      apiPaths.steel.getSteelStatuses,
      this.getStatuses.bind(this),
    );

    // CRUD endpoints
    this.router.get(apiPaths.steel.getSteels, this.list.bind(this));
    this.router.get(
      apiPaths.steel.getSteel.replace("{id}", ":id"),
      this.getOne.bind(this),
    );
    this.router.post(apiPaths.steel.createSteel, this.create.bind(this));
    this.router.put(
      apiPaths.steel.updateSteel.replace("{id}", ":id"),
      this.update.bind(this),
    );
    this.router.delete(
      apiPaths.steel.deleteSteel.replace("{id}", ":id"),
      this.remove.bind(this),
    );
  }

  private async getSteelTypes(_: Request, res: Response) {
    try {
      const types = this.service.getSteelTypes();
      res.json({ steel_types: types });
    } catch (e) {
      res.status(500).json({ error: "failed" });
    }
  }

  private async getStatuses(_: Request, res: Response) {
    try {
      const statuses = this.service.getStatuses();
      res.json({ statuses });
    } catch (e) {
      res.status(500).json({ error: "failed" });
    }
  }

  private async list(req: Request, res: Response) {
    try {
      const params: SteelQuery = {
        skip: req.query.skip ? parseInt(String(req.query.skip)) : undefined,
        limit: req.query.limit ? parseInt(String(req.query.limit)) : undefined,
        search: (req.query.search as string) || undefined,
        steel_type: (req.query.steel_type as string) || undefined,
        status: (req.query.status as string) || undefined,
        supplier_id: (req.query.supplier_id as string) || undefined,
        is_active:
          req.query.is_active === undefined
            ? undefined
            : String(req.query.is_active) === "true",
      };
      const result = await this.service.list(params);
      res.json(result);
    } catch (e: any) {
      console.error("List steels error:", e);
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
      const body: SteelCreate = req.body;
      const data = await this.service.create(body);
      res.status(201).json(data);
    } catch (e: any) {
      console.error("Create steel error:", e);
      res.status(400).json({ error: e.message || "create failed" });
    }
  }

  private async update(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const body: SteelUpdate = req.body;
      const data = await this.service.update(id, body);
      res.json(data);
    } catch (e: any) {
      console.error("Update steel error:", e);
      res.status(400).json({ error: e.message || "update failed" });
    }
  }

  private async remove(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await this.service.remove(id);
      res.json({ message: "钢料删除成功" });
    } catch (e: any) {
      console.error("Delete steel error:", e);
      res.status(400).json({ error: e.message || "delete failed" });
    }
  }

  getRouter(): Router {
    return this.router;
  }
}
