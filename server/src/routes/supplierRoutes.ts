import { Router, Request, Response } from "express";
import config from "../../../config";
import { SupplierService } from "../services/supplierService";
import {
  SupplierCreate,
  SupplierQuery,
  SupplierUpdate,
} from "../models/supplier";
import { AuthMiddleware } from "../middleware/authMiddleware";

const apiPaths = config.apiPaths;

export class SupplierRoutes {
  private router: Router;
  private service: SupplierService;
  private authMiddleware: AuthMiddleware;

  constructor(service: SupplierService, authMiddleware: AuthMiddleware) {
    this.router = Router();
    this.service = service;
    this.authMiddleware = authMiddleware;
    this.setupRoutes();
  }

  private setupRoutes() {
    const suppliersBasePath = "/api/v1/suppliers";
    this.router.use(suppliersBasePath, this.authMiddleware.authenticateToken);
    this.router.use(
      suppliersBasePath,
      this.authMiddleware.requireLicensedModule("suppliers_management"),
    );

    // CRUD endpoints
    this.router.get(apiPaths.supplier.getAll, this.list.bind(this));
    this.router.get(apiPaths.supplier.getSimple, this.listSimple.bind(this));
    this.router.get(
      apiPaths.supplier.getSupplier.replace("{id}", ":id"),
      this.getOne.bind(this),
    );
    this.router.post(apiPaths.supplier.createSupplier, this.create.bind(this));
    this.router.put(
      apiPaths.supplier.updateSupplier.replace("{id}", ":id"),
      this.update.bind(this),
    );
    this.router.delete(
      apiPaths.supplier.deleteSupplier.replace("{id}", ":id"),
      this.remove.bind(this),
    );
  }

  private async list(req: Request, res: Response) {
    try {
      const params: SupplierQuery = {
        skip: req.query.skip ? parseInt(String(req.query.skip)) : undefined,
        limit: req.query.limit ? parseInt(String(req.query.limit)) : undefined,
        search: (req.query.search as string) || undefined,
        is_active:
          req.query.is_active === undefined
            ? undefined
            : String(req.query.is_active) === "true",
      };
      const result = await this.service.list(params);
      res.json(result);
    } catch (e: any) {
      console.error("List suppliers error:", e);
      res.status(500).json({ error: e.message || "failed" });
    }
  }

  private async listSimple(_: Request, res: Response) {
    try {
      const data = await this.service.listSimple();
      res.json(data);
    } catch (e: any) {
      console.error("List suppliers simple error:", e);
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
      const body: SupplierCreate = req.body;
      const data = await this.service.create(body);
      res.status(201).json(data);
    } catch (e: any) {
      console.error("Create supplier error:", e);
      res.status(400).json({ error: e.message || "create failed" });
    }
  }

  private async update(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const body: SupplierUpdate = req.body;
      const data = await this.service.update(id, body);
      res.json(data);
    } catch (e: any) {
      console.error("Update supplier error:", e);
      res.status(400).json({ error: e.message || "update failed" });
    }
  }

  private async remove(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await this.service.remove(id);
      res.status(204).send();
    } catch (e: any) {
      console.error("Delete supplier error:", e);
      res.status(400).json({ error: e.message || "delete failed" });
    }
  }

  getRouter(): Router {
    return this.router;
  }
}
