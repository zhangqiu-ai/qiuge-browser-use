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
import type {
  AccountRow,
  AuthContext,
  EmailVerificationCodeRow,
  Env,
  MembershipRow,
  PasswordResetCodeRow,
  ProviderKeyRow,
  SubscriptionRow,
  WorkspaceRow,
} from "./types";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, content-type, x-qiuge-admin-token",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS",
  "Access-Control-Max-Age": "86400",
};

const defaultMailFrom = "QiuGe Helper <no-reply@qiugeapp.zhangqiu.pro>";
const emailVerificationTtlMs = 10 * 60 * 1000;
const passwordResetTtlMs = 10 * 60 * 1000;
const maxPasswordResetAttempts = 5;
const maxEmailVerificationAttempts = 5;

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
  return {
    id: row.id,
    email: row.email,
    username: row.username,
    displayName: row.display_name,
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
      text: `您的 QiuGe Helper ${options.title}是：${code}。验证码 10 分钟内有效。如非本人操作，请忽略此邮件。`,
      html: `<p>您的 QiuGe Helper ${options.title}是：</p><p style="font-size:24px;font-weight:700;letter-spacing:4px">${code}</p><p>验证码 10 分钟内有效。如非本人操作，请忽略此邮件。</p>`,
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
    subject: "QiuGe Helper 注册验证码",
    title: "注册验证码",
  });
  if (mailError) return mailError;

  return json({ verificationToken, expiresAt });
}

async function verifyRegisterEmailCode(
  env: Env,
  email: string,
  verificationToken: string,
  code: string,
): Promise<Response | EmailVerificationCodeRow> {
  const tokenHash = await emailVerificationTokenHash(verificationToken, env);
  const row = await env.DB.prepare(
    "SELECT * FROM email_verification_code WHERE email = ? AND purpose = 'register' AND verification_token_hash = ? ORDER BY created_at DESC LIMIT 1",
  )
    .bind(email, tokenHash)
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
    "register",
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
    subject: "QiuGe Helper 密码重置验证码",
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
    workspaces: (workspaces.results || []).map(publicWorkspace),
    memberships: (memberships.results || []).map(publicMembership),
    subscription: publicSubscription(subscription),
  });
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
  return json({ id: subscriptionId }, { status: 201 });
}

