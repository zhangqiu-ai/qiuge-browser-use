// 基于 Prisma 的角色服务模块

import { PrismaClient, Role } from "@prisma/client";
import {
  RoleCreate,
  RoleUpdate,
  RoleRead,
  RolesResponse,
  RoleType,
  Permission,
  DEFAULT_ROLE_PERMISSIONS,
} from "../models/role";

export class RoleService {
  private prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  // 创建角色
  async createRole(roleData: RoleCreate): Promise<RoleRead> {
    const role = await this.prisma.role.create({
      data: {
        name: roleData.name,
        description: roleData.description,
        permissions: JSON.stringify(roleData.permissions || []),
      },
    });

    return this.getRoleRead(role);
  }

  // 根据ID获取角色
  async getRoleById(id: string): Promise<Role | null> {
    return await this.prisma.role.findUnique({
      where: { id },
      include: {
        _count: {
          select: { users: true },
        },
      },
    });
  }

  // 根据名称获取角色
  async getRoleByName(name: string): Promise<Role | null> {
    return await this.prisma.role.findUnique({
      where: { name },
      include: {
        _count: {
          select: { users: true },
        },
      },
    });
  }

  // 获取所有角色
  async getAllRoles(
    limit: number = 100,
    offset: number = 0,
  ): Promise<RolesResponse> {
    const [roles, count] = await Promise.all([
      this.prisma.role.findMany({
        take: limit,
        skip: offset,
        orderBy: { created_at: "desc" },
        include: {
          _count: {
            select: { users: true },
          },
        },
      }),
      this.prisma.role.count(),
    ]);

    const roleReads: RoleRead[] = roles.map((role) => ({
      id: role.id,
      name: role.name,
      description: role.description || undefined,
      permissions: JSON.parse(role.permissions || "[]"),
      created_at: role.created_at.toISOString(),
      updated_at: role.updated_at.toISOString(),
      user_count: role._count.users,
    }));

    return {
      data: roleReads,
      count,
    };
  }

  // 更新角色
  async updateRole(id: string, roleData: RoleUpdate): Promise<RoleRead | null> {
    const updateData: any = {};

    if (roleData.name !== undefined) updateData.name = roleData.name;
    if (roleData.description !== undefined)
      updateData.description = roleData.description;
    if (roleData.permissions !== undefined) {
      updateData.permissions = JSON.stringify(roleData.permissions);
    }

    const role = await this.prisma.role.update({
      where: { id },
      data: updateData,
      include: {
        _count: {
          select: { users: true },
        },
      },
    });

    return this.getRoleRead(role);
  }

  // 删除角色
  async deleteRole(id: string): Promise<boolean> {
    // 检查是否有用户使用此角色
    const userCount = await this.prisma.user.count({
      where: { role_id: id },
    });

    if (userCount > 0) {
      throw new Error("无法删除角色：仍有用户使用此角色");
    }

    await this.prisma.role.delete({
      where: { id },
    });
    return true;
  }

  // 创建默认角色
  async createDefaultRoles(): Promise<void> {
    for (const roleType of Object.values(RoleType)) {
      const existingRole = await this.getRoleByName(roleType);
      if (!existingRole) {
        const permissions = DEFAULT_ROLE_PERMISSIONS[roleType as RoleType];
        const roleData: RoleCreate = {
          name: roleType,
          description: `${roleType} role`,
          permissions: permissions.map((p) => p.toString()),
          validatePermissions: () => true,
        };
        await this.createRole(roleData);
      }
    }
  }

