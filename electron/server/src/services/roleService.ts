// 角色服务模块

import { DatabaseConnection } from "../database/connection";
import {
  Role,
  RoleCreate,
  RoleUpdate,
  RoleRead,
  RolesResponse,
  RoleType,
  Permission,
  DEFAULT_ROLE_PERMISSIONS,
} from "../models/role";

export class RoleService {
  private db: DatabaseConnection;

  constructor(db: DatabaseConnection) {
    this.db = db;
  }

  // 创建角色
  async createRole(roleData: RoleCreate): Promise<RoleRead> {
    const id = this.generateUUID();
    const now = new Date().toISOString();

    const role: Role = {
      id,
      name: roleData.name,
      description: roleData.description,
      permissions: roleData.permissions || [],
      created_at: now,
      updated_at: now,
    };

    await this.db.run(
      `
      INSERT INTO roles (id, name, description, permissions, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `,
      [
        role.id,
        role.name,
        role.description,
        JSON.stringify(role.permissions),
        role.created_at,
        role.updated_at,
      ],
    );

    return this.getRoleRead(role);
  }

  // 根据ID获取角色
  async getRoleById(id: string): Promise<Role | null> {
    const role = await this.db.get("SELECT * FROM roles WHERE id = ?", [id]);
    if (!role) return null;

    return {
      ...role,
      permissions: JSON.parse(role.permissions || "[]"),
    };
  }

  // 根据名称获取角色
  async getRoleByName(name: string): Promise<Role | null> {
    const role = await this.db.get("SELECT * FROM roles WHERE name = ?", [
      name,
    ]);
    if (!role) return null;

    return {
      ...role,
      permissions: JSON.parse(role.permissions || "[]"),
    };
  }

  // 获取所有角色
  async getAllRoles(
    limit: number = 100,
    offset: number = 0,
  ): Promise<RolesResponse> {
    const roles = await this.db.all(
      `
      SELECT r.*, COUNT(u.id) as user_count
      FROM roles r
      LEFT JOIN users u ON u.role_id = r.id
      GROUP BY r.id
      ORDER BY r.created_at DESC
      LIMIT ? OFFSET ?
    `,
      [limit, offset],
    );

    const countResult = await this.db.get(
      "SELECT COUNT(*) as count FROM roles",
    );
    const count = countResult.count;

    const roleReads: RoleRead[] = roles.map((role) => ({
      id: role.id,
      name: role.name,
      description: role.description,
      permissions: JSON.parse(role.permissions || "[]"),
      created_at: role.created_at,
      updated_at: role.updated_at,
      user_count: role.user_count || 0,
    }));

    return {
      data: roleReads,
      count,
    };
  }

  // 更新角色
  async updateRole(id: string, roleData: RoleUpdate): Promise<RoleRead | null> {
    const existingRole = await this.getRoleById(id);
    if (!existingRole) return null;

    const updateFields: string[] = [];
    const updateValues: any[] = [];

    if (roleData.name !== undefined) {
      updateFields.push("name = ?");
      updateValues.push(roleData.name);
    }
    if (roleData.description !== undefined) {
      updateFields.push("description = ?");
      updateValues.push(roleData.description);
    }
    if (roleData.permissions !== undefined) {
      updateFields.push("permissions = ?");
      updateValues.push(JSON.stringify(roleData.permissions));
    }

    updateFields.push("updated_at = ?");
    updateValues.push(new Date().toISOString());
    updateValues.push(id);

    await this.db.run(
      `
      UPDATE roles 
      SET ${updateFields.join(", ")}
      WHERE id = ?
    `,
      updateValues,
    );

    const updatedRole = await this.getRoleById(id);
    return updatedRole ? this.getRoleRead(updatedRole) : null;
  }

  // 删除角色
  async deleteRole(id: string): Promise<boolean> {
    // 检查是否有用户使用此角色
    const userCount = await this.db.get(
      "SELECT COUNT(*) as count FROM users WHERE role_id = ?",
      [id],
    );

    if (userCount.count > 0) {
      throw new Error("无法删除角色：仍有用户使用此角色");
    }

    const result = await this.db.run("DELETE FROM roles WHERE id = ?", [id]);
    return result.changes > 0;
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
        const existing = new Set(role.permissions || []);
        const newPermissions = [...existing];

        for (const perm of defaultPermissions) {
          if (!existing.has(perm)) {
            newPermissions.push(perm);
          }
        }

        await this.updateRole(role.id, { permissions: newPermissions });
      }
    }
  }

  // 将角色权限同步到用户
  async propagatePermissionsToUsers(roleId: string): Promise<void> {
    const role = await this.getRoleById(roleId);
    if (!role) return;

    const users = await this.db.all("SELECT id FROM users WHERE role_id = ?", [
      roleId,
    ]);
    const rolePermissions = role.permissions || [];

    for (const user of users) {
      await this.db.run(
        `
        UPDATE users 
        SET permissions = ?, updated_at = ?
        WHERE id = ?
      `,
        [JSON.stringify(rolePermissions), new Date().toISOString(), user.id],
      );
    }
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
    return (role.permissions || []).includes(permStr);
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
    const permissions = role.permissions || [];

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
    const permissions = (role.permissions || []).filter((p) => p !== permStr);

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

  // 私有方法：生成UUID
  private generateUUID(): string {
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(
      /[xy]/g,
      function (c) {
        const r = (Math.random() * 16) | 0;
        const v = c === "x" ? r : (r & 0x3) | 0x8;
        return v.toString(16);
      },
    );
  }

  // 私有方法：将 Role 转换为 RoleRead
  private getRoleRead(role: Role): RoleRead {
    return {
      id: role.id,
      name: role.name,
      description: role.description,
      permissions: role.permissions || [],
      created_at: role.created_at,
      updated_at: role.updated_at,
      user_count: role.user_count || 0,
    };
  }
}