async function routeProviderKeys(
  request: Request,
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
    const keyId = randomId("pkey");
    await env.DB.prepare(
      "INSERT INTO provider_key_pool (id, provider_id, label, api_key, status, allowed_models, capabilities, plan_keys, daily_limit, monthly_limit, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    )
      .bind(
        keyId,
        String(input.providerId || ""),
        String(input.label || "managed key"),
        String(input.apiKey || ""),
        String(input.status || "active"),
        jsonText(input.allowedModels || []),
        jsonText(input.capabilities || []),
        jsonText(input.planKeys || []),
        input.dailyLimit ?? null,
        input.monthlyLimit ?? null,
        now,
        now,
      )
      .run();
    return json({ id: keyId }, { status: 201 });
  }

  const keyId = id || String(input.id || "");
  if (!keyId)
    return fail(
      400,
      "CLOUD_PROVIDER_KEY_ID_REQUIRED",
      "Provider key id is required.",
    );
  await env.DB.prepare(
    "UPDATE provider_key_pool SET label = COALESCE(?, label), status = COALESCE(?, status), allowed_models = COALESCE(?, allowed_models), capabilities = COALESCE(?, capabilities), plan_keys = COALESCE(?, plan_keys), daily_limit = COALESCE(?, daily_limit), monthly_limit = COALESCE(?, monthly_limit), updated_at = ? WHERE id = ?",
  )
    .bind(
      input.label === undefined ? null : String(input.label),
      input.status === undefined ? null : String(input.status),
      input.allowedModels === undefined ? null : jsonText(input.allowedModels),
      input.capabilities === undefined ? null : jsonText(input.capabilities),
      input.planKeys === undefined ? null : jsonText(input.planKeys),
      input.dailyLimit ?? null,
      input.monthlyLimit ?? null,
      now,
      keyId,
    )
    .run();
  return json({ ok: true, id: keyId });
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
  }>(request);
  const providerId = String(input.providerId || "").trim();
  if (!providerId)
    return fail(400, "CLOUD_PROVIDER_REQUIRED", "providerId is required.");

  const subscription = await getCurrentSubscription(env, auth.account.id);
  if (!isActiveSubscription(subscription)) {
    return fail(
      402,
      "CLOUD_SUBSCRIPTION_REQUIRED",
      "Active subscription is required for platform key leases.",
    );
  }

  const rows = await env.DB.prepare(
    "SELECT * FROM provider_key_pool WHERE provider_id = ? AND status = 'active' ORDER BY lease_count ASC, created_at ASC",
  )
    .bind(providerId)
    .all<ProviderKeyRow>();
  const model = String(input.model || "");
  const capability = String(input.capability || "");
  const planKey = subscription?.plan_key || "";
  const selected = (rows.results || []).find((row) => {
    const plans = parseJson<string[]>(row.plan_keys, []);
    const models = parseJson<string[]>(row.allowed_models, []);
    const capabilities = parseJson<string[]>(row.capabilities, []);
    return (
      (plans.length === 0 || plans.includes(planKey)) &&
      (!model || models.length === 0 || models.includes(model)) &&
      (!capability ||
        capabilities.length === 0 ||
        capabilities.includes(capability))
    );
  });
  if (!selected)
    return fail(
      409,
      "CLOUD_PROVIDER_KEY_UNAVAILABLE",
      "No active provider key matches this request.",
    );

  const now = nowIso();
  const ttl = Number(env.LEASE_TTL_SECONDS || "7200");
  const expiresAt = new Date(
    Date.now() + Math.max(60, ttl) * 1000,
  ).toISOString();
  const leaseId = randomId("lease");
  const allowedModels = parseJson<string[]>(selected.allowed_models, []);
  const capabilities = parseJson<string[]>(selected.capabilities, []);
  const quotaHint = {
    dailyLimit: selected.daily_limit,
    monthlyLimit: selected.monthly_limit,
    leaseTtlSeconds: ttl,
  };
  await env.DB.batch([
    env.DB.prepare(
      "INSERT INTO provider_key_lease (id, account_id, provider_key_id, provider_id, expires_at, allowed_models, capabilities, quota_hint, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).bind(
      leaseId,
      auth.account.id,
      selected.id,
      selected.provider_id,
      expiresAt,
      jsonText(allowedModels),
      jsonText(capabilities),
      jsonText(quotaHint),
      now,
    ),
    env.DB.prepare(
      "UPDATE provider_key_pool SET lease_count = lease_count + 1, last_lease_at = ?, updated_at = ? WHERE id = ?",
    ).bind(now, now, selected.id),
  ]);

  return json({
    lease_id: leaseId,
    provider_id: selected.provider_id,
    api_key: selected.api_key,
    expires_at: expiresAt,
    allowed_models: allowedModels,
    capabilities,
    quota_hint: quotaHint,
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
  if (request.method === "POST" && path === "/api/cloud/ai/credential-leases")
    return routeCredentialLease(request, auth, env);
  if (request.method === "POST" && path === "/api/cloud/ai/usage-reports")
    return routeUsageReport(request, auth, env);
  if (request.method === "POST" && path === "/api/cloud/offline-snapshots")
    return routeOfflineSnapshot(request, auth, env);

  const providerKeyMatch = path.match(
    /^\/api\/cloud\/admin\/provider-keys(?:\/([^/]+))?$/,
  );
  const subscriptionAdminMatch = path.match(
    /^\/api\/cloud\/admin\/subscriptions(?:\/([^/]+))?$/,
  );
  if (providerKeyMatch || subscriptionAdminMatch) {
    const adminError = requireAdmin(request, env);
    if (adminError) return adminError;
    if (providerKeyMatch && ["GET", "POST", "PATCH"].includes(request.method)) {
      return routeProviderKeys(request, env, providerKeyMatch[1]);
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
