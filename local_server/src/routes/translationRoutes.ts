import { Router, type Request, type Response } from "express";
import config from "../../../config";
import type { AuthMiddleware } from "../middleware/authMiddleware";
import type {
  TranslationCacheLookup,
  TranslationCacheUpsert,
  TranslationRecordCreate,
} from "../models/translation";
import { TranslationService } from "../services/translationService";

const apiPaths = config.apiPaths;

export class TranslationRoutes {
  private router: Router;
  private service: TranslationService;
  private authMiddleware: AuthMiddleware;

  constructor(service: TranslationService, authMiddleware: AuthMiddleware) {
    this.router = Router();
    this.service = service;
    this.authMiddleware = authMiddleware;
    this.setupRoutes();
  }

  private setupRoutes() {
    const basePath = "/api/v1/translations";
    this.router.use(basePath, this.authMiddleware.authenticateToken);

    this.router.get(apiPaths.translation.history, this.listHistory.bind(this));
    this.router.post(
      apiPaths.translation.records,
      this.createRecord.bind(this),
    );
    this.router.delete(
      apiPaths.translation.history,
      this.clearHistory.bind(this),
    );
    this.router.delete(
      apiPaths.translation.historyItem.replace("{id}", ":id"),
      this.deleteRecord.bind(this),
    );
    this.router.post(
      apiPaths.translation.cacheLookup,
      this.lookupCache.bind(this),
    );
    this.router.post(
      apiPaths.translation.cacheUpsert,
      this.upsertCache.bind(this),
    );
  }

  private getCurrentUserId(req: Request): string {
    return (req.user as any)?.sub || (req.user as any)?.id || "";
  }

  private async listHistory(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const result = await this.service.listHistory(
        userId,
        String(req.query.query || ""),
        Number(req.query.limit || 80),
      );
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "failed" });
    }
  }

  private async createRecord(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.createRecord(
        userId,
        req.body as TranslationRecordCreate,
      );
      res.status(201).json(data);
    } catch (error: any) {
      res.status(400).json({ error: error.message || "create failed" });
    }
  }

  private async deleteRecord(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.deleteRecord(userId, req.params.id);
      res.json(data);
    } catch (error: any) {
      const status = /not found/.test(error.message) ? 404 : 400;
      res.status(status).json({ error: error.message || "delete failed" });
    }
  }

  private async clearHistory(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.clearHistory(userId);
      res.json(data);
    } catch (error: any) {
      res.status(400).json({ error: error.message || "clear failed" });
    }
  }

  private async lookupCache(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.lookupCache(
        userId,
        req.body as TranslationCacheLookup,
      );
      res.json(data);
    } catch (error: any) {
      res.status(400).json({ error: error.message || "lookup failed" });
    }
  }

  private async upsertCache(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.upsertCache(
        userId,
        req.body as TranslationCacheUpsert,
      );
      res.status(201).json(data);
    } catch (error: any) {
      res.status(400).json({ error: error.message || "cache failed" });
    }
  }

  getRouter(): Router {
    return this.router;
  }
}
