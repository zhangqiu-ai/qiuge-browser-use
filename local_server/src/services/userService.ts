// 基于 Prisma 的用户服务模块

import { User, Role } from "@prisma/client";
import {
  UserCreate,
  UserUpdate,
  UserPublic,
  UserPublicBasic,
  UsersResponse,
  UsersBasicResponse,
} from "../models/user";
import bcrypt from "bcrypt";

export class UserService {
  private prisma: any;

  constructor(prisma: any) {
    this.prisma = prisma;
  }

  // 获取 Prisma 客户端（用于创建其他服务实例）
  getClient(): any {
    return this.prisma;
  }

  // 创建用户
  async createUser(userData: UserCreate): Promise<UserPublic> {
    const hashedPassword = await bcrypt.hash(userData.password, 10);

    const user = await this.prisma.user.create({
      data: {
        email: userData.email,
        is_active: userData.is_active ?? true,
        is_superuser: userData.is_superuser ?? false,
        is_admin: userData.is_admin ?? false,
        username: userData.username,
        nickname: userData.nickname,
        wxid: userData.wxid,
        avatar: userData.avatar,
        employee_id: userData.employee_id,
        hashed_password: hashedPassword,
        role_id: userData.role_id,
        permissions: userData.permissions || [],
      },
      include: {
        role: true,
      },
    });

    return this.getUserPublic(user);
  }

  // 根据ID获取用户
  async getUserById(id: string): Promise<User | null> {
    return await this.prisma.user.findUnique({
      where: { id },
      include: {
        role: true,
      },
    });
  }

  // 根据邮箱获取用户
  async getUserByEmail(email: string): Promise<User | null> {
    return await this.prisma.user.findUnique({
      where: { email },
      include: {
        role: true,
      },
    });
  }

  // 根据用户名获取用户
  async getUserByUsername(username: string): Promise<User | null> {
    return await this.prisma.user.findFirst({
      where: { username },
      include: {
        role: true,
      },
    });
  }

  // 检查邮箱是否可用（可排除指定用户）
  async isEmailAvailable(
    email: string,
    excludeUserId?: string,
  ): Promise<boolean> {
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (!user) return true;
    // 如果找到的用户就是被排除的用户，则邮箱可用
    return excludeUserId ? user.id === excludeUserId : false;
  }

  // 检查用户名是否可用（可排除指定用户）
  async isUsernameAvailable(
    username: string,
    excludeUserId?: string,
  ): Promise<boolean> {
    const user = await this.prisma.user.findFirst({
      where: { username },
      select: { id: true },
    });
    if (!user) return true;
    // 如果找到的用户就是被排除的用户，则用户名可用
    return excludeUserId ? user.id === excludeUserId : false;
  }

  // 获取所有用户
  async getAllUsers(
    limit: number = 100,
    offset: number = 0,
  ): Promise<UsersResponse> {
    const [users, count] = await Promise.all([
      this.prisma.user.findMany({
        take: limit,
        skip: offset,
        orderBy: { created_at: "desc" },
        include: {
          role: true,
          _count: {
            select: { positions: true },
          },
        },
      }),
      this.prisma.user.count(),
    ]);

    const userPublics: UserPublic[] = users.map((user: any) => ({
      id: user.id,
      email: user.email,
      is_active: user.is_active,
      is_superuser: user.is_superuser,
      is_admin: user.is_admin,
      username: user.username || undefined,
      wxid: user.wxid || undefined,
      has_avatar: Boolean(user.avatar),
      nickname: user.nickname || undefined,
      employee_id: user.employee_id || undefined,
      role_id: user.role_id || undefined,
      permissions: this.combinePermissions(
        user.permissions || [],
        user.role ? user.role.permissions || [] : [],
      ),
    }));

    return {
      data: userPublics,
      count,
    };
  }

  // 获取用户基本信息（用于列表显示）
  async getUsersBasic(
    limit: number = 100,
    offset: number = 0,
  ): Promise<UsersBasicResponse> {
    const [users, count] = await Promise.all([
      this.prisma.user.findMany({
        take: limit,
        skip: offset,
        orderBy: { created_at: "desc" },
        select: {
          id: true,
          username: true,
          nickname: true,
          avatar: true,
          employee_id: true,
        },
      }),
      this.prisma.user.count(),
    ]);

    const userBasics: UserPublicBasic[] = users.map((user: any) => ({
      id: user.id,
      username: user.username || undefined,
      nickname: user.nickname || undefined,
      has_avatar: Boolean(user.avatar),
      employee_id: user.employee_id || undefined,
    }));

    return {
      data: userBasics,
      count,
    };
  }

