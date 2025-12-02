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

export class AuthMiddleware {
  private authService: AuthService;

  constructor(authService: AuthService) {
    this.authService = authService;
  }

  // JWT token 验证中间件
  authenticateToken = (req: Request, res: Response, next: NextFunction) => {
    try {
      const authHeader = req.headers.authorization;
      const token = authHeader && authHeader.split(" ")[1]; // Bearer TOKEN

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
}
