import type { EntitlementSnapshot } from "../../../../shared/auth/entitlements";

// 登录请求类型
export interface UserLoginRequest {
  username: string;
  password: string;
  invitation_code?: string;
}

// 用户类型
export interface UserLoginResponse {
  username: string;
  password: string;
  role: string;
  roleId: string;
  access_token: string;
  user_id: string;
  account_id?: string;
  workspace_id?: string;
  membership_id?: string;
  offline?: boolean;
}

// 用户信息（与后端 UserPublic 对齐）
export interface UserInfo {
  id: string;
  email: string;
  account_id?: string | null;
  workspace_id?: string | null;
  membership_id?: string | null;
  identity_source?: string;
  is_active: boolean;
  is_superuser: boolean;
  is_admin?: boolean; // 添加这个字段
  username: string;
  wxid: string | null;
  has_avatar: boolean;
  nickname: string | null;
  employee_id?: string | null;
  role_id?: string | null;
  role_name?: string | null;
  package_key?: string | null;
  package_name?: string | null;
  permissions: string[];
  allowed_route_keys?: string[];
  entitlement?: EntitlementSnapshot | null;
  subscription?: Record<string, unknown> | null;
}

// 更新用户信息
export interface UpdateUserInfo {
  email?: string;
  is_active?: boolean;
  is_superuser?: boolean;
  full_name?: string;
  nickname?: string;
  username?: string;
  wxid?: string;
  avatar?: string;
  password?: string;
}

// 头像响应
export interface AvatarResponse {
  data: Blob | ArrayBuffer | string;
  headers: {
    "content-type": string;
  };
}

// 注册验证码
export interface RegisterCodeRequest {
  email: string;
}

// 注册验证码响应
export interface RegisterCodeResponse {
  message: string;
  data: {
    verification_token: string;
    verification_code?: string; // 开发环境直接返回验证码
  };
}

// 注册请求
export interface SignupRequest {
  email: string;
  password: string;
  displayName?: string;
  username?: string;
  verification_code?: string;
  verification_token?: string;
  invitation_code?: string;
}

// 注册用户信息响应
export interface SignupUserInfoResponse {
  id: string;
  email: string;
  is_active: boolean;
  is_superuser: boolean;
  username?: string;
  wxid?: string;
  has_avatar: boolean;
  nickname?: string;
  employee_id?: string;
  role_id?: string;
  permissions?: string[];
}

// Reset password code request
export interface ResetPasswordCodeRequest {
  email: string;
}

// Reset password request
export interface ResetPasswordRequest {
  email: string;
  code: string;
  verification_token: string;
  new_password: string;
}

// Reset password response
export interface ResetPasswordResponse {
  message: string;
  data: {
    verification_token: string;
    verification_code?: string; // 开发环境直接返回验证码
  };
}

export interface AvatarUpdateData {
  base64_image: string;
}

// 更改密码请求
export interface ChangePasswordRequest {
  old_password: string;
  new_password: string;
}

// 更改密码响应
export interface ChangePasswordResponse {
  message: string;
  success: boolean;
}

// 检查可用性请求
export interface CheckAvailabilityRequest {
  value: string;
}

// 检查可用性响应
export interface CheckAvailabilityResponse {
  available: boolean;
  message: string;
}

// 验证邀请码响应
export interface ValidateInvitationResponse {
  valid: boolean;
  active: boolean;
  package_key: string | null;
  package_name: string | null;
  granted_modules: string[];
  message: string;
}
