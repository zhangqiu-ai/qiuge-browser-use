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

  // 获取用户权限
  private getUserPermissions(user: any): string[] {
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
