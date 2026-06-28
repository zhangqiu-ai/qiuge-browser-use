import {
  base64Url,
  hashPassword,
  hashOpaqueValue,
  jsonText,
  nowIso,
  parseJson,
  randomId,
  signSnapshot,
  signToken,
  verifyPassword,
  verifyToken,
} from "./auth";
import {
  getManagedProviderModels,
  MANAGED_PROVIDER_CATALOG,
  MANAGED_PROVIDER_CATALOG_BY_ID,
  MANAGED_PROVIDER_KEY_ENVIRONMENTS,
  MANAGED_PROVIDER_KEY_ROTATION_STATES,
  type ManagedProviderCatalogEntry,
  type ManagedProviderCapability,
} from "../../shared/ai/providers";
import {
  DAILY_QUOTA_BUCKETS,
  DAILY_QUOTA_BUCKET_BY_KEY,
  DEFAULT_DAILY_QUOTA_LIMITS,
  getAiCapabilityQuotaKey,
  getDailyQuotaWindow,
  isDailyQuotaBucketKey,
  normalizeDailyQuotaLimit,
  type DailyQuotaBucketKey,
  type DailyQuotaSnapshot,
} from "../../shared/ai/quota";
import {
  buildEntitlementSnapshot,
  getEntitlementCatalog,
  isEntitlementTierKey,
  normalizeModuleKeys,
  type EntitlementSnapshot,
  type EntitlementTierKey,
  type ModuleKey,
} from "../../shared/auth/entitlements";
import type {
  AccountRow,
  AccountQuotaPolicyRow,
  AdminAuditLogRow,
  AuthContext,
  DeviceRow,
  EmailVerificationCodeRow,
  Env,
  MembershipRow,
  PaymentOrderRow,
  PasswordResetCodeRow,
  ProviderKeyLeaseRow,
  ProviderKeyRow,
  QuotaPolicyRow,
  QuotaUsageRow,
  SessionRow,
  SubscriptionRow,
  UsageReportRow,
  WorkspaceRow,
} from "./types";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, content-type, x-qiuge-admin-token",
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, OPTIONS",
  "Access-Control-Max-Age": "86400",
};

const defaultMailFrom = "QiuGe Browser Use <no-reply@example.com>";
const emailVerificationTtlMs = 10 * 60 * 1000;
const passwordResetTtlMs = 10 * 60 * 1000;
const maxPasswordResetAttempts = 5;
const maxEmailVerificationAttempts = 5;
const checkoutTtlMs = 30 * 60 * 1000;
const maxAvatarBytes = 2 * 1024 * 1024;
const avatarContentTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const avatarFileExtensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const aiQuotaBucketKeys = new Set<DailyQuotaBucketKey>([
  "ai_chat",
  "ai_image",
  "ai_translation",
]);

const subscriptionPlans = [
  {
    planKey: "ai_monthly",
    name: "通用 AI 月度订阅",
    priceCents: 990,
    currency: "CNY",
    interval: "month",
  },
  {
    planKey: "ai_yearly",
    name: "通用 AI 年度订阅",
    priceCents: 9900,
    currency: "CNY",
    interval: "year",
  },
] as const;

function json(data: unknown, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers);
  const headerObject: Record<string, string> = {};
  headers.forEach((value, key) => {
    headerObject[key] = value;
  });
  return new Response(JSON.stringify(data), {
    ...init,
    headers: {
      "content-type": "application/json; charset=utf-8",
      ...corsHeaders,
      ...headerObject,
    },
  });
}

function fail(status: number, code: string, message: string): Response {
  return json({ error: { code, message } }, { status });
}

async function body<T = Record<string, unknown>>(request: Request): Promise<T> {
  if (request.headers.get("content-type")?.includes("application/json")) {
    return (await request.json()) as T;
  }
  return {} as T;
}

function cleanEmail(email: unknown): string {
  return String(email || "")
    .trim()
    .toLowerCase();
}

function cleanOptionalString(value: unknown): string | null {
  const text = String(value ?? "").trim();
  return text || null;
}

function parseJsonArray(value: string | null | undefined): unknown[] {
  const parsed = parseJson<unknown[]>(value, []);
  return Array.isArray(parsed) ? parsed : [];
}

function buildAccountEntitlement(row: AccountRow): EntitlementSnapshot {
  return buildEntitlementSnapshot({
    tierKey: row.tier_key,
    moduleAllowKeys: parseJsonArray(row.module_allow_keys),
    moduleDenyKeys: parseJsonArray(row.module_deny_keys),
  });
}

function parseModuleKeysPatch(
  value: unknown,
  fieldName: string,
): ModuleKey[] | Response {
  if (!Array.isArray(value)) {
    return fail(
      400,
      "CLOUD_ENTITLEMENT_MODULE_KEYS_INVALID",
      `${fieldName} must be an array of known module keys.`,
    );
  }

  const rawKeys = value.map((item) =>
    typeof item === "string" ? item.trim() : "",
  );
  if (rawKeys.some((item) => !item)) {
    return fail(
      400,
      "CLOUD_ENTITLEMENT_MODULE_KEYS_INVALID",
      `${fieldName} must be an array of known module keys.`,
    );
  }

  const uniqueRawKeys = Array.from(new Set(rawKeys));
  const normalizedKeys = normalizeModuleKeys(uniqueRawKeys);
  if (normalizedKeys.length !== uniqueRawKeys.length) {
    return fail(
      400,
      "CLOUD_ENTITLEMENT_MODULE_KEYS_INVALID",
      `${fieldName} contains unknown module keys.`,
    );
  }
  return normalizedKeys;
}

function randomNumericCode(): string {
  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  return String(100000 + (values[0] % 900000));
}

function randomToken(): string {
  const values = new Uint8Array(32);
  crypto.getRandomValues(values);
  return base64Url(values);
}

async function passwordResetCodeHash(
  email: string,
  resetToken: string,
  code: string,
  env: Env,
): Promise<string> {
  return hashOpaqueValue(
    `password-reset-code:${email}:${resetToken}:${code}`,
    env,
  );
}

async function passwordResetTokenHash(
  resetToken: string,
  env: Env,
): Promise<string> {
  return hashOpaqueValue(`password-reset-token:${resetToken}`, env);
}

async function emailVerificationCodeHash(
  purpose: string,
  email: string,
  verificationToken: string,
  code: string,
  env: Env,
): Promise<string> {
  return hashOpaqueValue(
    `email-verification-code:${purpose}:${email}:${verificationToken}:${code}`,
    env,
  );
}

async function emailVerificationTokenHash(
  verificationToken: string,
  env: Env,
): Promise<string> {
  return hashOpaqueValue(`email-verification-token:${verificationToken}`, env);
}