  // 更新用户
  async updateUser(
    id: string,
    userData: UserUpdate,
  ): Promise<UserPublic | null> {
    const updateData: any = {};

    if (userData.email !== undefined) updateData.email = userData.email;
    if (userData.is_active !== undefined)
      updateData.is_active = userData.is_active;
    if (userData.is_superuser !== undefined)
      updateData.is_superuser = userData.is_superuser;
    if (userData.is_admin !== undefined)
      updateData.is_admin = userData.is_admin;
    if (userData.username !== undefined)
      updateData.username = userData.username;
    if (userData.nickname !== undefined)
      updateData.nickname = userData.nickname;
    if (userData.wxid !== undefined) updateData.wxid = userData.wxid;
    if (userData.avatar !== undefined) updateData.avatar = userData.avatar;
    if (userData.employee_id !== undefined)
      updateData.employee_id = userData.employee_id;
    if (userData.password) {
      updateData.hashed_password = await bcrypt.hash(userData.password, 10);
    }
    if (userData.permissions !== undefined) {
      updateData.permissions = userData.permissions;
    }

    const user = await this.prisma.user.update({
      where: { id },
      data: updateData,
      include: {
        role: true,
      },
    });

    return this.getUserPublic(user);
  }

  // 删除用户
  async deleteUser(id: string): Promise<boolean> {
    try {
      await this.prisma.user.delete({
        where: { id },
      });
      return true;
    } catch (error) {
      return false;
    }
  }

  async getUserByLoginIdentifier(identifier: string): Promise<User | null> {
    const normalizedIdentifier = identifier.trim();
    if (!normalizedIdentifier) return null;

    const userByEmail = await this.getUserByEmail(normalizedIdentifier);
    if (userByEmail) return userByEmail;

    return this.getUserByUsername(normalizedIdentifier);
  }

  // 验证用户密码
  async verifyPassword(
    identifier: string,
    password: string,
  ): Promise<User | null> {
    const user = await this.getUserByLoginIdentifier(identifier);
    if (!user) return null;

    const isValid = await bcrypt.compare(password, user.hashed_password);
    return isValid ? user : null;
  }

  // 认证用户（用于登录）
  async authenticate(
    identifier: string,
    password: string,
  ): Promise<User | null> {
    const user = await this.verifyPassword(identifier, password);
    if (!user || !user.is_active) return null;
    return user;
  }

