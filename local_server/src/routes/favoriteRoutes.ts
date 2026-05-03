import { Router, type Request, type Response } from "express";
import config from "../../../config";
import type { AuthMiddleware } from "../middleware/authMiddleware";
import { FavoriteService } from "../services/favoriteService";

const apiPaths = config.apiPaths;

export class FavoriteRoutes {
  private router: Router;
  private favoriteService: FavoriteService;
  private authMiddleware: AuthMiddleware;

  constructor(
    favoriteService: FavoriteService,
    authMiddleware: AuthMiddleware,
  ) {
    this.router = Router();
    this.favoriteService = favoriteService;
    this.authMiddleware = authMiddleware;
    this.setupRoutes();
  }

  private setupRoutes() {
    const favoritesBasePath = apiPaths.favorite.list;
    this.router.use(favoritesBasePath, this.authMiddleware.authenticateToken);
    this.router.use(
      favoritesBasePath,
      this.authMiddleware.requireLicensedModule("favorites"),
    );

    this.router.post(
      apiPaths.favorite.createFromMessage.replace("{messageId}", ":messageId"),
      this.createFromMessage.bind(this),
    );
    this.router.get(apiPaths.favorite.list, this.list.bind(this));
    this.router.delete(
      apiPaths.favorite.delete.replace("{id}", ":id"),
      this.remove.bind(this),
    );
  }

  private getUserId(req: Request): string {
    const userId = req.user?.sub;
    if (!userId) throw new Error("unauthorized");
    return userId;
  }

  private async createFromMessage(req: Request, res: Response) {
    try {
      const userId = this.getUserId(req);
      const messageId = req.params.messageId;
      const data = await this.favoriteService.createFromMessage(
        userId,
        messageId,
      );
      res.status(201).json(data);
    } catch (error: any) {
      if (error.message === "unauthorized") {
        return res.status(401).json({ error: "未认证" });
      }
      if (error.message === "message not found") {
        return res.status(404).json({ error: "消息不存在" });
      }
      if (error.message === "forbidden") {
        return res.status(403).json({ error: "无权限收藏该消息" });
      }
      res.status(400).json({ error: error.message || "收藏失败" });
    }
  }

  private async list(req: Request, res: Response) {
    try {
      const userId = this.getUserId(req);
      const result = await this.favoriteService.list(userId, {
        page: req.query.page ? Number(req.query.page) : undefined,
        pageSize: req.query.pageSize ? Number(req.query.pageSize) : undefined,
        keyword: req.query.keyword ? String(req.query.keyword) : undefined,
        type: req.query.type ? String(req.query.type) : undefined,
      });
      res.json(result);
    } catch (error: any) {
      if (error.message === "unauthorized") {
        return res.status(401).json({ error: "未认证" });
      }
      res.status(400).json({ error: error.message || "获取收藏失败" });
    }
  }

  private async remove(req: Request, res: Response) {
    try {
      const userId = this.getUserId(req);
      const id = req.params.id;
      const result = await this.favoriteService.delete(userId, id);
      res.json(result);
    } catch (error: any) {
      if (error.message === "unauthorized") {
        return res.status(401).json({ error: "未认证" });
      }
      if (error.message === "favorite not found") {
        return res.status(404).json({ error: "收藏不存在" });
      }
      res.status(400).json({ error: error.message || "取消收藏失败" });
    }
  }

  getRouter(): Router {
    return this.router;
  }
}
