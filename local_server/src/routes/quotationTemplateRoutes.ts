import { Request, Response, Router } from "express";
import { QuotationTemplateService } from "../services/quotationTemplateService";
import {
  QuotationTemplateCreate,
  QuotationTemplateQuery,
  QuotationTemplateUpdate,
} from "../models/quotation";
import { AuthMiddleware } from "../middleware/authMiddleware";

export class QuotationTemplateRoutes {
  private router: Router;
  private service: QuotationTemplateService;
  private authMiddleware: AuthMiddleware;

  constructor(
    service: QuotationTemplateService,
    authMiddleware: AuthMiddleware,
  ) {
    this.router = Router();
    this.service = service;
    this.authMiddleware = authMiddleware;
    this.setupRoutes();
  }

  private setupRoutes() {
    this.router.use(
      "/api/v1/quotation-templates",
      this.authMiddleware.authenticateToken,
    );
    this.router.use(
      "/api/v1/quotation-templates",
      this.authMiddleware.requireLicensedModule("quotations_management"),
    );

    this.router.get("/api/v1/quotation-templates", this.getAll.bind(this));
    this.router.get("/api/v1/quotation-templates/:id", this.getOne.bind(this));
    this.router.post("/api/v1/quotation-templates", this.create.bind(this));
    this.router.put("/api/v1/quotation-templates/:id", this.update.bind(this));
    this.router.delete(
      "/api/v1/quotation-templates/:id",
      this.remove.bind(this),
    );
    this.router.post(
      "/api/v1/quotation-templates/restore-defaults",
      this.restoreDefaults.bind(this),
    );
  }

  private async getAll(req: Request, res: Response) {
    try {
      const params: QuotationTemplateQuery = {
        page: req.query.page ? parseInt(String(req.query.page), 10) : undefined,
        size: req.query.size ? parseInt(String(req.query.size), 10) : undefined,
        keyword: (req.query.keyword as string) || undefined,
        scope: (req.query.scope as "tenant_shared" | "user_only") || undefined,
      };
      const currentUserId = req.user?.sub;
      const result = await this.service.getAll(params, currentUserId);
      res.json(result);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || "获取报价模板失败" });
    }
  }

  private async getOne(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const currentUserId = req.user?.sub;
      const data = await this.service.getOne(id, currentUserId);
      if (!data) return res.status(404).json({ error: "模板不存在" });
      res.json(data);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || "获取报价模板失败" });
    }
  }

  private async create(req: Request, res: Response) {
    try {
      const body: QuotationTemplateCreate = req.body;
      const currentUserId = req.user?.sub;
      const data = await this.service.create(body, currentUserId);
      res.status(201).json(data);
    } catch (e: any) {
      res.status(400).json({ error: e?.message || "创建报价模板失败" });
    }
  }

  private async update(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const body: QuotationTemplateUpdate = req.body;
      const currentUserId = req.user?.sub;
      const data = await this.service.update(id, body, currentUserId);
      res.json(data);
    } catch (e: any) {
      res.status(400).json({ error: e?.message || "更新报价模板失败" });
    }
  }

  private async remove(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const currentUserId = req.user?.sub;
      const data = await this.service.remove(id, currentUserId);
      res.json(data);
    } catch (e: any) {
      res.status(400).json({ error: e?.message || "删除报价模板失败" });
    }
  }

  private async restoreDefaults(req: Request, res: Response) {
    try {
      const currentUserId = req.user?.sub;
      const data = await this.service.restoreDefaults(currentUserId);
      res.json(data);
    } catch (e: any) {
      res.status(400).json({ error: e?.message || "恢复默认模板失败" });
    }
  }

  getRouter(): Router {
    return this.router;
  }
}
