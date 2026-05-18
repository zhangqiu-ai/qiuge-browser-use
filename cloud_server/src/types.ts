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

export interface R2ObjectBody {
  body: ReadableStream;
  httpEtag?: string;
  writeHttpMetadata(headers: Headers): void;
}

export interface R2Bucket {
  get(key: string): Promise<R2ObjectBody | null>;
  put(
    key: string,
    value: ReadableStream | ArrayBuffer | ArrayBufferView | string | Blob,
    options?: {
      httpMetadata?: {
        contentType?: string;
        cacheControl?: string;
      };
      customMetadata?: Record<string, string>;
    },
  ): Promise<{ etag: string; httpEtag?: string }>;
  delete(key: string): Promise<void>;
}

export interface Env {
  DB: D1Database;
  AVATAR_BUCKET?: R2Bucket;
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
  wxid: string | null;
  avatar_object_key: string | null;
  avatar_content_type: string | null;
  avatar_etag: string | null;
  avatar_updated_at: string | null;
  tier_key: string | null;
  module_allow_keys: string | null;
  module_deny_keys: string | null;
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

export interface PaymentOrderRow {
  id: string;
  account_id: string;
  plan_key: string;
  amount_cents: number;
  currency: string;
  status: string;
  provider: string;
  subscription_id: string | null;
  metadata: string;
  paid_at: string | null;
  expires_at: string | null;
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
  priority: number;
  environment: string;
  notes: string | null;
  expires_at: string | null;
  rotation_state: string;
  max_lease_ttl_seconds: number | null;
  lease_count: number;
  last_lease_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SessionRow {
  id: string;
  account_id: string;
  token_jti: string;
  expires_at: string;
  revoked_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DeviceRow {
  id: string;
  account_id: string;
  device_key: string;
  name: string | null;
  platform: string | null;
  last_seen_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProviderKeyLeaseRow {
  id: string;
  account_id: string;
  provider_key_id: string;
  provider_id: string;
  requested_capability: string | null;
  expires_at: string;
  allowed_models: string;
  capabilities: string;
  quota_hint: string;
  created_at: string;
}

export interface QuotaPolicyRow {
  quota_key: string;
  default_limit: number;
  created_at: string;
  updated_at: string;
}

export interface AccountQuotaPolicyRow {
  account_id: string;
  quota_key: string;
  override_limit: number | null;
  created_at: string;
  updated_at: string;
}

export interface QuotaUsageRow {
  account_id: string;
  quota_key: string;
  usage_date: string;
  used_count: number;
  created_at: string;
  updated_at: string;
}

export interface UsageReportRow {
  id: string;
  account_id: string;
  workspace_id: string | null;
  membership_id: string | null;
  lease_id: string | null;
  provider_id: string | null;
  model: string | null;
  capability: string;
  input_tokens: number | null;
  output_tokens: number | null;
  status: string;
  metadata: string;
  created_at: string;
}

export interface AdminAuditLogRow {
  id: string;
  actor_account_id: string;
  action: string;
  target_type: string;
  target_id: string;
  metadata: string;
  created_at: string;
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
