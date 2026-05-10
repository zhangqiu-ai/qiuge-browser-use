export type SubscriptionSnapshot = {
  id?: string;
  planKey?: string;
  plan_key?: string;
  status?: string;
  startsAt?: string;
  starts_at?: string;
  expiresAt?: string | null;
  expires_at?: string | null;
};

export const MANAGED_GENERAL_PROVIDER_ID = "managed-general";
export const MANAGED_GENERAL_MODEL = "general-ai";

export const isActiveSubscription = (
  subscription?: Record<string, unknown> | null,
): boolean => {
  const value = subscription as SubscriptionSnapshot | null | undefined;
  if (!value || value.status !== "active") return false;
  const expiresAt = value.expiresAt || value.expires_at;
  return !expiresAt || new Date(expiresAt).getTime() > Date.now();
};

export const getSubscriptionPlanLabel = (
  subscription?: Record<string, unknown> | null,
): string => {
  const value = subscription as SubscriptionSnapshot | null | undefined;
  const planKey = value?.planKey || value?.plan_key;
  if (planKey === "ai_monthly") return "通用 AI 月付";
  if (planKey === "ai_yearly") return "通用 AI 年付";
  return "未订阅";
};

export const getSubscriptionExpiresAt = (
  subscription?: Record<string, unknown> | null,
): string | null => {
  const value = subscription as SubscriptionSnapshot | null | undefined;
  return value?.expiresAt || value?.expires_at || null;
};
