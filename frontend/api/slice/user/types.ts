import { BaseResponse } from "../types";

export interface User extends BaseResponse {
  email: string;
  username: string;
  nickname?: string | null;
  wxid?: string | null;
  full_name: string;
  position_id: string;
  role_id: string;
  is_active: boolean;
  is_superuser: boolean;
  is_admin: boolean;
  avatar: string | null;
  has_avatar?: boolean;
  employee_id?: string | null;
  phone: string;
  address: string;
  permissions: string[];
  remark: string;
}

export type PermissionEffect = "allow" | "deny";

export interface UserPermissionOverride {
  permission_code: string;
  effect: PermissionEffect;
}

export interface UserPermissionSnapshot {
  user_id: string;
  role_id: string | null;
  role_name: string | null;
  role_permissions: string[];
  overrides: UserPermissionOverride[];
  effective_permissions: string[];
}

// 公开用户信息（仅包含安全的公开字段）
export interface UserPublicBasic {
  id: string;
  username: string | null;
  nickname: string | null;
  has_avatar: boolean;
  employee_id: string | null;
}

export interface CreateUserRequest {
  email: string;
  username: string;
  password: string;
  wxid?: string;
  employee_id?: string;
  full_name: string;
  position_id: string;
  role_id: string;
  is_active?: boolean;
  is_superuser?: boolean;
  is_admin?: boolean;
  avatar?: string;
  phone?: string;
  address?: string;
  remark?: string;
}

export interface UpdateUserRequest
  extends Partial<Omit<CreateUserRequest, "password">> {
  id: string;
  password?: string;
}

export interface UserQuery {
  page?: number;
  size?: number;
  keyword?: string;
  position_id?: string;
  role_id?: string;
  is_active?: boolean;
}
