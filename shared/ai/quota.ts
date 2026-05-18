export type DailyQuotaBucketKey =
  | "ai_chat"
  | "ai_image"
  | "ai_translation"
  | "lan_upload"
  | "lan_download";

export interface DailyQuotaBucketDefinition {
  key: DailyQuotaBucketKey;
  label: string;
  description: string;
  defaultLimit: number;
  unit: "request" | "image" | "file";
}

export interface DailyQuotaSnapshot {
  key: DailyQuotaBucketKey;
  label: string;
  limit: number;
  used: number;
  remaining: number;
  date: string;
  resetAt: string;
  timezone: string;
  source: "default" | "account";
  defaultLimit: number;
  overrideLimit: number | null;
  unit: DailyQuotaBucketDefinition["unit"];
}

export interface DailyQuotaPolicyPatch {
  key: DailyQuotaBucketKey;
  limit: number | null;
}

export const DAILY_QUOTA_TIMEZONE = "Asia/Shanghai";
export const DAILY_QUOTA_TIMEZONE_OFFSET_MINUTES = 8 * 60;

export const DAILY_QUOTA_BUCKETS: readonly DailyQuotaBucketDefinition[] = [
  {
    key: "ai_chat",
    label: "AI 对话",
    description: "托管模型 AI 对话请求次数",
    defaultLimit: 100,
    unit: "request",
  },
  {
    key: "ai_image",
    label: "图片生成",
    description: "托管模型图片生成张数",
    defaultLimit: 5,
    unit: "image",
  },
  {
    key: "ai_translation",
    label: "智能翻译",
    description: "托管模型智能翻译请求次数",
    defaultLimit: 500,
    unit: "request",
  },
  {
    key: "lan_upload",
    label: "局域网上传",
    description: "局域网助手上传文件数量",
    defaultLimit: 200,
    unit: "file",
  },
  {
    key: "lan_download",
    label: "局域网下载",
    description: "局域网助手下载文件数量",
    defaultLimit: 200,
    unit: "file",
  },
] as const;

export const DAILY_QUOTA_BUCKET_KEYS = DAILY_QUOTA_BUCKETS.map(
  (bucket) => bucket.key,
) as DailyQuotaBucketKey[];

export const DEFAULT_DAILY_QUOTA_LIMITS = DAILY_QUOTA_BUCKETS.reduce(
  (limits, bucket) => {
    limits[bucket.key] = bucket.defaultLimit;
    return limits;
  },
  {} as Record<DailyQuotaBucketKey, number>,
);

export const DAILY_QUOTA_BUCKET_BY_KEY = DAILY_QUOTA_BUCKETS.reduce(
  (map, bucket) => {
    map[bucket.key] = bucket;
    return map;
  },
  {} as Record<DailyQuotaBucketKey, DailyQuotaBucketDefinition>,
);

export function isDailyQuotaBucketKey(
  value: unknown,
): value is DailyQuotaBucketKey {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(DAILY_QUOTA_BUCKET_BY_KEY, value)
  );
}

export function normalizeDailyQuotaLimit(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return null;
  return Math.max(0, Math.floor(parsed));
}

export function getDailyQuotaWindow(now = new Date()): {
  date: string;
  resetAt: string;
  timezone: string;
} {
  const shanghaiMs =
    now.getTime() + DAILY_QUOTA_TIMEZONE_OFFSET_MINUTES * 60 * 1000;
  const shanghaiDate = new Date(shanghaiMs);
  const date = shanghaiDate.toISOString().slice(0, 10);
  const nextShanghaiMidnight = Date.UTC(
    shanghaiDate.getUTCFullYear(),
    shanghaiDate.getUTCMonth(),
    shanghaiDate.getUTCDate() + 1,
  );
  const resetAt = new Date(
    nextShanghaiMidnight - DAILY_QUOTA_TIMEZONE_OFFSET_MINUTES * 60 * 1000,
  ).toISOString();
  return {
    date,
    resetAt,
    timezone: DAILY_QUOTA_TIMEZONE,
  };
}

export function getAiCapabilityQuotaKey(
  capability: unknown,
): DailyQuotaBucketKey {
  const normalized = String(capability || "").trim();
  if (normalized === "image") return "ai_image";
  if (normalized === "translation") return "ai_translation";
  return "ai_chat";
}

export function getLanTransferQuotaKey(
  direction: "upload" | "download",
): DailyQuotaBucketKey {
  return direction === "upload" ? "lan_upload" : "lan_download";
}
