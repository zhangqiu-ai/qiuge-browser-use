// 用户相关类型定义和接口

export interface UserBase {
  email: string;
  is_active: boolean;
  is_superuser: boolean;
  is_admin: boolean;
  username?: string;
  nickname?: string;
  wxid?: string;
  avatar?: string; // Base64 编码的图片数据
  employee_id?: string; // 工号
}

export interface UserCreate extends UserBase {
  password: string;
  role_id?: string;
  permissions?: string[];
}

export interface UserRegister {
  email: string;
  password: string;
  is_admin?: boolean;
  username?: string;
}

export interface UserUpdate extends Partial<UserBase> {
  password?: string;
  avatar?: string;
  permissions?: string[];
}

export interface UserUpdateMe {
  username?: string;
  email?: string;
  is_admin?: boolean;
  avatar?: string;
  nickname?: string;
  employee_id?: string;
}

export interface UpdatePassword {
  current_password: string;
  new_password: string;
}

export interface User extends UserBase {
  id: string; // UUID
  hashed_password: string;
  role_id?: string;
  permissions?: string[];
  created_at: string;
  updated_at: string;
}

export interface UserPublic {
  id: string;
  email: string;
  is_active: boolean;
  is_superuser?: boolean;
  is_admin?: boolean;
  username?: string;
  wxid?: string;
  has_avatar: boolean;
  nickname?: string;
  employee_id?: string;
  role_id?: string;
  permissions: string[];
}

export interface UserPublicBasic {
  id: string;
  username?: string;
  nickname?: string;
  has_avatar: boolean;
  employee_id?: string;
}

export interface UsersResponse {
  data: UserPublic[];
  count: number;
}

export interface UsersBasicResponse {
  data: UserPublicBasic[];
  count: number;
}

// 角色相关类型
export interface Role {
  id: string;
  name: string;
  description?: string;
  permissions?: string[];
}

// 职务相关类型
export interface Position {
  id: string;
  name: string;
  type: string;
  level: string;
  department?: string;
  is_primary: boolean;
  start_date: string;
  end_date?: string;
}

// 用户权限相关方法
export interface UserPermissions {
  get_all_permissions(): string[];
  has_permission(permission: string): boolean;
  has_any_permission(permissions: string[]): boolean;
  has_all_permissions(permissions: string[]): boolean;
}
