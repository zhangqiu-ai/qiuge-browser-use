import { Router, Request, Response } from "express";
import config from "../../../config";
import { AuthMiddleware } from "../middleware/authMiddleware";
import { LicenseService } from "../services/licenseService";
import type { InvitationActivationCreate } from "../models/license";

const apiPaths = config.apiPaths;

export class LicenseRoutes {
  private router: Router;
  private authMiddleware: AuthMiddleware;
  private licenseService: LicenseService;

  constructor(licenseService: LicenseService, authMiddleware: AuthMiddleware) {
    this.router = Router();
    this.licenseService = licenseService;
    this.authMiddleware = authMiddleware;
    this.setupRoutes();
  }

  private setupRoutes() {
    const adminBasePath = "/api/v1/admin";
    this.router.use(adminBasePath, this.authMiddleware.authenticateToken);
    this.router.use(adminBasePath, this.authMiddleware.requireSuperUser);

    this.router.get(apiPaths.license.getAll, this.listActivations.bind(this));
    this.router.post(
      apiPaths.license.create,
      this.activateInvitationCode.bind(this),
    );
    this.router.post(
      apiPaths.license.recalculate,
      this.recalculateModuleStates.bind(this),
    );
    this.router.get(
      apiPaths.license.getModuleStates,
      this.getModuleStates.bind(this),
    );
  }

  private async listActivations(_: Request, res: Response) {
    try {
      const data = await this.licenseService.listInvitationActivations();
      res.json({ data });
    } catch (error: any) {
      console.error("获取邀请码激活记录失败:", error);
      res
        .status(500)
        .json({ error: error.message || "获取邀请码激活记录失败" });
    }
  }

  private async activateInvitationCode(req: Request, res: Response) {
    try {
      const payload = req.body as InvitationActivationCreate;
      const data = await this.licenseService.activateInvitationCode(payload, {
        userId: req.user?.sub,
        email: req.user?.email,
      });
      res.status(201).json({ data });
    } catch (error: any) {
      console.error("激活邀请码失败:", error);
      res.status(400).json({ error: error.message || "激活邀请码失败" });
    }
  }

  private async recalculateModuleStates(req: Request, res: Response) {
    try {
      const data = await this.licenseService.recalculateModuleStates(
        req.user?.sub,
      );
      res.json({ data });
    } catch (error: any) {
      console.error("重算模块授权失败:", error);
      res.status(500).json({ error: error.message || "重算模块授权失败" });
    }
  }

  private async getModuleStates(_: Request, res: Response) {
    try {
      const data = await this.licenseService.getModuleStates();
      res.json({ data });
    } catch (error: any) {
      console.error("获取模块授权状态失败:", error);
      res.status(500).json({ error: error.message || "获取模块授权状态失败" });
    }
  }

  getRouter(): Router {
    return this.router;
  }
}
