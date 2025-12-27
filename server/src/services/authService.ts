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
      const token = this.generateToken(user);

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
  private generateToken(user: any): string {
    const payload: Omit<JwtPayload, "iat" | "exp"> = {
      sub: user.id,
      email: user.email,
      username: user.username,
      is_active: user.is_active,
      is_superuser: user.is_superuser,
      is_admin: user.is_admin,
      permissions: this.getUserPermissions(user),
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

  // 获取用户权限（公开方法，供中间件使用）
  getUserPermissions(user: any): string[] {
    const parsePermissions = (perms: any): string[] => {
      if (Array.isArray(perms)) return perms;
      if (typeof perms === "string") {
        try {
          const parsed = JSON.parse(perms);
          return Array.isArray(parsed) ? parsed : [];
        } catch {
          return [];
        }
      }
      return [];
    };

    const userPermissions = parsePermissions(user.permissions);
    const rolePermissions = user.role
      ? parsePermissions(user.role.permissions)
      : [];

    // 合并用户权限和角色权限
    const allPermissions = new Set([...userPermissions, ...rolePermissions]);
    return Array.from(allPermissions);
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
