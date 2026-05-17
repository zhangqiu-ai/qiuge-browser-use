// 认证中间件模块

import { Request, Response, NextFunction } from "express";
import { AuthService } from "../services/authService";
import { JwtPayload } from "../models/auth";

// 扩展 Request 接口以包含用户信息
declare module "express-serve-static-core" {
  interface Request {
    user?: JwtPayload;
  }
}

// 简单的内存缓存（生产环境建议使用 Redis）
interface UserCache {
  data: {
    is_active: boolean;
    is_admin: boolean;
    is_superuser: boolean;
    permissions: string[];
  };
  timestamp: number;
}

export class AuthMiddleware {
  private authService: AuthService;
  private userCache: Map<string, UserCache> = new Map();
  private moduleCache: { enabledKeys: Set<string>; timestamp: number } | null =
    null;
  private readonly CACHE_TTL = 5000; // 缓存 5 秒

  constructor(authService: AuthService) {
    this.authService = authService;

    // 定期清理过期缓存
    setInterval(() => {
      const now = Date.now();
      for (const [userId, cache] of this.userCache.entries()) {
        if (now - cache.timestamp > this.CACHE_TTL) {
          this.userCache.delete(userId);
        }
      }
    }, 60000); // 每分钟清理一次
  }

  // JWT token 验证中间件（支持实时权限更新）
  authenticateToken = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const authHeader = req.headers.authorization;
      const headerToken = authHeader && authHeader.split(" ")[1]; // Bearer TOKEN
      const queryTokenRaw =
        (req.query?.token as string | undefined) ||
        (req.query?.access_token as string | undefined);
      const queryToken = queryTokenRaw?.startsWith("Bearer ")
        ? queryTokenRaw.replace(/^Bearer\s+/i, "")
        : queryTokenRaw;
      const token = headerToken || queryToken;

      if (!token) {
        return res.status(401).json({
          error: "访问令牌缺失",
          message: "请提供有效的访问令牌",
        });
      }

      const payload = this.authService.verifyToken(token);
      if (!payload) {
        return res.status(401).json({
          error: "访问令牌无效",
          message: "令牌已过期或格式错误",
        });
      }

      // 🔥 实时权限验证：从数据库获取最新的用户权限信息
      try {
        const userId = payload.sub;
        const now = Date.now();

        // 检查缓存
        const cached = this.userCache.get(userId);
        if (cached && now - cached.timestamp < this.CACHE_TTL) {
          if (!cached.data.is_active) {
            return res.status(403).json({
              error: "账户已停用",
              message: "当前账号已被停用，请联系管理员",
            });
          }
          // 使用缓存的权限信息
          payload.is_active = cached.data.is_active;
          payload.is_admin = cached.data.is_admin;
          payload.is_superuser = cached.data.is_superuser;
          payload.permissions = cached.data.permissions;
        } else {
          // 从数据库获取最新用户信息
          const latestUser = await this.authService.getUserFromToken(token);
          if (!latestUser || !latestUser.is_active) {
            this.userCache.delete(userId);
            return res.status(403).json({
              error: "账户已停用",
              message: "当前账号已被停用，请重新登录",
            });
          }
          const memberStatus =
            await this.authService.getLanWorkspaceMemberStatus(latestUser.id);
          if (memberStatus === "disabled") {
            this.userCache.delete(userId);
            return res.status(403).json({
              error: "工作台成员已停用",
              code: "MEMBER_DISABLED",
              message: "当前账号已被此工作台禁用，请联系管理员",
            });
          }

          // 使用数据库中的最新权限覆盖 Token 中的旧权限
          payload.is_active = latestUser.is_active;
          payload.is_admin = latestUser.is_admin;
          payload.is_superuser = latestUser.is_superuser;
          payload.permissions = await this.authService.getUserPermissionCodes(
            latestUser.id,
            latestUser.is_admin,
            latestUser.is_superuser,
          );

          // 更新缓存
          this.userCache.set(userId, {
            data: {
              is_active: latestUser.is_active,
              is_admin: latestUser.is_admin,
              is_superuser: latestUser.is_superuser,
              permissions: payload.permissions,
            },
            timestamp: now,
          });
        }
      } catch (dbError) {
        // 如果数据库查询失败，继续使用 Token 中的信息，不中断请求
        console.warn("获取最新用户权限失败，使用 Token 中的权限:", dbError);
      }

