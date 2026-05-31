import { Router, Request, Response } from "express";
import multer from "multer";
import config from "../../../config";
import { QuotationService } from "../services/quotationService";
import { QuotationCreate, QuotationQuery, QuotationUpdate } from "../models/quotation";
import { AuthMiddleware } from "../middleware/authMiddleware";
import { QuotationFileService } from "../services/quotationFileService";

const apiPaths = config.apiPaths;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

export class QuotationRoutes {
  private router: Router;
  private service: QuotationService;
  private fileService: QuotationFileService;
  private authMiddleware: AuthMiddleware;

  constructor(service: QuotationService, authMiddleware: AuthMiddleware) {
    this.router = Router();
    this.service = service;
    this.fileService = new QuotationFileService();
    this.authMiddleware = authMiddleware;
    this.setupRoutes();
  }

  private setupRoutes() {
    const quotationsBasePath = apiPaths.quotation.getAll;
    this.router.use(quotationsBasePath, this.authMiddleware.authenticateToken);
    this.router.use(
      quotationsBasePath,
      this.authMiddleware.requireLicensedModule("quotations_management"),
    );

    this.router.get(
      "/api/v1/quotations/statuses",
      this.authMiddleware.requirePermission("mold:quotation:read"),
      this.getStatuses.bind(this),
    );
    this.router.post(
      apiPaths.quotation.calculate,
      this.authMiddleware.requirePermission("mold:quotation:create"),
      this.calculate.bind(this),
    );
    this.router.get(
      "/api/v1/quotations/:id/attachments/files/*",
      this.authMiddleware.requirePermission("mold:quotation:read"),
      this.downloadAttachment.bind(this),
    );
    this.router.get(
      apiPaths.quotation.getAll,
      this.authMiddleware.requirePermission("mold:quotation:read"),
      this.list.bind(this),
    );
    this.router.post(
      apiPaths.quotation.create,
      this.authMiddleware.requirePermission("mold:quotation:create"),
      this.create.bind(this),
    );
    this.router.get(
      apiPaths.quotation.getOne.replace("{id}", ":id"),
      this.authMiddleware.requirePermission("mold:quotation:read"),
      this.getOne.bind(this),
    );
    this.router.put(
      apiPaths.quotation.update.replace("{id}", ":id"),
      this.authMiddleware.requirePermission("mold:quotation:update"),
      this.update.bind(this),
    );
    this.router.delete(
      apiPaths.quotation.delete.replace("{id}", ":id"),
      this.authMiddleware.requirePermission("mold:quotation:delete"),
      this.remove.bind(this),
    );
    this.router.post(
      apiPaths.quotation.submit.replace("{id}", ":id"),
      this.authMiddleware.requirePermission("mold:quotation:update"),
      this.submit.bind(this),
    );
    this.router.post(
      apiPaths.quotation.approve.replace("{id}", ":id"),
      this.authMiddleware.requirePermission("mold:quotation:approve"),
      this.approve.bind(this),
    );
    this.router.post(
      apiPaths.quotation.reject.replace("{id}", ":id"),
      this.authMiddleware.requirePermission("mold:quotation:approve"),
      this.reject.bind(this),
    );
    this.router.post(
      apiPaths.quotation.accept.replace("{id}", ":id"),
      this.authMiddleware.requirePermission("mold:quotation:update"),
      this.accept.bind(this),
    );
    this.router.post(
      apiPaths.quotation.expire.replace("{id}", ":id"),
      this.authMiddleware.requirePermission("mold:quotation:update"),
      this.expire.bind(this),
    );
    this.router.post(
      apiPaths.quotation.cancel.replace("{id}", ":id"),
      this.authMiddleware.requirePermission("mold:quotation:update"),
      this.cancel.bind(this),
    );
    this.router.get(
      apiPaths.quotation.history.replace("{id}", ":id"),
      this.authMiddleware.requirePermission("mold:quotation:read"),
      this.history.bind(this),
    );
    this.router.get(
      apiPaths.quotation.exports.replace("{id}", ":id"),
      this.authMiddleware.requirePermission("mold:quotation:read"),
      this.exports.bind(this),
    );
    this.router.post(
      apiPaths.quotation.exports.replace("{id}", ":id"),
      this.authMiddleware.requirePermission("mold:quotation:read"),
      this.createExport.bind(this),
    );
    this.router.post(
      apiPaths.quotation.uploadAttachment.replace("{id}", ":id"),
      this.authMiddleware.requirePermission("mold:quotation:update"),
      upload.single("file"),
      this.uploadAttachment.bind(this),
    );
    this.router.delete(
      apiPaths.quotation.deleteAttachment
        .replace("{id}", ":id")
        .replace("{attachmentId}", ":attachmentId"),
      this.authMiddleware.requirePermission("mold:quotation:update"),
      this.deleteAttachment.bind(this),
    );
  }