  // 更新用户密码
  async updatePassword(
    id: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<boolean> {
    const user = await this.getUserById(id);
    if (!user) return false;

    const isValidCurrent = await bcrypt.compare(
      currentPassword,
      user.hashed_password,
    );
    if (!isValidCurrent) return false;

    const hashedNewPassword = await bcrypt.hash(newPassword, 10);
    await this.prisma.user.update({
      where: { id },
      data: { hashed_password: hashedNewPassword },
    });

    return true;
  }

  // 获取用户角色
  async getUserRole(userId: string): Promise<Role | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { role: true },
    });

    return user?.role || null;
  }

  // 获取用户职务
  async getUserPositions(userId: string) {
    return await this.prisma.position.findMany({
      where: { user_id: userId },
      orderBy: [{ is_primary: "desc" }, { start_date: "desc" }],
    });
  }

  async getUserPermissionSnapshot(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role_id: true, role: { select: { name: true } } },
    });
    if (!user) {
      return null;
    }

    const rolePermissions = user.role_id
      ? await this.prisma.role_permission.findMany({
          where: { role_id: user.role_id },
          select: { permission_code: true },
        })
      : [];

    const overrides = await this.prisma.user_permission.findMany({
      where: { user_id: userId },
      select: { permission_code: true, effect: true },
      orderBy: { created_at: "asc" },
    });

    const rolePermissionCodes = rolePermissions.map(
      (item: { permission_code: string }) => item.permission_code,
    );
    const granted = new Set(rolePermissionCodes);
    overrides.forEach((item: { permission_code: string; effect: string }) => {
      if (item.effect === "deny") {
        granted.delete(item.permission_code);
      } else {
        granted.add(item.permission_code);
      }
    });

    return {
      user_id: user.id,
      role_id: user.role_id,
      role_name: user.role?.name || null,
      role_permissions: rolePermissionCodes,
      overrides: overrides.map(
        (item: { permission_code: string; effect: string }) => ({
          permission_code: item.permission_code,
          effect: item.effect as "allow" | "deny",
        }),
      ),
      effective_permissions: Array.from(granted),
    };
  }

  async setUserPermissionOverrides(
    userId: string,
    overrides: Array<{ permission_code: string; effect: "allow" | "deny" }>,
  ): Promise<void> {
    await this.prisma.user_permission.deleteMany({
      where: { user_id: userId },
    });

    if (overrides.length === 0) {
      return;
    }

    await this.prisma.user_permission.createMany({
      data: overrides.map((item) => ({
        user_id: userId,
        permission_code: item.permission_code,
        effect: item.effect,
      })),
    });
  }

  // 获取公开用户列表（无需认证）
  async getPublicUsers(
    limit: number = 100,
    offset: number = 0,
  ): Promise<UsersResponse> {
    const [users, count] = await Promise.all([
      this.prisma.user.findMany({
        take: limit,
        skip: offset,
        orderBy: { created_at: "desc" },
        where: { is_active: true },
        select: {
          id: true,
          username: true,
          nickname: true,
          avatar: true,
          employee_id: true,
          is_active: true,
          is_superuser: true,
          is_admin: true,
          role: true,
          permissions: true,
        },
      }),
      this.prisma.user.count({ where: { is_active: true } }),
    ]);

    const userPublics: UserPublic[] = users.map((user: any) => ({
      id: user.id,
      email: "", // 公开接口不返回邮箱
      is_active: user.is_active,
      is_superuser: user.is_superuser,
      is_admin: user.is_admin,
      username: user.username || undefined,
      wxid: undefined, // 公开接口不返回微信ID
      has_avatar: Boolean(user.avatar),
      nickname: user.nickname || undefined,
      employee_id: user.employee_id || undefined,
      role_id: user.role?.id || undefined,
      permissions: this.combinePermissions(
        user.permissions || [],
        user.role ? user.role.permissions || [] : [],
      ),
    }));

    return {
      data: userPublics,
      count,
    };
  }

  // 获取公开用户信息（无需认证）
  async getPublicUser(id: string): Promise<UserPublic | null> {
    const user = await this.prisma.user.findUnique({
      where: { id, is_active: true },
      include: { role: true },
    });

    if (!user) return null;

    return {
      id: user.id,
      email: "", // 公开接口不返回邮箱
      is_active: user.is_active,
      is_superuser: user.is_superuser,
      is_admin: user.is_admin,
      username: user.username || undefined,
      wxid: undefined, // 公开接口不返回微信ID
      has_avatar: Boolean(user.avatar),
      nickname: user.nickname || undefined,
      employee_id: user.employee_id || undefined,
      role_id: user.role?.id || undefined,
      permissions: this.combinePermissions(
        user.permissions || [],
        user.role ? user.role.permissions || [] : [],
      ),
    };
  }

  // 获取用户头像
  async getUserAvatar(id: string): Promise<{ avatar: string } | null> {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { avatar: true },
    });

    if (!user || !user.avatar) return null;

    return { avatar: user.avatar };
  }

  // 私有方法：将 User 转换为 UserPublic
  private getUserPublic(user: any): UserPublic {
    return {
      id: user.id,
      email: user.email,
      is_active: user.is_active,
      is_superuser: user.is_superuser,
      is_admin: user.is_admin,
      username: user.username || undefined,
      wxid: user.wxid || undefined,
      has_avatar: Boolean(user.avatar),
      nickname: user.nickname || undefined,
      employee_id: user.employee_id || undefined,
      role_id: user.role_id || undefined,
      permissions: this.combinePermissions(
        user.permissions || [],
        user.role ? user.role.permissions || [] : [],
      ),
    };
  }

  // 私有方法：合并用户权限和角色权限
  private combinePermissions(
    userPermissions: string[] | string | any,
    rolePermissions: string[] | string | any,
  ): string[] {
    const parsePermissions = (perms: any): string[] => {
      if (Array.isArray(perms)) {
        return perms;
      }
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

    const uPerms = parsePermissions(userPermissions);
    const rPerms = parsePermissions(rolePermissions);

    const allPermissions = new Set([...uPerms, ...rPerms]);
    return Array.from(allPermissions);
  }
}
