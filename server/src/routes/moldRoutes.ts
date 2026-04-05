import { Router, Request, Response } from "express";
import config from "../../../config";
import { MoldService } from "../services/moldService";
import { MoldCreate, MoldQuery, MoldUpdate } from "../models/mold";
import { AuthMiddleware } from "../middleware/authMiddleware";

const apiPaths = config.apiPaths;

export class MoldRoutes {
  private router: Router;
  private service: MoldService;
  private authMiddleware: AuthMiddleware;

  constructor(service: MoldService, authMiddleware: AuthMiddleware) {
    this.router = Router();
    this.service = service;
    this.authMiddleware = authMiddleware;
    this.setupRoutes();
  }

  private setupRoutes() {
    this.router.use(
      "/api/v1/molds",
      this.authMiddleware.authenticateToken,
      this.authMiddleware.requireLicensedModule("mold_list"),
    );

    const imageRoute = (
      apiPaths.mold.image || "/api/v1/molds/{id}/images/{index}"
    )
      .replace("{id}", ":id")
      .replace("{index}", ":index");

    // 图片流接口（允许通过 query token 或 Authorization header）
    this.router.get(
      imageRoute,
      this.attachQueryToken.bind(this),
      this.authMiddleware.authenticateToken,
      this.authMiddleware.requireLicensedModule("mold_list"),
      this.getImage.bind(this),
    );

    // 版本图片流接口
    this.router.get(
      "/api/v1/molds/:id/versions/images/:filename",
      this.attachQueryToken.bind(this),
      this.authMiddleware.authenticateToken,
      this.authMiddleware.requireLicensedModule("mold_list"),
      this.getVersionImage.bind(this),
    );

    // Enum endpoints
    this.router.get(apiPaths.mold.getStatuses, this.getStatuses.bind(this));
    this.router.get(
      apiPaths.mold.getRequirementLevels,
      this.getRequirementLevels.bind(this),
    );
    this.router.get(
      apiPaths.mold.getRunnerTypes,
      this.getRunnerTypes.bind(this),
    );
    this.router.get(apiPaths.mold.getGateTypes, this.getGateTypes.bind(this));
    this.router.get(
      apiPaths.mold.getHotRunnerTypes,
      this.getHotRunnerTypes.bind(this),
    );

    // CRUD endpoints
    this.router.get(apiPaths.mold.getMolds, this.list.bind(this));
    this.router.get(
      apiPaths.mold.getMold.replace("{id}", ":id"),
      this.getOne.bind(this),
    );

    // Protected routes
    this.router.post(
      apiPaths.mold.createMold,
      this.authMiddleware.authenticateToken,
      this.create.bind(this),
    );
    this.router.put(
      apiPaths.mold.updateMold.replace("{id}", ":id"),
      this.authMiddleware.authenticateToken,
      this.update.bind(this),
    );
    this.router.delete(
      apiPaths.mold.deleteMold.replace("{id}", ":id"),
      this.authMiddleware.authenticateToken,
      this.remove.bind(this),
    );

    // Related endpoints
    this.router.get(
      apiPaths.mold.getMoldProducts.replace("{id}", ":id"),
      this.getMoldProducts.bind(this),
    );

    // Version management endpoints
    this.router.post(
      apiPaths.mold.createVersion.replace("{id}", ":id"),
      this.authMiddleware.authenticateToken,
      this.createVersion.bind(this),
    );
    this.router.get(
      apiPaths.mold.getVersionHistory.replace("{id}", ":id"),
      this.authMiddleware.authenticateToken,
      this.getVersionHistory.bind(this),
    );
    this.router.get(
      apiPaths.mold.getVersionDetail
        .replace("{id}", ":id")
        .replace("{versionId}", ":versionId"),
      this.authMiddleware.authenticateToken,
      this.getVersionDetail.bind(this),
    );
    this.router.post(
      apiPaths.mold.restoreVersion
        .replace("{id}", ":id")
        .replace("{versionId}", ":versionId"),
      this.authMiddleware.authenticateToken,
      this.restoreVersion.bind(this),
    );
  }

  /**
   * 为 img 请求提供 token（优先 query.token）
   */
  private attachQueryToken(req: Request, _: Response, next: () => void) {
    if (!req.headers.authorization && req.query.token) {
      req.headers.authorization = `Bearer ${req.query.token}` as string;
    }
    next();
  }

  /**
   * 获取图片流
   */
  private async getImage(req: Request, res: Response) {
    try {
      const { id, index } = req.params;
      const imageIndex = parseInt(index, 10);
      if (Number.isNaN(imageIndex)) {
        res.status(400).send("Invalid image index");
        return;
      }

      const image = await this.service.getImage(id, imageIndex);
      if (!image) {
        res.status(404).send("Image not found");
        return;
      }

      res.setHeader("Content-Type", image.mimeType);
      res.setHeader("Cache-Control", "public, max-age=86400");
      res.send(image.buffer);
    } catch (error) {
      console.error("Get image error:", error);
      res.status(500).send("failed");
    }
  }

