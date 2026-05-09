import { Role } from "@prisma/client";
import {
  RoleCreate,
  RoleUpdate,
  RoleRead,
  RolesResponse,
  RoleType,
  PermissionDefinition,
} from "../models/role";
import {
  DEFAULT_ROLE_PERMISSION_CODES,
  PERMISSION_CATALOG,
} from "../config/permissionCatalog";

const LEGACY_USER_PERMISSION_CODES = new Set([
  "dashboard:view",
  "recurring_task:read",
]);

export class RoleService {
  private prisma: any;

  constructor(prisma: any) {
    this.prisma = prisma;
  }

  private readonly defaultRoleTypes: RoleType[] = [
    "superadmin",
    "admin",
    "user",
    "guest",
  ];

  private async ensurePermissionDefinitions(): Promise<void> {
    for (const item of PERMISSION_CATALOG) {
      await this.prisma.permission_definition.upsert({
        where: { code: item.code },
        update: {
          name: item.name,
          description: item.description || null,
          resource: item.resource,
          action: item.action,
          scope: item.scope || null,
          route_key: item.route_key || null,
          is_active: item.is_active ?? true,
        },
        create: {
          code: item.code,
          name: item.name,
          description: item.description || null,
          resource: item.resource,
          action: item.action,
          scope: item.scope || null,
          route_key: item.route_key || null,
          is_active: item.is_active ?? true,
        },
      });
    }
  }

  private shouldRepairLegacyUserRole(permissionCodes: string[]): boolean {
    if (permissionCodes.length === 0) {
      return false;
    }

    return permissionCodes.every((code) =>
      LEGACY_USER_PERMISSION_CODES.has(code),
    );
  }

  async bootstrapAuthorizationModel(): Promise<void> {
    await this.ensurePermissionDefinitions();
    for (const roleType of this.defaultRoleTypes) {
      let role = await this.getRoleByName(roleType);
      if (!role) {
        role = await this.prisma.role.create({
          data: {
            name: roleType,
            description: `${roleType} role`,
            permissions: "[]",
          },
        });
      }
      if (!role) continue;
      const roleId = role.id;
      const existingCodes = await this.getRolePermissionCodes(roleId);
      if (existingCodes.length === 0) {
        await this.syncRolePermissions(
          roleId,
          DEFAULT_ROLE_PERMISSION_CODES[roleType],
        );
        continue;
      }

      if (
        roleType === "user" &&
        this.shouldRepairLegacyUserRole(existingCodes)
      ) {
        await this.syncRolePermissions(
          roleId,
          DEFAULT_ROLE_PERMISSION_CODES.user,
        );
      }
    }
  }

  private async getRolePermissionCodes(roleId: string): Promise<string[]> {
    const rows = await this.prisma.role_permission.findMany({
      where: { role_id: roleId },
      select: { permission_code: true },
    });
    return rows.map(
      (item: { permission_code: string }) => item.permission_code,
    );
  }

  private async syncRolePermissions(
    roleId: string,
    permissionCodes: string[],
  ): Promise<void> {
    await this.prisma.role_permission.deleteMany({
      where: { role_id: roleId },
    });
    if (permissionCodes.length > 0) {
      await this.prisma.role_permission.createMany({
        data: permissionCodes.map((permissionCode) => ({
          role_id: roleId,
          permission_code: permissionCode,
        })),
      });
    }
  }

