import config from "../../../../config";
import type {
  DailyQuotaBucketKey,
  DailyQuotaSnapshot,
} from "../../../../shared/ai/quota";
import type {
  EntitlementSnapshot,
  EntitlementTierKey,
} from "../../../../shared/auth/entitlements";

export interface CloudAccount {
  id: string;
  email: string;
  avatarUpdatedAt?: string | null;
  displayName?: string | null;
  tierKey?: EntitlementTierKey;
  moduleAllowKeys?: string[];
  moduleDenyKeys?: string[];
  effectiveModuleKeys?: string[];
  allowedRouteKeys?: string[];
  hasAvatar?: boolean;
  status: string;
  username?: string | null;
  wechatId?: string | null;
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
  entitlement: EntitlementSnapshot;
  memberships: CloudMembership[];
  subscription: Record<string, unknown> | null;
  workspaces: CloudWorkspace[];
}

export interface CloudSubscriptionPlan {
  planKey: string;
  name: string;
  priceCents: number;
  currency: string;
  interval: "month" | "year";
}

export interface CloudPaymentOrder {
  id: string;
  accountId: string;
  planKey: string;
  amountCents: number;
  currency: string;
  status: string;
  provider: string;
  subscriptionId?: string | null;
  paidAt?: string | null;
  expiresAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CloudCredentialLease {
  leaseId: string;
  providerId: string;
  providerName?: string;
  providerType: "openai" | "anthropic" | "gemini" | "openai-compatible";
  protocol?: string;
  baseUrl: string;
  model: string;
  apiKey: string;
  expiresAt: string;
  allowedModels: string[];
  capabilities: string[];
  quotaHint?: Record<string, unknown>;
  quota?: CloudQuotaSnapshot;
}

export type CloudQuotaSnapshot = DailyQuotaSnapshot;

export interface CloudQuotaResponse {
  buckets: Array<{
    key: DailyQuotaBucketKey;
    label: string;
    description: string;
    defaultLimit: number;
    unit: "request" | "image" | "file";
  }>;
  quotas: CloudQuotaSnapshot[];
}

export interface CloudQuotaReservationResponse {
  quota: CloudQuotaSnapshot;
  reserved: boolean;
  overage?: number;
}

export class CloudApiError extends Error {
  code?: string;
  status?: number;

  constructor(message: string, code?: string, status?: number) {
    super(message);
    this.name = "CloudApiError";
    this.code = code;
    this.status = status;
  }
}

export interface CloudPasswordResetRequestResponse {
  expiresAt: string;
  resetToken: string;
}

export interface CloudRegisterVerificationResponse {
  expiresAt: string;
  verificationToken: string;
}

export interface CloudEmailChangeResponse {
  expiresAt: string;
  verificationToken: string;
}

export const DEFAULT_CLOUD_SUBSCRIPTION_PLANS: CloudSubscriptionPlan[] = [
  {
    planKey: "ai_monthly",
    name: "General AI Monthly",
    priceCents: 990,
    currency: "CNY",
    interval: "month",
  },
  {
    planKey: "ai_yearly",
    name: "General AI Yearly",
    priceCents: 9900,
    currency: "CNY",
    interval: "year",
  },
];

async function cloudFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers.has("content-type")
  ) {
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
    throw new CloudApiError(message, errorCode, response.status);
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

  updateMe: (
    token: string,
    data: {
      displayName?: string | null;
      username?: string | null;
      wechatId?: string | null;
    },
  ) =>
    cloudFetch<CloudMeResponse>("/api/cloud/me", {
      body: JSON.stringify(data),
      headers: {
        authorization: `Bearer ${token}`,
      },
      method: "PATCH",
    }),

  avatarUrl: async (token: string) => {
    const response = await fetch(
      `${config.cloud.apiBaseUrl}/api/cloud/me/avatar`,
      {
        headers: {
          accept: "image/*",
          authorization: `Bearer ${token}`,
        },
        method: "GET",
      },
    );
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const blob = await response.blob();
    return URL.createObjectURL(blob);
  },

  updateAvatar: async (token: string, file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return cloudFetch<{ account: CloudAccount }>("/api/cloud/me/avatar", {
      body: formData,
      headers: {
        authorization: `Bearer ${token}`,
      },
      method: "POST",
    });
  },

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

  requestEmailChange: (token: string, data: { email: string }) =>
    cloudFetch<CloudEmailChangeResponse>("/api/cloud/me/email-change/request", {
      body: JSON.stringify(data),
      headers: {
        authorization: `Bearer ${token}`,
      },
      method: "POST",
    }),

  confirmEmailChange: (
    token: string,
    data: {
      code: string;
      email: string;
      verificationToken: string;
    },
  ) =>
    cloudFetch<CloudMeResponse>("/api/cloud/me/email-change/confirm", {
      body: JSON.stringify(data),
      headers: {
        authorization: `Bearer ${token}`,
      },
      method: "POST",
    }),

  subscriptionPlans: async () => {
    try {
      return await cloudFetch<{ plans: CloudSubscriptionPlan[] }>(
        "/api/cloud/subscription/plans",
        {
          method: "GET",
        },
      );
    } catch {
      return { plans: DEFAULT_CLOUD_SUBSCRIPTION_PLANS };
    }
  },

  checkoutSubscription: (token: string, data: { planKey: string }) =>
    cloudFetch<{
      order: CloudPaymentOrder;
      plan: CloudSubscriptionPlan;
      payment: { mode: "mock"; status: string };
    }>("/api/cloud/subscription/checkout", {
      body: JSON.stringify(data),
      headers: {
        authorization: `Bearer ${token}`,
      },
      method: "POST",
    }),

  completeMockPayment: (token: string, paymentId: string) =>
    cloudFetch<{
      order: CloudPaymentOrder;
      subscription: Record<string, unknown> | null;
    }>(`/api/cloud/subscription/payments/${paymentId}/complete`, {
      headers: {
        authorization: `Bearer ${token}`,
      },
      method: "POST",
    }),

  cancelSubscription: (token: string) =>
    cloudFetch<{
      subscription: Record<string, unknown> | null;
    }>("/api/cloud/subscription/cancel", {
      headers: {
        authorization: `Bearer ${token}`,
      },
      method: "POST",
    }),

  createCredentialLease: (
    token: string,
    data: {
      providerId?: string;
      model?: string;
      capability?: string;
      sourceEventId?: string;
    },
  ) =>
    cloudFetch<CloudCredentialLease>("/api/cloud/ai/credential-leases", {
      body: JSON.stringify(data),
      headers: {
        authorization: `Bearer ${token}`,
      },
      method: "POST",
    }),

  quota: (token: string) =>
    cloudFetch<CloudQuotaResponse>("/api/cloud/quota", {
      headers: {
        authorization: `Bearer ${token}`,
      },
      method: "GET",
    }),

  reserveQuota: (
    token: string,
    data: {
      quotaKey: DailyQuotaBucketKey;
      amount?: number;
      sourceEventId?: string;
      allowOverage?: boolean;
    },
  ) =>
    cloudFetch<CloudQuotaReservationResponse>("/api/cloud/quota/reservations", {
      body: JSON.stringify(data),
      headers: {
        authorization: `Bearer ${token}`,
      },
      method: "POST",
    }),
};