  private async list(req: Request, res: Response) {
    try {
      const params: QuotationQuery = {
        page: req.query.page ? parseInt(String(req.query.page), 10) : undefined,
        size: req.query.size ? parseInt(String(req.query.size), 10) : undefined,
        skip: req.query.skip ? parseInt(String(req.query.skip), 10) : undefined,
        limit: req.query.limit ? parseInt(String(req.query.limit), 10) : undefined,
        keyword: (req.query.keyword as string) || undefined,
        customer_id: (req.query.customer_id as string) || undefined,
        status: (req.query.status as string) || undefined,
        start_date: (req.query.start_date as string) || undefined,
        end_date: (req.query.end_date as string) || undefined,
      };
      res.json(await this.service.list(params));
    } catch (e: any) {
      res.status(500).json({ error: e.message || "failed" });
    }
  }

  private async getOne(req: Request, res: Response) {
    try {
      const data = await this.service.getById(req.params.id);
      if (!data) return res.status(404).json({ error: "not found" });
      res.json(data);
    } catch (e: any) {
      res.status(500).json({ error: e.message || "failed" });
    }
  }

  private async calculate(req: Request, res: Response) {
    try {
      res.json(await this.service.calculate(req.body));
    } catch (e: any) {
      res.status(400).json({ error: e.message || "calculate failed" });
    }
  }

  private async create(req: Request, res: Response) {
    try {
      const data = await this.service.create(
        req.body as QuotationCreate,
        req.user?.sub,
      );
      res.status(201).json(data);
    } catch (e: any) {
      res.status(400).json({ error: e.message || "create failed" });
    }
  }

  private async update(req: Request, res: Response) {
    try {
      const data = await this.service.update(
        req.params.id,
        req.body as QuotationUpdate,
        req.user?.sub,
      );
      res.json(data);
    } catch (e: any) {
      res.status(400).json({ error: e.message || "update failed" });
    }
  }

  private async remove(req: Request, res: Response) {
    try {
      await this.service.remove(req.params.id, req.user?.sub);
      res.status(204).send();
    } catch (e: any) {
      res.status(400).json({ error: e.message || "delete failed" });
    }
  }

  private async getStatuses(_: Request, res: Response) {
    res.json(await this.service.getStatuses());
  }

  private async submit(req: Request, res: Response) {
    try {
      res.json(await this.service.submit(req.params.id, req.user?.sub));
    } catch (e: any) {
      res.status(400).json({ error: e.message || "submit failed" });
    }
  }

  private async approve(req: Request, res: Response) {
    try {
      res.json(await this.service.approve(req.params.id, req.user?.sub));
    } catch (e: any) {
      res.status(400).json({ error: e.message || "approve failed" });
    }
  }

  private async reject(req: Request, res: Response) {
    try {
      res.json(
        await this.service.reject(req.params.id, req.body?.reason, req.user?.sub),
      );
    } catch (e: any) {
      res.status(400).json({ error: e.message || "reject failed" });
    }
  }

  private async accept(req: Request, res: Response) {
    try {
      res.json(await this.service.accept(req.params.id, req.user?.sub));
    } catch (e: any) {
      res.status(400).json({ error: e.message || "accept failed" });
    }
  }

  private async expire(req: Request, res: Response) {
    try {
      res.json(await this.service.expire(req.params.id, req.user?.sub));
    } catch (e: any) {
      res.status(400).json({ error: e.message || "expire failed" });
    }
  }

  private async cancel(req: Request, res: Response) {
    try {
      res.json(
        await this.service.cancel(
          req.params.id,
          req.body?.reason,
          req.user?.sub,
        ),
      );
    } catch (e: any) {
      res.status(400).json({ error: e.message || "cancel failed" });
    }
  }

  private async history(req: Request, res: Response) {
    res.json(await this.service.getHistory(req.params.id));
  }

  private async exports(req: Request, res: Response) {
    res.json(await this.service.getExports(req.params.id));
  }

  private async createExport(req: Request, res: Response) {
    try {
      res.status(201).json(
        await this.service.createExportRecord(
          req.params.id,
          req.body?.export_type || "pdf",
          req.body?.file_name,
          req.user?.sub,
        ),
      );
    } catch (e: any) {
      res.status(400).json({ error: e.message || "export failed" });
    }
  }

  private async uploadAttachment(req: Request, res: Response) {
    try {
      if (!req.file) return res.status(400).json({ error: "file is required" });
      const stored = await this.fileService.storeUploadedFile(
        req.params.id,
        req.file,
      );
      res.status(201).json(
        await this.service.addAttachment(req.params.id, stored, req.user?.sub),
      );
    } catch (e: any) {
      res.status(400).json({ error: e.message || "upload failed" });
    }
  }

  private async deleteAttachment(req: Request, res: Response) {
    try {
      const attachment = await this.service.removeAttachment(
        req.params.id,
        req.params.attachmentId,
        req.user?.sub,
      );
      await this.fileService.removeStoredFile(attachment.object_path);
      res.json({ message: "附件已删除" });
    } catch (e: any) {
      res.status(400).json({ error: e.message || "delete attachment failed" });
    }
  }

  private async downloadAttachment(req: Request, res: Response) {
    const objectPath = req.params[0];
    const attachment = await this.service.getAttachment(req.params.id, objectPath);
    if (!attachment) return res.status(404).json({ error: "file not found" });
    const file = await this.fileService.getStoredFile(objectPath);
    if (!file) return res.status(404).json({ error: "file not found" });
    res.setHeader(
      "Content-Disposition",
      `attachment; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
    );
    res.send(file.buffer);
  }

  getRouter(): Router {
    return this.router;
  }
}