  /**
   * 获取版本图片流
   */
  private async getVersionImage(req: Request, res: Response) {
    try {
      const { filename } = req.params;

      const image = await this.service.getVersionImage(filename);
      if (!image) {
        res.status(404).send("Version image not found");
        return;
      }

      res.setHeader("Content-Type", image.mimeType);
      res.setHeader("Cache-Control", "public, max-age=86400");
      res.send(image.buffer);
    } catch (error) {
      console.error("Get version image error:", error);
      res.status(500).send("failed");
    }
  }

  private async getStatuses(_: Request, res: Response) {
    try {
      res.json(this.service.getStatuses());
    } catch (e) {
      res.status(500).json({ error: "failed" });
    }
  }

  private async getRequirementLevels(_: Request, res: Response) {
    try {
      res.json(this.service.getRequirementLevels());
    } catch (e) {
      res.status(500).json({ error: "failed" });
    }
  }

  private async getRunnerTypes(_: Request, res: Response) {
    try {
      res.json(this.service.getRunnerTypes());
    } catch (e) {
      res.status(500).json({ error: "failed" });
    }
  }

  private async getGateTypes(_: Request, res: Response) {
    try {
      res.json(this.service.getGateTypes());
    } catch (e) {
      res.status(500).json({ error: "failed" });
    }
  }

  private async getHotRunnerTypes(_: Request, res: Response) {
    try {
      res.json(this.service.getHotRunnerTypes());
    } catch (e) {
      res.status(500).json({ error: "failed" });
    }
  }

  private async list(req: Request, res: Response) {
    try {
      const params: MoldQuery = {
        page: req.query.page ? parseInt(String(req.query.page)) : undefined,
        size: req.query.size ? parseInt(String(req.query.size)) : undefined,
        q: (req.query.q as string) || undefined,
        search: (req.query.search as string) || undefined,
        customer_id: (req.query.customer_id as string) || undefined,
        quotation_id: (req.query.quotation_id as string) || undefined,
        steel_id: (req.query.steel_id as string) || undefined,
        plastic_id: (req.query.plastic_id as string) || undefined,
        status: (req.query.status as string) || undefined,
        start_date: (req.query.start_date as string) || undefined,
        end_date: (req.query.end_date as string) || undefined,
        requirement_level: (req.query.requirement_level as string) || undefined,
      };
      const result = await this.service.list(params);
      res.json(result);
    } catch (e: any) {
      console.error("List molds error:", e);
      res.status(500).json({ error: e.message || "failed" });
    }
  }

  private async getOne(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const data = await this.service.getById(id);
      if (!data) return res.status(404).json({ error: "not found" });
      res.json({ data });
    } catch (e: any) {
      res.status(500).json({ error: e.message || "failed" });
    }
  }

  private async create(req: Request, res: Response) {
    try {
      const body: MoldCreate = req.body;
      const data = await this.service.create(body);
      res.status(201).json(data);
    } catch (e: any) {
      console.error("Create mold error:", e);
      res.status(400).json({ error: e.message || "create failed" });
    }
  }

  private async update(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const body: MoldUpdate = req.body;
      const data = await this.service.update(id, body);
      res.json({ data });
    } catch (e: any) {
      console.error("Update mold error:", e);
      res.status(400).json({ error: e.message || "update failed" });
    }
  }

  private async remove(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await this.service.remove(id);
      res.json({ data: null });
    } catch (e: any) {
      console.error("Delete mold error:", e);
      res.status(400).json({ error: e.message || "delete failed" });
    }
  }

  private async getMoldProducts(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const result = await this.service.getMoldProducts(id);
      res.json(result);
    } catch (e: any) {
      console.error("Get mold products error:", e);
      res.status(400).json({ error: e.message || "failed" });
    }
  }

  // ==================== Version Management Handlers ====================

  private async createVersion(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const params = req.body;
      const userId = (req as any).user?.id;

      const version = await this.service.createVersion(id, params, userId);
      res.json(version);
    } catch (error) {
      console.error("Create version error:", error);
      res.status(500).json({
        error: error instanceof Error ? error.message : "创建版本失败",
      });
    }
  }

  private async getVersionHistory(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const versions = await this.service.getVersionHistory(id);
      res.json(versions);
    } catch (error) {
      console.error("Get version history error:", error);
      res.status(500).json({ error: "获取版本历史失败" });
    }
  }

  private async getVersionDetail(req: Request, res: Response) {
    try {
      const { versionId } = req.params;
      const version = await this.service.getVersionById(versionId);
      if (!version) {
        return res.status(404).json({ error: "版本不存在" });
      }
      res.json(version);
    } catch (error) {
      console.error("Get version detail error:", error);
      res.status(500).json({ error: "获取版本详情失败" });
    }
  }

  private async restoreVersion(req: Request, res: Response) {
    try {
      const { id, versionId } = req.params;
      const userId = (req as any).user?.id;

      const restored = await this.service.restoreFromVersion(
        id,
        versionId,
        userId,
      );
      res.json(restored);
    } catch (error) {
      console.error("Restore version error:", error);
      res.status(500).json({
        error: error instanceof Error ? error.message : "恢复版本失败",
      });
    }
  }

  getRouter(): Router {
    return this.router;
  }
}
