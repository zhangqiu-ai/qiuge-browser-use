// 认证 API 路由模块

import { Router, Request, Response } from "express";
import multer from "multer";
import { AuthService } from "../services/authService";
import { UserService } from "../services/userService";
import { AuthMiddleware } from "../middleware/authMiddleware";
import {
  LanWorkspaceAccessError,
  LanWorkspaceService,
} from "../services/lanWorkspaceService";
import { LoginRequest } from "../models/auth";
import config from "../../../config/index";
import crypto from "crypto";
import { validateInvitationCode } from "../config/invitationCodes";
import {
  buildEntitlementSnapshot,
  type EntitlementSnapshot,
} from "../../../shared/auth/entitlements";

const apiPaths = config.apiPaths;

// 验证码存储（生产环境应使用Redis）
const verificationCodes = new Map<
  string,
  { code: string; expires: number; email: string }
>();

interface CloudMeResponse {
  account: {
    id: string;
    email: string;
    avatarUpdatedAt?: string | null;
    displayName?: string | null;
    hasAvatar?: boolean;
    tierKey?: string | null;
    moduleAllowKeys?: string[];
    moduleDenyKeys?: string[];
    username?: string | null;
    wechatId?: string | null;
    status: string;
  };
  memberships: Array<{
    id: string;
    workspaceId: string;
    roleKey: string;
    status: string;
    permissions: string[];
  }>;
  subscription: Record<string, unknown> | null;
  entitlement: EntitlementSnapshot;
  workspaces: Array<{
    id: string;
    name: string;
    workspaceKey: string;
    status: string;
  }>;
}

type CloudErrorResponse = { error?: { message?: string } };

