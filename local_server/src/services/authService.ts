// 认证服务模块

import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import { UserService } from "./userService";
import { LicenseService } from "./licenseService";
import {
  LoginRequest,
  TokenResponse,
  JwtPayload,
  AuthConfig,
} from "../models/auth";
import type { InvitationActivationRead } from "../models/license";
import {
  buildEntitlementSnapshot,
  DEFAULT_ENTITLEMENT_TIER_KEY,
  type EntitlementSnapshot,
  type ModuleKey,
} from "../../../shared/auth/entitlements";
import { MODULE_CATALOG } from "../config/moduleCatalog";

export class AuthService {
  private userService: UserService;
  private licenseService: LicenseService;
  private config: AuthConfig;

  constructor(userService: UserService, config: AuthConfig) {
    this.userService = userService;
    this.licenseService = new LicenseService(userService.getClient());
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
    const user = await this.userService.verifyPassword(
      loginData.username,
      loginData.password,
    );

    if (!user) {
      return null;
    }

    if (!user.is_active) {
      throw new Error("用户账户已被禁用");
    }
    const memberStatus = await this.getLanWorkspaceMemberStatus(user.id);
    if (memberStatus === "disabled") {
      throw new Error("工作台成员已停用");
    }

    if (loginData.invitation_code?.trim()) {
      await this.activateInvitationCode(loginData.invitation_code, {
        userId: user.id,
        email: user.email,
      });
    }

    // 生成 JWT token
    const token = await this.generateToken(user);

    return {
      access_token: token,
      token_type: "bearer",
      expires_in: this.getTokenExpiration(),
      user_id: user.id,
    };
  }

  async issueTokenForUser(user: any): Promise<TokenResponse> {
    const token = await this.generateToken(user);

    return {
      access_token: token,
      token_type: "bearer",
      expires_in: this.getTokenExpiration(),
      user_id: user.id,
    };
  }

  async getLanWorkspaceMemberStatus(userId: string): Promise<string | null> {
    const client: any = this.userService.getClient();
    const member = await client.lan_workspace_member.findFirst({
      where: { user_id: userId },
      select: { status: true },
    });
    return member?.status || null;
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

  private parseJsonObject(value: unknown): Record<string, any> {
    if (typeof value !== "string" || !value.trim()) return {};
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? parsed
        : {};
    } catch {
      return {};
    }
  }

  private getPermissionCodesForModuleKeys(moduleKeys: ModuleKey[]): string[] {
    const moduleKeySet = new Set<string>(moduleKeys);
    const permissionCodes = new Set<string>();
    MODULE_CATALOG.forEach((module) => {
      if (!moduleKeySet.has(module.key)) return;
      module.permissionCodes.forEach((code) => permissionCodes.add(code));
    });
    return Array.from(permissionCodes);
  }

  async getUserEntitlementSnapshot(
    userId: string,
  ): Promise<EntitlementSnapshot | null> {
    const client: any = this.userService.getClient();
    const user = await client.user.findUnique({
      where: { id: userId },
      select: { identity_source: true },
    });
    if (user?.identity_source !== "cloud") return null;

    const membershipCache = await client.workspace_membership_cache.findUnique({
      where: { user_id: userId },
      select: { offline_payload: true },
    });
    const payload = this.parseJsonObject(membershipCache?.offline_payload);
    const entitlement =
      payload.entitlement &&
      typeof payload.entitlement === "object" &&
      !Array.isArray(payload.entitlement)
        ? payload.entitlement
        : null;

    return buildEntitlementSnapshot({
      tierKey: entitlement?.tierKey || DEFAULT_ENTITLEMENT_TIER_KEY,
      moduleAllowKeys: entitlement?.moduleAllowKeys,
      moduleDenyKeys: entitlement?.moduleDenyKeys,
    });
  }

  async getUserPackageInfo(
    userId: string,
  ): Promise<{ package_key: string | null; package_name: string | null }> {
    const entitlement = await this.getUserEntitlementSnapshot(userId);
    if (entitlement) {
      return {
        package_key: entitlement.tierKey,
        package_name: entitlement.tierName,
      };
    }

    const currentActivation = await this.getCurrentActivation();
    return {
      package_key: currentActivation?.package_key || null,
      package_name: currentActivation?.package_name || null,
    };
  }

  // 获取用户权限编码（数据库驱动）
  async getUserPermissionCodes(
    userId: string,
    isAdmin?: boolean,
    isSuperuser?: boolean,
  ): Promise<string[]> {
    const entitlement = await this.getUserEntitlementSnapshot(userId);
    if (entitlement) {
      return this.getPermissionCodesForModuleKeys(
        entitlement.effectiveModuleKeys as ModuleKey[],
      );
    }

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

    const licensedPermissionCodes =
      await this.licenseService.getLicensedPermissionCodes();
    if (licensedPermissionCodes.length === 0) return [];

    if (isAdmin || isSuperuser) {
      return Array.from(new Set(licensedPermissionCodes));
    }

    const licensedSet = new Set(licensedPermissionCodes);
    return Array.from(granted).filter((code) => licensedSet.has(code));
  }

  async getAllowedRouteKeys(
    userId: string,
    isAdmin?: boolean,
    isSuperuser?: boolean,
  ): Promise<string[]> {
    const entitlement = await this.getUserEntitlementSnapshot(userId);
    if (entitlement) {
      return entitlement.allowedRouteKeys;
    }

    const client: any = this.userService.getClient();
    const permissionCodes = await this.getUserPermissionCodes(
      userId,
      isAdmin,
      isSuperuser,
    );
    if (permissionCodes.length === 0) return [];
    const enabledRouteKeys = new Set(
      await this.licenseService.getEnabledRouteKeys(),
    );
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
        .filter((key) => enabledRouteKeys.has(key))
        .forEach((key) => routeKeys.add(key));
    });
    return Array.from(routeKeys);
  }

  async isModuleEnabled(moduleKey: string): Promise<boolean> {
    return this.licenseService.isModuleEnabled(moduleKey);
  }

  async getEnabledModuleKeys(): Promise<string[]> {
    return this.licenseService.getEnabledModuleKeys();
  }

  async getEnabledRouteKeys(): Promise<string[]> {
    return this.licenseService.getEnabledRouteKeys();
  }

  async activateInvitationCode(
    code: string,
    operator?: { userId?: string | null; email?: string | null },
  ): Promise<InvitationActivationRead> {
    return this.licenseService.activateInvitationCode(
      { invitation_code: code },
      operator,
    );
  }

  async getCurrentActivation(): Promise<InvitationActivationRead | null> {
    return this.licenseService.getCurrentActivation();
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
