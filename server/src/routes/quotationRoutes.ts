import { Router, Request, Response } from "express";
import config from "../../../config";
import { QuotationService } from "../services/quotationService";
import {
  QuotationCreate,
  QuotationQuery,
  QuotationUpdate,
} from "../models/quotation";
import { AuthMiddleware } from "../middleware/authMiddleware";

const apiPaths = config.apiPaths;

export class QuotationRoutes {
  private router: Router;
  private service: QuotationService;
  private authMiddleware: AuthMiddleware;

  constructor(service: QuotationService, authMiddleware: AuthMiddleware) {
    this.router = Router();
    this.service = service;
    this.authMiddleware = authMiddleware;
    this.setupRoutes();
  }

  private setupRoutes() {
    // All routes require authentication
    const quotationsBasePath = apiPaths.quotation.getAll;
    this.router.use(quotationsBasePath, this.authMiddleware.authenticateToken);
    this.router.use(
      quotationsBasePath,
      this.authMiddleware.requireLicensedModule("quotations_management"),
    );

    // CRUD endpoints
    this.router.get(apiPaths.quotation.getAll, this.list.bind(this));
    this.router.get(
      apiPaths.quotation.getOne.replace("{id}", ":id"),
      this.getOne.bind(this),
    );
    this.router.post(apiPaths.quotation.create, this.create.bind(this));
    this.router.put(
      apiPaths.quotation.update.replace("{id}", ":id"),
      this.update.bind(this),
    );
    this.router.delete(
      apiPaths.quotation.delete.replace("{id}", ":id"),
      this.remove.bind(this),
    );

    // Statuses endpoint
    this.router.get("/api/v1/quotations/statuses", this.getStatuses.bind(this));

    // Special action endpoints
    this.router.post(
      apiPaths.quotation.approve.replace("{id}", ":id"),
      this.approve.bind(this),
    );
    this.router.post(
      apiPaths.quotation.reject.replace("{id}", ":id"),
      this.reject.bind(this),
    );
    this.router.post(
      apiPaths.quotation.accept.replace("{id}", ":id"),
      this.accept.bind(this),
    );
  }

  private async list(req: Request, res: Response) {
    try {
      const params: QuotationQuery = {
        skip: req.query.skip ? parseInt(String(req.query.skip)) : undefined,
        limit: req.query.limit ? parseInt(String(req.query.limit)) : undefined,
        keyword: (req.query.keyword as string) || undefined,
        customer_id: (req.query.customer_id as string) || undefined,
        status: (req.query.status as string) || undefined,
        start_date: (req.query.start_date as string) || undefined,
        end_date: (req.query.end_date as string) || undefined,
      };
      const result = await this.service.list(params);
      res.json(result);
    } catch (e: any) {
      console.error("List quotations error:", e);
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
      const body: QuotationCreate = req.body;
      const data = await this.service.create(body);
      res.status(201).json(data);
    } catch (e: any) {
      console.error("Create quotation error:", e);
      res.status(400).json({ error: e.message || "create failed" });
    }
  }

  private async update(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const body: QuotationUpdate = req.body;
      const data = await this.service.update(id, body);
      res.json(data);
    } catch (e: any) {
      console.error("Update quotation error:", e);
      res.status(400).json({ error: e.message || "update failed" });
    }
  }

  private async remove(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await this.service.remove(id);
      res.status(204).send();
    } catch (e: any) {
      console.error("Delete quotation error:", e);
      res.status(400).json({ error: e.message || "delete failed" });
    }
  }

  private async getStatuses(_: Request, res: Response) {
    try {
      const data = await this.service.getStatuses();
      res.json(data);
    } catch (e: any) {
      console.error("Get quotation statuses error:", e);
      res.status(500).json({ error: e.message || "failed" });
    }
  }

  private async approve(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const data = await this.service.approve(id);
      res.json(data);
    } catch (e: any) {
      console.error("Approve quotation error:", e);
      res.status(400).json({ error: e.message || "approve failed" });
    }
  }

  private async reject(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { reason } = req.body;
      if (!reason) {
        return res.status(400).json({ error: "拒绝原因不能为空" });
      }
      const data = await this.service.reject(id, reason);
      res.json(data);
    } catch (e: any) {
      console.error("Reject quotation error:", e);
      res.status(400).json({ error: e.message || "reject failed" });
    }
  }

  private async accept(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const data = await this.service.accept(id);
      res.json(data);
    } catch (e: any) {
      console.error("Accept quotation error:", e);
      res.status(400).json({ error: e.message || "accept failed" });
    }
  }

  getRouter(): Router {
    return this.router;
  }
}
