import { Router, Request, Response } from "express";
import { AuthMiddleware } from "../middleware/authMiddleware";
import {
  LanWorkspaceAccessError,
  LanWorkspaceService,
} from "../services/lanWorkspaceService";

export class LanWorkspaceRoutes {
  private router: Router;

  constructor(
    private service: LanWorkspaceService,
    private authMiddleware: AuthMiddleware,
  ) {
    this.router = Router();
    this.setupRoutes();
  }

  private setupRoutes() {
    this.router.get(
      "/api/v1/workspace/identity",
      this.getIdentity.bind(this),
    );

    this.router.use(
      "/api/v1/workspace",
      this.authMiddleware.authenticateToken,
    );

    this.router.get(
      "/api/v1/workspace/settings",
      this.authMiddleware.requireAdmin,
      this.getSettings.bind(this),
    );
    this.router.patch(
      "/api/v1/workspace/settings",
      this.authMiddleware.requireAdmin,
      this.updateSettings.bind(this),
    );
    this.router.post(
      "/api/v1/workspace/invitations/regenerate",
      this.authMiddleware.requireAdmin,
      this.rotateInvitation.bind(this),
    );
    this.router.get(
      "/api/v1/workspace/join-requests",
      this.authMiddleware.requireAdmin,
      this.listJoinRequests.bind(this),
    );
    this.router.post(
      "/api/v1/workspace/join-requests/:id/approve",
      this.authMiddleware.requireAdmin,
      this.approveJoinRequest.bind(this),
    );
    this.router.post(
      "/api/v1/workspace/join-requests/:id/reject",
      this.authMiddleware.requireAdmin,
      this.rejectJoinRequest.bind(this),
    );
    this.router.get(
      "/api/v1/workspace/members",
      this.authMiddleware.requireAdmin,
      this.listMembers.bind(this),
    );
    this.router.patch(
      "/api/v1/workspace/members/:id",
      this.authMiddleware.requireAdmin,
      this.updateMember.bind(this),
    );
  }

  private async getIdentity(_: Request, res: Response) {
    try {
      res.json(await this.service.getPublicIdentity());
    } catch (error) {
      this.handleError(error, res, "获取工作台身份失败");
    }
  }

  private async getSettings(_: Request, res: Response) {
    try {
      res.json(await this.service.getPublicIdentity());
    } catch (error) {
      this.handleError(error, res, "获取工作台设置失败");
    }
  }

  private async updateSettings(req: Request, res: Response) {
    try {
      await this.service.updateSettings({
        name: req.body?.name,
        offlinePolicy: req.body?.offlinePolicy,
      });
      res.json(await this.service.getPublicIdentity());
    } catch (error) {
      this.handleError(error, res, "更新工作台设置失败");
    }
  }

  private async rotateInvitation(req: Request, res: Response) {
    try {
      res.json(await this.service.rotateInvitation(req.user?.sub));
    } catch (error) {
      this.handleError(error, res, "生成工作台邀请码失败");
    }
  }

  private async listJoinRequests(_: Request, res: Response) {
    try {
      res.json({ data: await this.service.listJoinRequests() });
    } catch (error) {
      this.handleError(error, res, "获取加入申请失败");
    }
  }

  private async approveJoinRequest(req: Request, res: Response) {
    try {
      const member = await this.service.approveJoinRequest(
        req.params.id,
        req.user?.sub,
      );
      res.json({ data: member });
    } catch (error) {
      this.handleError(error, res, "审批加入申请失败");
    }
  }

  private async rejectJoinRequest(req: Request, res: Response) {
    try {
      await this.service.rejectJoinRequest(
        req.params.id,
        req.user?.sub,
        req.body?.note,
      );
      res.json({ ok: true });
    } catch (error) {
      this.handleError(error, res, "拒绝加入申请失败");
    }
  }

  private async listMembers(_: Request, res: Response) {
    try {
      res.json({ data: await this.service.listMembers() });
    } catch (error) {
      this.handleError(error, res, "获取工作台成员失败");
    }
  }

  private async updateMember(req: Request, res: Response) {
    try {
      const member = await this.service.updateMember(
        req.params.id,
        {
          status: req.body?.status,
          roleKey: req.body?.roleKey,
        },
        req.user?.sub,
      );
      res.json({ data: member });
    } catch (error) {
      this.handleError(error, res, "更新工作台成员失败");
    }
  }

  private handleError(error: unknown, res: Response, fallback: string) {
    if (error instanceof LanWorkspaceAccessError) {
      return res.status(error.status).json({
        error: error.message,
        code: error.code,
        requestId: error.requestId,
      });
    }
    console.error(fallback, error);
    res.status(500).json({ error: fallback });
  }

  getRouter(): Router {
    return this.router;
  }
}
