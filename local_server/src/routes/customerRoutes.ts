import { Router, Request, Response } from "express";
import config from "../../../config";
import { CustomerService } from "../services/customerService";
import {
  CustomerCreate,
  CustomerQuery,
  CustomerUpdate,
} from "../models/customer";
import { AuthMiddleware } from "../middleware/authMiddleware";

const apiPaths = config.apiPaths;

export class CustomerRoutes {
  private router: Router;
  private service: CustomerService;
  private authMiddleware: AuthMiddleware;

  constructor(service: CustomerService, authMiddleware: AuthMiddleware) {
    this.router = Router();
    this.service = service;
    this.authMiddleware = authMiddleware;
    this.setupRoutes();
  }

  private setupRoutes() {
    // All routes require authentication
    const customersBasePath = apiPaths.customer.getCustomers;
    this.router.use(customersBasePath, this.authMiddleware.authenticateToken);
    this.router.use(
      customersBasePath,
      this.authMiddleware.requireLicensedModule("customers_management"),
    );

    // CRUD endpoints
    this.router.get(apiPaths.customer.getCustomers, this.list.bind(this));
    this.router.get(
      apiPaths.customer.getCustomer.replace("{id}", ":id"),
      this.getOne.bind(this),
    );
    this.router.post(apiPaths.customer.createCustomer, this.create.bind(this));
    this.router.put(
      apiPaths.customer.updateCustomer.replace("{id}", ":id"),
      this.update.bind(this),
    );
    this.router.delete(
      apiPaths.customer.deleteCustomer.replace("{id}", ":id"),
      this.remove.bind(this),
    );
  }

  private async list(req: Request, res: Response) {
    try {
      const params: CustomerQuery = {
        skip: req.query.skip ? parseInt(String(req.query.skip)) : undefined,
        limit: req.query.limit ? parseInt(String(req.query.limit)) : undefined,
        keyword: (req.query.keyword as string) || undefined,
      };
      const result = await this.service.list(params);
      res.json(result);
    } catch (e: any) {
      console.error("List customers error:", e);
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
      const body: CustomerCreate = req.body;
      const data = await this.service.create(body);
      res.status(201).json(data);
    } catch (e: any) {
      console.error("Create customer error:", e);
      res.status(400).json({ error: e.message || "create failed" });
    }
  }

  private async update(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const body: CustomerUpdate = req.body;
      const data = await this.service.update(id, body);
      res.json(data);
    } catch (e: any) {
      console.error("Update customer error:", e);
      res.status(400).json({ error: e.message || "update failed" });
    }
  }

  private async remove(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await this.service.remove(id);
      res.status(204).send();
    } catch (e: any) {
      console.error("Delete customer error:", e);
      res.status(400).json({ error: e.message || "delete failed" });
    }
  }

  getRouter(): Router {
    return this.router;
  }
}