  // 创建角色
  async createRole(roleData: RoleCreate): Promise<RoleRead> {
    await this.ensurePermissionDefinitions();
    const role = await this.prisma.role.create({
      data: {
        name: roleData.name,
        description: roleData.description,
        permissions: "[]",
      },
    });
    await this.syncRolePermissions(role.id, roleData.permissions || []);
    const roleRead = await this.getRoleReadById(role.id);
    return roleRead || this.getRoleRead(role);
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

  async getRoleReadById(id: string): Promise<RoleRead | null> {
    const role = await this.prisma.role.findUnique({
      where: { id },
      include: {
        _count: {
          select: { users: true },
        },
      },
    });
    if (!role) return null;
    const permissionCodes = await this.getRolePermissionCodes(role.id);
    return {
      id: role.id,
      name: role.name,
      description: role.description || undefined,
      permissions: permissionCodes,
      created_at: role.created_at.toISOString(),
      updated_at: role.updated_at.toISOString(),
      user_count: role._count.users,
    };
  }

  async getRoleReadByName(name: string): Promise<RoleRead | null> {
    const role = await this.prisma.role.findUnique({
      where: { name },
      include: {
        _count: {
          select: { users: true },
        },
      },
    });
    if (!role) return null;
    const permissionCodes = await this.getRolePermissionCodes(role.id);
    return {
      id: role.id,
      name: role.name,
      description: role.description || undefined,
      permissions: permissionCodes,
      created_at: role.created_at.toISOString(),
      updated_at: role.updated_at.toISOString(),
      user_count: role._count.users,
    };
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

    const roleReads: RoleRead[] = await Promise.all(
      roles.map(async (role: any) => ({
        id: role.id,
        name: role.name,
        description: role.description || undefined,
        permissions: await this.getRolePermissionCodes(role.id),
        created_at: role.created_at.toISOString(),
        updated_at: role.updated_at.toISOString(),
        user_count: role._count.users,
      })),
    );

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
    const role = await this.prisma.role.update({
      where: { id },
      data: updateData,
      include: {
        _count: {
          select: { users: true },
        },
      },
    });

    if (roleData.permissions !== undefined) {
      await this.syncRolePermissions(id, roleData.permissions);
    }
    const roleRead = await this.getRoleReadById(role.id);
    return roleRead || this.getRoleRead(role);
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
    await this.ensurePermissionDefinitions();
    for (const roleType of this.defaultRoleTypes) {
      const existingRole = await this.getRoleByName(roleType);
      if (!existingRole) {
        const permissions = DEFAULT_ROLE_PERMISSION_CODES[roleType as RoleType];
        const roleData: RoleCreate = {
          name: roleType,
          description: `${roleType} role`,
          permissions,
          validatePermissions: () => true,
        };
        await this.createRole(roleData);
      }
    }
  }

  // 同步默认角色权限
  async syncDefaultRoles(strict: boolean = true): Promise<void> {
    await this.ensurePermissionDefinitions();
    for (const roleType of this.defaultRoleTypes) {
      const role = await this.getRoleByName(roleType);

      if (!role) {
        // 若缺失，先创建
        const permissions = DEFAULT_ROLE_PERMISSION_CODES[roleType as RoleType];
        const roleData: RoleCreate = {
          name: roleType,
          description: `${roleType} role`,
          permissions,
          validatePermissions: () => true,
        };
        await this.createRole(roleData);
        continue;
      }

      const defaultPermissions =
        DEFAULT_ROLE_PERMISSION_CODES[roleType as RoleType];
      const existing = new Set(await this.getRolePermissionCodes(role.id));

      if (strict) {
        // 严格模式：以默认权限为准
        await this.updateRole(role.id, { permissions: defaultPermissions });
      } else {
        // 非严格模式：只追加新增权限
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
  async propagatePermissionsToUsers(_unusedRoleId: string): Promise<void> {
    // New model computes permissions dynamically from role/user bindings.
    void _unusedRoleId;
    return;
  }

  // 验证权限列表
  async validatePermissions(permissions: unknown): Promise<boolean> {
    if (!Array.isArray(permissions)) {
      return false;
    }
    if (permissions.length === 0) return true;
    if (permissions.some((item) => typeof item !== "string")) {
      return false;
    }
    const permissionCodes = permissions as string[];
    const rows = await this.prisma.permission_definition.findMany({
      where: {
        code: { in: permissionCodes },
        is_active: true,
      },
      select: { code: true },
    });
    return rows.length === new Set(permissionCodes).size;
  }

  // 获取有效权限列表
  async getValidPermissions(): Promise<string[]> {
    await this.ensurePermissionDefinitions();
    const definitions = await this.prisma.permission_definition.findMany({
      where: { is_active: true },
      select: { code: true },
      orderBy: [{ resource: "asc" }, { action: "asc" }],
    });
    return definitions.map((item: { code: string }) => item.code);
  }

  async getPermissionDefinitions(): Promise<PermissionDefinition[]> {
    await this.ensurePermissionDefinitions();
    const rows = await this.prisma.permission_definition.findMany({
      where: { is_active: true },
      orderBy: [{ resource: "asc" }, { action: "asc" }, { scope: "asc" }],
    });
    return rows.map((row: any) => ({
      code: row.code,
      name: row.name,
      description: row.description || undefined,
      resource: row.resource,
      action: row.action,
      scope: row.scope,
      route_key: row.route_key,
      is_active: row.is_active,
    }));
  }

  // 检查角色是否有特定权限
  async hasPermission(role: Role, permission: string): Promise<boolean> {
    const rolePermissions = await this.getRolePermissionCodes(role.id);
    return rolePermissions.includes(permission);
  }

  // 检查角色是否有任意一个权限
  async hasAnyPermission(role: Role, permissions: string[]): Promise<boolean> {
    const rolePermissions = new Set(await this.getRolePermissionCodes(role.id));
    return permissions.some((perm) => rolePermissions.has(perm));
  }

  // 检查角色是否有所有权限
  async hasAllPermissions(role: Role, permissions: string[]): Promise<boolean> {
    const rolePermissions = new Set(await this.getRolePermissionCodes(role.id));
    return permissions.every((perm) => rolePermissions.has(perm));
  }

  // 添加权限到角色
  async addPermission(roleId: string, permission: string): Promise<boolean> {
    const role = await this.getRoleById(roleId);
    if (!role) return false;

    await this.prisma.role_permission.upsert({
      where: {
        role_id_permission_code: {
          role_id: roleId,
          permission_code: permission,
        },
      },
      create: { role_id: roleId, permission_code: permission },
      update: {},
    });

    return true;
  }

  // 从角色移除权限
  async removePermission(roleId: string, permission: string): Promise<boolean> {
    const role = await this.getRoleById(roleId);
    if (!role) return false;

    await this.prisma.role_permission.deleteMany({
      where: { role_id: roleId, permission_code: permission },
    });
    return true;
  }

  // 设置角色权限
  async setPermissions(
    roleId: string,
    permissions: string[],
  ): Promise<boolean> {
    const role = await this.getRoleById(roleId);
    if (!role) return false;

    await this.syncRolePermissions(roleId, permissions);
    return true;
  }

  // 私有方法：将 Role 转换为 RoleRead
  private getRoleRead(role: Role & { _count?: { users: number } }): RoleRead {
    return {
      id: role.id,
      name: role.name,
      description: role.description || undefined,
      permissions: [],
      created_at: role.created_at.toISOString(),
      updated_at: role.updated_at.toISOString(),
      user_count: role._count?.users || 0,
    };
  }
}
