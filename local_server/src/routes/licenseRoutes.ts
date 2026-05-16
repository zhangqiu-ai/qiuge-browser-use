import { Router, Request, Response, NextFunction } from "express";
import config from "../../../config";
import { AuthMiddleware } from "../middleware/authMiddleware";
import { LicenseService } from "../services/licenseService";
import type { InvitationActivationCreate } from "../models/license";
import {
  DEFAULT_ENTITLEMENT_TIER_KEY,
  ENTITLEMENT_TIER_CONFIGS,
} from "../../../shared/auth/entitlements";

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
    const localBasePath = "/api/v1/licenses";
    this.router.use(localBasePath, this.authMiddleware.authenticateToken);
    this.router.get(
      apiPaths.license.getCurrent,
      this.requireLocalLicenseManager.bind(this),
      this.getCurrentActivation.bind(this),
    );
    this.router.post(
      apiPaths.license.activateLocal,
      this.requireLocalLicenseManager.bind(this),
      this.activateInvitationCode.bind(this),
    );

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

  private async requireLocalLicenseManager(
    req: Request,
    res: Response,
    next: NextFunction,
  ) {
    if (!req.user) {
      return res.status(401).json({
        error: "未认证",
        message: "请先登录",
      });
    }

    if (!req.user.is_admin && !req.user.is_superuser) {
      return res.status(403).json({
        error: "权限不足",
        message: "需要管理员权限",
      });
    }

    try {
      const identitySource = await this.licenseService.getUserIdentitySource(
        req.user.sub,
      );
      if (identitySource === "cloud") {
        return res.status(403).json({
          error: "云端账号不支持本地邀请码授权",
          message: "请在云端后台调整账号模块授权",
        });
      }
      next();
    } catch (error: any) {
      console.error("本地邀请码授权权限校验失败:", error);
      res.status(500).json({
        error: error.message || "本地邀请码授权权限校验失败",
      });
    }
  }

  private async getCurrentActivation(_: Request, res: Response) {
    try {
      const activation = await this.licenseService.getCurrentActivation();
      const fallbackTier =
        ENTITLEMENT_TIER_CONFIGS[DEFAULT_ENTITLEMENT_TIER_KEY];
      res.json({
        data: activation || {
          id: null,
          invitation_code: null,
          package_key: fallbackTier.key,
          package_name: fallbackTier.name,
          granted_modules: [],
          is_active: false,
          activated_by_user_id: null,
          activated_by_email: null,
          created_at: null,
          updated_at: null,
        },
      });
    } catch (error: any) {
      console.error("获取当前邀请码授权失败:", error);
      res
        .status(500)
        .json({ error: error.message || "获取当前邀请码授权失败" });
    }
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
