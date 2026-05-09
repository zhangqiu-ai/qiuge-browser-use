import { Router, Request, Response } from "express";
import config from "../../../config";
import { ProductStyleService } from "../services/productStyleService";
import {
  ProductStyleCreate,
  ProductStyleQuery,
  ProductStyleUpdate,
  ProductStyleItemCreate,
  ProductStyleItemUpdate,
} from "../models/productStyle";
import { AuthMiddleware } from "../middleware/authMiddleware";

const apiPaths = config.apiPaths;

export class ProductStyleRoutes {
  private router: Router;
  private service: ProductStyleService;
  private authMiddleware: AuthMiddleware;

  constructor(service: ProductStyleService, authMiddleware: AuthMiddleware) {
    this.router = Router();
    this.service = service;
    this.authMiddleware = authMiddleware;
    this.setupRoutes();
  }

  private setupRoutes() {
    // All routes require authentication
    const productStylesBasePath = apiPaths.productStyle.getAll;
    this.router.use(
      productStylesBasePath,
      this.authMiddleware.authenticateToken,
    );
    this.router.use(
      productStylesBasePath,
      this.authMiddleware.requireLicensedModule("style_management"),
    );

    // CRUD endpoints
    this.router.get(apiPaths.productStyle.getAll, this.list.bind(this));
    this.router.get(
      apiPaths.productStyle.getOne.replace("{id}", ":id"),
      this.getOne.bind(this),
    );
    this.router.post(apiPaths.productStyle.create, this.create.bind(this));
    this.router.put(
      apiPaths.productStyle.update.replace("{id}", ":id"),
      this.update.bind(this),
    );
    this.router.delete(
      apiPaths.productStyle.delete.replace("{id}", ":id"),
      this.remove.bind(this),
    );

    // Product management endpoints
    this.router.post(
      apiPaths.productStyle.addProducts.replace("{id}", ":id"),
      this.addProducts.bind(this),
    );
    this.router.delete(
      apiPaths.productStyle.removeProduct
        .replace("{id}", ":id")
        .replace("{productId}", ":productId"),
      this.removeProduct.bind(this),
    );
    this.router.put(
      apiPaths.productStyle.updateProduct
        .replace("{id}", ":id")
        .replace("{productId}", ":productId"),
      this.updateProduct.bind(this),
    );
  }

  private async list(req: Request, res: Response) {
    try {
      const params: ProductStyleQuery = {
        skip: req.query.skip ? parseInt(String(req.query.skip)) : undefined,
        limit: req.query.limit ? parseInt(String(req.query.limit)) : undefined,
        style_code: (req.query.style_code as string) || undefined,
        year: req.query.year ? parseInt(String(req.query.year)) : undefined,
        category: (req.query.category as string) || undefined,
        is_active:
          req.query.is_active === undefined
            ? undefined
            : String(req.query.is_active) === "true",
      };
      const result = await this.service.list(params);
      res.json(result);
    } catch (e: any) {
      console.error("List product styles error:", e);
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
      const body: ProductStyleCreate = req.body;
      const data = await this.service.create(body);
      res.status(201).json(data);
    } catch (e: any) {
      console.error("Create product style error:", e);
      res.status(400).json({ error: e.message || "create failed" });
    }
  }

  private async update(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const body: ProductStyleUpdate = req.body;
      const data = await this.service.update(id, body);
      res.json(data);
    } catch (e: any) {
      console.error("Update product style error:", e);
      res.status(400).json({ error: e.message || "update failed" });
    }
  }

  private async remove(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await this.service.remove(id);
      res.status(204).send();
    } catch (e: any) {
      console.error("Delete product style error:", e);
      res.status(400).json({ error: e.message || "delete failed" });
    }
  }

  private async addProducts(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const products: ProductStyleItemCreate[] = req.body.products || [];
      const result = await this.service.addProducts(id, products);
      res.status(201).json(result);
    } catch (e: any) {
      console.error("Add products to style error:", e);
      res.status(400).json({ error: e.message || "add products failed" });
    }
  }

  private async removeProduct(req: Request, res: Response) {
    try {
      const { id, productId } = req.params;
      await this.service.removeProduct(id, productId);
      res.status(204).send();
    } catch (e: any) {
      console.error("Remove product from style error:", e);
      res.status(400).json({ error: e.message || "remove product failed" });
    }
  }

  private async updateProduct(req: Request, res: Response) {
    try {
      const { id, productId } = req.params;
      const data: Partial<ProductStyleItemUpdate> = req.body;
      const result = await this.service.updateProductInStyle(
        id,
        productId,
        data,
      );
      res.json(result);
    } catch (e: any) {
      console.error("Update product in style error:", e);
      res.status(400).json({ error: e.message || "update product failed" });
    }
  }

  getRouter(): Router {
    return this.router;
  }
}