function publicAccount(row: AccountRow): Record<string, unknown> {
  const entitlement = buildAccountEntitlement(row);
  return {
    id: row.id,
    email: row.email,
    username: row.username,
    displayName: row.display_name,
    wechatId: row.wxid,
    hasAvatar: Boolean(row.avatar_object_key),
    avatarUpdatedAt: row.avatar_updated_at,
    tierKey: entitlement.tierKey,
    moduleAllowKeys: entitlement.moduleAllowKeys,
    moduleDenyKeys: entitlement.moduleDenyKeys,
    effectiveModuleKeys: entitlement.effectiveModuleKeys,
    allowedRouteKeys: entitlement.allowedRouteKeys,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function publicWorkspace(row: WorkspaceRow): Record<string, unknown> {
  return {
    id: row.id,
    workspaceKey: row.workspace_key,
    name: row.name,
    mode: row.mode,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function publicMembership(row: MembershipRow): Record<string, unknown> {
  return {
    id: row.id,
    accountId: row.account_id,
    workspaceId: row.workspace_id,
    roleKey: row.role_key,
    status: row.status,
    permissions: parseJson<string[]>(row.permissions, []),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function defaultAvatarSvg(account: AccountRow): string {
  const label = (
    account.display_name ||
    account.username ||
    account.email.split("@")[0] ||
    "QG"
  )
    .trim()
    .slice(0, 2)
    .toUpperCase();
  const escapedLabel = label.replace(/[&<>"']/g, (char) => {
    const replacements: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return replacements[char] || char;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256" role="img" aria-label="QiuGe avatar">
  <defs>
    <linearGradient id="bg" x1="40" y1="24" x2="216" y2="232" gradientUnits="userSpaceOnUse">
      <stop stop-color="#fff7d6"/>
      <stop offset="0.48" stop-color="#dff7ef"/>
      <stop offset="1" stop-color="#e6edff"/>
    </linearGradient>
  </defs>
  <rect width="256" height="256" rx="128" fill="url(#bg)"/>
  <circle cx="87" cy="105" r="18" fill="#111827"/>
  <circle cx="169" cy="105" r="18" fill="#111827"/>
  <path d="M86 154c18 22 66 22 84 0" fill="none" stroke="#111827" stroke-width="14" stroke-linecap="round"/>
  <text x="128" y="220" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="34" font-weight="700" fill="#111827">${escapedLabel || "QG"}</text>
</svg>`;
}

function defaultAvatarResponse(account: AccountRow): Response {
  return new Response(defaultAvatarSvg(account), {
    headers: {
      ...corsHeaders,
      "content-type": "image/svg+xml; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function publicSubscription(
  row: SubscriptionRow | null,
): Record<string, unknown> | null {
  if (!row) return null;
  return {
    id: row.id,
    accountId: row.account_id,
    planKey: row.plan_key,
    status: row.status,
    startsAt: row.starts_at,
    expiresAt: row.expires_at,
    metadata: parseJson<Record<string, unknown>>(row.metadata, {}),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function publicPlan(plan: (typeof subscriptionPlans)[number]) {
  return {
    planKey: plan.planKey,
    name: plan.name,
    priceCents: plan.priceCents,
    currency: plan.currency,
    interval: plan.interval,
  };
}

function publicPaymentOrder(row: PaymentOrderRow): Record<string, unknown> {
  return {
    id: row.id,
    accountId: row.account_id,
    planKey: row.plan_key,
    amountCents: row.amount_cents,
    currency: row.currency,
    status: row.status,
    provider: row.provider,
    subscriptionId: row.subscription_id,
    paidAt: row.paid_at,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function publicProviderKey(row: ProviderKeyRow): Record<string, unknown> {
  return {
    id: row.id,
    providerId: row.provider_id,
    label: row.label,
    status: row.status,
    allowedModels: parseJson<string[]>(row.allowed_models, []),
    capabilities: parseJson<string[]>(row.capabilities, []),
    planKeys: parseJson<string[]>(row.plan_keys, []),
    dailyLimit: row.daily_limit,
    monthlyLimit: row.monthly_limit,
    priority: row.priority,
    environment: row.environment,
    notes: row.notes,
    expiresAt: row.expires_at,
    rotationState: row.rotation_state,
    maxLeaseTtlSeconds: row.max_lease_ttl_seconds,
    leaseCount: row.lease_count,
    lastLeaseAt: row.last_lease_at,
    apiKeyPreview:
      row.api_key.length > 8
        ? `${row.api_key.slice(0, 4)}...${row.api_key.slice(-4)}`
        : "configured",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function publicProviderCatalogEntry(
  provider: ManagedProviderCatalogEntry,
): Record<string, unknown> {
  return {
    id: provider.id,
    name: provider.name,
    type: provider.type,
    baseUrl: provider.baseUrl,
    textModels: provider.textModels,
    imageModels: provider.imageModels,
    capabilities: provider.capabilities,
  };
}

function publicSession(row: SessionRow): Record<string, unknown> {
  return {
    id: row.id,
    accountId: row.account_id,
    expiresAt: row.expires_at,
    revokedAt: row.revoked_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    status:
      row.revoked_at || new Date(row.expires_at).getTime() <= Date.now()
        ? "inactive"
        : "active",
  };
}

function publicDevice(row: DeviceRow): Record<string, unknown> {
  return {
    id: row.id,
    accountId: row.account_id,
    deviceKey: row.device_key,
    name: row.name,
    platform: row.platform,
    lastSeenAt: row.last_seen_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function publicProviderKeyLease(
  row: ProviderKeyLeaseRow,
): Record<string, unknown> {
  return {
    id: row.id,
    accountId: row.account_id,
    providerKeyId: row.provider_key_id,
    providerId: row.provider_id,
    requestedCapability: row.requested_capability,
    expiresAt: row.expires_at,
    allowedModels: parseJson<string[]>(row.allowed_models, []),
    capabilities: parseJson<string[]>(row.capabilities, []),
    quotaHint: parseJson<Record<string, unknown>>(row.quota_hint, {}),
    createdAt: row.created_at,
    status:
      new Date(row.expires_at).getTime() <= Date.now() ? "expired" : "active",
  };
}

function publicUsageReport(row: UsageReportRow): Record<string, unknown> {
  return {
    id: row.id,
    accountId: row.account_id,
    workspaceId: row.workspace_id,
    membershipId: row.membership_id,
    leaseId: row.lease_id,
    providerId: row.provider_id,
    model: row.model,
    capability: row.capability,
    inputTokens: row.input_tokens,
    outputTokens: row.output_tokens,
    status: row.status,
    metadata: parseJson<Record<string, unknown>>(row.metadata, {}),
    createdAt: row.created_at,
  };
}

function publicAuditLog(row: AdminAuditLogRow): Record<string, unknown> {
  return {
    id: row.id,
    actorAccountId: row.actor_account_id,
    action: row.action,
    targetType: row.target_type,
    targetId: row.target_id,
    metadata: parseJson<Record<string, unknown>>(row.metadata, {}),
    createdAt: row.created_at,
  };
}

function publicQuotaBucketDefinition() {
  return DAILY_QUOTA_BUCKETS.map((bucket) => ({
    key: bucket.key,
    label: bucket.label,
    description: bucket.description,
    defaultLimit: bucket.defaultLimit,
    unit: bucket.unit,
  }));
}

function publicQuotaSnapshot(
  snapshot: DailyQuotaSnapshot,
): Record<string, unknown> {
  return {
    key: snapshot.key,
    label: snapshot.label,
    limit: snapshot.limit,
    used: snapshot.used,
    remaining: snapshot.remaining,
    date: snapshot.date,
    resetAt: snapshot.resetAt,
    timezone: snapshot.timezone,
    source: snapshot.source,
    defaultLimit: snapshot.defaultLimit,
    overrideLimit: snapshot.overrideLimit,
    unit: snapshot.unit,
  };
}

async function ensureQuotaDefaults(env: Env): Promise<void> {
  const now = nowIso();
  await env.DB.batch(
    DAILY_QUOTA_BUCKETS.map((bucket) =>
      env.DB.prepare(
        "INSERT OR IGNORE INTO quota_policy (quota_key, default_limit, created_at, updated_at) VALUES (?, ?, ?, ?)",
      ).bind(bucket.key, bucket.defaultLimit, now, now),
    ),
  );
}

async function readQuotaDefaultLimits(
  env: Env,
): Promise<Record<DailyQuotaBucketKey, number>> {
  await ensureQuotaDefaults(env);
  const rows = await env.DB.prepare(
    "SELECT * FROM quota_policy",
  ).all<QuotaPolicyRow>();
  const limits = { ...DEFAULT_DAILY_QUOTA_LIMITS };
  for (const row of rows.results || []) {
    if (!isDailyQuotaBucketKey(row.quota_key)) continue;
    limits[row.quota_key] = Math.max(0, Math.floor(Number(row.default_limit)));
  }
  return limits;
}

async function readAccountQuotaOverrides(
  env: Env,
  accountId: string,
): Promise<Partial<Record<DailyQuotaBucketKey, number>>> {
  const rows = await env.DB.prepare(
    "SELECT * FROM account_quota_policy WHERE account_id = ?",
  )
    .bind(accountId)
    .all<AccountQuotaPolicyRow>();
  const overrides: Partial<Record<DailyQuotaBucketKey, number>> = {};
  for (const row of rows.results || []) {
    if (!isDailyQuotaBucketKey(row.quota_key)) continue;
    if (row.override_limit === null || row.override_limit === undefined) {
      continue;
    }
    overrides[row.quota_key] = Math.max(
      0,
      Math.floor(Number(row.override_limit)),
    );
  }
  return overrides;
}

async function readQuotaUsageForDate(
  env: Env,
  accountId: string,
  date: string,
): Promise<Partial<Record<DailyQuotaBucketKey, number>>> {
  const rows = await env.DB.prepare(
    "SELECT * FROM quota_usage WHERE account_id = ? AND usage_date = ?",
  )
    .bind(accountId, date)
    .all<QuotaUsageRow>();
  const usage: Partial<Record<DailyQuotaBucketKey, number>> = {};
  for (const row of rows.results || []) {
    if (!isDailyQuotaBucketKey(row.quota_key)) continue;
    usage[row.quota_key] = Math.max(0, Math.floor(Number(row.used_count)));
  }
  return usage;
}

async function buildQuotaSnapshots(
  env: Env,
  accountId: string,
): Promise<DailyQuotaSnapshot[]> {
  const window = getDailyQuotaWindow();
  const [defaultLimits, overrides, usage] = await Promise.all([
    readQuotaDefaultLimits(env),
    readAccountQuotaOverrides(env, accountId),
    readQuotaUsageForDate(env, accountId, window.date),
  ]);
  return DAILY_QUOTA_BUCKETS.map((bucket) => {
    const override = overrides[bucket.key];
    const limit = override ?? defaultLimits[bucket.key] ?? bucket.defaultLimit;
    const used = usage[bucket.key] ?? 0;
    return {
      key: bucket.key,
      label: bucket.label,
      limit,
      used,
      remaining: Math.max(0, limit - used),
      date: window.date,
      resetAt: window.resetAt,
      timezone: window.timezone,
      source: override === undefined ? "default" : "account",
      defaultLimit: defaultLimits[bucket.key] ?? bucket.defaultLimit,
      overrideLimit: override ?? null,
      unit: bucket.unit,
    };
  });
}

async function buildQuotaSnapshot(
  env: Env,
  accountId: string,
  quotaKey: DailyQuotaBucketKey,
): Promise<DailyQuotaSnapshot> {
  const snapshots = await buildQuotaSnapshots(env, accountId);
  return (
    snapshots.find((snapshot) => snapshot.key === quotaKey) ??
    snapshots[0] ?? {
      key: quotaKey,
      label: DAILY_QUOTA_BUCKET_BY_KEY[quotaKey].label,
      limit: DEFAULT_DAILY_QUOTA_LIMITS[quotaKey],
      used: 0,
      remaining: DEFAULT_DAILY_QUOTA_LIMITS[quotaKey],
      ...getDailyQuotaWindow(),
      source: "default",
      defaultLimit: DEFAULT_DAILY_QUOTA_LIMITS[quotaKey],
      overrideLimit: null,
      unit: DAILY_QUOTA_BUCKET_BY_KEY[quotaKey].unit,
    }
  );
}

function quotaExceededResponse(snapshot: DailyQuotaSnapshot): Response {
  return json(
    {
      error: {
        code: "CLOUD_DAILY_QUOTA_EXCEEDED",
        message: `${snapshot.label} daily quota exceeded.`,
      },
      quota: publicQuotaSnapshot(snapshot),
    },
    { status: 429 },
  );
}

const quotaOverageAmount = (snapshot: DailyQuotaSnapshot) =>
  Math.max(0, snapshot.used - snapshot.limit);

async function reserveDailyQuota(
  env: Env,
  accountId: string,
  quotaKey: DailyQuotaBucketKey,
  amount = 1,
  sourceEventId?: string,
  options: { allowOverage?: boolean } = {},
): Promise<
  | {
      ok: true;
      quota: DailyQuotaSnapshot;
      reserved: boolean;
      overage: number;
    }
  | { ok: false; response: Response }
> {
  const normalizedAmount = Math.max(0, Math.floor(Number(amount || 0)));
  if (!Number.isFinite(normalizedAmount)) {
    return {
      ok: false,
      response: fail(
        400,
        "CLOUD_QUOTA_AMOUNT_INVALID",
        "Quota amount is invalid.",
      ),
    };
  }
  if (normalizedAmount === 0) {
    const quota = await buildQuotaSnapshot(env, accountId, quotaKey);
    return {
      ok: true,
      quota,
      reserved: false,
      overage: quotaOverageAmount(quota),
    };
  }

  const cleanSourceEventId = String(sourceEventId || "").trim();
  const allowOverage =
    options.allowOverage === true && aiQuotaBucketKeys.has(quotaKey);
  if (cleanSourceEventId) {
    const existing = await env.DB.prepare(
      "SELECT id FROM quota_reservation_event WHERE account_id = ? AND source_event_id = ?",
    )
      .bind(accountId, cleanSourceEventId)
      .first<{ id: string }>();
    if (existing) {
      const quota = await buildQuotaSnapshot(env, accountId, quotaKey);
      return {
        ok: true,
        quota,
        reserved: false,
        overage: quotaOverageAmount(quota),
      };
    }
  }

  const before = await buildQuotaSnapshot(env, accountId, quotaKey);
  if (
    before.limit <= 0 ||
    (!allowOverage && before.remaining < normalizedAmount)
  ) {
    return { ok: false, response: quotaExceededResponse(before) };
  }

  const now = nowIso();
  let insertedSourceEvent = false;
  if (cleanSourceEventId) {
    const eventInsert = await env.DB.prepare(
      "INSERT OR IGNORE INTO quota_reservation_event (id, account_id, source_event_id, quota_key, usage_date, amount, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    )
      .bind(
        randomId("qev"),
        accountId,
        cleanSourceEventId,
        quotaKey,
        before.date,
        normalizedAmount,
        now,
      )
      .run();
    insertedSourceEvent = Number(eventInsert.meta?.changes || 0) > 0;
    if (!insertedSourceEvent) {
      const quota = await buildQuotaSnapshot(env, accountId, quotaKey);
      return {
        ok: true,
        quota,
        reserved: false,
        overage: quotaOverageAmount(quota),
      };
    }
  }

  await env.DB.prepare(
    "INSERT OR IGNORE INTO quota_usage (account_id, quota_key, usage_date, used_count, created_at, updated_at) VALUES (?, ?, ?, 0, ?, ?)",
  )
    .bind(accountId, quotaKey, before.date, now, now)
    .run();

  const update = allowOverage
    ? await env.DB.prepare(
        "UPDATE quota_usage SET used_count = used_count + ?, updated_at = ? WHERE account_id = ? AND quota_key = ? AND usage_date = ?",
      )
        .bind(normalizedAmount, now, accountId, quotaKey, before.date)
        .run()
    : await env.DB.prepare(
        "UPDATE quota_usage SET used_count = used_count + ?, updated_at = ? WHERE account_id = ? AND quota_key = ? AND usage_date = ? AND used_count + ? <= ?",
      )
        .bind(
          normalizedAmount,
          now,
          accountId,
          quotaKey,
          before.date,
          normalizedAmount,
          before.limit,
        )
        .run();
  const changed = Number(update.meta?.changes || 0);
  if (changed < 1) {
    if (cleanSourceEventId && insertedSourceEvent) {
      await env.DB.prepare(
        "DELETE FROM quota_reservation_event WHERE account_id = ? AND source_event_id = ?",
      )
        .bind(accountId, cleanSourceEventId)
        .run();
    }
    const refreshed = await buildQuotaSnapshot(env, accountId, quotaKey);
    return { ok: false, response: quotaExceededResponse(refreshed) };
  }

  const quota = await buildQuotaSnapshot(env, accountId, quotaKey);
  return {
    ok: true,
    quota,
    reserved: true,
    overage: quotaOverageAmount(quota),
  };
}

function readQuotaLimitPatch(
  input: Record<string, unknown>,
): Array<{ key: DailyQuotaBucketKey; value: unknown }> | Response {
  const source = input.limits ?? input.quotas ?? input;
  if (Array.isArray(source)) {
    const patches: Array<{ key: DailyQuotaBucketKey; value: unknown }> = [];
    for (const item of source) {
      const key = String((item as Record<string, unknown>).key || "");
      if (!isDailyQuotaBucketKey(key)) {
        return fail(400, "CLOUD_QUOTA_KEY_INVALID", "Quota key is invalid.");
      }
      patches.push({
        key,
        value: (item as Record<string, unknown>).limit,
      });
    }
    return patches;
  }
  if (source && typeof source === "object") {
    const patches: Array<{ key: DailyQuotaBucketKey; value: unknown }> = [];
    for (const [key, value] of Object.entries(
      source as Record<string, unknown>,
    )) {
      if (!isDailyQuotaBucketKey(key)) continue;
      patches.push({ key, value });
    }
    return patches;
  }
  return fail(400, "CLOUD_QUOTA_PATCH_INVALID", "Quota patch is invalid.");
}

function parseQuotaLimitValue(
  value: unknown,
  allowNull: boolean,
): number | null | Response {
  if (value === null || value === undefined || value === "") {
    return allowNull
      ? null
      : fail(400, "CLOUD_QUOTA_LIMIT_REQUIRED", "Quota limit is required.");
  }
  const normalized = normalizeDailyQuotaLimit(value);
  if (normalized === null) {
    return fail(400, "CLOUD_QUOTA_LIMIT_INVALID", "Quota limit is invalid.");
  }
  return normalized;
}

async function routeQuota(auth: AuthContext, env: Env): Promise<Response> {
  const quotas = await buildQuotaSnapshots(env, auth.account.id);
  return json({
    quotas: quotas.map(publicQuotaSnapshot),
    buckets: publicQuotaBucketDefinition(),
  });
}

async function routeQuotaReservation(
  request: Request,
  auth: AuthContext,
  env: Env,
): Promise<Response> {
  const input = await body<{
    quotaKey?: unknown;
    amount?: unknown;
    sourceEventId?: unknown;
    allowOverage?: unknown;
  }>(request);
  const quotaKey = String(input.quotaKey || "");
  if (!isDailyQuotaBucketKey(quotaKey)) {
    return fail(400, "CLOUD_QUOTA_KEY_INVALID", "Quota key is invalid.");
  }
  const amount = input.amount === undefined ? 1 : Number(input.amount);
  if (!Number.isFinite(amount) || amount < 0) {
    return fail(400, "CLOUD_QUOTA_AMOUNT_INVALID", "Quota amount is invalid.");
  }
  const reservation = await reserveDailyQuota(
    env,
    auth.account.id,
    quotaKey,
    amount,
    String(input.sourceEventId || ""),
    { allowOverage: input.allowOverage === true },
  );
  if (!reservation.ok) return reservation.response;
  return json({
    quota: publicQuotaSnapshot(reservation.quota),
    reserved: reservation.reserved,
    overage: reservation.overage,
  });
}

async function routeAdminQuotaPolicies(
  request: Request,
  auth: AuthContext,
  env: Env,
): Promise<Response> {
  if (request.method === "GET") {
    const limits = await readQuotaDefaultLimits(env);
    return json({
      buckets: publicQuotaBucketDefinition(),
      quotas: DAILY_QUOTA_BUCKETS.map((bucket) => ({
        key: bucket.key,
        label: bucket.label,
        description: bucket.description,
        unit: bucket.unit,
        defaultLimit: limits[bucket.key] ?? bucket.defaultLimit,
      })),
    });
  }

  const input = await body<Record<string, unknown>>(request);
  const patches = readQuotaLimitPatch(input);
  if (patches instanceof Response) return patches;
  if (!patches.length) {
    return fail(400, "CLOUD_QUOTA_PATCH_EMPTY", "Quota patch is empty.");
  }

  const now = nowIso();
  const statements = [];
  const changed: Record<string, number> = {};
  for (const patch of patches) {
    const limit = parseQuotaLimitValue(patch.value, false);
    if (limit instanceof Response) return limit;
    if (limit === null) {
      return fail(
        400,
        "CLOUD_QUOTA_LIMIT_REQUIRED",
        "Quota limit is required.",
      );
    }
    statements.push(
      env.DB.prepare(
        "INSERT INTO quota_policy (quota_key, default_limit, created_at, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(quota_key) DO UPDATE SET default_limit = excluded.default_limit, updated_at = excluded.updated_at",
      ).bind(patch.key, limit, now, now),
    );
    changed[patch.key] = limit;
  }
  await env.DB.batch(statements);
  await writeAdminAudit(
    env,
    auth,
    "quota_policy.defaults.patch",
    "quota_policy",
    "defaults",
    changed,
  );
  const limits = await readQuotaDefaultLimits(env);
  return json({
    ok: true,
    quotas: DAILY_QUOTA_BUCKETS.map((bucket) => ({
      key: bucket.key,
      label: bucket.label,
      defaultLimit: limits[bucket.key] ?? bucket.defaultLimit,
      unit: bucket.unit,
    })),
  });
}

async function routeAdminAccountQuotaPolicy(
  request: Request,
  auth: AuthContext,
  env: Env,
  accountId: string,
): Promise<Response> {
  if (!accountId) {
    return fail(400, "CLOUD_ACCOUNT_ID_REQUIRED", "Account id is required.");
  }
  const account = await getAccountById(env, accountId);
  if (!account) {
    return fail(404, "CLOUD_ACCOUNT_NOT_FOUND", "Account not found.");
  }

  if (request.method === "GET") {
    const quotas = await buildQuotaSnapshots(env, accountId);
    return json({
      account: publicAccount(account),
      buckets: publicQuotaBucketDefinition(),
      quotas: quotas.map(publicQuotaSnapshot),
    });
  }

  const input = await body<Record<string, unknown>>(request);
  const patches = readQuotaLimitPatch(input);
  if (patches instanceof Response) return patches;
  if (!patches.length) {
    return fail(400, "CLOUD_QUOTA_PATCH_EMPTY", "Quota patch is empty.");
  }

  const now = nowIso();
  const statements = [];
  const changed: Record<string, number | null> = {};
  for (const patch of patches) {
    const limit = parseQuotaLimitValue(patch.value, true);
    if (limit instanceof Response) return limit;
    if (limit === null) {
      statements.push(
        env.DB.prepare(
          "DELETE FROM account_quota_policy WHERE account_id = ? AND quota_key = ?",
        ).bind(accountId, patch.key),
      );
    } else {
      statements.push(
        env.DB.prepare(
          "INSERT INTO account_quota_policy (account_id, quota_key, override_limit, created_at, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(account_id, quota_key) DO UPDATE SET override_limit = excluded.override_limit, updated_at = excluded.updated_at",
        ).bind(accountId, patch.key, limit, now, now),
      );
    }
    changed[patch.key] = limit;
  }
  await env.DB.batch(statements);
  await writeAdminAudit(
    env,
    auth,
    "account_quota_policy.patch",
    "account",
    accountId,
    changed,
  );
  const quotas = await buildQuotaSnapshots(env, accountId);
  return json({
    ok: true,
    account: publicAccount(account),
    quotas: quotas.map(publicQuotaSnapshot),
  });
}

function isActiveSubscription(row: SubscriptionRow | null): boolean {
  if (!row || row.status !== "active") return false;
  return !row.expires_at || new Date(row.expires_at).getTime() > Date.now();
}

async function getAccountById(
  env: Env,
  id: string,
): Promise<AccountRow | null> {
  return env.DB.prepare("SELECT * FROM account WHERE id = ?")
    .bind(id)
    .first<AccountRow>();
}

async function getCurrentSubscription(
  env: Env,
  accountId: string,
): Promise<SubscriptionRow | null> {
  return env.DB.prepare(
    "SELECT * FROM subscription WHERE account_id = ? ORDER BY starts_at DESC, created_at DESC LIMIT 1",
  )
    .bind(accountId)
    .first<SubscriptionRow>();
}

function getSubscriptionPlan(planKey: string) {
  return subscriptionPlans.find((plan) => plan.planKey === planKey) || null;
}

function addPlanDuration(base: Date, interval: string): Date {
  const next = new Date(base);
  if (interval === "year") {
    next.setFullYear(next.getFullYear() + 1);
  } else {
    next.setMonth(next.getMonth() + 1);
  }
  return next;
}

async function getPaymentOrder(
  env: Env,
  orderId: string,
  accountId: string,
): Promise<PaymentOrderRow | null> {
  return env.DB.prepare(
    "SELECT * FROM payment_order WHERE id = ? AND account_id = ?",
  )
    .bind(orderId, accountId)
    .first<PaymentOrderRow>();
}

function routeSubscriptionPlans(): Response {
  return json({ plans: subscriptionPlans.map(publicPlan) });
}

function routeAdminProviderCatalog(): Response {
  return json({
    providers: MANAGED_PROVIDER_CATALOG.map(publicProviderCatalogEntry),
    capabilityOptions: [
      { key: "text", aliases: ["text", "chat", "translation"] },
      { key: "image", aliases: ["image"] },
    ],
    planOptions: subscriptionPlans.map(publicPlan),
    environmentOptions: MANAGED_PROVIDER_KEY_ENVIRONMENTS,
    rotationStateOptions: MANAGED_PROVIDER_KEY_ROTATION_STATES,
  });
}

async function writeAdminAudit(
  env: Env,
  auth: AuthContext,
  action: string,
  targetType: string,
  targetId: string,
  metadata: unknown = {},
): Promise<void> {
  await env.DB.prepare(
    "INSERT INTO admin_audit_log (id, actor_account_id, action, target_type, target_id, metadata, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
  )
    .bind(
      randomId("aud"),
      auth.account.id,
      action,
      targetType,
      targetId,
      jsonText(metadata),
      nowIso(),
    )
    .run();
}

async function requireAuth(
  request: Request,
  env: Env,
): Promise<AuthContext | Response> {
  const header = request.headers.get("authorization") || "";
  const token = header.toLowerCase().startsWith("bearer ")
    ? header.slice(7).trim()
    : "";
  if (!token) return fail(401, "CLOUD_AUTH_REQUIRED", "Missing bearer token.");

  const payload = await verifyToken(token, env);
  if (!payload)
    return fail(401, "CLOUD_TOKEN_INVALID", "Invalid or expired token.");

  const [account, session] = await Promise.all([
    getAccountById(env, payload.sub),
    env.DB.prepare(
      "SELECT id FROM session WHERE token_jti = ? AND revoked_at IS NULL AND expires_at > ?",
    )
      .bind(payload.jti, nowIso())
      .first<{ id: string }>(),
  ]);
  if (!account || !session || account.status !== "active") {
    return fail(401, "CLOUD_SESSION_INVALID", "Session is no longer active.");
  }
  return { account, jti: payload.jti };
}

function requireAdmin(request: Request, env: Env): Response | null {
  if (!env.ADMIN_TOKEN)
    return fail(
      403,
      "CLOUD_ADMIN_TOKEN_REQUIRED",
      "Admin token is not configured.",
    );
  if (request.headers.get("x-qiuge-admin-token") !== env.ADMIN_TOKEN) {
    return fail(403, "CLOUD_ADMIN_FORBIDDEN", "Invalid admin token.");
  }
  return null;
}

async function createSession(
  env: Env,
  account: AccountRow,
): Promise<{ token: string; expiresAt: string }> {
  const signed = await signToken(account, env);
  const expiresAt = new Date(signed.payload.exp * 1000).toISOString();
  const now = nowIso();
  await env.DB.prepare(
    "INSERT INTO session (id, account_id, token_jti, expires_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
  )
    .bind(randomId("ses"), account.id, signed.payload.jti, expiresAt, now, now)
    .run();
  return { token: signed.token, expiresAt };
}

async function sendVerificationEmail(
  env: Env,
  email: string,
  code: string,
  options: { subject: string; title: string },
): Promise<Response | null> {
  if (!env.RESEND_API_KEY) {
    return fail(
      503,
      "CLOUD_MAIL_NOT_CONFIGURED",
      "Verification email is not configured.",
    );
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: `Bearer ${env.RESEND_API_KEY}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      from: env.MAIL_FROM || defaultMailFrom,
      to: [email],
      subject: options.subject,
      text: `您的 QiuGe Browser Use ${options.title}是：${code}。验证码 10 分钟内有效。如非本人操作，请忽略此邮件。`,
      html: `<p>您的 QiuGe Browser Use ${options.title}是：</p><p style="font-size:24px;font-weight:700;letter-spacing:4px">${code}</p><p>验证码 10 分钟内有效。如非本人操作，请忽略此邮件。</p>`,
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    console.error("Resend verification email failed:", response.status, detail);
    return fail(
      502,
      "CLOUD_MAIL_SEND_FAILED",
      "Failed to send verification email.",
    );
  }

  return null;
}

async function routeRegisterVerificationRequest(
  request: Request,
  env: Env,
): Promise<Response> {
  const input = await body<{ email?: unknown }>(request);
  const email = cleanEmail(input.email);
  if (!email) return fail(400, "CLOUD_EMAIL_REQUIRED", "Email is required.");

  const existing = await env.DB.prepare(
    "SELECT id FROM account WHERE email = ?",
  )
    .bind(email)
    .first();
  if (existing)
    return fail(409, "CLOUD_ACCOUNT_EXISTS", "Account already exists.");

  const code = randomNumericCode();
  const verificationToken = randomToken();
  const expiresAt = new Date(Date.now() + emailVerificationTtlMs).toISOString();
  const tokenHash = await emailVerificationTokenHash(verificationToken, env);
  const codeHash = await emailVerificationCodeHash(
    "register",
    email,
    verificationToken,
    code,
    env,
  );

  await env.DB.prepare(
    "INSERT INTO email_verification_code (id, email, purpose, code_hash, verification_token_hash, expires_at, created_at) VALUES (?, ?, 'register', ?, ?, ?, ?)",
  )
    .bind(randomId("evc"), email, codeHash, tokenHash, expiresAt, nowIso())
    .run();

  const mailError = await sendVerificationEmail(env, email, code, {
    subject: "QiuGe Browser Use 注册验证码",
    title: "注册验证码",
  });
  if (mailError) return mailError;

  return json({ verificationToken, expiresAt });
}

async function verifyEmailCode(
  env: Env,
  purpose: string,
  email: string,
  verificationToken: string,
  code: string,
): Promise<Response | EmailVerificationCodeRow> {
  const tokenHash = await emailVerificationTokenHash(verificationToken, env);
  const row = await env.DB.prepare(
    "SELECT * FROM email_verification_code WHERE email = ? AND purpose = ? AND verification_token_hash = ? ORDER BY created_at DESC LIMIT 1",
  )
    .bind(email, purpose, tokenHash)
    .first<EmailVerificationCodeRow>();

  if (!row || row.used_at) {
    return fail(
      400,
      "CLOUD_EMAIL_VERIFICATION_INVALID",
      "Invalid or expired verification code.",
    );
  }
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    return fail(
      400,
      "CLOUD_EMAIL_VERIFICATION_EXPIRED",
      "Verification code has expired.",
    );
  }
  if (row.attempt_count >= maxEmailVerificationAttempts) {
    return fail(
      429,
      "CLOUD_EMAIL_VERIFICATION_LOCKED",
      "Too many verification attempts.",
    );
  }

  const codeHash = await emailVerificationCodeHash(
    purpose,
    email,
    verificationToken,
    code,
    env,
  );
  if (codeHash !== row.code_hash) {
    await env.DB.prepare(
      "UPDATE email_verification_code SET attempt_count = attempt_count + 1 WHERE id = ?",
    )
      .bind(row.id)
      .run();
    return fail(
      400,
      "CLOUD_EMAIL_VERIFICATION_INVALID",
      "Invalid or expired verification code.",
    );
  }

  return row;
}

async function verifyRegisterEmailCode(
  env: Env,
  email: string,
  verificationToken: string,
  code: string,
): Promise<Response | EmailVerificationCodeRow> {
  return verifyEmailCode(env, "register", email, verificationToken, code);
}

async function routeAuthRegister(
  request: Request,
  env: Env,
): Promise<Response> {
  const input = await body<{
    verificationCode?: unknown;
    verificationToken?: unknown;
    email?: unknown;
    password?: unknown;
    displayName?: unknown;
  }>(request);
  const email = cleanEmail(input.email);
  const password = String(input.password || "");
  const verificationCode = String(input.verificationCode || "").trim();
  const verificationToken = String(input.verificationToken || "").trim();
  if (
    !email ||
    password.length < 8 ||
    !verificationCode ||
    !verificationToken
  ) {
    return fail(
      400,
      "CLOUD_REGISTER_INVALID",
      "Email, verification code and an 8+ character password are required.",
    );
  }

  const existing = await env.DB.prepare(
    "SELECT id FROM account WHERE email = ?",
  )
    .bind(email)
    .first();
  if (existing)
    return fail(409, "CLOUD_ACCOUNT_EXISTS", "Account already exists.");

  const verified = await verifyRegisterEmailCode(
    env,
    email,
    verificationToken,
    verificationCode,
  );
  if (verified instanceof Response) return verified;

  const now = nowIso();
  const accountId = randomId("acc");
  const workspaceId = randomId("wks");
  const membershipId = randomId("wsm");
  const workspaceKey = randomId("local");
  const passwordHash = await hashPassword(password);

  await env.DB.batch([
    env.DB.prepare(
      "INSERT INTO account (id, email, display_name, password_salt, password_hash, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'active', ?, ?)",
    ).bind(
      accountId,
      email,
      String(input.displayName || "") || null,
      passwordHash.salt,
      passwordHash.hash,
      now,
      now,
    ),
    env.DB.prepare(
      "INSERT INTO workspace (id, workspace_key, name, mode, status, created_at, updated_at) VALUES (?, ?, ?, 'local', 'active', ?, ?)",
    ).bind(workspaceId, workspaceKey, "默认工作台", now, now),
    env.DB.prepare(
      "INSERT INTO workspace_membership (id, account_id, workspace_id, role_key, status, permissions, created_at, updated_at) VALUES (?, ?, ?, 'owner', 'active', ?, ?, ?)",
    ).bind(membershipId, accountId, workspaceId, jsonText(["*"]), now, now),
    env.DB.prepare(
      "UPDATE email_verification_code SET used_at = ? WHERE id = ?",
    ).bind(now, verified.id),
  ]);

  const account = await getAccountById(env, accountId);
  if (!account)
    return fail(500, "CLOUD_REGISTER_FAILED", "Account creation failed.");
  const session = await createSession(env, account);
  return json(
    {
      account: publicAccount(account),
      token: session.token,
      expiresAt: session.expiresAt,
    },
    { status: 201 },
  );
}

async function routeAuthLogin(request: Request, env: Env): Promise<Response> {
  const input = await body<{ email?: unknown; password?: unknown }>(request);
  const account = await env.DB.prepare("SELECT * FROM account WHERE email = ?")
    .bind(cleanEmail(input.email))
    .first<AccountRow>();
  if (!account || account.status !== "active")
    return fail(401, "CLOUD_LOGIN_FAILED", "Invalid email or password.");
  const ok = await verifyPassword(
    String(input.password || ""),
    account.password_salt,
    account.password_hash,
  );
  if (!ok) return fail(401, "CLOUD_LOGIN_FAILED", "Invalid email or password.");
  const session = await createSession(env, account);
  return json({
    account: publicAccount(account),
    token: session.token,
    expiresAt: session.expiresAt,
  });
}

async function routePasswordResetRequest(
  request: Request,
  env: Env,
): Promise<Response> {
  const input = await body<{ email?: unknown }>(request);
  const email = cleanEmail(input.email);
  if (!email) return fail(400, "CLOUD_EMAIL_REQUIRED", "Email is required.");

  const account = await env.DB.prepare(
    "SELECT id FROM account WHERE email = ? AND status = 'active'",
  )
    .bind(email)
    .first<{ id: string }>();
  if (!account) {
    return fail(404, "CLOUD_ACCOUNT_NOT_FOUND", "Account not found.");
  }

  const code = randomNumericCode();
  const resetToken = randomToken();
  const expiresAt = new Date(Date.now() + passwordResetTtlMs).toISOString();
  const tokenHash = await passwordResetTokenHash(resetToken, env);
  const codeHash = await passwordResetCodeHash(email, resetToken, code, env);

  await env.DB.prepare(
    "INSERT INTO password_reset_code (id, email, code_hash, reset_token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)",
  )
    .bind(randomId("prc"), email, codeHash, tokenHash, expiresAt, nowIso())
    .run();

  const mailError = await sendVerificationEmail(env, email, code, {
    subject: "QiuGe Browser Use 密码重置验证码",
    title: "密码重置验证码",
  });
  if (mailError) return mailError;

  return json({ resetToken, expiresAt });
}

async function routePasswordResetConfirm(
  request: Request,
  env: Env,
): Promise<Response> {
  const input = await body<{
    code?: unknown;
    email?: unknown;
    newPassword?: unknown;
    resetToken?: unknown;
  }>(request);
  const email = cleanEmail(input.email);
  const code = String(input.code || "").trim();
  const resetToken = String(input.resetToken || "").trim();
  const newPassword = String(input.newPassword || "");
  if (!email || !code || !resetToken || newPassword.length < 8) {
    return fail(
      400,
      "CLOUD_PASSWORD_RESET_INVALID",
      "Email, code, resetToken and an 8+ character newPassword are required.",
    );
  }

  const tokenHash = await passwordResetTokenHash(resetToken, env);
  const resetRow = await env.DB.prepare(
    "SELECT * FROM password_reset_code WHERE email = ? AND reset_token_hash = ? ORDER BY created_at DESC LIMIT 1",
  )
    .bind(email, tokenHash)
    .first<PasswordResetCodeRow>();
  if (!resetRow || resetRow.used_at) {
    return fail(
      400,
      "CLOUD_PASSWORD_RESET_INVALID",
      "Invalid or expired reset code.",
    );
  }
  if (new Date(resetRow.expires_at).getTime() <= Date.now()) {
    return fail(
      400,
      "CLOUD_PASSWORD_RESET_EXPIRED",
      "Password reset code has expired.",
    );
  }
  if (resetRow.attempt_count >= maxPasswordResetAttempts) {
    return fail(
      429,
      "CLOUD_PASSWORD_RESET_LOCKED",
      "Too many password reset attempts.",
    );
  }

  const codeHash = await passwordResetCodeHash(email, resetToken, code, env);
  if (codeHash !== resetRow.code_hash) {
    await env.DB.prepare(
      "UPDATE password_reset_code SET attempt_count = attempt_count + 1 WHERE id = ?",
    )
      .bind(resetRow.id)
      .run();
    return fail(
      400,
      "CLOUD_PASSWORD_RESET_INVALID",
      "Invalid or expired reset code.",
    );
  }

  const passwordHash = await hashPassword(newPassword);
  const now = nowIso();
  await env.DB.batch([
    env.DB.prepare(
      "UPDATE account SET password_salt = ?, password_hash = ?, updated_at = ? WHERE email = ? AND status = 'active'",
    ).bind(passwordHash.salt, passwordHash.hash, now, email),
    env.DB.prepare(
      "UPDATE password_reset_code SET used_at = ? WHERE id = ?",
    ).bind(now, resetRow.id),
  ]);

  return json({ ok: true });
}

async function routeMe(auth: AuthContext, env: Env): Promise<Response> {
  const [memberships, workspaces, subscription] = await Promise.all([
    env.DB.prepare(
      "SELECT * FROM workspace_membership WHERE account_id = ? ORDER BY created_at DESC",
    )
      .bind(auth.account.id)
      .all<MembershipRow>(),
    env.DB.prepare(
      "SELECT w.* FROM workspace w JOIN workspace_membership m ON m.workspace_id = w.id WHERE m.account_id = ? ORDER BY w.created_at DESC",
    )
      .bind(auth.account.id)
      .all<WorkspaceRow>(),
    getCurrentSubscription(env, auth.account.id),
  ]);
  return json({
    account: publicAccount(auth.account),
    entitlement: buildAccountEntitlement(auth.account),
    workspaces: (workspaces.results || []).map(publicWorkspace),
    memberships: (memberships.results || []).map(publicMembership),
    subscription: publicSubscription(subscription),
  });
}

async function routeUpdateMe(
  request: Request,
  auth: AuthContext,
  env: Env,
): Promise<Response> {
  const input = await body<{
    displayName?: unknown;
    username?: unknown;
    wechatId?: unknown;
  }>(request);
  const displayName =
    input.displayName === undefined
      ? auth.account.display_name
      : cleanOptionalString(input.displayName);
  const username =
    input.username === undefined
      ? auth.account.username
      : cleanOptionalString(input.username);
  const wechatId =
    input.wechatId === undefined
      ? auth.account.wxid
      : cleanOptionalString(input.wechatId);

  if (username) {
    const existing = await env.DB.prepare(
      "SELECT id FROM account WHERE username = ? AND id != ? LIMIT 1",
    )
      .bind(username, auth.account.id)
      .first<{ id: string }>();
    if (existing) {
      return fail(409, "CLOUD_USERNAME_EXISTS", "Username is already in use.");
    }
  }

  const now = nowIso();
  await env.DB.prepare(
    "UPDATE account SET display_name = ?, username = ?, wxid = ?, updated_at = ? WHERE id = ?",
  )
    .bind(displayName, username, wechatId, now, auth.account.id)
    .run();

  const account = await getAccountById(env, auth.account.id);
  if (!account)
    return fail(404, "CLOUD_ACCOUNT_NOT_FOUND", "Account not found.");
  return routeMe({ ...auth, account }, env);
}

async function routeAvatar(auth: AuthContext, env: Env): Promise<Response> {
  const key = auth.account.avatar_object_key;
  if (!key) return defaultAvatarResponse(auth.account);

  if (!env.AVATAR_BUCKET) {
    return fail(
      503,
      "CLOUD_AVATAR_BUCKET_MISSING",
      "Avatar storage is not configured.",
    );
  }

  const object = await env.AVATAR_BUCKET.get(key);
  if (!object) return defaultAvatarResponse(auth.account);

  const headers = new Headers(corsHeaders);
  object.writeHttpMetadata(headers);
  headers.set(
    "content-type",
    auth.account.avatar_content_type ||
      headers.get("content-type") ||
      "image/png",
  );
  headers.set("cache-control", "private, max-age=300");
  if (object.httpEtag) headers.set("etag", object.httpEtag);
  return new Response(object.body, { headers });
}

async function routeUpdateAvatar(
  request: Request,
  auth: AuthContext,
  env: Env,
): Promise<Response> {
  if (!env.AVATAR_BUCKET) {
    return fail(
      503,
      "CLOUD_AVATAR_BUCKET_MISSING",
      "Avatar storage is not configured.",
    );
  }

  const form = await request.formData().catch(() => null);
  const value = form?.get("file") || form?.get("avatar");
  if (!(value instanceof File)) {
    return fail(400, "CLOUD_AVATAR_FILE_REQUIRED", "Avatar file is required.");
  }

  const contentType = value.type.toLowerCase();
  if (!avatarContentTypes.has(contentType)) {
    return fail(
      400,
      "CLOUD_AVATAR_TYPE_INVALID",
      "Avatar must be a JPG, PNG or WebP image.",
    );
  }
  if (value.size <= 0 || value.size > maxAvatarBytes) {
    return fail(
      400,
      "CLOUD_AVATAR_SIZE_INVALID",
      "Avatar image must be smaller than 2 MB.",
    );
  }

  const extension = avatarFileExtensions[contentType] || "bin";
  const objectKey = `avatars/${auth.account.id}/${randomId("avatar")}.${extension}`;
  const previousKey = auth.account.avatar_object_key;
  const object = await env.AVATAR_BUCKET.put(
    objectKey,
    await value.arrayBuffer(),
    {
      httpMetadata: {
        contentType,
        cacheControl: "private, max-age=300",
      },
      customMetadata: {
        accountId: auth.account.id,
      },
    },
  );
  const now = nowIso();
  await env.DB.prepare(
    "UPDATE account SET avatar_object_key = ?, avatar_content_type = ?, avatar_etag = ?, avatar_updated_at = ?, updated_at = ? WHERE id = ?",
  )
    .bind(objectKey, contentType, object.etag, now, now, auth.account.id)
    .run();

  if (previousKey && previousKey !== objectKey) {
    await env.AVATAR_BUCKET.delete(previousKey).catch((error) => {
      console.warn("Failed to delete previous avatar object:", error);
    });
  }

  const account = await getAccountById(env, auth.account.id);
  if (!account)
    return fail(404, "CLOUD_ACCOUNT_NOT_FOUND", "Account not found.");
  return json({ account: publicAccount(account) });
}

async function routeEmailChangeRequest(
  request: Request,
  auth: AuthContext,
  env: Env,
): Promise<Response> {
  const input = await body<{ email?: unknown }>(request);
  const email = cleanEmail(input.email);
  if (!email) return fail(400, "CLOUD_EMAIL_REQUIRED", "Email is required.");
  if (email === auth.account.email) {
    return fail(
      400,
      "CLOUD_EMAIL_UNCHANGED",
      "New email must be different from the current email.",
    );
  }

  const existing = await env.DB.prepare(
    "SELECT id FROM account WHERE email = ? AND id != ?",
  )
    .bind(email, auth.account.id)
    .first<{ id: string }>();
  if (existing)
    return fail(409, "CLOUD_ACCOUNT_EXISTS", "Account already exists.");

  const code = randomNumericCode();
  const verificationToken = randomToken();
  const expiresAt = new Date(Date.now() + emailVerificationTtlMs).toISOString();
  const tokenHash = await emailVerificationTokenHash(verificationToken, env);
  const codeHash = await emailVerificationCodeHash(
    "email-change",
    email,
    verificationToken,
    code,
    env,
  );

  await env.DB.prepare(
    "INSERT INTO email_verification_code (id, email, purpose, code_hash, verification_token_hash, expires_at, created_at) VALUES (?, ?, 'email-change', ?, ?, ?, ?)",
  )
    .bind(randomId("evc"), email, codeHash, tokenHash, expiresAt, nowIso())
    .run();

  const mailError = await sendVerificationEmail(env, email, code, {
    subject: "QiuGe Browser Use 邮箱变更验证码",
    title: "邮箱变更验证码",
  });
  if (mailError) return mailError;

  return json({ verificationToken, expiresAt });
}

async function routeEmailChangeConfirm(
  request: Request,
  auth: AuthContext,
  env: Env,
): Promise<Response> {
  const input = await body<{
    code?: unknown;
    email?: unknown;
    verificationToken?: unknown;
  }>(request);
  const email = cleanEmail(input.email);
  const code = String(input.code || "").trim();
  const verificationToken = String(input.verificationToken || "").trim();
  if (!email || !code || !verificationToken) {
    return fail(
      400,
      "CLOUD_EMAIL_CHANGE_INVALID",
      "Email, code and verificationToken are required.",
    );
  }

  const existing = await env.DB.prepare(
    "SELECT id FROM account WHERE email = ? AND id != ?",
  )
    .bind(email, auth.account.id)
    .first<{ id: string }>();
  if (existing)
    return fail(409, "CLOUD_ACCOUNT_EXISTS", "Account already exists.");

  const verified = await verifyEmailCode(
    env,
    "email-change",
    email,
    verificationToken,
    code,
  );
  if (verified instanceof Response) return verified;

  const now = nowIso();
  await env.DB.batch([
    env.DB.prepare(
      "UPDATE account SET email = ?, updated_at = ? WHERE id = ?",
    ).bind(email, now, auth.account.id),
    env.DB.prepare(
      "UPDATE email_verification_code SET used_at = ? WHERE id = ?",
    ).bind(now, verified.id),
  ]);

  const account = await getAccountById(env, auth.account.id);
  if (!account)
    return fail(404, "CLOUD_ACCOUNT_NOT_FOUND", "Account not found.");
  return routeMe({ ...auth, account }, env);
}

async function routeCreateWorkspace(
  request: Request,
  auth: AuthContext,
  env: Env,
): Promise<Response> {
  const input = await body<{ name?: unknown }>(request);
  const now = nowIso();
  const workspaceId = randomId("wks");
  const membershipId = randomId("wsm");
  await env.DB.batch([
    env.DB.prepare(
      "INSERT INTO workspace (id, workspace_key, name, mode, status, created_at, updated_at) VALUES (?, ?, ?, 'local', 'active', ?, ?)",
    ).bind(
      workspaceId,
      randomId("local"),
      String(input.name || "新工作台"),
      now,
      now,
    ),
    env.DB.prepare(
      "INSERT INTO workspace_membership (id, account_id, workspace_id, role_key, status, permissions, created_at, updated_at) VALUES (?, ?, ?, 'owner', 'active', ?, ?, ?)",
    ).bind(
      membershipId,
      auth.account.id,
      workspaceId,
      jsonText(["*"]),
      now,
      now,
    ),
  ]);
  return json({ workspaceId, membershipId }, { status: 201 });
}

async function routeBindDevice(
  request: Request,
  auth: AuthContext,
  env: Env,
  workspaceId: string,
): Promise<Response> {
  const membership = await env.DB.prepare(
    "SELECT id FROM workspace_membership WHERE account_id = ? AND workspace_id = ? AND status = 'active'",
  )
    .bind(auth.account.id, workspaceId)
    .first();
  if (!membership)
    return fail(
      403,
      "CLOUD_WORKSPACE_FORBIDDEN",
      "Account is not a member of this workspace.",
    );

  const input = await body<{
    deviceKey?: unknown;
    name?: unknown;
    platform?: unknown;
  }>(request);
  const deviceKey = String(input.deviceKey || "").trim();
  if (!deviceKey)
    return fail(400, "CLOUD_DEVICE_KEY_REQUIRED", "deviceKey is required.");
  const now = nowIso();
  await env.DB.prepare(
    "INSERT INTO device (id, account_id, device_key, name, platform, last_seen_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(account_id, device_key) DO UPDATE SET name = excluded.name, platform = excluded.platform, last_seen_at = excluded.last_seen_at, updated_at = excluded.updated_at",
  )
    .bind(
      randomId("dev"),
      auth.account.id,
      deviceKey,
      String(input.name || "") || null,
      String(input.platform || "") || null,
      now,
      now,
      now,
    )
    .run();
  return json({ ok: true, workspaceId, deviceKey });
}

async function routeAdminOverview(env: Env): Promise<Response> {
  const [
    accounts,
    workspaces,
    subscriptions,
    providerKeys,
    leases,
    usage,
    devices,
    audit,
  ] = await Promise.all([
    env.DB.prepare("SELECT COUNT(*) AS count FROM account").first<{
      count: number;
    }>(),
    env.DB.prepare("SELECT COUNT(*) AS count FROM workspace").first<{
      count: number;
    }>(),
    env.DB.prepare(
      "SELECT COUNT(*) AS count FROM subscription WHERE status = 'active'",
    ).first<{ count: number }>(),
    env.DB.prepare(
      "SELECT COUNT(*) AS count FROM provider_key_pool WHERE status = 'active'",
    ).first<{ count: number }>(),
    env.DB.prepare(
      "SELECT * FROM provider_key_lease ORDER BY created_at DESC LIMIT 8",
    ).all<ProviderKeyLeaseRow>(),
    env.DB.prepare(
      "SELECT * FROM usage_report ORDER BY created_at DESC LIMIT 8",
    ).all<UsageReportRow>(),
    env.DB.prepare(
      "SELECT * FROM device ORDER BY updated_at DESC LIMIT 8",
    ).all<DeviceRow>(),
    env.DB.prepare(
      "SELECT * FROM admin_audit_log ORDER BY created_at DESC LIMIT 12",
    ).all<AdminAuditLogRow>(),
  ]);
  return json({
    metrics: {
      accounts: accounts?.count || 0,
      workspaces: workspaces?.count || 0,
      activeSubscriptions: subscriptions?.count || 0,
      activeProviderKeys: providerKeys?.count || 0,
    },
    recentLeases: (leases.results || []).map(publicProviderKeyLease),
    recentUsageReports: (usage.results || []).map(publicUsageReport),
    recentDevices: (devices.results || []).map(publicDevice),
    auditLogs: (audit.results || []).map(publicAuditLog),
  });
}

function routeAdminEntitlementCatalog(): Response {
  return json(getEntitlementCatalog());
}

async function routeAdminAccounts(
  request: Request,
  auth: AuthContext,
  env: Env,
  id?: string,
): Promise<Response> {
  if (request.method === "GET") {
    const url = new URL(request.url);
    const status = url.searchParams.get("status");
    const rows = id
      ? await env.DB.prepare("SELECT * FROM account WHERE id = ?")
          .bind(id)
          .all<AccountRow>()
      : status
        ? await env.DB.prepare(
            "SELECT * FROM account WHERE status = ? ORDER BY created_at DESC LIMIT 300",
          )
            .bind(status)
            .all<AccountRow>()
        : await env.DB.prepare(
            "SELECT * FROM account ORDER BY created_at DESC LIMIT 300",
          ).all<AccountRow>();
    return json({ accounts: (rows.results || []).map(publicAccount) });
  }

  const input = await body<Record<string, unknown>>(request);
  const accountId = id || String(input.id || "");
  if (!accountId)
    return fail(400, "CLOUD_ACCOUNT_ID_REQUIRED", "Account id is required.");
  const tierKeyInput =
    input.tierKey === undefined ? undefined : String(input.tierKey).trim();
  if (tierKeyInput !== undefined && !isEntitlementTierKey(tierKeyInput)) {
    return fail(
      400,
      "CLOUD_ENTITLEMENT_TIER_INVALID",
      "tierKey must be one of free, plus, or pro.",
    );
  }
  const tierKeyPatch = tierKeyInput as EntitlementTierKey | undefined;
  const moduleAllowKeysPatch =
    input.moduleAllowKeys === undefined
      ? undefined
      : parseModuleKeysPatch(input.moduleAllowKeys, "moduleAllowKeys");
  if (moduleAllowKeysPatch instanceof Response) return moduleAllowKeysPatch;
  const moduleDenyKeysPatch =
    input.moduleDenyKeys === undefined
      ? undefined
      : parseModuleKeysPatch(input.moduleDenyKeys, "moduleDenyKeys");
  if (moduleDenyKeysPatch instanceof Response) return moduleDenyKeysPatch;
  const now = nowIso();
  await env.DB.prepare(
    "UPDATE account SET display_name = COALESCE(?, display_name), username = COALESCE(?, username), status = COALESCE(?, status), tier_key = COALESCE(?, tier_key), module_allow_keys = COALESCE(?, module_allow_keys), module_deny_keys = COALESCE(?, module_deny_keys), updated_at = ? WHERE id = ?",
  )
    .bind(
      input.displayName === undefined ? null : String(input.displayName),
      input.username === undefined ? null : String(input.username),
      input.status === undefined ? null : String(input.status),
      tierKeyPatch === undefined ? null : tierKeyPatch,
      moduleAllowKeysPatch === undefined
        ? null
        : JSON.stringify(moduleAllowKeysPatch),
      moduleDenyKeysPatch === undefined
        ? null
        : JSON.stringify(moduleDenyKeysPatch),
      now,
      accountId,
    )
    .run();
  await writeAdminAudit(
    env,
    auth,
    "account.patch",
    "account",
    accountId,
    input,
  );
  const updatedAccount = await env.DB.prepare(
    "SELECT * FROM account WHERE id = ?",
  )
    .bind(accountId)
    .first<AccountRow>();
  return json({
    ok: true,
    id: accountId,
    account: updatedAccount ? publicAccount(updatedAccount) : null,
  });
}

async function routeAdminWorkspaces(
  request: Request,
  auth: AuthContext,
  env: Env,
  id?: string,
): Promise<Response> {
  if (request.method === "GET") {
    const rows = id
      ? await env.DB.prepare("SELECT * FROM workspace WHERE id = ?")
          .bind(id)
          .all<WorkspaceRow>()
      : await env.DB.prepare(
          "SELECT * FROM workspace ORDER BY created_at DESC LIMIT 300",
        ).all<WorkspaceRow>();
    return json({ workspaces: (rows.results || []).map(publicWorkspace) });
  }

  const input = await body<Record<string, unknown>>(request);
  const now = nowIso();
  if (request.method === "POST") {
    const workspaceId = randomId("wks");
    const workspaceKey = String(input.workspaceKey || randomId("local"));
    await env.DB.prepare(
      "INSERT INTO workspace (id, workspace_key, name, mode, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    )
      .bind(
        workspaceId,
        workspaceKey,
        String(input.name || "新工作台"),
        String(input.mode || "local"),
        String(input.status || "active"),
        now,
        now,
      )
      .run();
    await writeAdminAudit(
      env,
      auth,
      "workspace.create",
      "workspace",
      workspaceId,
      {
        workspaceKey,
      },
    );
    return json({ id: workspaceId, workspaceKey }, { status: 201 });
  }

  const workspaceId = id || String(input.id || "");
  if (!workspaceId)
    return fail(
      400,
      "CLOUD_WORKSPACE_ID_REQUIRED",
      "Workspace id is required.",
    );
  await env.DB.prepare(
    "UPDATE workspace SET name = COALESCE(?, name), mode = COALESCE(?, mode), status = COALESCE(?, status), updated_at = ? WHERE id = ?",
  )
    .bind(
      input.name === undefined ? null : String(input.name),
      input.mode === undefined ? null : String(input.mode),
      input.status === undefined ? null : String(input.status),
      now,
      workspaceId,
    )
    .run();
  await writeAdminAudit(
    env,
    auth,
    "workspace.patch",
    "workspace",
    workspaceId,
    input,
  );
  return json({ ok: true, id: workspaceId });
}

async function routeAdminMemberships(
  request: Request,
  auth: AuthContext,
  env: Env,
  id?: string,
): Promise<Response> {
  if (request.method === "GET") {
    const url = new URL(request.url);
    const accountId = url.searchParams.get("accountId");
    const workspaceId = url.searchParams.get("workspaceId");
    const rows = id
      ? await env.DB.prepare("SELECT * FROM workspace_membership WHERE id = ?")
          .bind(id)
          .all<MembershipRow>()
      : accountId
        ? await env.DB.prepare(
            "SELECT * FROM workspace_membership WHERE account_id = ? ORDER BY created_at DESC",
          )
            .bind(accountId)
            .all<MembershipRow>()
        : workspaceId
          ? await env.DB.prepare(
              "SELECT * FROM workspace_membership WHERE workspace_id = ? ORDER BY created_at DESC",
            )
              .bind(workspaceId)
              .all<MembershipRow>()
          : await env.DB.prepare(
              "SELECT * FROM workspace_membership ORDER BY created_at DESC LIMIT 300",
            ).all<MembershipRow>();
    return json({ memberships: (rows.results || []).map(publicMembership) });
  }

  const input = await body<Record<string, unknown>>(request);
  const now = nowIso();
  if (request.method === "POST") {
    const accountId = String(input.accountId || "");
    const workspaceId = String(input.workspaceId || "");
    if (!accountId || !workspaceId) {
      return fail(
        400,
        "CLOUD_MEMBERSHIP_INVALID",
        "accountId and workspaceId are required.",
      );
    }
    const membershipId = randomId("wsm");
    await env.DB.prepare(
      "INSERT INTO workspace_membership (id, account_id, workspace_id, role_key, status, permissions, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    )
      .bind(
        membershipId,
        accountId,
        workspaceId,
        String(input.roleKey || "member"),
        String(input.status || "active"),
        jsonText(input.permissions || []),
        now,
        now,
      )
      .run();
    await writeAdminAudit(
      env,
      auth,
      "membership.create",
      "membership",
      membershipId,
      { accountId, workspaceId },
    );
    return json({ id: membershipId }, { status: 201 });
  }

  const membershipId = id || String(input.id || "");
  if (!membershipId)
    return fail(
      400,
      "CLOUD_MEMBERSHIP_ID_REQUIRED",
      "Membership id is required.",
    );
  await env.DB.prepare(
    "UPDATE workspace_membership SET role_key = COALESCE(?, role_key), status = COALESCE(?, status), permissions = COALESCE(?, permissions), updated_at = ? WHERE id = ?",
  )
    .bind(
      input.roleKey === undefined ? null : String(input.roleKey),
      input.status === undefined ? null : String(input.status),
      input.permissions === undefined ? null : jsonText(input.permissions),
      now,
      membershipId,
    )
    .run();
  await writeAdminAudit(
    env,
    auth,
    "membership.patch",
    "membership",
    membershipId,
    input,
  );
  return json({ ok: true, id: membershipId });
}

async function routeAdminSessions(
  request: Request,
  auth: AuthContext,
  env: Env,
  id?: string,
): Promise<Response> {
  if (request.method === "GET") {
    const rows = id
      ? await env.DB.prepare("SELECT * FROM session WHERE id = ?")
          .bind(id)
          .all<SessionRow>()
      : await env.DB.prepare(
          "SELECT * FROM session ORDER BY created_at DESC LIMIT 300",
        ).all<SessionRow>();
    return json({ sessions: (rows.results || []).map(publicSession) });
  }

  const input = await body<Record<string, unknown>>(request);
  const sessionId = id || String(input.id || "");
  if (!sessionId)
    return fail(400, "CLOUD_SESSION_ID_REQUIRED", "Session id is required.");
  const now = nowIso();
  await env.DB.prepare(
    "UPDATE session SET revoked_at = COALESCE(?, revoked_at), updated_at = ? WHERE id = ?",
  )
    .bind(
      input.revokedAt === undefined ? now : input.revokedAt || null,
      now,
      sessionId,
    )
    .run();
  await writeAdminAudit(
    env,
    auth,
    "session.revoke",
    "session",
    sessionId,
    input,
  );
  return json({ ok: true, id: sessionId });
}

async function routeAdminDevices(env: Env): Promise<Response> {
  const rows = await env.DB.prepare(
    "SELECT * FROM device ORDER BY updated_at DESC LIMIT 300",
  ).all<DeviceRow>();
  return json({ devices: (rows.results || []).map(publicDevice) });
}

async function routeAdminProviderKeyLeases(env: Env): Promise<Response> {
  const rows = await env.DB.prepare(
    "SELECT * FROM provider_key_lease ORDER BY created_at DESC LIMIT 300",
  ).all<ProviderKeyLeaseRow>();
  return json({
    leases: (rows.results || []).map(publicProviderKeyLease),
  });
}

async function routeAdminUsageReports(env: Env): Promise<Response> {
  const rows = await env.DB.prepare(
    "SELECT * FROM usage_report ORDER BY created_at DESC LIMIT 300",
  ).all<UsageReportRow>();
  return json({
    usageReports: (rows.results || []).map(publicUsageReport),
  });
}

async function routeAdminAuditLogs(env: Env): Promise<Response> {
  const rows = await env.DB.prepare(
    "SELECT * FROM admin_audit_log ORDER BY created_at DESC LIMIT 300",
  ).all<AdminAuditLogRow>();
  return json({ auditLogs: (rows.results || []).map(publicAuditLog) });
}

async function routeAdminSubscriptions(
  request: Request,
  auth: AuthContext,
  env: Env,
  id?: string,
): Promise<Response> {
  if (request.method === "GET") {
    const url = new URL(request.url);
    const accountId = url.searchParams.get("accountId");
    const rows = accountId
      ? await env.DB.prepare(
          "SELECT * FROM subscription WHERE account_id = ? ORDER BY created_at DESC",
        )
          .bind(accountId)
          .all<SubscriptionRow>()
      : await env.DB.prepare(
          "SELECT * FROM subscription ORDER BY created_at DESC LIMIT 200",
        ).all<SubscriptionRow>();
    return json({
      subscriptions: (rows.results || []).map(publicSubscription),
    });
  }

  const input = await body<{
    accountId?: unknown;
    planKey?: unknown;
    status?: unknown;
    expiresAt?: unknown;
    metadata?: unknown;
  }>(request);
  if (request.method === "PATCH") {
    const subscriptionId = id || String((input as { id?: unknown }).id || "");
    if (!subscriptionId)
      return fail(
        400,
        "CLOUD_SUBSCRIPTION_ID_REQUIRED",
        "Subscription id is required.",
      );
    const now = nowIso();
    await env.DB.prepare(
      "UPDATE subscription SET plan_key = COALESCE(?, plan_key), status = COALESCE(?, status), expires_at = COALESCE(?, expires_at), metadata = COALESCE(?, metadata), updated_at = ? WHERE id = ?",
    )
      .bind(
        input.planKey === undefined ? null : String(input.planKey),
        input.status === undefined ? null : String(input.status),
        input.expiresAt === undefined
          ? null
          : input.expiresAt
            ? String(input.expiresAt)
            : null,
        input.metadata === undefined ? null : jsonText(input.metadata || {}),
        now,
        subscriptionId,
      )
      .run();
    await writeAdminAudit(
      env,
      auth,
      "subscription.patch",
      "subscription",
      subscriptionId,
      input,
    );
    return json({ ok: true, id: subscriptionId });
  }

  const accountId = String(input.accountId || auth.account.id);
  const now = nowIso();
  const subscriptionId = randomId("sub");
  await env.DB.prepare(
    "INSERT INTO subscription (id, account_id, plan_key, status, starts_at, expires_at, metadata, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
  )
    .bind(
      subscriptionId,
      accountId,
      String(input.planKey || "pro"),
      String(input.status || "active"),
      now,
      input.expiresAt ? String(input.expiresAt) : null,
      jsonText(input.metadata || {}),
      now,
      now,
    )
    .run();
  await writeAdminAudit(
    env,
    auth,
    "subscription.create",
    "subscription",
    subscriptionId,
    { accountId, planKey: input.planKey || "pro" },
  );
  return json({ id: subscriptionId }, { status: 201 });
}

const textCapabilityAliases = new Set(["text", "chat", "translation"]);
const imageCapabilityAliases = new Set(["image"]);
const visionCapabilityAliases = new Set(["vision", "multimodal"]);
const validProviderPlanKeys = new Set<string>(
  subscriptionPlans.map((plan) => plan.planKey),
);

function readStringList(value: unknown): string[] {
  if (value === undefined || value === null) return [];
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  return String(value)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function validateProviderKeyFields(
  provider: ManagedProviderCatalogEntry,
  input: Record<string, unknown>,
): Response | null {
  const allowedModels =
    input.allowedModels === undefined
      ? []
      : readStringList(input.allowedModels);
  const capabilities =
    input.capabilities === undefined ? [] : readStringList(input.capabilities);
  const planKeys =
    input.planKeys === undefined ? [] : readStringList(input.planKeys);
  const providerModels = new Set(getManagedProviderModels(provider));
  const providerCapabilities = new Set(provider.capabilities);

  const invalidModels = allowedModels.filter(
    (model) => !providerModels.has(model),
  );
  if (invalidModels.length) {
    return fail(
      400,
      "CLOUD_PROVIDER_KEY_MODEL_INVALID",
      `Unsupported model for provider ${provider.id}: ${invalidModels.join(", ")}`,
    );
  }

  const invalidCapabilities = capabilities.filter((capability) => {
    if (textCapabilityAliases.has(capability)) {
      return !providerCapabilities.has("text");
    }
    if (imageCapabilityAliases.has(capability)) {
      return !providerCapabilities.has("image");
    }
    if (visionCapabilityAliases.has(capability)) {
      return !providerCapabilities.has("vision");
    }
    return true;
  });
  if (invalidCapabilities.length) {
    return fail(
      400,
      "CLOUD_PROVIDER_KEY_CAPABILITY_INVALID",
      `Unsupported capability for provider ${provider.id}: ${invalidCapabilities.join(", ")}`,
    );
  }

  const invalidPlanKeys = planKeys.filter(
    (planKey) => !validProviderPlanKeys.has(planKey),
  );
  if (invalidPlanKeys.length) {
    return fail(
      400,
      "CLOUD_PROVIDER_KEY_PLAN_INVALID",
      `Unsupported plan key: ${invalidPlanKeys.join(", ")}`,
    );
  }

  return null;
}

function managedProviderSupportsCapability(
  provider: ManagedProviderCatalogEntry,
  capability: string,
): boolean {
  if (!capability) return true;
  if (capability === "vision" || capability === "multimodal") {
    return provider.capabilities.includes("vision");
  }
  if (capability === "image") return provider.capabilities.includes("image");
  if (
    capability === "text" ||
    capability === "chat" ||
    capability === "translation" ||
    capability === "tool-call"
  ) {
    return provider.capabilities.includes("text");
  }
  return provider.capabilities.includes(
    capability as ManagedProviderCapability,
  );
}

function managedProviderModelsForCapability(
  provider: ManagedProviderCatalogEntry,
  capability: string,
): string[] {
  return capability === "image" ? provider.imageModels : provider.textModels;
}

async function routeProviderKeys(
  request: Request,
  auth: AuthContext,
  env: Env,
  id?: string,
): Promise<Response> {
  if (request.method === "GET") {
    const rows = await env.DB.prepare(
      "SELECT * FROM provider_key_pool ORDER BY created_at DESC",
    ).all<ProviderKeyRow>();
    return json({ providerKeys: (rows.results || []).map(publicProviderKey) });
  }

  const input = await body<Record<string, unknown>>(request);
  const now = nowIso();
  if (request.method === "POST") {
    const providerId = String(input.providerId || "").trim();
    const providerDefinition = MANAGED_PROVIDER_CATALOG_BY_ID[providerId];
    if (!providerDefinition) {
      return fail(
        400,
        "CLOUD_PROVIDER_KEY_PROVIDER_INVALID",
        "Provider route is not configured for managed general AI.",
      );
    }
    const validationError = validateProviderKeyFields(
      providerDefinition,
      input,
    );
    if (validationError) return validationError;
    const allowedModels = readStringList(input.allowedModels);
    const capabilities = readStringList(input.capabilities);
    const planKeys = readStringList(input.planKeys);
    const keyId = randomId("pkey");
    await env.DB.prepare(
      "INSERT INTO provider_key_pool (id, provider_id, label, api_key, status, allowed_models, capabilities, plan_keys, daily_limit, monthly_limit, priority, environment, notes, expires_at, rotation_state, max_lease_ttl_seconds, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    )
      .bind(
        keyId,
        providerId,
        String(input.label || "managed key"),
        String(input.apiKey || ""),
        String(input.status || "active"),
        jsonText(allowedModels),
        jsonText(capabilities),
        jsonText(planKeys),
        input.dailyLimit ?? null,
        input.monthlyLimit ?? null,
        input.priority ?? 0,
        String(input.environment || "production"),
        input.notes === undefined ? null : String(input.notes),
        input.expiresAt ? String(input.expiresAt) : null,
        String(input.rotationState || "current"),
        input.maxLeaseTtlSeconds ?? null,
        now,
        now,
      )
      .run();
    await writeAdminAudit(
      env,
      auth,
      "provider_key.create",
      "provider_key",
      keyId,
      {
        providerId: input.providerId || "",
      },
    );
    return json({ id: keyId }, { status: 201 });
  }

  const keyId = id || String(input.id || "");
  if (!keyId)
    return fail(
      400,
      "CLOUD_PROVIDER_KEY_ID_REQUIRED",
      "Provider key id is required.",
    );
  if (
    input.allowedModels !== undefined ||
    input.capabilities !== undefined ||
    input.planKeys !== undefined
  ) {
    const current = await env.DB.prepare(
      "SELECT * FROM provider_key_pool WHERE id = ?",
    )
      .bind(keyId)
      .first<ProviderKeyRow>();
    if (!current) {
      return fail(
        404,
        "CLOUD_PROVIDER_KEY_NOT_FOUND",
        "Provider key was not found.",
      );
    }
    const providerDefinition =
      MANAGED_PROVIDER_CATALOG_BY_ID[current.provider_id];
    if (!providerDefinition) {
      return fail(
        400,
        "CLOUD_PROVIDER_KEY_PROVIDER_INVALID",
        "Provider route is not configured for managed general AI.",
      );
    }
    const validationError = validateProviderKeyFields(
      providerDefinition,
      input,
    );
    if (validationError) return validationError;
  }
  await env.DB.prepare(
    "UPDATE provider_key_pool SET label = COALESCE(?, label), status = COALESCE(?, status), allowed_models = COALESCE(?, allowed_models), capabilities = COALESCE(?, capabilities), plan_keys = COALESCE(?, plan_keys), daily_limit = COALESCE(?, daily_limit), monthly_limit = COALESCE(?, monthly_limit), priority = COALESCE(?, priority), environment = COALESCE(?, environment), notes = COALESCE(?, notes), expires_at = COALESCE(?, expires_at), rotation_state = COALESCE(?, rotation_state), max_lease_ttl_seconds = COALESCE(?, max_lease_ttl_seconds), updated_at = ? WHERE id = ?",
  )
    .bind(
      input.label === undefined ? null : String(input.label),
      input.status === undefined ? null : String(input.status),
      input.allowedModels === undefined
        ? null
        : jsonText(readStringList(input.allowedModels)),
      input.capabilities === undefined
        ? null
        : jsonText(readStringList(input.capabilities)),
      input.planKeys === undefined
        ? null
        : jsonText(readStringList(input.planKeys)),
      input.dailyLimit ?? null,
      input.monthlyLimit ?? null,
      input.priority ?? null,
      input.environment === undefined ? null : String(input.environment),
      input.notes === undefined ? null : String(input.notes),
      input.expiresAt === undefined
        ? null
        : input.expiresAt
          ? String(input.expiresAt)
          : null,
      input.rotationState === undefined ? null : String(input.rotationState),
      input.maxLeaseTtlSeconds ?? null,
      now,
      keyId,
    )
    .run();
  await writeAdminAudit(
    env,
    auth,
    "provider_key.patch",
    "provider_key",
    keyId,
    input,
  );
  return json({ ok: true, id: keyId });
}

async function routeSubscriptionCheckout(
  request: Request,
  auth: AuthContext,
  env: Env,
): Promise<Response> {
  const input = await body<{ planKey?: unknown }>(request);
  const planKey = String(input.planKey || "").trim();
  const plan = getSubscriptionPlan(planKey);
  if (!plan) {
    return fail(400, "CLOUD_PLAN_INVALID", "Subscription plan is invalid.");
  }

  const now = nowIso();
  const orderId = randomId("pay");
  const expiresAt = new Date(Date.now() + checkoutTtlMs).toISOString();
  await env.DB.prepare(
    "INSERT INTO payment_order (id, account_id, plan_key, amount_cents, currency, status, provider, subscription_id, metadata, paid_at, expires_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  )
    .bind(
      orderId,
      auth.account.id,
      plan.planKey,
      plan.priceCents,
      plan.currency,
      "pending",
      "mock",
      null,
      jsonText({ source: "desktop-subscription" }),
      null,
      expiresAt,
      now,
      now,
    )
    .run();

  const order = await getPaymentOrder(env, orderId, auth.account.id);
  return json(
    {
      order: order ? publicPaymentOrder(order) : null,
      plan: publicPlan(plan),
      payment: {
        mode: "mock",
        status: "pending",
      },
    },
    { status: 201 },
  );
}

async function activateSubscriptionFromOrder(
  env: Env,
  auth: AuthContext,
  order: PaymentOrderRow,
): Promise<SubscriptionRow | null> {
  const plan = getSubscriptionPlan(order.plan_key);
  if (!plan) return null;

  const now = nowIso();
  const paidAt = now;
  const current = await getCurrentSubscription(env, auth.account.id);
  const currentActive = isActiveSubscription(current);
  const currentExpiryTime = current?.expires_at
    ? new Date(current.expires_at).getTime()
    : 0;
  const baseDate =
    currentActive &&
    current?.plan_key === plan.planKey &&
    currentExpiryTime > Date.now()
      ? new Date(current.expires_at!)
      : new Date();
  const expiresAt = addPlanDuration(baseDate, plan.interval).toISOString();

  if (currentActive && current?.plan_key === plan.planKey) {
    await env.DB.batch([
      env.DB.prepare(
        "UPDATE subscription SET expires_at = ?, metadata = ?, updated_at = ? WHERE id = ?",
      ).bind(
        expiresAt,
        jsonText({
          source: "mock-payment",
          latestOrderId: order.id,
          renewedAt: paidAt,
        }),
        now,
        current.id,
      ),
      env.DB.prepare(
        "UPDATE payment_order SET status = 'paid', subscription_id = ?, paid_at = ?, updated_at = ? WHERE id = ?",
      ).bind(current.id, paidAt, now, order.id),
    ]);
    return getCurrentSubscription(env, auth.account.id);
  }

  const subscriptionId = randomId("sub");
  const statements = [
    env.DB.prepare(
      "UPDATE subscription SET status = 'cancelled', updated_at = ? WHERE account_id = ? AND status = 'active'",
    ).bind(now, auth.account.id),
    env.DB.prepare(
      "INSERT INTO subscription (id, account_id, plan_key, status, starts_at, expires_at, metadata, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).bind(
      subscriptionId,
      auth.account.id,
      plan.planKey,
      "active",
      now,
      expiresAt,
      jsonText({ source: "mock-payment", orderId: order.id }),
      now,
      now,
    ),
    env.DB.prepare(
      "UPDATE payment_order SET status = 'paid', subscription_id = ?, paid_at = ?, updated_at = ? WHERE id = ?",
    ).bind(subscriptionId, paidAt, now, order.id),
  ];
  await env.DB.batch(statements);
  return getCurrentSubscription(env, auth.account.id);
}

async function routeCompleteMockPayment(
  auth: AuthContext,
  env: Env,
  orderId: string,
): Promise<Response> {
  if (!orderId) {
    return fail(400, "CLOUD_PAYMENT_ID_REQUIRED", "Payment id is required.");
  }

  const order = await getPaymentOrder(env, orderId, auth.account.id);
  if (!order) {
    return fail(404, "CLOUD_PAYMENT_NOT_FOUND", "Payment order not found.");
  }
  if (order.status === "paid") {
    return json({
      order: publicPaymentOrder(order),
      subscription: publicSubscription(
        await getCurrentSubscription(env, auth.account.id),
      ),
    });
  }
  if (order.status !== "pending") {
    return fail(
      409,
      "CLOUD_PAYMENT_NOT_PAYABLE",
      "Payment order cannot be completed.",
    );
  }
  if (order.expires_at && new Date(order.expires_at).getTime() <= Date.now()) {
    return fail(409, "CLOUD_PAYMENT_EXPIRED", "Payment order is expired.");
  }

  const subscription = await activateSubscriptionFromOrder(env, auth, order);
  const paidOrder = await getPaymentOrder(env, order.id, auth.account.id);
  return json({
    order: paidOrder
      ? publicPaymentOrder(paidOrder)
      : publicPaymentOrder(order),
    subscription: publicSubscription(subscription),
  });
}

async function routeCancelSubscription(
  auth: AuthContext,
  env: Env,
): Promise<Response> {
  const subscription = await getCurrentSubscription(env, auth.account.id);
  if (!isActiveSubscription(subscription)) {
    return json({
      subscription: publicSubscription(subscription),
    });
  }

  const now = nowIso();
  const metadata = parseJson<Record<string, unknown>>(
    subscription?.metadata,
    {},
  );
  await env.DB.prepare(
    "UPDATE subscription SET status = 'cancelled', metadata = ?, updated_at = ? WHERE id = ?",
  )
    .bind(
      jsonText({
        ...metadata,
        cancelledAt: now,
        cancelledBy: "account",
      }),
      now,
      subscription!.id,
    )
    .run();

  return json({
    subscription: publicSubscription(
      await getCurrentSubscription(env, auth.account.id),
    ),
  });
}

async function routeCredentialLease(
  request: Request,
  auth: AuthContext,
  env: Env,
): Promise<Response> {
  const input = await body<{
    providerId?: unknown;
    model?: unknown;
    capability?: unknown;
    sourceEventId?: unknown;
  }>(request);
  const providerId = String(input.providerId || "").trim();

  const subscription = await getCurrentSubscription(env, auth.account.id);
  if (!isActiveSubscription(subscription)) {
    return fail(
      402,
      "CLOUD_SUBSCRIPTION_REQUIRED",
      "Active subscription is required for platform key leases.",
    );
  }

  const rows = providerId
    ? await env.DB.prepare(
        "SELECT * FROM provider_key_pool WHERE provider_id = ? AND status = 'active' AND (expires_at IS NULL OR expires_at > ?) ORDER BY priority DESC, lease_count ASC, created_at ASC",
      )
        .bind(providerId, nowIso())
        .all<ProviderKeyRow>()
    : await env.DB.prepare(
        "SELECT * FROM provider_key_pool WHERE status = 'active' AND (expires_at IS NULL OR expires_at > ?) ORDER BY priority DESC, lease_count ASC, created_at ASC",
      )
        .bind(nowIso())
        .all<ProviderKeyRow>();
  const model = String(input.model || "");
  const capability = String(input.capability || "");
  const normalizedCapability = capability === "tool-call" ? "chat" : capability;
  const planKey = subscription?.plan_key || "";
  const capabilityAliases =
    normalizedCapability === "vision" || normalizedCapability === "multimodal"
      ? ["vision", "multimodal", "chat", "text"]
      : normalizedCapability === "translation"
        ? ["translation", "chat", "text"]
        : normalizedCapability === "chat"
          ? ["chat", "text"]
          : normalizedCapability
            ? [normalizedCapability]
            : [];
  const selected = (rows.results || []).find((row) => {
    const providerDefinition = MANAGED_PROVIDER_CATALOG_BY_ID[row.provider_id];
    if (
      !providerDefinition ||
      !managedProviderSupportsCapability(
        providerDefinition,
        normalizedCapability,
      )
    ) {
      return false;
    }
    const plans = parseJson<string[]>(row.plan_keys, []);
    const models = parseJson<string[]>(row.allowed_models, []);
    const capabilities = parseJson<string[]>(row.capabilities, []);
    const providerModels = managedProviderModelsForCapability(
      providerDefinition,
      normalizedCapability,
    );
    return (
      (plans.length === 0 || plans.includes(planKey)) &&
      (!model || providerModels.includes(model)) &&
      (!model || models.length === 0 || models.includes(model)) &&
      (model ||
        models.length === 0 ||
        models.some((item) => providerModels.includes(item))) &&
      (capabilityAliases.length === 0 ||
        capabilities.length === 0 ||
        capabilities.some((item) => capabilityAliases.includes(item)))
    );
  });
  if (!selected)
    return fail(
      409,
      "CLOUD_PROVIDER_KEY_UNAVAILABLE",
      "No active provider key matches this request.",
    );

  const now = nowIso();
  const defaultTtl = Number(env.LEASE_TTL_SECONDS || "7200");
  const ttl = selected.max_lease_ttl_seconds
    ? Math.min(defaultTtl, selected.max_lease_ttl_seconds)
    : defaultTtl;
  const expiresAt = new Date(
    Date.now() + Math.max(60, ttl) * 1000,
  ).toISOString();
  const leaseId = randomId("lease");
  const allowedModels = parseJson<string[]>(selected.allowed_models, []);
  const capabilities = parseJson<string[]>(selected.capabilities, []);
  const providerDefinition =
    MANAGED_PROVIDER_CATALOG_BY_ID[selected.provider_id];
  if (!providerDefinition) {
    return fail(
      409,
      "CLOUD_PROVIDER_ROUTE_UNSUPPORTED",
      "Provider route is not configured for managed general AI.",
    );
  }
  const defaultModels = managedProviderModelsForCapability(
    providerDefinition,
    normalizedCapability,
  );
  const selectedModel =
    model ||
    allowedModels.find((item) => defaultModels.includes(item)) ||
    defaultModels[0] ||
    allowedModels[0] ||
    "";
  if (!selectedModel) {
    return fail(
      409,
      "CLOUD_PROVIDER_MODEL_UNAVAILABLE",
      "No model is configured for this provider route.",
    );
  }
  const quotaHint = {
    dailyLimit: selected.daily_limit,
    monthlyLimit: selected.monthly_limit,
    leaseTtlSeconds: ttl,
  };
  const quotaKey = getAiCapabilityQuotaKey(normalizedCapability);
  const leaseQuotaHint = {
    ...quotaHint,
    dailyQuotaKey: quotaKey,
  };
  await env.DB.batch([
    env.DB.prepare(
      "INSERT INTO provider_key_lease (id, account_id, provider_key_id, provider_id, requested_capability, expires_at, allowed_models, capabilities, quota_hint, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).bind(
      leaseId,
      auth.account.id,
      selected.id,
      selected.provider_id,
      normalizedCapability || "chat",
      expiresAt,
      jsonText(allowedModels),
      jsonText(capabilities),
      jsonText(leaseQuotaHint),
      now,
    ),
    env.DB.prepare(
      "UPDATE provider_key_pool SET lease_count = lease_count + 1, last_lease_at = ?, updated_at = ? WHERE id = ?",
    ).bind(now, now, selected.id),
  ]);

  return json({
    lease_id: leaseId,
    provider_id: selected.provider_id,
    provider_name: providerDefinition.name,
    provider_type: providerDefinition.type,
    protocol: providerDefinition.type,
    base_url: providerDefinition.baseUrl,
    model: selectedModel,
    api_key: selected.api_key,
    expires_at: expiresAt,
    allowed_models: allowedModels,
    capabilities,
    quota_hint: leaseQuotaHint,
    leaseId,
    providerId: selected.provider_id,
    providerName: providerDefinition.name,
    providerType: providerDefinition.type,
    baseUrl: providerDefinition.baseUrl,
    apiKey: selected.api_key,
    expiresAt,
    allowedModels,
    quotaHint: leaseQuotaHint,
  });
}

async function routeUsageReport(
  request: Request,
  auth: AuthContext,
  env: Env,
): Promise<Response> {
  const input = await body<Record<string, unknown>>(request);
  const now = nowIso();
  const id = randomId("usage");
  await env.DB.prepare(
    "INSERT INTO usage_report (id, account_id, workspace_id, membership_id, lease_id, provider_id, model, capability, input_tokens, output_tokens, status, metadata, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  )
    .bind(
      id,
      auth.account.id,
      input.workspaceId ?? null,
      input.membershipId ?? null,
      input.leaseId ?? null,
      input.providerId ?? null,
      input.model ?? null,
      String(input.capability || "unknown"),
      input.inputTokens ?? null,
      input.outputTokens ?? null,
      String(input.status || "completed"),
      jsonText(input.metadata || {}),
      now,
    )
    .run();
  return json({ id }, { status: 201 });
}

async function routeOfflineSnapshot(
  request: Request,
  auth: AuthContext,
  env: Env,
): Promise<Response> {
  const input = await body<{
    workspaceId?: unknown;
    membershipId?: unknown;
    payload?: unknown;
  }>(request);
  const workspaceId = String(input.workspaceId || "");
  if (!workspaceId)
    return fail(400, "CLOUD_WORKSPACE_REQUIRED", "workspaceId is required.");
  const ttl = Number(env.OFFLINE_SNAPSHOT_TTL_SECONDS || "604800");
  const expiresAt = new Date(
    Date.now() + Math.max(3600, ttl) * 1000,
  ).toISOString();
  const payload = input.payload || {};
  const signature = await signSnapshot(
    { accountId: auth.account.id, workspaceId, payload, expiresAt },
    env,
  );
  const id = randomId("snap");
  await env.DB.prepare(
    "INSERT INTO offline_auth_snapshot (id, account_id, workspace_id, membership_id, payload, signature, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
  )
    .bind(
      id,
      auth.account.id,
      workspaceId,
      input.membershipId ?? null,
      jsonText(payload),
      signature,
      expiresAt,
      nowIso(),
    )
    .run();
  return json({
    id,
    accountId: auth.account.id,
    workspaceId,
    membershipId: input.membershipId ?? null,
    payload,
    signature,
    expiresAt,
  });
}

async function handle(request: Request, env: Env): Promise<Response> {
  if (request.method === "OPTIONS")
    return new Response(null, { headers: corsHeaders });
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";

  if (request.method === "GET" && path === "/api/cloud/health") {
    return json({
      ok: true,
      service: "qiuge-cloud-server",
      storage: "cloudflare-d1",
    });
  }
  if (
    request.method === "POST" &&
    path === "/api/cloud/auth/register-code/request"
  )
    return routeRegisterVerificationRequest(request, env);
  if (request.method === "POST" && path === "/api/cloud/auth/register")
    return routeAuthRegister(request, env);
  if (request.method === "POST" && path === "/api/cloud/auth/login")
    return routeAuthLogin(request, env);
  if (
    request.method === "POST" &&
    path === "/api/cloud/auth/password-reset/request"
  )
    return routePasswordResetRequest(request, env);
  if (
    request.method === "POST" &&
    path === "/api/cloud/auth/password-reset/confirm"
  )
    return routePasswordResetConfirm(request, env);
  if (request.method === "GET" && path === "/api/cloud/subscription/plans")
    return routeSubscriptionPlans();

  const auth = await requireAuth(request, env);
  if (auth instanceof Response) return auth;

  if (request.method === "POST" && path === "/api/cloud/auth/refresh") {
    const session = await createSession(env, auth.account);
    return json({
      account: publicAccount(auth.account),
      token: session.token,
      expiresAt: session.expiresAt,
    });
  }
  if (request.method === "GET" && path === "/api/cloud/me")
    return routeMe(auth, env);
  if (request.method === "PATCH" && path === "/api/cloud/me")
    return routeUpdateMe(request, auth, env);
  if (request.method === "GET" && path === "/api/cloud/me/avatar")
    return routeAvatar(auth, env);
  if (
    (request.method === "PUT" || request.method === "POST") &&
    path === "/api/cloud/me/avatar"
  )
    return routeUpdateAvatar(request, auth, env);
  if (
    request.method === "POST" &&
    path === "/api/cloud/me/email-change/request"
  )
    return routeEmailChangeRequest(request, auth, env);
  if (
    request.method === "POST" &&
    path === "/api/cloud/me/email-change/confirm"
  )
    return routeEmailChangeConfirm(request, auth, env);
  if (request.method === "GET" && path === "/api/cloud/workspaces")
    return routeMe(auth, env);
  if (request.method === "POST" && path === "/api/cloud/workspaces")
    return routeCreateWorkspace(request, auth, env);

  const bindMatch = path.match(
    /^\/api\/cloud\/workspaces\/([^/]+)\/bind-device$/,
  );
  if (request.method === "POST" && bindMatch)
    return routeBindDevice(request, auth, env, bindMatch[1]);

  if (request.method === "GET" && path === "/api/cloud/subscription") {
    return json({
      subscription: publicSubscription(
        await getCurrentSubscription(env, auth.account.id),
      ),
    });
  }
  if (request.method === "POST" && path === "/api/cloud/subscription/checkout")
    return routeSubscriptionCheckout(request, auth, env);
  if (request.method === "POST" && path === "/api/cloud/subscription/cancel")
    return routeCancelSubscription(auth, env);
  const paymentCompleteMatch = path.match(
    /^\/api\/cloud\/subscription\/payments\/([^/]+)\/complete$/,
  );
  if (request.method === "POST" && paymentCompleteMatch)
    return routeCompleteMockPayment(auth, env, paymentCompleteMatch[1]);
  if (request.method === "POST" && path === "/api/cloud/ai/credential-leases")
    return routeCredentialLease(request, auth, env);
  if (request.method === "POST" && path === "/api/cloud/ai/usage-reports")
    return routeUsageReport(request, auth, env);
  if (request.method === "GET" && path === "/api/cloud/quota")
    return routeQuota(auth, env);
  if (request.method === "POST" && path === "/api/cloud/quota/reservations")
    return routeQuotaReservation(request, auth, env);
  if (request.method === "POST" && path === "/api/cloud/offline-snapshots")
    return routeOfflineSnapshot(request, auth, env);

  const accountQuotaPolicyMatch = path.match(
    /^\/api\/cloud\/admin\/accounts\/([^/]+)\/quota-policy$/,
  );
  const providerKeyMatch = path.match(
    /^\/api\/cloud\/admin\/provider-keys(?:\/([^/]+))?$/,
  );
  const subscriptionAdminMatch = path.match(
    /^\/api\/cloud\/admin\/subscriptions(?:\/([^/]+))?$/,
  );
  const accountAdminMatch = path.match(
    /^\/api\/cloud\/admin\/accounts(?:\/([^/]+))?$/,
  );
  const workspaceAdminMatch = path.match(
    /^\/api\/cloud\/admin\/workspaces(?:\/([^/]+))?$/,
  );
  const membershipAdminMatch = path.match(
    /^\/api\/cloud\/admin\/memberships(?:\/([^/]+))?$/,
  );
  const sessionAdminMatch = path.match(
    /^\/api\/cloud\/admin\/sessions(?:\/([^/]+))?$/,
  );
  const isAdminRoute = path.startsWith("/api/cloud/admin/");
  if (isAdminRoute) {
    const adminError = requireAdmin(request, env);
    if (adminError) return adminError;
    if (request.method === "GET" && path === "/api/cloud/admin/overview") {
      return routeAdminOverview(env);
    }
    if (
      request.method === "GET" &&
      path === "/api/cloud/admin/provider-catalog"
    ) {
      return routeAdminProviderCatalog();
    }
    if (
      request.method === "GET" &&
      path === "/api/cloud/admin/entitlement-catalog"
    ) {
      return routeAdminEntitlementCatalog();
    }
    if (
      request.method === "GET" &&
      path === "/api/cloud/admin/quota-policies"
    ) {
      return routeAdminQuotaPolicies(request, auth, env);
    }
    if (
      request.method === "PATCH" &&
      path === "/api/cloud/admin/quota-policies/defaults"
    ) {
      return routeAdminQuotaPolicies(request, auth, env);
    }
    if (accountQuotaPolicyMatch && ["GET", "PATCH"].includes(request.method)) {
      return routeAdminAccountQuotaPolicy(
        request,
        auth,
        env,
        accountQuotaPolicyMatch[1],
      );
    }
    if (accountAdminMatch && ["GET", "PATCH"].includes(request.method)) {
      return routeAdminAccounts(request, auth, env, accountAdminMatch[1]);
    }
    if (
      workspaceAdminMatch &&
      ["GET", "POST", "PATCH"].includes(request.method)
    ) {
      return routeAdminWorkspaces(request, auth, env, workspaceAdminMatch[1]);
    }
    if (
      membershipAdminMatch &&
      ["GET", "POST", "PATCH"].includes(request.method)
    ) {
      return routeAdminMemberships(request, auth, env, membershipAdminMatch[1]);
    }
    if (sessionAdminMatch && ["GET", "PATCH"].includes(request.method)) {
      return routeAdminSessions(request, auth, env, sessionAdminMatch[1]);
    }
    if (request.method === "GET" && path === "/api/cloud/admin/devices") {
      return routeAdminDevices(env);
    }
    if (
      request.method === "GET" &&
      path === "/api/cloud/admin/provider-key-leases"
    ) {
      return routeAdminProviderKeyLeases(env);
    }
    if (request.method === "GET" && path === "/api/cloud/admin/usage-reports") {
      return routeAdminUsageReports(env);
    }
    if (request.method === "GET" && path === "/api/cloud/admin/audit-logs") {
      return routeAdminAuditLogs(env);
    }
    if (providerKeyMatch && ["GET", "POST", "PATCH"].includes(request.method)) {
      return routeProviderKeys(request, auth, env, providerKeyMatch[1]);
    }
    if (
      subscriptionAdminMatch &&
      ["GET", "POST", "PATCH"].includes(request.method)
    ) {
      return routeAdminSubscriptions(
        request,
        auth,
        env,
        subscriptionAdminMatch[1],
      );
    }
  }

  return fail(404, "CLOUD_ROUTE_NOT_FOUND", "Route not found.");
}

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    return handle(request, env).catch((error) => {
      console.error(error);
      return fail(
        500,
        "CLOUD_INTERNAL_ERROR",
        "Cloud server failed to process the request.",
      );
    });
  },
};
