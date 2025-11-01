import { Router, Request, Response } from "express";
import config from "../../../config";
import { ProductService } from "../services/productService";
import { ProductCreate, ProductQuery, ProductUpdate } from "../models/product";
import { AuthMiddleware } from "../middleware/authMiddleware";

const apiPaths = config.apiPaths;

export class ProductRoutes {
  private router: Router;
  private service: ProductService;
  private authMiddleware: AuthMiddleware;

  constructor(service: ProductService, authMiddleware: AuthMiddleware) {
    this.router = Router();
    this.service = service;
    this.authMiddleware = authMiddleware;
    this.setupRoutes();
  }

  private setupRoutes() {
    // All routes require authentication
    this.router.use(this.authMiddleware.authenticateToken);

    // CRUD endpoints
    this.router.get(apiPaths.product.getAll, this.list.bind(this));
    this.router.get(
      apiPaths.product.getOne.replace("{id}", ":id"),
      this.getOne.bind(this),
    );
    this.router.post(apiPaths.product.create, this.create.bind(this));
    this.router.put(
      apiPaths.product.update.replace("{id}", ":id"),
      this.update.bind(this),
    );
    this.router.delete(
      apiPaths.product.delete.replace("{id}", ":id"),
      this.remove.bind(this),
    );

    // Statuses endpoint
    this.router.get(apiPaths.product.getStatuses, this.getStatuses.bind(this));
  }

  private async list(req: Request, res: Response) {
    try {
      const params: ProductQuery = {
        skip: req.query.skip ? parseInt(String(req.query.skip)) : undefined,
        limit: req.query.limit ? parseInt(String(req.query.limit)) : undefined,
        product_number: (req.query.product_number as string) || undefined,
        product_name: (req.query.product_name as string) || undefined,
        product_type: (req.query.product_type as string) || undefined,
        customer_id: (req.query.customer_id as string) || undefined,
        quotation_id: (req.query.quotation_id as string) || undefined,
        mold_id: (req.query.mold_id as string) || undefined,
        plastic_id: (req.query.plastic_id as string) || undefined,
        status: (req.query.status as string) || undefined,
        is_active:
          req.query.is_active === undefined
            ? undefined
            : String(req.query.is_active) === "true",
      };
      const result = await this.service.list(params);
      res.json(result);
    } catch (e: any) {
      console.error("List products error:", e);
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
      const body: ProductCreate = req.body;
      const data = await this.service.create(body);
      res.status(201).json(data);
    } catch (e: any) {
      console.error("Create product error:", e);
      res.status(400).json({ error: e.message || "create failed" });
    }
  }

  private async update(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const body: ProductUpdate = req.body;
      const data = await this.service.update(id, body);
      res.json(data);
    } catch (e: any) {
      console.error("Update product error:", e);
      res.status(400).json({ error: e.message || "update failed" });
    }
  }

  private async remove(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await this.service.remove(id);
      res.status(204).send();
    } catch (e: any) {
      console.error("Delete product error:", e);
      res.status(400).json({ error: e.message || "delete failed" });
    }
  }

  private async getStatuses(_: Request, res: Response) {
    try {
      const data = await this.service.getStatuses();
      res.json(data);
    } catch (e: any) {
      console.error("Get product statuses error:", e);
      res.status(500).json({ error: e.message || "failed" });
    }
  }

  getRouter(): Router {
    return this.router;
  }
}
