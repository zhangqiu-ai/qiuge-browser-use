// 认证相关类型定义和接口

export interface LoginRequest {
  username: string; // 对应 email
  password: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user_id: string;
}

export interface UserInfo {
  id: string;
  email: string;
  username?: string;
  nickname?: string;
  is_active: boolean;
  is_superuser: boolean;
  is_admin: boolean;
  permissions: string[];
}

export interface JwtPayload {
  sub: string; // user id
  email: string;
  username?: string;
  is_active: boolean;
  is_superuser: boolean;
  is_admin: boolean;
  permissions: string[];
  iat: number;
  exp: number;
}

export interface AuthConfig {
  jwtSecret: string;
  jwtExpiresIn: string;
  bcryptRounds: number;
}

export interface LogoutResponse {
  status: string;
  message: string;
}