      // 滑动过期：检查 token 是否需要刷新
      if (this.authService.shouldRefreshToken(payload)) {
        const newToken = this.authService.refreshToken(payload);
        // 在响应头中返回新 token
        res.setHeader("X-New-Token", newToken);
      }

      // 将用户信息添加到请求对象
      req.user = payload;
      next();
    } catch (error) {
      console.error("Token 验证错误:", error);
      return res.status(401).json({
        error: "认证失败",
        message: "令牌验证过程中发生错误",
      });
    }
  };

  // 可选认证中间件（不强制要求 token）
  optionalAuth = (req: Request, _: Response, next: NextFunction) => {
    try {
      const authHeader = req.headers.authorization;
      const token = authHeader && authHeader.split(" ")[1];

      if (token) {
        const payload = this.authService.verifyToken(token);
        if (payload) {
          req.user = payload;
        }
      }

      next();
    } catch (error) {
      // 可选认证失败时不阻止请求继续
      console.warn("可选认证失败:", error);
      next();
    }
  };

  // 管理员权限检查中间件
  requireAdmin = (req: Request, res: Response, next: NextFunction) => {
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

    next();
  };

  // 超级用户权限检查中间件
  requireSuperUser = (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        error: "未认证",
        message: "请先登录",
      });
    }

    if (!req.user.is_superuser) {
      return res.status(403).json({
        error: "权限不足",
        message: "需要超级用户权限",
      });
    }

    next();
  };

  // 权限检查中间件
  requirePermission = (permission: string) => {
    return (req: Request, res: Response, next: NextFunction) => {
      if (!req.user) {
        return res.status(401).json({
          error: "未认证",
          message: "请先登录",
        });
      }

      if (!req.user.permissions.includes(permission)) {
        return res.status(403).json({
          error: "权限不足",
          message: `需要 ${permission} 权限`,
        });
      }

      next();
    };
  };

  // 多个权限检查中间件（需要拥有其中任一权限）
  requireAnyPermission = (permissions: string[]) => {
    return (req: Request, res: Response, next: NextFunction) => {
      if (!req.user) {
        return res.status(401).json({
          error: "未认证",
          message: "请先登录",
        });
      }

      const hasPermission = permissions.some((permission) =>
        req.user!.permissions.includes(permission),
      );

      if (!hasPermission) {
        return res.status(403).json({
          error: "权限不足",
          message: `需要以下权限之一: ${permissions.join(", ")}`,
        });
      }

      next();
    };
  };

  // 多个权限检查中间件（需要拥有所有权限）
  requireAllPermissions = (permissions: string[]) => {
    return (req: Request, res: Response, next: NextFunction) => {
      if (!req.user) {
        return res.status(401).json({
          error: "未认证",
          message: "请先登录",
        });
      }

      const hasAllPermissions = permissions.every((permission) =>
        req.user!.permissions.includes(permission),
      );

      if (!hasAllPermissions) {
        return res.status(403).json({
          error: "权限不足",
          message: `需要所有以下权限: ${permissions.join(", ")}`,
        });
      }

      next();
    };
  };

  requireLicensedModule = (moduleKey: string) => {
    return async (req: Request, res: Response, next: NextFunction) => {
      if (!req.user) {
        return res.status(401).json({
          error: "未认证",
          message: "请先登录",
        });
      }

      try {
        const userEntitlement =
          await this.authService.getUserEntitlementSnapshot(req.user.sub);
        if (userEntitlement) {
          if (userEntitlement.effectiveModuleKeys.includes(moduleKey)) {
            return next();
          }
          return res.status(403).json({
            error: "模块未授权",
          });
        }

        const now = Date.now();
        if (
          this.moduleCache &&
          now - this.moduleCache.timestamp < this.CACHE_TTL
        ) {
          if (this.moduleCache.enabledKeys.has(moduleKey)) {
            return next();
          }
          return res.status(403).json({
            error: "模块未授权",
            // log: `模块 ${moduleKey} 当前未启用`,
          });
        }

        const enabledModuleKeys = new Set(
          await this.authService.getEnabledModuleKeys(),
        );
        this.moduleCache = {
          enabledKeys: enabledModuleKeys,
          timestamp: now,
        };

        if (!enabledModuleKeys.has(moduleKey)) {
          return res.status(403).json({
            error: "模块未授权",
            // log: `模块 ${moduleKey} 当前未启用`,
          });
        }
        next();
      } catch (error) {
        console.error("模块授权校验失败:", error);
        return res.status(500).json({
          error: "模块授权校验失败",
        });
      }
    };
  };
}