  // 同步默认角色权限
  async syncDefaultRoles(strict: boolean = true): Promise<void> {
    for (const roleType of Object.values(RoleType)) {
      const role = await this.getRoleByName(roleType);

      if (!role) {
        // 若缺失，先创建
        const permissions = DEFAULT_ROLE_PERMISSIONS[roleType as RoleType];
        const roleData: RoleCreate = {
          name: roleType,
          description: `${roleType} role`,
          permissions: permissions.map((p) => p.toString()),
          validatePermissions: () => true,
        };
        await this.createRole(roleData);
        continue;
      }

      const defaultPermissions = DEFAULT_ROLE_PERMISSIONS[
        roleType as RoleType
      ].map((p) => p.toString());

      if (strict) {
        // 严格模式：以默认权限为准
        await this.updateRole(role.id, { permissions: defaultPermissions });
      } else {
        // 非严格模式：只追加新增权限
        const existing = new Set(JSON.parse(role.permissions || "[]"));
        const newPermissions = [...existing];

        for (const perm of defaultPermissions) {
          if (!existing.has(perm)) {
            newPermissions.push(perm);
          }
        }

        await this.updateRole(role.id, {
          permissions: newPermissions as string[],
        });
      }
    }
  }

  // 将角色权限同步到用户
  async propagatePermissionsToUsers(roleId: string): Promise<void> {
    const role = await this.getRoleById(roleId);
    if (!role) return;

    const rolePermissions = JSON.parse(role.permissions || "[]");

    await this.prisma.user.updateMany({
      where: { role_id: roleId },
      data: { permissions: JSON.stringify(rolePermissions) },
    });
  }

  // 验证权限列表
  validatePermissions(permissions: string[]): boolean {
    const validPermissions = Object.values(Permission).map((p) => p.toString());
    return permissions.every((perm) => validPermissions.includes(perm));
  }

  // 获取有效权限列表
  getValidPermissions(): string[] {
    return Object.values(Permission) as string[];
  }

  // 检查角色是否有特定权限
  hasPermission(role: Role, permission: string | Permission): boolean {
    const permStr =
      typeof permission === "string" ? permission : String(permission);
    const rolePermissions = JSON.parse(role.permissions || "[]");
    return rolePermissions.includes(permStr);
  }

  // 检查角色是否有任意一个权限
  hasAnyPermission(role: Role, permissions: (string | Permission)[]): boolean {
    return permissions.some((perm) => this.hasPermission(role, perm));
  }

  // 检查角色是否有所有权限
  hasAllPermissions(role: Role, permissions: (string | Permission)[]): boolean {
    return permissions.every((perm) => this.hasPermission(role, perm));
  }

  // 添加权限到角色
  async addPermission(
    roleId: string,
    permission: string | Permission,
  ): Promise<boolean> {
    const role = await this.getRoleById(roleId);
    if (!role) return false;

    const permStr =
      typeof permission === "string" ? permission : String(permission);
    const permissions = JSON.parse(role.permissions || "[]");

    if (!permissions.includes(permStr)) {
      permissions.push(permStr);
      await this.updateRole(roleId, { permissions });
    }

    return true;
  }

  // 从角色移除权限
  async removePermission(
    roleId: string,
    permission: string | Permission,
  ): Promise<boolean> {
    const role = await this.getRoleById(roleId);
    if (!role) return false;

    const permStr =
      typeof permission === "string" ? permission : String(permission);
    const permissions = JSON.parse(role.permissions || "[]").filter(
      (p: string) => p !== permStr,
    );

    await this.updateRole(roleId, { permissions });
    return true;
  }

  // 设置角色权限
  async setPermissions(
    roleId: string,
    permissions: (string | Permission)[],
  ): Promise<boolean> {
    const role = await this.getRoleById(roleId);
    if (!role) return false;

    const permStrings = permissions.map((p) =>
      typeof p === "string" ? p : String(p),
    );
    await this.updateRole(roleId, { permissions: permStrings });
    return true;
  }

  // 私有方法：将 Role 转换为 RoleRead
  private getRoleRead(role: Role & { _count?: { users: number } }): RoleRead {
    return {
      id: role.id,
      name: role.name,
      description: role.description || undefined,
      permissions: JSON.parse(role.permissions || "[]"),
      created_at: role.created_at.toISOString(),
      updated_at: role.updated_at.toISOString(),
      user_count: role._count?.users || 0,
    };
  }
}