export class AuthRoutes {
  private router: Router;
  private authService: AuthService;
  private authMiddleware: AuthMiddleware;
  private lanWorkspaceService: LanWorkspaceService;
  private upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 2 * 1024 * 1024 },
  });

  constructor(userService: UserService) {
    this.router = Router();

    // 认证配置
    const authConfig = {
      jwtSecret:
        process.env.JWT_SECRET || "your-secret-key-change-in-production",
      jwtExpiresIn: process.env.JWT_EXPIRES_IN || "180d",
      bcryptRounds: parseInt(process.env.BCRYPT_ROUNDS || "10"),
    };

    this.authService = new AuthService(userService, authConfig);
    this.authMiddleware = new AuthMiddleware(this.authService);
    this.lanWorkspaceService = new LanWorkspaceService(userService.getClient());

    this.setupRoutes();
  }

  // 生成6位数字验证码
  private generateVerificationCode(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  // 生成验证令牌
  private generateVerificationToken(): string {
    return crypto.randomBytes(32).toString("hex");
  }

  // 验证验证码
  private verifyCode(email: string, code: string, token: string): boolean {
    const stored = verificationCodes.get(token);
    if (!stored) return false;

    if (stored.email !== email) return false;
    if (stored.code !== code) return false;
    if (Date.now() > stored.expires) return false;

    // 验证成功后删除验证码
    verificationCodes.delete(token);
    return true;
  }

  private decodeCloudTokenSubject(cloudToken: string): string | null {
    try {
      const payload = cloudToken.split(".")[1];
      if (!payload) return null;

      const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
      const padded = normalized.padEnd(
        Math.ceil(normalized.length / 4) * 4,
        "=",
      );
      const parsed = JSON.parse(Buffer.from(padded, "base64").toString("utf8"));
      return typeof parsed?.sub === "string" ? parsed.sub : null;
    } catch {
      return null;
    }
  }

  private normalizeCloudSnapshot(input: unknown): CloudMeResponse | null {
    const value = input as Partial<CloudMeResponse> | null | undefined;
    if (!value || typeof value !== "object") return null;

    const account = (value as any).account;
    if (
      !account ||
      typeof account.id !== "string" ||
      typeof account.email !== "string" ||
      typeof account.status !== "string"
    ) {
      return null;
    }

    const memberships = Array.isArray((value as any).memberships)
      ? (value as any).memberships
      : [];
    const workspaces = Array.isArray((value as any).workspaces)
      ? (value as any).workspaces
      : [];
    const rawEntitlement =
      (value as any).entitlement &&
      typeof (value as any).entitlement === "object"
        ? (value as any).entitlement
        : {};
    if (memberships.length === 0 || workspaces.length === 0) {
      return null;
    }

    return {
      account: {
        id: account.id,
        email: account.email,
        displayName:
          typeof account.displayName === "string" ? account.displayName : null,
        hasAvatar: Boolean(account.hasAvatar),
        username:
          typeof account.username === "string" ? account.username : null,
        wechatId:
          typeof account.wechatId === "string" ? account.wechatId : null,
        avatarUpdatedAt:
          typeof account.avatarUpdatedAt === "string"
            ? account.avatarUpdatedAt
            : null,
        status: account.status,
      },
      memberships: memberships
        .filter(
          (item: any) =>
            item &&
            typeof item.id === "string" &&
            typeof item.workspaceId === "string" &&
            typeof item.roleKey === "string" &&
            typeof item.status === "string",
        )
        .map((item: any) => ({
          id: item.id,
          workspaceId: item.workspaceId,
          roleKey: item.roleKey,
          status: item.status,
          permissions: Array.isArray(item.permissions)
            ? item.permissions.filter(
                (permission: unknown) => typeof permission === "string",
              )
            : [],
        })),
      subscription:
        value.subscription && typeof value.subscription === "object"
          ? value.subscription
          : null,
      entitlement: buildEntitlementSnapshot({
        tierKey: rawEntitlement.tierKey || account.tierKey,
        moduleAllowKeys:
          rawEntitlement.moduleAllowKeys || account.moduleAllowKeys,
        moduleDenyKeys: rawEntitlement.moduleDenyKeys || account.moduleDenyKeys,
      }),
      workspaces: workspaces
        .filter(
          (item: any) =>
            item &&
            typeof item.id === "string" &&
            typeof item.name === "string" &&
            typeof item.workspaceKey === "string" &&
            typeof item.status === "string",
        )
        .map((item: any) => ({
          id: item.id,
          name: item.name,
          workspaceKey: item.workspaceKey,
          status: item.status,
        })),
    };
  }

  private getVerifiedFallbackSnapshot(
    cloudToken: string,
    input: unknown,
  ): CloudMeResponse | null {
    const snapshot = this.normalizeCloudSnapshot(input);
    if (!snapshot) return null;

    const tokenSubject = this.decodeCloudTokenSubject(cloudToken);
    if (!tokenSubject || tokenSubject !== snapshot.account.id) {
      return null;
    }

    return snapshot;
  }

  private formatFetchError(error: unknown): string {
    const err = error as any;
    const cause = err?.cause;
    const parts = [err?.name, err?.message, cause?.code, cause?.message].filter(
      Boolean,
    );
    return parts.length > 0 ? parts.join(" | ") : String(error);
  }

  private isLoopbackAddress(address?: string | null): boolean {
    if (!address) return false;
    const normalized = address.replace(/^::ffff:/, "");
    return (
      normalized === "127.0.0.1" ||
      normalized === "::1" ||
      normalized === "localhost"
    );
  }

  private isLoopbackRequest(req: Request): boolean {
    return (
      this.isLoopbackAddress(req.ip) ||
      this.isLoopbackAddress(req.socket.remoteAddress)
    );
  }

  private getWorkspaceJoinContext(req: Request) {
    return {
      joinCode: String(req.body?.join_code || req.body?.joinCode || "").trim(),
      deviceKey: String(
        req.body?.device_key || req.body?.deviceKey || "",
      ).trim(),
      deviceName:
        String(req.body?.device_name || req.body?.deviceName || "").trim() ||
        null,
      platform:
        String(req.body?.platform || req.body?.devicePlatform || "").trim() ||
        null,
    };
  }

  private handleLanWorkspaceError(error: unknown, res: Response): boolean {
    if (!(error instanceof LanWorkspaceAccessError)) return false;
    res.status(error.status).json({
      error: error.message,
      code: error.code,
      requestId: error.requestId,
    });
    return true;
  }

  private setupRoutes() {
    // 用户登录
    this.router.post(
      apiPaths.auth.login,
      this.upload.none(),
      this.login.bind(this),
    );

    // 云端平台账号会话绑定到本地工作台成员镜像
    this.router.post(
      "/api/v1/auth/cloud-session",
      this.cloudSession.bind(this),
    );

    // 离线免登录会话，仅创建本地身份，不访问云端
    this.router.post(
      "/api/v1/auth/offline-session",
      this.offlineSession.bind(this),
    );

    // 用户登出
    this.router.post(
      apiPaths.auth.logout,
      this.authMiddleware.authenticateToken,
      this.logout.bind(this),
    );

    // 获取当前用户信息
    this.router.get(
      apiPaths.auth.getUserInfo,
      this.authMiddleware.authenticateToken,
      this.getCurrentUser.bind(this),
    );

    // 更新当前用户信息
    this.router.put(
      apiPaths.auth.updateUserInfo,
      this.authMiddleware.authenticateToken,
      this.updateCurrentUser.bind(this),
    );

    // 获取用户头像
    this.router.get(
      apiPaths.auth.getAvatar,
      this.authMiddleware.authenticateToken,
      this.getUserAvatar.bind(this),
    );

    // 更新用户头像
    this.router.put(
      apiPaths.auth.updateAvatar,
      this.authMiddleware.authenticateToken,
      this.upload.any(),
      this.updateUserAvatar.bind(this),
    );

    // 兼容前端以 POST 方式提交头像
    this.router.post(
      apiPaths.auth.updateAvatar,
      this.authMiddleware.authenticateToken,
      this.upload.any(),
      this.updateUserAvatar.bind(this),
    );

    // 用户注册
    this.router.post(apiPaths.auth.signup, this.signup.bind(this));

    // 获取注册验证码
    this.router.get(
      apiPaths.auth.getRegisterCode,
      this.getRegisterCode.bind(this),
    );

    // 重置密码
    this.router.post(
      apiPaths.auth.resetPassword,
      this.resetPassword.bind(this),
    );

    // 获取重置密码验证码
    this.router.get(
      apiPaths.auth.getResetPasswordCode,
      this.getResetPasswordCode.bind(this),
    );

    // 检查邮箱可用性
    this.router.get(
      "/api/v1/users/check-email",
      this.checkEmailAvailability.bind(this),
    );

    // 检查用户名可用性
    this.router.get(
      "/api/v1/users/check-username",
      this.checkUsernameAvailability.bind(this),
    );

    // 验证邀请码
    this.router.get(
      "/api/v1/users/validate-invitation",
      this.validateInvitation.bind(this),
    );

    // 测试 token 有效性
    this.router.post(
      "/api/v1/login/test-token",
      this.authMiddleware.authenticateToken,
      this.testToken.bind(this),
    );
  }

  // 用户登录
  private async login(req: Request, res: Response) {
    try {
      const loginData: LoginRequest = req.body;

      // 验证必填字段
      if (!loginData.username || !loginData.password) {
        return res.status(400).json({
          error: "邮箱或用户名和密码是必填字段",
        });
      }

      const result = await this.authService.authenticate(loginData);

      if (!result) {
        return res.status(400).json({
          error: "邮箱、用户名或密码错误",
        });
      }

      // 根据前端期望的响应结构返回字段
      const userService = this.authService.getUserService();
      const user = await userService.getUserByLoginIdentifier(
        loginData.username,
      );

      const username = user?.username || user?.email || loginData.username;
      const roleName = "";
      const roleId = (user as any)?.role_id || "";

      const responseBody = {
        username,
        // 出于安全考虑，不返回明文密码，前端若依赖该字段，返回空字符串
        password: "",
        role: roleName,
        roleId,
        access_token: result.access_token,
        user_id: result.user_id,
      };

      res.json(responseBody);
    } catch (error: any) {
      console.error("登录错误:", error);

      if (error.message === "用户账户已被禁用") {
        return res.status(400).json({
          error: "用户账户已被禁用",
        });
      }

      if (error.message?.includes("邀请码")) {
        return res.status(400).json({
          error: error.message,
        });
      }

      res.status(500).json({ error: "登录失败" });
    }
  }

  private async cloudSession(req: Request, res: Response) {
    try {
      const cloudToken = String(req.body?.cloudToken || "").trim();
      if (!cloudToken) {
        return res.status(400).json({ error: "cloudToken 是必填字段" });
      }

      const cloudApiBaseUrl =
        String((config as any).cloud?.apiBaseUrl || "").replace(/\/$/, "") ||
        "https://qiugeapi.zhangqiu.pro";
      let cloudData: CloudMeResponse | CloudErrorResponse | null = null;
      let cloudResponse: globalThis.Response | null = null;

      try {
        cloudResponse = await fetch(`${cloudApiBaseUrl}/api/cloud/me`, {
          headers: { authorization: `Bearer ${cloudToken}` },
        });
        cloudData = (await cloudResponse.json().catch(() => null)) as
          | CloudMeResponse
          | CloudErrorResponse
          | null;
      } catch (fetchError) {
        console.warn(
          "云端会话校验请求失败，准备使用客户端云端快照兜底:",
          this.formatFetchError(fetchError),
        );
        if (!this.isLoopbackRequest(req)) {
          return res.status(503).json({
            error:
              "平台账号已登录成功，但本地服务无法连接云端校验会话，请检查系统网络或代理设置后重试",
          });
        }
        cloudData = this.getVerifiedFallbackSnapshot(
          cloudToken,
          req.body?.cloudSnapshot,
        );
        if (!cloudData) {
          return res.status(503).json({
            error:
              "平台账号已登录成功，但本地服务无法连接云端校验会话，请检查系统网络或代理设置后重试",
          });
        }
      }

      if (!cloudResponse) {
        console.warn("已使用客户端云端快照完成本地会话绑定");
      }

      if (
        (cloudResponse && !cloudResponse.ok) ||
        !cloudData ||
        !("account" in cloudData)
      ) {
        const message =
          cloudData && "error" in cloudData
            ? cloudData.error?.message
            : undefined;
        return res.status(401).json({
          error: message || "云端账号会话无效，请重新登录",
        });
      }

      const membership = cloudData.memberships.find(
        (item) => item.status === "active",
      );
      if (!membership) {
        return res.status(403).json({
          error: "云端账号没有可用工作台身份",
        });
      }

      const workspace =
        cloudData.workspaces.find(
          (item) => item.id === membership.workspaceId,
        ) || cloudData.workspaces[0];
      if (!workspace) {
        return res.status(403).json({
          error: "云端账号没有可用工作台",
        });
      }

      const joinContext = this.getWorkspaceJoinContext(req);
      await this.lanWorkspaceService.assertCloudAccess(
        {
          accountId: cloudData.account.id,
          email: cloudData.account.email,
          username: cloudData.account.username || cloudData.account.email,
          displayName:
            cloudData.account.displayName ||
            cloudData.account.username ||
            cloudData.account.email,
          deviceKey: joinContext.deviceKey || null,
          deviceName: joinContext.deviceName,
          platform: joinContext.platform,
        },
        joinContext.joinCode,
        { allowStandalone: this.isLoopbackRequest(req) },
      );
      const lanMember = await this.lanWorkspaceService.getMember(
        "cloud",
        cloudData.account.id,
      );

      const userService = this.authService.getUserService();
      const prisma: any = userService.getClient();
      const displayName =
        cloudData.account.displayName ||
        cloudData.account.username ||
        cloudData.account.email.split("@")[0];
      const permissions = Array.isArray(membership.permissions)
        ? membership.permissions
        : [];
      const isOwner =
        lanMember?.role_key === "owner" || lanMember?.role_key === "admin";
      const existingUser = await prisma.user.findFirst({
        where: {
          OR: [
            { account_id: cloudData.account.id },
            { email: cloudData.account.email },
          ],
        },
        include: { role: true },
      });

      const userPayload = {
        account_id: cloudData.account.id,
        workspace_id: workspace.id,
        membership_id: membership.id,
        identity_source: "cloud",
        cloud_synced_at: new Date(),
        email: cloudData.account.email,
        username: cloudData.account.username || cloudData.account.email,
        wxid: cloudData.account.wechatId || null,
        nickname: displayName,
        is_active: cloudData.account.status === "active",
        is_admin: isOwner,
        permissions,
      };

      const user = existingUser
        ? await prisma.user.update({
            where: { id: existingUser.id },
            data: userPayload,
            include: { role: true },
          })
        : await prisma.user.create({
            data: {
              ...userPayload,
              hashed_password: await this.authService.hashPassword(
                crypto.randomBytes(32).toString("hex"),
              ),
            },
            include: { role: true },
          });

      await this.lanWorkspaceService.bindCloudUserToMember(user, {
        accountId: cloudData.account.id,
        email: cloudData.account.email,
        username: user.username || cloudData.account.username,
        displayName: user.nickname || displayName,
        deviceKey: joinContext.deviceKey || null,
        deviceName: joinContext.deviceName,
        platform: joinContext.platform,
      });

      const cloudOfflinePayload = {
        account: cloudData.account,
        workspace,
        entitlement: cloudData.entitlement,
      };

      await prisma.workspace_membership_cache.upsert({
        where: { user_id: user.id },
        update: {
          account_id: cloudData.account.id,
          workspace_id: workspace.id,
          membership_id: membership.id,
          role_key: membership.roleKey,
          status: membership.status,
          permissions: JSON.stringify(permissions),
          subscription: JSON.stringify(cloudData.subscription || {}),
          offline_payload: JSON.stringify(cloudOfflinePayload),
          synced_at: new Date(),
        },
        create: {
          user_id: user.id,
          account_id: cloudData.account.id,
          workspace_id: workspace.id,
          membership_id: membership.id,
          role_key: membership.roleKey,
          status: membership.status,
          permissions: JSON.stringify(permissions),
          subscription: JSON.stringify(cloudData.subscription || {}),
          offline_payload: JSON.stringify(cloudOfflinePayload),
        },
      });

      const tokenResult = await this.authService.issueTokenForUser(user);
      res.json({
        username: user.username || user.email,
        password: "",
        role: user.role?.name || "",
        roleId: user.role_id || "",
        access_token: tokenResult.access_token,
        user_id: tokenResult.user_id,
        account_id: cloudData.account.id,
        workspace_id: workspace.id,
        membership_id: membership.id,
      });
    } catch (error) {
      if (this.handleLanWorkspaceError(error, res)) return;
      console.error("云端会话绑定错误:", error);
      res.status(500).json({ error: "云端会话绑定失败" });
    }
  }

  private async offlineSession(req: Request, res: Response) {
    try {
      const userService = this.authService.getUserService();
      const prisma: any = userService.getClient();
      const now = new Date();
      const joinContext = this.getWorkspaceJoinContext(req);
      const offlineMember = await this.lanWorkspaceService.assertOfflineAccess(
        {
          deviceKey: joinContext.deviceKey,
          deviceName: joinContext.deviceName,
          platform: joinContext.platform,
          displayName: "离线用户",
        },
        joinContext.joinCode,
        { allowStandalone: this.isLoopbackRequest(req) },
      );
      const normalizedDeviceKey = this.lanWorkspaceService.normalizeDeviceKey(
        joinContext.deviceKey,
      );
      const offlineAccountId = this.lanWorkspaceService.getOfflineAccountId(
        joinContext.deviceKey,
      );
      const workspaceIdentity =
        await this.lanWorkspaceService.ensureWorkspaceIdentity();
      const offlineWorkspaceId =
        workspaceIdentity.workspace_instance_id || "local-offline-workspace";
      const offlineMembershipId =
        offlineMember?.id ||
        `local-offline-membership-${normalizedDeviceKey.slice(0, 24)}`;
      const offlineEmail = `offline+${normalizedDeviceKey}@qiuge.local`;
      const offlineUsername = `offline-${normalizedDeviceKey.slice(0, 24)}`;
      const offlineRoleKey = String(offlineMember?.role_key || "member");
      const isWorkspaceAdmin =
        offlineRoleKey === "owner" || offlineRoleKey === "admin";

      const existingUser = await prisma.user.findFirst({
        where: {
          OR: [
            { account_id: offlineAccountId },
            { email: offlineEmail },
            { username: offlineUsername },
          ],
        },
        include: { role: true },
      });
      const defaultRole = await prisma.role.findUnique({
        where: { name: "user" },
      });

      const sessionUserPayload = {
        account_id: offlineAccountId,
        workspace_id: offlineWorkspaceId,
        membership_id: offlineMembershipId,
        identity_source: "offline",
        cloud_synced_at: now,
        is_active: true,
        is_admin: isWorkspaceAdmin,
        is_superuser: false,
        role_id: defaultRole?.id || null,
        permissions: JSON.stringify([]),
      };

      const user = existingUser
        ? await prisma.user.update({
            where: { id: existingUser.id },
            data: sessionUserPayload,
            include: { role: true },
          })
        : await prisma.user.create({
            data: {
              ...sessionUserPayload,
              email: offlineEmail,
              username: offlineUsername,
              nickname:
                offlineMember?.display_name ||
                joinContext.deviceName ||
                "离线用户",
              hashed_password: await this.authService.hashPassword(
                crypto.randomBytes(32).toString("hex"),
              ),
            },
            include: { role: true },
          });

      await prisma.workspace_membership_cache.upsert({
        where: { user_id: user.id },
        update: {
          account_id: offlineAccountId,
          workspace_id: offlineWorkspaceId,
          membership_id: offlineMembershipId,
          role_key: offlineRoleKey,
          status: "active",
          permissions: JSON.stringify([]),
          subscription: JSON.stringify({}),
          offline_payload: JSON.stringify({
            account: {
              id: offlineAccountId,
              email: user.email,
              status: "offline",
              deviceKey: joinContext.deviceKey,
            },
            workspace: {
              id: offlineWorkspaceId,
              name: workspaceIdentity.name || "离线工作台",
              workspaceKey: workspaceIdentity.workspace_instance_id || "offline",
              status: "active",
            },
          }),
          synced_at: now,
        },
        create: {
          user_id: user.id,
          account_id: offlineAccountId,
          workspace_id: offlineWorkspaceId,
          membership_id: offlineMembershipId,
          role_key: offlineRoleKey,
          status: "active",
          permissions: JSON.stringify([]),
          subscription: JSON.stringify({}),
          offline_payload: JSON.stringify({
            account: {
              id: offlineAccountId,
              email: user.email,
              status: "offline",
              deviceKey: joinContext.deviceKey,
            },
            workspace: {
              id: offlineWorkspaceId,
              name: workspaceIdentity.name || "离线工作台",
              workspaceKey: workspaceIdentity.workspace_instance_id || "offline",
              status: "active",
            },
          }),
        },
      });

      await this.lanWorkspaceService.bindOfflineUserToMember(user, {
        accountId: offlineAccountId,
        deviceKey: joinContext.deviceKey,
        deviceName: joinContext.deviceName,
        platform: joinContext.platform,
      });

      const tokenResult = await this.authService.issueTokenForUser(user);
      res.json({
        username: user.username || user.email,
        password: "",
        role: user.role?.name || "",
        roleId: user.role_id || "",
        access_token: tokenResult.access_token,
        user_id: tokenResult.user_id,
        account_id: offlineAccountId,
        workspace_id: offlineWorkspaceId,
        membership_id: offlineMembershipId,
        offline: true,
      });
    } catch (error) {
      if (this.handleLanWorkspaceError(error, res)) return;
      console.error("离线会话创建错误:", error);
      res.status(500).json({ error: "离线会话创建失败" });
    }
  }

  // 用户登出
  private async logout(_: Request, res: Response) {
    try {
      // 由于使用 JWT，服务端无法直接使令牌失效
      // 这里主要用于通知客户端删除本地存储的令牌

      res.json({
        message: "成功退出登录",
      });
    } catch (error) {
      console.error("登出错误:", error);
      res.status(500).json({
        error: "登出失败",
      });
    }
  }

  // 获取当前用户信息
  private async getCurrentUser(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({
          error: "未认证",
        });
      }

      const user = await this.authService.getUserFromToken(
        req.headers.authorization?.split(" ")[1] || "",
      );

      if (!user) {
        return res.status(404).json({
          error: "用户不存在",
        });
      }

      const mergedPermissions = await this.authService.getUserPermissionCodes(
        user.id,
        user.is_admin,
        user.is_superuser,
      );
      const entitlement = await this.authService.getUserEntitlementSnapshot(
        user.id,
      );
      const packageInfo = await this.authService.getUserPackageInfo(user.id);
      const allowedRouteKeys = await this.authService.getAllowedRouteKeys(
        user.id,
        user.is_admin,
        user.is_superuser,
      );
      const prisma: any = this.authService.getUserService().getClient();
      const membershipCache =
        await prisma.workspace_membership_cache.findUnique({
          where: { user_id: user.id },
        });
      const subscriptionSnapshot = (() => {
        if (!membershipCache?.subscription) return null;
        try {
          return JSON.parse(membershipCache.subscription);
        } catch {
          return null;
        }
      })();
      const cloudProfileSnapshot = (() => {
        if (!membershipCache?.offline_payload) return null;
        try {
          const payload = JSON.parse(membershipCache.offline_payload);
          return payload?.account && typeof payload.account === "object"
            ? payload.account
            : null;
        } catch {
          return null;
        }
      })();

      // 直接返回用户信息，匹配前端期望的 UserInfo 结构
      res.json({
        id: user.id,
        email: user.email,
        account_id: (user as any).account_id || null,
        workspace_id: (user as any).workspace_id || null,
        membership_id: (user as any).membership_id || null,
        identity_source: (user as any).identity_source || "local",
        is_active: user.is_active,
        is_superuser: user.is_superuser,
        is_admin: user.is_admin,
        username: user.username || "",
        wxid: user.wxid || null,
        has_avatar: Boolean(
          (user as any).avatar || cloudProfileSnapshot?.hasAvatar,
        ),
        nickname: user.nickname || null,
        employee_id: user.employee_id || null,
        role_id: (user as any).role_id || null,
        role_name: (user as any).role?.name || null,
        package_key: packageInfo.package_key,
        package_name: packageInfo.package_name,
        permissions: mergedPermissions,
        allowed_route_keys: allowedRouteKeys,
        entitlement,
        subscription: subscriptionSnapshot,
      });
    } catch (error) {
      console.error("获取用户信息错误:", error);
      res.status(500).json({
        error: "获取用户信息失败",
      });
    }
  }

  // 更新当前用户信息
  private async updateCurrentUser(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({
          error: "未认证",
        });
      }

      const updateData = req.body;
      const userId = req.user.sub;
      const userService = this.authService.getUserService();

      // 检查邮箱唯一性（如果要更新邮箱）
      if (updateData.email) {
        const isEmailAvailable = await userService.isEmailAvailable(
          updateData.email,
          userId,
        );
        if (!isEmailAvailable) {
          return res.status(400).json({
            error: "邮箱已被其他用户使用",
            field: "email",
          });
        }
      }

      // 检查用户名唯一性（如果要更新用户名）
      if (updateData.username) {
        const isUsernameAvailable = await userService.isUsernameAvailable(
          updateData.username,
          userId,
        );
        if (!isUsernameAvailable) {
          return res.status(400).json({
            error: "用户名已被其他用户使用",
            field: "username",
          });
        }
      }

      // 调用 UserService 的更新方法
      const updatedUser = await userService.updateUser(userId, updateData);

      if (!updatedUser) {
        return res.status(404).json({
          error: "用户不存在",
        });
      }

      // 直接返回更新后的用户信息，匹配前端期望的 UserInfo 结构
      const permissions = await this.authService.getUserPermissionCodes(
        updatedUser.id,
        updatedUser.is_admin,
        updatedUser.is_superuser,
      );
      const entitlement = await this.authService.getUserEntitlementSnapshot(
        updatedUser.id,
      );
      const packageInfo = await this.authService.getUserPackageInfo(
        updatedUser.id,
      );
      const allowedRouteKeys = await this.authService.getAllowedRouteKeys(
        updatedUser.id,
        updatedUser.is_admin,
        updatedUser.is_superuser,
      );
      res.json({
        id: updatedUser.id,
        email: updatedUser.email,
        is_active: updatedUser.is_active,
        is_superuser: updatedUser.is_superuser,
        is_admin: updatedUser.is_admin,
        username: updatedUser.username || "",
        wxid: updatedUser.wxid || null,
        has_avatar: Boolean((updatedUser as any).avatar),
        nickname: updatedUser.nickname || null,
        employee_id: updatedUser.employee_id || null,
        role_id: updatedUser.role_id || null,
        role_name: (updatedUser as any).role?.name || null,
        package_key: packageInfo.package_key,
        package_name: packageInfo.package_name,
        permissions,
        allowed_route_keys: allowedRouteKeys,
        entitlement,
      });
    } catch (error) {
      console.error("更新用户信息错误:", error);
      res.status(500).json({
        error: "更新用户信息失败",
      });
    }
  }

  // 获取用户头像
  private async getUserAvatar(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({
          error: "未认证",
        });
      }

      const userId = req.user.sub;

      // 调用 UserService 获取头像
      const userService = this.authService.getUserService();
      const avatar = await userService.getUserAvatar(userId);

      if (!avatar || !avatar.avatar) {
        return res.status(404).json({
          error: "用户头像不存在",
        });
      }

      // 返回头像数据，前端期望的是 Blob 或 ArrayBuffer
      const avatarBuffer = Buffer.from(avatar.avatar, "base64");
      res.set({
        "Content-Type": "image/png",
        "Content-Length": avatarBuffer.length.toString(),
      });
      res.send(avatarBuffer);
    } catch (error) {
      console.error("获取用户头像错误:", error);
      res.status(500).json({
        error: "获取用户头像失败",
      });
    }
  }

  // 更新用户头像
  private async updateUserAvatar(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({
          error: "未认证",
        });
      }

      console.log("更新用户头像请求数据:", req.body);

      const userId = req.user.sub;
      let avatarData: string;

      // 处理不同的头像数据格式
      if (req.files && Array.isArray(req.files) && req.files.length > 0) {
        // 处理 multer 上传的文件
        const file = req.files[0] as any;
        console.log("Multer 文件信息:", {
          fieldname: file.fieldname,
          originalname: file.originalname,
          mimetype: file.mimetype,
          size: file.size,
          hasBuffer: !!file.buffer,
        });

        // 若前端传的是字段名 avatar 或 file
        const buffer =
          file.buffer ||
          (file.fieldname && (req as any).files[file.fieldname]?.[0]?.buffer);
        if (buffer) {
          avatarData = buffer.toString("base64");
        } else {
          return res.status(400).json({
            error: "无效的文件数据 - 缺少 buffer",
          });
        }
      } else if (req.body.file) {
        // 处理文件上传
        const file = req.body.file;
        if (file.buffer) {
          avatarData = file.buffer.toString("base64");
        } else {
          return res.status(400).json({
            error: "无效的文件数据",
          });
        }
      } else if (req.body.avatar_data) {
        // 处理 JSON 格式的头像数据
        try {
          const avatarInfo = JSON.parse(req.body.avatar_data);
          avatarData = avatarInfo.base64_image;
        } catch (parseError) {
          return res.status(400).json({
            error: "无效的头像数据格式",
          });
        }
      } else {
        return res.status(400).json({
          error: "缺少头像数据",
          received: {
            body: req.body,
            files: req.files,
            hasFiles: !!(
              req.files &&
              Array.isArray(req.files) &&
              req.files.length > 0
            ),
          },
        });
      }

      // 调用 UserService 更新头像
      const userService = this.authService.getUserService();
      const updatedUser = await userService.updateUser(userId, {
        avatar: avatarData,
      });

      if (!updatedUser) {
        return res.status(404).json({
          error: "用户不存在",
        });
      }

      res.json({
        message: "头像更新成功",
        data: { userId },
      });
    } catch (error) {
      console.error("更新用户头像错误:", error);
      res.status(500).json({
        error: "更新用户头像失败",
      });
    }
  }

  // 用户注册
  private async signup(req: Request, res: Response) {
    let createdUserId: string | null = null;
    try {
      const signupData = req.body;
      console.log("注册请求数据:", signupData);

      // 验证必填字段
      if (!signupData.email || !signupData.password || !signupData.username) {
        console.log("缺少必填字段:", {
          email: !!signupData.email,
          password: !!signupData.password,
          username: !!signupData.username,
        });
        return res.status(400).json({
          error: "邮箱、密码和用户名是必填字段",
        });
      }

      // 验证验证码
      if (!signupData.verification_code || !signupData.verification_token) {
        console.log("缺少验证码字段:", {
          verification_code: !!signupData.verification_code,
          verification_token: !!signupData.verification_token,
        });
        return res.status(400).json({
          error: "验证码和验证令牌是必填字段",
        });
      }

      const isValidCode = this.verifyCode(
        signupData.email,
        signupData.verification_code,
        signupData.verification_token,
      );

      console.log("验证码验证结果:", isValidCode);

      if (!isValidCode) {
        return res.status(400).json({
          error: "验证码无效或已过期",
        });
      }

      // 验证邀请码
      if (signupData.invitation_code) {
        const invitationValidation = validateInvitationCode(
          signupData.invitation_code,
        );
        if (!invitationValidation.valid) {
          console.log("邀请码无效:", signupData.invitation_code);
          return res.status(400).json({
            error: invitationValidation.message,
            field: "invitation_code",
          });
        }

        console.log("邀请码验证通过:", signupData.invitation_code);
      }

      // 检查邮箱是否已存在
      const userService = this.authService.getUserService();
      const existingUserByEmail = await userService.getUserByEmail(
        signupData.email,
      );
      if (existingUserByEmail) {
        console.log("邮箱已存在:", signupData.email);
        return res.status(400).json({
          error: "邮箱已被注册",
          field: "email",
        });
      }

      // 检查用户名是否已存在
      const existingUserByUsername = await userService.getUserByUsername(
        signupData.username,
      );
      if (existingUserByUsername) {
        console.log("用户名已存在:", signupData.username);
        return res.status(400).json({
          error: "用户名已被占用",
          field: "username",
        });
      }

      console.log("开始创建用户:", signupData.email);

      // 获取默认 "user" 角色的 ID（如果存在）
      let roleId: string | undefined = undefined;
      try {
        const { RoleService } = await import("../services/roleService");
        const roleService = new RoleService(userService.getClient());
        const userRole = await roleService.getRoleByName("user");
        if (userRole) {
          roleId = userRole.id;
        }
      } catch (error) {
        console.warn("获取用户角色失败，将创建无角色用户:", error);
      }

      // 创建用户
      const user = await userService.createUser({
        email: signupData.email,
        password: signupData.password,
        username: signupData.username,
        is_active: true,
        is_superuser: false,
        is_admin: signupData.is_admin || false,
        role_id: roleId,
      });
      createdUserId = user.id;

      if (signupData.invitation_code) {
        await this.authService.activateInvitationCode(
          signupData.invitation_code,
          {
            userId: user.id,
            email: user.email,
          },
        );
      }

      console.log("用户创建成功:", user.id);
      res.status(201).json(user);
    } catch (error: any) {
      console.error("用户注册错误:", error);

      if (createdUserId) {
        try {
          const userService = this.authService.getUserService();
          await userService.deleteUser(createdUserId);
          console.warn(`注册流程失败，已回滚已创建用户: ${createdUserId}`);
        } catch (rollbackError) {
          console.error("注册回滚失败:", rollbackError);
        }
      }

      if (error?.message?.includes("邀请码")) {
        return res.status(400).json({
          error: error.message,
          field: "invitation_code",
        });
      }

      res.status(500).json({
        error: "用户注册失败，请稍后重试",
      });
    }
  }

  // 获取注册验证码
  private async getRegisterCode(req: Request, res: Response) {
    try {
      const { email } = req.query;

      if (!email) {
        return res.status(400).json({
          error: "邮箱是必填字段",
        });
      }

      // 检查邮箱是否已存在
      const userService = this.authService.getUserService();
      const existingUser = await userService.getUserByEmail(email as string);
      if (existingUser) {
        return res.status(400).json({
          error: "邮箱已存在",
        });
      }

      // 生成验证码和令牌
      const code = this.generateVerificationCode();
      const token = this.generateVerificationToken();

      // 存储验证码（5分钟有效期）
      verificationCodes.set(token, {
        code,
        email: email as string,
        expires: Date.now() + 5 * 60 * 1000, // 5分钟
      });

      // 在控制台输出验证码（本地开发环境）
      console.log(`\n📧 注册验证码 - 邮箱: ${email}`);
      console.log(`🔐 验证码: ${code}`);
      console.log(`⏰ 有效期: 5分钟`);

      res.json({
        message: "验证码已生成",
        data: {
          verification_token: token,
          // 开发环境直接返回验证码
          verification_code: code,
        },
      });
    } catch (error) {
      console.error("获取注册验证码错误:", error);
      res.status(500).json({
        error: "获取注册验证码失败",
      });
    }
  }

  // 重置密码
  private async resetPassword(req: Request, res: Response) {
    try {
      const { email, code, verification_token, new_password } = req.body;

      if (!email || !code || !verification_token || !new_password) {
        return res.status(400).json({
          error: "邮箱、验证码、验证令牌和新密码是必填字段",
        });
      }

      // 验证验证码
      const isValidCode = this.verifyCode(email, code, verification_token);
      if (!isValidCode) {
        return res.status(400).json({
          error: "验证码无效或已过期",
        });
      }

      // 检查用户是否存在
      const userService = this.authService.getUserService();
      const user = await userService.getUserByEmail(email);
      if (!user) {
        return res.status(404).json({
          error: "用户不存在",
        });
      }

      // 更新密码
      await userService.updateUser(user.id, { password: new_password });

      res.json({
        message: "密码重置成功",
        data: { email },
      });
    } catch (error) {
      console.error("重置密码错误:", error);
      res.status(500).json({
        error: "重置密码失败",
      });
    }
  }

  // 获取重置密码验证码
  private async getResetPasswordCode(req: Request, res: Response) {
    try {
      const { email } = req.query;

      if (!email) {
        return res.status(400).json({
          error: "邮箱是必填字段",
        });
      }

      // 检查用户是否存在
      const userService = this.authService.getUserService();
      const user = await userService.getUserByEmail(email as string);
      if (!user) {
        return res.status(404).json({
          error: "用户不存在",
        });
      }

      // 生成验证码和令牌
      const code = this.generateVerificationCode();
      const token = this.generateVerificationToken();

      // 存储验证码（5分钟有效期）
      verificationCodes.set(token, {
        code,
        email: email as string,
        expires: Date.now() + 5 * 60 * 1000, // 5分钟
      });

      // 在控制台输出验证码（本地开发环境）
      console.log(`\n📧 重置密码验证码 - 邮箱: ${email}`);
      console.log(`🔐 验证码: ${code}`);
      console.log(`⏰ 有效期: 5分钟`);
      console.log(`🔑 验证令牌: ${token}\n`);

      res.json({
        message: "重置密码验证码已生成",
        data: {
          verification_token: token,
          // 开发环境直接返回验证码
          verification_code: code,
        },
      });
    } catch (error) {
      console.error("获取重置密码验证码错误:", error);
      res.status(500).json({
        error: "获取重置密码验证码失败",
      });
    }
  }

  // 检查邮箱可用性
  private async checkEmailAvailability(req: Request, res: Response) {
    try {
      const { email } = req.query;

      if (!email) {
        return res.status(400).json({
          error: "邮箱是必填字段",
        });
      }

      // 验证邮箱格式
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email as string)) {
        return res.status(400).json({
          error: "邮箱格式不正确",
          available: false,
        });
      }

      const userService = this.authService.getUserService();
      const isAvailable = await userService.isEmailAvailable(email as string);

      res.json({
        available: isAvailable,
        message: isAvailable ? "邮箱可用" : "邮箱已被注册",
      });
    } catch (error) {
      console.error("检查邮箱可用性错误:", error);
      res.status(500).json({
        error: "检查邮箱可用性失败",
      });
    }
  }

  // 检查用户名可用性
  private async checkUsernameAvailability(req: Request, res: Response) {
    try {
      const { username } = req.query;

      if (!username) {
        return res.status(400).json({
          error: "用户名是必填字段",
        });
      }

      // 验证用户名格式（至少2个字符）
      if ((username as string).length < 2) {
        return res.status(400).json({
          error: "用户名最少2个字符",
          available: false,
        });
      }

      const userService = this.authService.getUserService();
      const isAvailable = await userService.isUsernameAvailable(
        username as string,
      );

      res.json({
        available: isAvailable,
        message: isAvailable ? "用户名可用" : "用户名已被占用",
      });
    } catch (error) {
      console.error("检查用户名可用性错误:", error);
      res.status(500).json({
        error: "检查用户名可用性失败",
      });
    }
  }

  // 验证邀请码
  private async validateInvitation(req: Request, res: Response) {
    try {
      const { code } = req.query;

      if (!code) {
        return res.status(400).json({
          valid: false,
          active: false,
          package_key: null,
          package_name: null,
          granted_modules: [],
          message: "邀请码是必填字段",
        });
      }

      // 验证邀请码格式和有效性
      const validation = validateInvitationCode(code as string);

      res.json({
        valid: validation.valid,
        active: validation.active,
        package_key: validation.package_key,
        package_name: validation.package_name,
        granted_modules: validation.granted_modules,
        message: validation.message,
      });
    } catch (error) {
      console.error("验证邀请码错误:", error);
      res.status(500).json({
        valid: false,
        active: false,
        package_key: null,
        package_name: null,
        granted_modules: [],
        message: "验证邀请码失败",
      });
    }
  }

  // 测试 token 有效性
  private async testToken(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({
          error: "Token 无效",
        });
      }

      res.json({
        message: "Token 有效",
        data: {
          id: req.user.sub,
          email: req.user.email,
          username: req.user.username,
          is_active: req.user.is_active,
          is_superuser: req.user.is_superuser,
          is_admin: req.user.is_admin,
          permissions: req.user.permissions,
        },
      });
    } catch (error) {
      console.error("测试 token 错误:", error);
      res.status(500).json({
        error: "测试 token 失败",
      });
    }
  }

  // 获取路由实例
  getRouter(): Router {
    return this.router;
  }

  // 获取认证中间件实例
  getAuthMiddleware(): AuthMiddleware {
    return this.authMiddleware;
  }
}
