// 认证服务模块

import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import { UserService } from "./userService";
import {
  LoginRequest,
  TokenResponse,
  JwtPayload,
  AuthConfig,
} from "../models/auth";

export class AuthService {
  private userService: UserService;
  private config: AuthConfig;

  constructor(userService: UserService, config: AuthConfig) {
    this.userService = userService;
    this.config = {
      ...config,
      jwtSecret: (config.jwtSecret || "").trim(),
    };
  }

  // 获取 UserService 实例
  getUserService(): UserService {
    return this.userService;
  }

  // 用户登录认证
  async authenticate(loginData: LoginRequest): Promise<TokenResponse | null> {
    try {
      const user = await this.userService.verifyPassword(
        loginData.username, // username 对应 email
        loginData.password,
      );

      if (!user) {
        return null;
      }

      if (!user.is_active) {
        throw new Error("用户账户已被禁用");
      }

      // 生成 JWT token
      const token = await this.generateToken(user);

      return {
        access_token: token,
        token_type: "bearer",
        expires_in: this.getTokenExpiration(),
        user_id: user.id,
      };
    } catch (error) {
      console.error("认证失败:", error);
      return null;
    }
  }

  // 生成 JWT token
  private async generateToken(user: any): Promise<string> {
    const permissionCodes = await this.getUserPermissionCodes(
      user.id,
      user.is_admin,
      user.is_superuser,
    );
    const payload: Omit<JwtPayload, "iat" | "exp"> = {
      sub: user.id,
      email: user.email,
      username: user.username,
      is_active: user.is_active,
      is_superuser: user.is_superuser,
      is_admin: user.is_admin,
      permissions: permissionCodes,
    };

    return jwt.sign(payload, this.config.jwtSecret, {
      expiresIn: this.config.jwtExpiresIn,
    } as any);
  }

  // 验证 JWT token
  verifyToken(token: string): JwtPayload | null {
    try {
      const decoded = jwt.verify(token, this.config.jwtSecret) as JwtPayload;
      return decoded;
    } catch (error) {
      console.error("Token 验证失败:", error);
      return null;
    }
  }

  // 从 token 中获取用户信息
  async getUserFromToken(token: string) {
    const payload = this.verifyToken(token);
    if (!payload) {
      return null;
    }

    const user = await this.userService.getUserById(payload.sub);
    return user;
  }

  // 检查 token 是否需要刷新（剩余时间小于总时间的 50%）
  shouldRefreshToken(payload: JwtPayload): boolean {
    const now = Math.floor(Date.now() / 1000);
    const totalLifetime = payload.exp - payload.iat;
    const remainingTime = payload.exp - now;

    // 如果剩余时间小于总时间的 50%，则需要刷新
    return remainingTime < totalLifetime * 0.5;
  }

  // 刷新 token（基于已验证的 payload 生成新 token）
  refreshToken(payload: JwtPayload): string {
    const newPayload: Omit<JwtPayload, "iat" | "exp"> = {
      sub: payload.sub,
      email: payload.email,
      username: payload.username,
      is_active: payload.is_active,
      is_superuser: payload.is_superuser,
      is_admin: payload.is_admin,
      permissions: payload.permissions,
    };

    return jwt.sign(newPayload, this.config.jwtSecret, {
      expiresIn: this.config.jwtExpiresIn,
    } as any);
  }

  // 获取用户权限编码（数据库驱动）
  async getUserPermissionCodes(
    userId: string,
    isAdmin?: boolean,
    isSuperuser?: boolean,
  ): Promise<string[]> {
    const client: any = this.userService.getClient();
    const roleBindings = await client.role_permission.findMany({
      where: {
        role: {
          users: {
            some: {
              id: userId,
            },
          },
        },
      },
      select: {
        permission_code: true,
      },
    });

    const userOverrides = await client.user_permission.findMany({
      where: { user_id: userId },
      select: { permission_code: true, effect: true },
    });

    const granted = new Set<string>(
      roleBindings.map(
        (item: { permission_code: string }) => item.permission_code,
      ),
    );
    for (const override of userOverrides) {
      if (override.effect === "deny") {
        granted.delete(override.permission_code);
      } else {
        granted.add(override.permission_code);
      }
    }

    if (isAdmin || isSuperuser) {
      const allDefinitions = await client.permission_definition.findMany({
        where: { is_active: true },
        select: { code: true },
      });
      allDefinitions.forEach((item: { code: string }) =>
        granted.add(item.code),
      );
    }

    return Array.from(granted);
  }

  async getAllowedRouteKeys(
    userId: string,
    isAdmin?: boolean,
    isSuperuser?: boolean,
  ): Promise<string[]> {
    const client: any = this.userService.getClient();
    const permissionCodes = await this.getUserPermissionCodes(
      userId,
      isAdmin,
      isSuperuser,
    );
    if (permissionCodes.length === 0) return [];
    const definitions = await client.permission_definition.findMany({
      where: {
        code: { in: permissionCodes },
        route_key: { not: null },
        is_active: true,
      },
      select: { route_key: true },
    });
    const routeKeys = new Set<string>();
    definitions.forEach((item: { route_key: string | null }) => {
      if (!item.route_key) return;
      item.route_key
        .split(",")
        .map((key) => key.trim())
        .filter(Boolean)
        .forEach((key) => routeKeys.add(key));
    });
    return Array.from(routeKeys);
  }

  // 获取 token 过期时间（秒）
  private getTokenExpiration(): number {
    // 解析 expiresIn 字符串，如 "24h" -> 86400
    const expiresIn = this.config.jwtExpiresIn;
    if (expiresIn.endsWith("h")) {
      return parseInt(expiresIn) * 3600;
    } else if (expiresIn.endsWith("d")) {
      return parseInt(expiresIn) * 86400;
    } else if (expiresIn.endsWith("m")) {
      return parseInt(expiresIn) * 60;
    }
    return parseInt(expiresIn);
  }

  // 密码加密
  async hashPassword(password: string): Promise<string> {
    return await bcrypt.hash(password, this.config.bcryptRounds);
  }

  // 密码验证
  async verifyPassword(
    password: string,
    hashedPassword: string,
  ): Promise<boolean> {
    return await bcrypt.compare(password, hashedPassword);
  }
}
