import { Router, type Request, type Response } from "express";
import multer from "multer";
import config from "../../../config";
import type { AuthMiddleware } from "../middleware/authMiddleware";
import type {
  AiConversationCreate,
  AiConversationUpdate,
  AiMessageCreate,
  AiMessageUpdate,
  AiUsageCreate,
  AiUsageUpdate,
} from "../models/ai";
import { AiPolicyResolver } from "../ai/control-plane";
import { AiService } from "../services/aiService";

const apiPaths = config.apiPaths;

export class AiRoutes {
  private router: Router;
  private service: AiService;
  private policyResolver = new AiPolicyResolver();
  private authMiddleware: AuthMiddleware;
  private upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: 25 * 1024 * 1024,
    },
  });

  constructor(service: AiService, authMiddleware: AuthMiddleware) {
    this.router = Router();
    this.service = service;
    this.authMiddleware = authMiddleware;
    this.setupRoutes();
  }

  private setupRoutes() {
    const basePath = "/api/v1/ai";
    this.router.use(basePath, this.authMiddleware.authenticateToken);

    this.router.get(
      apiPaths.ai.assetBlob.replace("{assetId}", ":assetId"),
      this.authMiddleware.authenticateToken,
      this.getAssetBlob.bind(this),
    );
    this.router.get(
      apiPaths.ai.conversations,
      this.listConversations.bind(this),
    );
    this.router.post(
      apiPaths.ai.executionPolicy,
      this.resolveExecutionPolicy.bind(this),
    );
    this.router.post(
      apiPaths.ai.conversations,
      this.createConversation.bind(this),
    );
    this.router.post(
      apiPaths.ai.usageRecords,
      this.createUsageRecord.bind(this),
    );
    this.router.patch(
      apiPaths.ai.usageRecord.replace("{id}", ":id"),
      this.updateUsageRecord.bind(this),
    );
    this.router.get(
      apiPaths.ai.conversation.replace("{id}", ":id"),
      this.getConversation.bind(this),
    );
    this.router.put(
      apiPaths.ai.conversation.replace("{id}", ":id"),
      this.updateConversation.bind(this),
    );
    this.router.delete(
      apiPaths.ai.conversation.replace("{id}", ":id"),
      this.deleteConversation.bind(this),
    );
    this.router.post(apiPaths.ai.messages, this.createMessage.bind(this));
    this.router.put(
      apiPaths.ai.message.replace("{id}", ":id"),
      this.updateMessage.bind(this),
    );
    this.router.post(
      apiPaths.ai.assets,
      this.upload.single("file"),
      this.uploadAsset.bind(this),
    );
    this.router.get(apiPaths.ai.assets, this.listAssets.bind(this));
    this.router.delete(
      apiPaths.ai.asset.replace("{assetId}", ":assetId"),
      this.deleteAsset.bind(this),
    );
  }

  private getCurrentUserId(req: Request): string {
    return (req.user as any)?.sub || (req.user as any)?.id || "";
  }

  private isSubscriptionActive(subscription: unknown): boolean {
    const value = subscription as
      | { status?: unknown; expiresAt?: unknown; expires_at?: unknown }
      | null
      | undefined;
    if (!value || typeof value !== "object") return false;
    if (value.status !== "active") return false;
    const expiresAt = String(value.expiresAt || value.expires_at || "");
    return !expiresAt || new Date(expiresAt).getTime() > Date.now();
  }

  private async getExecutionPolicyContext(userId: string) {
    const prisma: any = this.service.getClient();
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { identity_source: true },
    });
    if (user?.identity_source === "offline") {
      return { isOfflineUser: true, hasActiveSubscription: false };
    }

    const membershipCache = await prisma.workspace_membership_cache.findUnique({
      where: { user_id: userId },
      select: { subscription: true },
    });
    let subscription: unknown = null;
    try {
      subscription = membershipCache?.subscription
        ? JSON.parse(membershipCache.subscription)
        : null;
    } catch {
      subscription = null;
    }
    return {
      isOfflineUser: false,
      hasActiveSubscription: this.isSubscriptionActive(subscription),
    };
  }

  private async listConversations(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const includeArchived = req.query.includeArchived === "true";
      const result = await this.service.listConversations(
        userId,
        includeArchived,
      );
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "failed" });
    }
  }

  private async createConversation(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.createConversation(
        userId,
        req.body as AiConversationCreate,
      );
      res.status(201).json(data);
    } catch (error: any) {
      res.status(400).json({ error: error.message || "create failed" });
    }
  }

  private async resolveExecutionPolicy(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const context = await this.getExecutionPolicyContext(userId);
      const data = this.policyResolver.resolveExecutionPolicy(
        req.body || {},
        context,
      );
      res.json(data);
    } catch (error: any) {
      const status = error?.code === "AI_MANAGED_CLOUD_DISABLED" ? 409 : 400;
      res.status(status).json({
        error: error?.code || "AI_POLICY_ERROR",
        errorCode: error?.code || "AI_POLICY_ERROR",
        message: error?.message || "resolve policy failed",
      });
    }
  }

  private async getConversation(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.getConversation(userId, req.params.id);
      res.json(data);
    } catch (error: any) {
      const status = error.message === "conversation not found" ? 404 : 500;
      res.status(status).json({ error: error.message || "failed" });
    }
  }

  private async createUsageRecord(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.createUsageRecord(
        userId,
        req.body as AiUsageCreate,
      );
      res.status(201).json(data);
    } catch (error: any) {
      res.status(400).json({ error: error.message || "create usage failed" });
    }
  }

  private async updateUsageRecord(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.updateUsageRecord(
        userId,
        req.params.id,
        req.body as AiUsageUpdate,
      );
      res.json(data);
    } catch (error: any) {
      const status = error.message === "usage record not found" ? 404 : 400;
      res
        .status(status)
        .json({ error: error.message || "update usage failed" });
    }
  }

  private async updateConversation(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.updateConversation(
        userId,
        req.params.id,
        req.body as AiConversationUpdate,
      );
      res.json(data);
    } catch (error: any) {
      const status = error.message === "conversation not found" ? 404 : 400;
      res.status(status).json({ error: error.message || "update failed" });
    }
  }

  private async deleteConversation(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.deleteConversation(userId, req.params.id);
      res.json(data);
    } catch (error: any) {
      const status = error.message === "conversation not found" ? 404 : 400;
      res.status(status).json({ error: error.message || "delete failed" });
    }
  }

  private async createMessage(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.createMessage(
        userId,
        req.body as AiMessageCreate,
      );
      res.status(201).json(data);
    } catch (error: any) {
      const status = error.message === "conversation not found" ? 404 : 400;
      res.status(status).json({ error: error.message || "create failed" });
    }
  }

  private async updateMessage(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.updateMessage(
        userId,
        req.params.id,
        req.body as AiMessageUpdate,
      );
      res.json(data);
    } catch (error: any) {
      const status = error.message === "message not found" ? 404 : 400;
      res.status(status).json({ error: error.message || "update failed" });
    }
  }

  private async uploadAsset(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const asset = await this.service.storeGeneratedAsset(userId, {
        conversation_id: req.body.conversation_id,
        message_id: req.body.message_id || null,
        prompt: req.body.prompt || null,
        provider_id: req.body.provider_id || null,
        model: req.body.model || null,
        metadata: req.body.metadata ? JSON.parse(req.body.metadata) : {},
        file: req.file,
        file_name: req.body.file_name,
        mime_type: req.body.mime_type,
      });
      res.status(201).json(asset);
    } catch (error: any) {
      const status = /not found/.test(error.message) ? 404 : 400;
      res.status(status).json({ error: error.message || "upload failed" });
    }
  }

  private async listAssets(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const limitValue = Number(req.query.limit || 30);
      const source =
        req.query.source === "generated" || req.query.source === "uploaded"
          ? req.query.source
          : undefined;
      const data = await this.service.listAssets(userId, {
        assetType: String(req.query.asset_type || "image"),
        source,
        limit: Number.isFinite(limitValue) ? limitValue : 30,
      });
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "获取图片失败" });
    }
  }

  private async getAssetBlob(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const { asset, absolutePath } = await this.service.resolveAssetPath(
        userId,
        req.params.assetId,
      );
      res.setHeader("Content-Type", asset.mime_type);
      res.setHeader("Cache-Control", "private, max-age=86400");
      res.sendFile(absolutePath);
    } catch (error: any) {
      const status = /not found/.test(error.message) ? 404 : 400;
      res.status(status).json({ error: error.message || "asset failed" });
    }
  }

  private async deleteAsset(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const result = await this.service.deleteAsset(userId, req.params.assetId);
      res.json(result);
    } catch (error: any) {
      const status = /not found/.test(error.message) ? 404 : 400;
      res.status(status).json({ error: error.message || "delete failed" });
    }
  }

  getRouter(): Router {
    return this.router;
  }
}
