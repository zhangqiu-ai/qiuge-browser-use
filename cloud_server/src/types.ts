export interface D1Result<T = Record<string, unknown>> {
  results?: T[];
  success: boolean;
  meta?: Record<string, unknown>;
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(columnName?: string): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run(): Promise<D1Result>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = Record<string, unknown>>(
    statements: D1PreparedStatement[],
  ): Promise<D1Result<T>[]>;
}

export interface Env {
  DB: D1Database;
  JWT_ISSUER?: string;
  JWT_SECRET?: string;
  MAIL_FROM?: string;
  RESEND_API_KEY?: string;
  ADMIN_TOKEN?: string;
  LEASE_TTL_SECONDS?: string;
  OFFLINE_SNAPSHOT_TTL_SECONDS?: string;
}

export interface AccountRow {
  id: string;
  email: string;
  username: string | null;
  display_name: string | null;
  password_salt: string;
  password_hash: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface WorkspaceRow {
  id: string;
  workspace_key: string;
  name: string;
  mode: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface MembershipRow {
  id: string;
  account_id: string;
  workspace_id: string;
  role_key: string;
  status: string;
  permissions: string;
  created_at: string;
  updated_at: string;
}

export interface SubscriptionRow {
  id: string;
  account_id: string;
  plan_key: string;
  status: string;
  starts_at: string;
  expires_at: string | null;
  metadata: string;
  created_at: string;
  updated_at: string;
}

export interface ProviderKeyRow {
  id: string;
  provider_id: string;
  label: string;
  api_key: string;
  status: string;
  allowed_models: string;
  capabilities: string;
  plan_keys: string;
  daily_limit: number | null;
  monthly_limit: number | null;
  lease_count: number;
  last_lease_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PasswordResetCodeRow {
  id: string;
  email: string;
  code_hash: string;
  reset_token_hash: string;
  expires_at: string;
  used_at: string | null;
  attempt_count: number;
  created_at: string;
}

export interface EmailVerificationCodeRow {
  id: string;
  email: string;
  purpose: string;
  code_hash: string;
  verification_token_hash: string;
  expires_at: string;
  used_at: string | null;
  attempt_count: number;
  created_at: string;
}

export interface AuthContext {
  account: AccountRow;
  jti: string;
}

export interface TokenPayload {
  iss: string;
  sub: string;
  email: string;
  jti: string;
  exp: number;
  iat: number;
}
