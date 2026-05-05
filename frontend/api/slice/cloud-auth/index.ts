import config from "../../../../config";

export interface CloudAccount {
  id: string;
  email: string;
  displayName?: string | null;
  status: string;
}

export interface CloudAuthResponse {
  account: CloudAccount;
  expiresAt: string;
  token: string;
}

export interface CloudMembership {
  id: string;
  workspaceId: string;
  roleKey: string;
  status: string;
  permissions: string[];
}

export interface CloudWorkspace {
  id: string;
  name: string;
  workspaceKey: string;
  status: string;
}

export interface CloudMeResponse {
  account: CloudAccount;
  memberships: CloudMembership[];
  subscription: Record<string, unknown> | null;
  workspaces: CloudWorkspace[];
}

export interface CloudPasswordResetRequestResponse {
  expiresAt: string;
  resetToken: string;
}

export interface CloudRegisterVerificationResponse {
  expiresAt: string;
  verificationToken: string;
}

async function cloudFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }

  const response = await fetch(`${config.cloud.apiBaseUrl}${path}`, {
    ...options,
    headers,
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const errorCode = data?.error?.code;
    const message =
      errorCode === "CLOUD_MAIL_SEND_FAILED"
        ? "发送验证码失败，请检查 Resend 发件域名或发件人配置"
        : data?.error?.message || errorCode || `HTTP ${response.status}`;
    throw new Error(message);
  }
  return data as T;
}

export const cloudAuthApi = {
  login: (data: { email: string; password: string }) =>
    cloudFetch<CloudAuthResponse>("/api/cloud/auth/login", {
      body: JSON.stringify(data),
      method: "POST",
    }),

  me: (token: string) =>
    cloudFetch<CloudMeResponse>("/api/cloud/me", {
      headers: {
        authorization: `Bearer ${token}`,
      },
      method: "GET",
    }),

  requestRegisterVerification: (data: { email: string }) =>
    cloudFetch<CloudRegisterVerificationResponse>(
      "/api/cloud/auth/register-code/request",
      {
        body: JSON.stringify(data),
        method: "POST",
      },
    ),

  register: (data: {
    displayName?: string;
    email: string;
    password: string;
    verificationCode: string;
    verificationToken: string;
  }) =>
    cloudFetch<CloudAuthResponse>("/api/cloud/auth/register", {
      body: JSON.stringify(data),
      method: "POST",
    }),

  requestPasswordReset: (data: { email: string }) =>
    cloudFetch<CloudPasswordResetRequestResponse>(
      "/api/cloud/auth/password-reset/request",
      {
        body: JSON.stringify(data),
        method: "POST",
      },
    ),

  confirmPasswordReset: (data: {
    code: string;
    email: string;
    newPassword: string;
    resetToken: string;
  }) =>
    cloudFetch<{ ok: true }>("/api/cloud/auth/password-reset/confirm", {
      body: JSON.stringify(data),
      method: "POST",
    }),
};
