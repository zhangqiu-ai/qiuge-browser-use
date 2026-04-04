// 角色和权限类型定义（数据库驱动，不在此处硬编码权限字典）
export type RoleType = "superadmin" | "admin" | "user" | "guest";

export type PermissionEffect = "allow" | "deny";
export type PermissionScope = "own" | "team" | "all" | null;

export interface PermissionDefinition {
  code: string;
  name: string;
  description?: string;
  resource: string;
  action: string;
  scope?: PermissionScope;
  route_key?: string | null;
  is_active: boolean;
}

export interface ModuleDefinition {
  key: string;
  name: string;
  description?: string;
  route_keys: string[];
  permission_codes: string[];
  default_enabled: boolean;
  is_active: boolean;
}

// 角色基础接口
export interface RoleBase {
  name: string;
  description?: string;
  permissions: string[];
}

// 角色创建接口
export interface RoleCreate extends RoleBase {
  // 验证权限列表是否有效
  validatePermissions(): boolean;
}

// 角色更新接口
export interface RoleUpdate {
  name?: string;
  description?: string;
  permissions?: string[];
}

// 角色数据库模型
export interface Role extends RoleBase {
  id: string;
  created_at: string;
  updated_at: string;
  user_count?: number; // 用户数量字段
}

// 角色读取接口
export interface RoleRead extends RoleBase {
  id: string;
  created_at: string;
  updated_at: string;
  user_count?: number;
}

// 角色列表响应
export interface RolesResponse {
  data: RoleRead[];
  count: number;
}

// 角色权限相关方法
export interface RolePermissions {
  has_permission(permission: string): boolean;
  has_any_permission(permissions: string[]): boolean;
  has_all_permissions(permissions: string[]): boolean;
  add_permission(permission: string): void;
  remove_permission(permission: string): void;
  set_permissions(permissions: string[]): void;
}

// 角色服务接口
export interface RoleServiceInterface {
  createRole(roleData: RoleCreate): Promise<RoleRead>;
  getRoleById(id: string): Promise<Role | null>;
  getRoleByName(name: string): Promise<Role | null>;
  getAllRoles(limit?: number, offset?: number): Promise<RolesResponse>;
  updateRole(id: string, roleData: RoleUpdate): Promise<RoleRead | null>;
  deleteRole(id: string): Promise<boolean>;
  createDefaultRoles(): Promise<void>;
  syncDefaultRoles(strict?: boolean): Promise<void>;
  propagatePermissionsToUsers(roleId: string): Promise<void>;
}
