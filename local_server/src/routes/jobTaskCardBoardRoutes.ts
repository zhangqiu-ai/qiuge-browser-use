import { Router, type Request, type Response } from "express";
import config from "../../../config";
import type { AuthMiddleware } from "../middleware/authMiddleware";
import { JobTaskCardBoardService } from "../services/jobTaskCardBoardService";

const apiPaths = config.apiPaths;

export class JobTaskCardBoardRoutes {
  private router: Router;
  private service: JobTaskCardBoardService;
  private authMiddleware: AuthMiddleware;

  constructor(
    service: JobTaskCardBoardService,
    authMiddleware: AuthMiddleware,
  ) {
    this.router = Router();
    this.service = service;
    this.authMiddleware = authMiddleware;
    this.setupRoutes();
  }

  private setupRoutes() {
    const cardBoardBasePath = apiPaths.jobTaskCardBoard.get;
    this.router.use(cardBoardBasePath, this.authMiddleware.authenticateToken);
    this.router.use(
      cardBoardBasePath,
      this.authMiddleware.requireLicensedModule("regular_tasks"),
    );

    this.router.get(apiPaths.jobTaskCardBoard.get, this.getBoard.bind(this));
    this.router.put(
      apiPaths.jobTaskCardBoard.update,
      this.updateBoard.bind(this),
    );
  }

  private getCurrentUserId(req: Request): string {
    return (req.user as any)?.sub || (req.user as any)?.id || "";
  }

  private async getBoard(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      if (!userId) {
        return res.status(401).json({ error: "未认证" });
      }

      const data = await this.service.getByUser(userId);
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "获取卡片看板失败" });
    }
  }

  private async updateBoard(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      if (!userId) {
        return res.status(401).json({ error: "未认证" });
      }

      const data = await this.service.updateByUser(userId, req.body);
      res.json(data);
    } catch (error: any) {
      if (error.message === "invalid board state") {
        return res.status(400).json({ error: "卡片看板数据格式不正确" });
      }

      res.status(400).json({ error: error.message || "保存卡片看板失败" });
    }
  }

  getRouter(): Router {
    return this.router;
  }
}
