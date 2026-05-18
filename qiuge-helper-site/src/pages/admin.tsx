import {
  FormEvent,
  ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Head from "@docusaurus/Head";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import Layout from "@theme/Layout";
import type { SiteCustomFields } from "@site/src/data/siteContent";
import {
  getManagedProviderModels,
  MANAGED_PROVIDER_CATALOG,
  MANAGED_PROVIDER_KEY_ENVIRONMENTS,
  MANAGED_PROVIDER_KEY_ROTATION_STATES,
  type ManagedProviderCapability,
  type ManagedProviderCatalogEntry,
} from "../../../shared/ai/providers";
import type { DailyQuotaBucketKey } from "../../../shared/ai/quota";
import {
  ENTITLEMENT_TIER_KEYS,
  type EntitlementSnapshot,
  type EntitlementTierKey,
} from "../../../shared/auth/entitlements";

type CloudAccount = {
  id: string;
  email: string;
  username?: string | null;
  displayName?: string | null;
  tierKey?: EntitlementTierKey;
  moduleAllowKeys?: string[];
  moduleDenyKeys?: string[];
  effectiveModuleKeys?: string[];
  allowedRouteKeys?: string[];
  status: string;
  createdAt?: string;
  updatedAt?: string;
};

type EntitlementCatalog = {
  tiers: Array<{
    key: EntitlementTierKey;
    name: string;
    description: string;
    moduleKeys: string[];
  }>;
  modules: Array<{
    key: string;
    name: string;
    description?: string | null;
    routeKeys: string[];
  }>;
};

type CloudWorkspace = {
  id: string;
  name: string;
  workspaceKey: string;
  mode: string;
  status: string;
  createdAt?: string;
  updatedAt?: string;
};

type CloudMembership = {
  id: string;
  accountId: string;
  workspaceId: string;
  roleKey: string;
  status: string;
  permissions: string[];
};

type CloudSubscription = {
  id: string;
  accountId: string;
  createdAt?: string;
  metadata?: Record<string, unknown>;
  planKey: string;
  status: string;
  startsAt: string;
  expiresAt?: string | null;
  updatedAt?: string;
};

type ProviderKey = {
  id: string;
  providerId: string;
  label: string;
  status: string;
  allowedModels: string[];
  capabilities: string[];
  planKeys: string[];
  dailyLimit?: number | null;
  monthlyLimit?: number | null;
  priority: number;
  environment: string;
  notes?: string | null;
  expiresAt?: string | null;
  rotationState: string;
  maxLeaseTtlSeconds?: number | null;
  leaseCount: number;
  lastLeaseAt?: string | null;
  apiKeyPreview: string;
};

type ProviderCatalogResponse = {
  providers: ManagedProviderCatalogEntry[];
  planOptions: Array<{
    currency: string;
    interval: "month" | "year";
    name: string;
    planKey: string;
    priceCents: number;
  }>;
  environmentOptions: string[];
  rotationStateOptions: string[];
};

type CloudSession = {
  id: string;
  accountId: string;
  status: string;
  expiresAt: string;
  revokedAt?: string | null;
  createdAt?: string;
};

type CloudDevice = {
  id: string;
  accountId: string;
  deviceKey: string;
  name?: string | null;
  platform?: string | null;
  lastSeenAt?: string | null;
};

type CloudLease = {
  id: string;
  accountId: string;
  providerKeyId: string;
  providerId: string;
  status: string;
  expiresAt: string;
  createdAt: string;
  allowedModels: string[];
  capabilities: string[];
  quotaHint?: Record<string, unknown>;
};

type UsageReport = {
  id: string;
  accountId: string;
  workspaceId?: string | null;
  membershipId?: string | null;
  leaseId?: string | null;
  providerId?: string | null;
  model?: string | null;
  capability: string;
  inputTokens?: number | null;
  outputTokens?: number | null;
  status: string;
  createdAt: string;
};

type AuditLog = {
  id: string;
  actorAccountId: string;
  action: string;
  targetType: string;
  targetId: string;
  metadata: Record<string, unknown>;
  createdAt: string;
};

type QuotaPolicyItem = {
  key: DailyQuotaBucketKey;
  label: string;
  description: string;
  unit: "request" | "image" | "file";
  defaultLimit: number;
};

type QuotaSnapshot = {
  key: DailyQuotaBucketKey;
  label: string;
  limit: number;
  used: number;
  remaining: number;
  date: string;
  resetAt: string;
  source: "default" | "account";
  defaultLimit: number;
  overrideLimit: number | null;
  unit: "request" | "image" | "file";
};

type CloudMe = {
  account: CloudAccount;
  entitlement: EntitlementSnapshot;
  memberships: CloudMembership[];
  subscription: CloudSubscription | null;
  workspaces: CloudWorkspace[];
};

type Overview = {
  metrics: {
    accounts: number;
    workspaces: number;
    activeSubscriptions: number;
    activeProviderKeys: number;
  };
  recentLeases: CloudLease[];
  recentUsageReports: UsageReport[];
  recentDevices: CloudDevice[];
  auditLogs: AuditLog[];
};

type Session = {
  adminToken: string;
  expiresAt: string;
  token: string;
};

type AdminSection =
  | "home"
  | "accounts"
  | "workspaces"
  | "memberships"
  | "subscriptions"
  | "providers"
  | "quotas"
  | "leases"
  | "usage"
  | "sessions"
  | "audit";

type AuthMode = "login" | "register";
type AdminLocale = "zh" | "en";

const sessionKey = "qiuge.cloud.admin.session";
const localeKey = "qiuge.cloud.admin.locale";

const adminCopy = {
  zh: {
    auth: {
      adminToken: "Admin Token",
      createAccount: "创建平台账号",
      createDone: "平台账号已创建。输入 Admin Token 后即可登录后台。",
      createMode: "首次创建平台账号",
      createPassword: "密码（至少 8 位）",
      displayName: "显示名称",
      email: "邮箱",
      intro:
        "后台管理仅服务平台运营，前台官网不暴露任何管理能力。登录需要平台账号与 Cloud admin token。",
      loginButton: "登录后台",
      loginConnecting: "连接中...",
      loginDone: "登录成功，后台数据已同步。",
      loginMode: "登录后台",
      password: "平台账号密码",
      platformEmail: "平台账号邮箱",
      requestCode: "发送验证码",
      requestCodeDone: "验证码已发送，请输入邮件中的验证码。",
      switchToCreate: "首次使用？创建平台账号",
      switchToLogin: "已有账号？返回登录",
      verificationCode: "验证码",
    },
    chips: {
      audit: "审计",
      provider: "Provider Key",
      subscription: "订阅",
      workspace: "工作台",
    },
    columns: {
      account: "账号",
      accountId: "账号 ID",
      accountType: "账号类型",
      action: "动作",
      actorAccountId: "操作者",
      capability: "能力",
      createdAt: "创建时间",
      email: "邮箱",
      expiresAt: "过期时间",
      inputTokens: "输入 Token",
      key: "Key",
      membership: "成员关系",
      model: "模型",
      mode: "模式",
      moduleCount: "模块",
      name: "名称",
      operations: "操作",
      outputTokens: "输出 Token",
      plan: "套餐",
      priority: "优先级",
      provider: "Provider",
      providerCapacity: "模型/能力",
      role: "角色",
      session: "会话",
      status: "状态",
      targetId: "目标 ID",
      targetType: "目标类型",
      workspace: "工作台",
    },
    common: {
      allStatus: "全部状态",
      close: "关闭",
      createMembership: "创建成员关系",
      customize: "详情",
      detail: "详情",
      entitlement: "授权",
      endpoint: "接口",
      filterPlaceholder: "筛选当前分区",
      language: "EN",
      loading: "同步中",
      quota: "额度",
      refresh: "刷新",
      rowView: "查看",
      searchPlaceholder: "搜索账号、工作台或 Provider",
      syncedAt: "已同步",
      welcomePrefix: "欢迎",
    },
    empty: {
      accounts: "暂无账号。",
      audit: "暂无审计记录。",
      generic: "暂无数据。",
      leases: "暂无 Key 租约。",
      memberships: "暂无成员关系。",
      providers: "暂无 Provider Key。",
      quotas: "暂无额度配置。",
      sessions: "暂无会话。",
      subscriptions: "暂无订阅。",
      usage: "暂无用量记录。",
      workspaces: "暂无工作台。",
    },
    errors: {
      routeNotFound: "云端接口未部署或路径不可用",
    },
    forms: {
      accountId: "Account ID",
      accountTier: "账号类型",
      allModels: "不限模型",
      apiKey: "API Key",
      capabilities: "能力",
      createSubscription: "创建订阅",
      createWorkspace: "创建工作台",
      dailyLimit: "日上限",
      entitlementAllow: "单账号允许",
      entitlementDeny: "单账号禁用",
      entitlementInherit: "继承账号类型",
      entitlementSubmit: "保存授权",
      entitlementTitle: "账号路由授权",
      environment: "环境",
      expiresAt: "过期时间",
      label: "标签",
      maxLeaseTtl: "最大租约秒数",
      membershipTitle: "创建成员关系",
      metadata: "Metadata JSON",
      monthlyLimit: "月上限",
      models: "模型",
      imageCapability: "图片",
      modelPlaceholder: "选择模型",
      notes: "备注",
      plan: "套餐",
      providerId: "Provider ID",
      providerTitle: "新增 Provider Key",
      quotaAccountTitle: "账号额度覆盖",
      quotaDefaultsTitle: "全局默认额度",
      quotaInherit: "留空继承全局默认",
      quotaSubmit: "保存额度",
      rotationState: "轮换状态",
      status: "状态",
      submitKey: "新增 Key",
      textCapability: "文本",
      subscriptionTitle: "手动开通订阅",
      workspaceKey: "Workspace Key",
      workspaceName: "名称",
      workspaceTitle: "创建工作台",
    },
    groups: {
      control: "控制面",
      operations: "运营",
    },
    home: {
      accountsTable: "平台账号快照",
      accountsTableNote: "按最近更新时间展示关键账号状态",
      auditTrail: "审计追踪",
      stateCoverage: "系统状态覆盖",
      stateCoverageNote: "关键后台对象的当前运行状态",
      balance: "云端总览",
      issueHealthy:
        "当前未发现阻断性告警，后台接口与数据同步保持可用。",
      issueWarning: "部分后台接口返回异常，页面已保留其余可用数据。",
      leasePressure: "租约压力",
      performance: "控制台活动趋势",
      performanceNote: "按关键管理对象和最近运营事件绘制",
      providerHealth: "Provider 健康度",
      recentActivity: "最近审计事件",
      recentActivityNote: "来自后台操作日志的最近动作",
      resourceMix: "资源构成",
      resourceMixNote: "账号、工作台、订阅与 Key 池的当前占比",
      serviceLoad: "运营负载",
      serviceLoadNote: "活跃状态、租约和会话保留情况",
      activeSubscriptions: "活跃订阅",
      accounts: "平台账号",
      workspaces: "工作台",
    },
    sections: {
      home: "总览",
      accounts: "账号",
      workspaces: "工作台",
      memberships: "成员关系",
      subscriptions: "订阅",
      providers: "Provider Key",
      quotas: "额度",
      leases: "Key 租约",
      usage: "用量",
      sessions: "会话",
      audit: "审计",
    },
    status: {
      active: "启用",
      cancelled: "已取消",
      compromised: "已泄露",
      disabled: "停用",
      expired: "已过期",
      pending: "待处理",
      revoked: "已撤销",
    },
    warningsPrefix: "部分后台数据暂不可用",
  },
  en: {
    auth: {
      adminToken: "Admin Token",
      createAccount: "Create platform account",
      createDone: "Platform account created. Enter the Admin Token to sign in.",
      createMode: "Create first platform account",
      createPassword: "Password (at least 8 characters)",
      displayName: "Display name",
      email: "Email",
      intro:
        "Admin is for platform operations only. The public site does not expose management features. Sign-in requires a platform account and Cloud admin token.",
      loginButton: "Sign in",
      loginConnecting: "Connecting...",
      loginDone: "Signed in and synced.",
      loginMode: "Admin sign-in",
      password: "Platform password",
      platformEmail: "Platform email",
      requestCode: "Send code",
      requestCodeDone: "Verification code sent. Enter the code from email.",
      switchToCreate: "First time? Create account",
      switchToLogin: "Have an account? Back to sign-in",
      verificationCode: "Verification code",
    },
    chips: {
      audit: "Audit",
      provider: "Provider Key",
      subscription: "Subscription",
      workspace: "Workspace",
    },
    columns: {
      account: "Account",
      accountId: "Account ID",
      accountType: "Account type",
      action: "Action",
      actorAccountId: "Actor",
      capability: "Capability",
      createdAt: "Created",
      email: "Email",
      expiresAt: "Expires",
      inputTokens: "Input tokens",
      key: "Key",
      membership: "Membership",
      model: "Model",
      mode: "Mode",
      moduleCount: "Modules",
      name: "Name",
      operations: "Actions",
      outputTokens: "Output tokens",
      plan: "Plan",
      priority: "Priority",
      provider: "Provider",
      providerCapacity: "Models/Capabilities",
      role: "Role",
      session: "Session",
      status: "Status",
      targetId: "Target ID",
      targetType: "Target type",
      workspace: "Workspace",
    },
    common: {
      allStatus: "All status",
      close: "Close",
      createMembership: "Create membership",
      customize: "Details",
      detail: "Detail",
      entitlement: "Entitlement",
      endpoint: "Endpoint",
      filterPlaceholder: "Filter current section",
      language: "中文",
      loading: "Syncing",
      quota: "Quota",
      refresh: "Refresh",
      rowView: "View",
      searchPlaceholder: "Search accounts, workspaces, providers",
      syncedAt: "Synced",
      welcomePrefix: "Welcome",
    },
    empty: {
      accounts: "No accounts.",
      audit: "No audit logs.",
      generic: "No data.",
      leases: "No key leases.",
      memberships: "No memberships.",
      providers: "No Provider Keys.",
      quotas: "No quota policies.",
      sessions: "No sessions.",
      subscriptions: "No subscriptions.",
      usage: "No usage reports.",
      workspaces: "No workspaces.",
    },
    errors: {
      routeNotFound: "Cloud endpoint is not deployed or unavailable",
    },
    forms: {
      accountId: "Account ID",
      accountTier: "Account type",
      allModels: "All models",
      apiKey: "API Key",
      capabilities: "Capabilities",
      createSubscription: "Create subscription",
      createWorkspace: "Create workspace",
      dailyLimit: "Daily limit",
      entitlementAllow: "Force allow",
      entitlementDeny: "Force deny",
      entitlementInherit: "Inherit tier",
      entitlementSubmit: "Save entitlement",
      entitlementTitle: "Account route entitlement",
      environment: "Environment",
      expiresAt: "Expires at",
      label: "Label",
      maxLeaseTtl: "Max lease seconds",
      membershipTitle: "Create membership",
      metadata: "Metadata JSON",
      monthlyLimit: "Monthly limit",
      models: "Models",
      imageCapability: "Image",
      modelPlaceholder: "Select model",
      notes: "Notes",
      plan: "Plan",
      providerId: "Provider ID",
      providerTitle: "New Provider Key",
      quotaAccountTitle: "Account quota override",
      quotaDefaultsTitle: "Global default quotas",
      quotaInherit: "Leave empty to inherit the global default",
      quotaSubmit: "Save quota",
      rotationState: "Rotation state",
      status: "Status",
      submitKey: "Add key",
      textCapability: "Text",
      subscriptionTitle: "Manual subscription",
      workspaceKey: "Workspace Key",
      workspaceName: "Name",
      workspaceTitle: "Create workspace",
    },
    groups: {
      control: "Control Plane",
      operations: "Operations",
    },
    home: {
      accountsTable: "Account snapshot",
      accountsTableNote: "Key platform accounts sorted by latest update",
      auditTrail: "Audit trail",
      stateCoverage: "System state coverage",
      stateCoverageNote: "Current operating status for critical admin objects",
      balance: "Cloud balance",
      issueHealthy:
        "No blocking alerts detected. Admin endpoints and sync remain available.",
      issueWarning:
        "Some admin endpoints returned errors. The page keeps the remaining data available.",
      leasePressure: "Lease pressure",
      performance: "Control-plane activity trend",
      performanceNote: "Rendered from key managed entities and recent operations",
      providerHealth: "Provider health",
      recentActivity: "Recent audit events",
      recentActivityNote: "Latest actions from the admin audit log",
      resourceMix: "Resource mix",
      resourceMixNote:
        "Current share of accounts, workspaces, subscriptions, and key pool",
      serviceLoad: "Operational load",
      serviceLoadNote: "Active status, leases, and session retention",
      activeSubscriptions: "Active subscriptions",
      accounts: "Accounts",
      workspaces: "Workspaces",
    },
    sections: {
      home: "Home",
      accounts: "Accounts",
      workspaces: "Workspaces",
      memberships: "Memberships",
      subscriptions: "Subscriptions",
      providers: "Providers",
      quotas: "Quotas",
      leases: "Leases",
      usage: "Usage",
      sessions: "Sessions",
      audit: "Audit",
    },
    status: {
      active: "Active",
      cancelled: "Cancelled",
      compromised: "Compromised",
      disabled: "Disabled",
      expired: "Expired",
      pending: "Pending",
      revoked: "Revoked",
    },
    warningsPrefix: "Some admin data is unavailable",
  },
} satisfies Record<AdminLocale, unknown>;

const navSections: Array<{
  group?: "control" | "operations";
  items: AdminSection[];
}> = [
  { items: ["home", "accounts", "workspaces", "memberships"] },
  { group: "control", items: ["subscriptions", "providers", "quotas"] },
  { group: "operations", items: ["leases", "usage", "sessions", "audit"] },
];

function splitCsv(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

type ProviderKeyFormState = {
  allowedModels: string[];
  apiKey: string;
  capabilities: ManagedProviderCapability[];
  dailyLimit: string;
  environment: string;
  expiresAt: string;
  label: string;
  maxLeaseTtlSeconds: string;
  modelToAdd: string;
  monthlyLimit: string;
  notes: string;
  planKey: string;
  priority: string;
  providerId: string;
  rotationState: string;
};

const defaultProviderCatalog = MANAGED_PROVIDER_CATALOG;

const defaultPlanOptions = [
  {
    planKey: "ai_monthly",
    name: "通用 AI 月度订阅",
    priceCents: 990,
    currency: "CNY",
    interval: "month" as const,
  },
  {
    planKey: "ai_yearly",
    name: "通用 AI 年度订阅",
    priceCents: 9900,
    currency: "CNY",
    interval: "year" as const,
  },
];

const fallbackProviderCatalog: ProviderCatalogResponse = {
  providers: defaultProviderCatalog,
  planOptions: defaultPlanOptions,
  environmentOptions: [...MANAGED_PROVIDER_KEY_ENVIRONMENTS],
  rotationStateOptions: [...MANAGED_PROVIDER_KEY_ROTATION_STATES],
};

function getProviderById(
  providers: ManagedProviderCatalogEntry[],
  providerId: string,
) {
  return (
    providers.find((provider) => provider.id === providerId) || providers[0]
  );
}

function getDefaultCapabilities(
  provider?: ManagedProviderCatalogEntry,
): ManagedProviderCapability[] {
  if (!provider) return ["text"];
  return provider.capabilities.includes("text")
    ? ["text"]
    : provider.capabilities.slice(0, 1);
}

function createDefaultProviderKeyForm(
  providers: ManagedProviderCatalogEntry[] = defaultProviderCatalog,
): ProviderKeyFormState {
  const provider = providers[0];
  return {
    allowedModels: [],
    apiKey: "",
    capabilities: getDefaultCapabilities(provider),
    dailyLimit: "",
    environment: fallbackProviderCatalog.environmentOptions[0],
    expiresAt: "",
    label: provider ? `${provider.id} managed key` : "managed key",
    maxLeaseTtlSeconds: "",
    modelToAdd: "",
    monthlyLimit: "",
    notes: "",
    planKey: fallbackProviderCatalog.planOptions[0].planKey,
    priority: "0",
    providerId: provider?.id || "openai",
    rotationState: fallbackProviderCatalog.rotationStateOptions[0],
  };
}

function reconcileProviderKeyForm(
  current: ProviderKeyFormState,
  providers: ManagedProviderCatalogEntry[],
): ProviderKeyFormState {
  const provider = getProviderById(providers, current.providerId);
  if (!provider) return current;
  const validModels = new Set(getManagedProviderModels(provider));
  const allowedModels = current.allowedModels.filter((model) =>
    validModels.has(model),
  );
  const capabilities = current.capabilities.filter((capability) =>
    provider.capabilities.includes(capability),
  );
  const nextCapabilities = capabilities.length
    ? capabilities
    : getDefaultCapabilities(provider);

  if (
    provider.id === current.providerId &&
    allowedModels.length === current.allowedModels.length &&
    nextCapabilities.length === current.capabilities.length
  ) {
    return current;
  }

  return {
    ...current,
    allowedModels,
    capabilities: nextCapabilities,
    modelToAdd: "",
    providerId: provider.id,
  };
}

function compactDate(value?: string | null): string {
  if (!value) return "-";
  return value.replace("T", " ").replace(/\.\d{3}Z$/, "");
}

function formatAdminDate(
  value: string | number | Date,
  locale: AdminLocale,
  options: Intl.DateTimeFormatOptions,
): string {
  const date = value instanceof Date ? value : new Date(value);
  return new Intl.DateTimeFormat(
    locale === "zh" ? "zh-CN" : "en-US",
    options,
  ).format(date);
}

function formatCompactNumber(value: number, locale: AdminLocale): string {
  return new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en-US", {
    maximumFractionDigits: 1,
    notation: "compact",
  }).format(value);
}

function extractHostLabel(url: string): string {
  return url.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

function getAvatarLabel(account?: CloudAccount | null): string {
  const source = account?.displayName?.trim() || account?.email?.trim() || "A";
  const words = source
    .split(/[\s@._-]+/)
    .map((item) => item.trim())
    .filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0] || ""}${words[1][0] || ""}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function asJson(value: unknown): string {
  return JSON.stringify(value ?? {}, null, 2);
}

function formatError(error: unknown, locale: AdminLocale): string {
  const message = (error as Error).message || "请求失败";
  if (message === "Route not found.") {
    return adminCopy[locale].errors.routeNotFound;
  }
  return message;
}

async function parseResponse<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      data?.error?.message || data?.error?.code || `HTTP ${response.status}`;
    throw new Error(message);
  }
  return data as T;
}

function normalizeTierKey(value: unknown): EntitlementTierKey {
  return ENTITLEMENT_TIER_KEYS.includes(value as EntitlementTierKey)
    ? (value as EntitlementTierKey)
    : "free";
}

function Field({ label, children }: { children: ReactNode; label: string }) {
  return (
    <label className="qg-admin-field">
      <span>{label}</span>
      {children}
    </label>
  );
}

function Icon({ name }: { name: string }) {
  const common = {
    fill: "none",
    stroke: "currentColor",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    strokeWidth: 1.8,
    viewBox: "0 0 24 24",
  };
  const paths: Record<string, ReactNode> = {
    home: <path d="M3.5 11.5 12 4l8.5 7.5M6 10.5V20h12v-9.5M10 20v-5h4v5" />,
    accounts: <path d="M16 11a4 4 0 1 0-8 0m-4 9a8 8 0 0 1 16 0" />,
    workspaces: <path d="M4 5h16v5H4zM4 14h7v5H4zM15 14h5v5h-5z" />,
    memberships: (
      <path d="M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3 20a5 5 0 0 1 10 0m-2 0a5 5 0 0 1 10 0" />
    ),
    subscriptions: (
      <path d="M4 7h16M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm3 9h6m-6 4h3" />
    ),
    providers: <path d="M12 3v18m7-14H5m14 10H5m2-10 3 5-3 5m10-10-3 5 3 5" />,
    quotas: <path d="M5 19V5m0 14h14M8 15l3-3 2 2 5-6M8 19v-4m5 4v-5m5 5V8" />,
    leases: <path d="M8 12h8m-4-4v8M5 4h14v16H5z" />,
    usage: <path d="M4 19V5m0 14h16M8 16v-5m4 5V8m4 8v-9" />,
    sessions: <path d="M4 5h16v10H4zM9 19h6m-3-4v4" />,
    audit: <path d="M7 4h10l3 3v13H7zM17 4v4h4M10 12h7m-7 4h5" />,
    search: (
      <path d="m21 21-4.2-4.2M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15Z" />
    ),
    refresh: (
      <path d="M20 6v5h-5M4 18v-5h5M18 9a7 7 0 0 0-11.7-3M6 15a7 7 0 0 0 11.7 3" />
    ),
    bell: <path d="M18 16v-5a6 6 0 1 0-12 0v5l-2 2h16ZM10 20h4" />,
    eye: (
      <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Zm9.5 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
    ),
    plus: <path d="M12 5v14M5 12h14" />,
    dots: <path d="M12 5.5v.01M12 12v.01M12 18.5v.01" />,
  };
  return (
    <svg aria-hidden="true" {...common}>
      {paths[name] || paths.home}
    </svg>
  );
}

function Status({
  labels,
  value,
}: {
  labels: Record<string, string>;
  value?: string | null;
}) {
  const normalized = value || "-";
  return (
    <span className={`qg-admin-status qg-admin-status--${normalized}`}>
      {labels[normalized] || normalized}
    </span>
  );
}

function EmptyRow({ colSpan, label }: { colSpan: number; label: string }) {
  return (
    <tr>
      <td className="qg-admin-empty" colSpan={colSpan}>
        {label}
      </td>
    </tr>
  );
}

export default function AdminPage() {
  const { siteConfig } = useDocusaurusContext();
  const fields = siteConfig.customFields as SiteCustomFields;
  const apiBase = fields.cloudApiBaseUrl;

  const [session, setSession] = useState<Session | null>(null);
  const sessionRef = useRef<Session | null>(null);
  const didRestoreSession = useRef(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [adminToken, setAdminToken] = useState("");
  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const [locale, setLocale] = useState<AdminLocale>("zh");
  const [registerForm, setRegisterForm] = useState({
    code: "",
    displayName: "",
    email: "",
    password: "",
    verificationToken: "",
  });
  const [activeSection, setActiveSection] = useState<AdminSection>("home");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [message, setMessage] = useState("");
  const [loadWarnings, setLoadWarnings] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [me, setMe] = useState<CloudMe | null>(null);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [accounts, setAccounts] = useState<CloudAccount[]>([]);
  const [workspaces, setWorkspaces] = useState<CloudWorkspace[]>([]);
  const [memberships, setMemberships] = useState<CloudMembership[]>([]);
  const [providerKeys, setProviderKeys] = useState<ProviderKey[]>([]);
  const [providerCatalog, setProviderCatalog] = useState(
    fallbackProviderCatalog,
  );
  const [entitlementCatalog, setEntitlementCatalog] =
    useState<EntitlementCatalog>({ modules: [], tiers: [] });
  const [quotaPolicies, setQuotaPolicies] = useState<QuotaPolicyItem[]>([]);
  const [quotaForm, setQuotaForm] = useState<Record<string, string>>({});
  const [accountQuotaEditor, setAccountQuotaEditor] = useState<{
    account: CloudAccount;
    quotas: QuotaSnapshot[];
    values: Record<string, string>;
  } | null>(null);
  const [accountEntitlementEditor, setAccountEntitlementEditor] = useState<{
    account: CloudAccount;
    moduleAllowKeys: string[];
    moduleDenyKeys: string[];
    tierKey: EntitlementTierKey;
  } | null>(null);
  const [subscriptions, setSubscriptions] = useState<CloudSubscription[]>([]);
  const [sessions, setSessions] = useState<CloudSession[]>([]);
  const [devices, setDevices] = useState<CloudDevice[]>([]);
  const [leases, setLeases] = useState<CloudLease[]>([]);
  const [usageReports, setUsageReports] = useState<UsageReport[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [selectedDetail, setSelectedDetail] = useState<unknown>(null);
  const [keyForm, setKeyForm] = useState(() => createDefaultProviderKeyForm());
  const [subscriptionForm, setSubscriptionForm] = useState({
    accountId: "",
    expiresAt: "",
    metadata: "{}",
    planKey: "pro",
    status: "active",
  });
  const [workspaceForm, setWorkspaceForm] = useState({
    mode: "local",
    name: "",
    status: "active",
    workspaceKey: "",
  });
  const [membershipForm, setMembershipForm] = useState({
    accountId: "",
    permissions: "*",
    roleKey: "member",
    status: "active",
    workspaceId: "",
  });
  const copy = adminCopy[locale];
  const endpointHost = extractHostLabel(apiBase);

  useEffect(() => {
    document.body.classList.add("qg-admin-route-body");
    return () => document.body.classList.remove("qg-admin-route-body");
  }, []);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const stored = window.localStorage.getItem(localeKey);
    if (stored === "zh" || stored === "en") {
      setLocale(stored);
    }
  }, []);

  useEffect(() => {
    setKeyForm((current) =>
      reconcileProviderKeyForm(current, providerCatalog.providers),
    );
  }, [providerCatalog.providers]);

  function toggleLocale() {
    const nextLocale = locale === "zh" ? "en" : "zh";
    setLocale(nextLocale);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(localeKey, nextLocale);
    }
  }

  const cloudFetch = useCallback(
    async <T,>(
      path: string,
      options: RequestInit = {},
      explicitSession = sessionRef.current,
    ): Promise<T> => {
      const headers = new Headers(options.headers);
      if (explicitSession) {
        headers.set("authorization", `Bearer ${explicitSession.token}`);
        headers.set("x-qiuge-admin-token", explicitSession.adminToken);
      }
      if (options.body && !headers.has("content-type")) {
        headers.set("content-type", "application/json");
      }
      return parseResponse<T>(
        await fetch(`${apiBase}${path}`, { ...options, headers }),
      );
    },
    [apiBase],
  );

  const refreshWithSession = useCallback(
    async (nextSession: Session) => {
      setLoading(true);
      setMessage("");
      setLoadWarnings([]);
      try {
        const [
          meResult,
          overviewResult,
          accountResult,
          workspaceResult,
          membershipResult,
          providerKeyResult,
          providerCatalogResult,
          entitlementCatalogResult,
          quotaPolicyResult,
          subscriptionResult,
          sessionResult,
          deviceResult,
          leaseResult,
          usageResult,
          auditResult,
        ] = await Promise.allSettled([
          cloudFetch<CloudMe>("/api/cloud/me", {}, nextSession),
          cloudFetch<Overview>("/api/cloud/admin/overview", {}, nextSession),
          cloudFetch<{ accounts: CloudAccount[] }>(
            "/api/cloud/admin/accounts",
            {},
            nextSession,
          ),
          cloudFetch<{ workspaces: CloudWorkspace[] }>(
            "/api/cloud/admin/workspaces",
            {},
            nextSession,
          ),
          cloudFetch<{ memberships: CloudMembership[] }>(
            "/api/cloud/admin/memberships",
            {},
            nextSession,
          ),
          cloudFetch<{ providerKeys: ProviderKey[] }>(
            "/api/cloud/admin/provider-keys",
            {},
            nextSession,
          ),
          cloudFetch<ProviderCatalogResponse>(
            "/api/cloud/admin/provider-catalog",
            {},
            nextSession,
          ),
          cloudFetch<EntitlementCatalog>(
            "/api/cloud/admin/entitlement-catalog",
            {},
            nextSession,
          ),
          cloudFetch<{
            buckets: QuotaPolicyItem[];
            quotas: QuotaPolicyItem[];
          }>("/api/cloud/admin/quota-policies", {}, nextSession),
          cloudFetch<{ subscriptions: CloudSubscription[] }>(
            "/api/cloud/admin/subscriptions",
            {},
            nextSession,
          ),
          cloudFetch<{ sessions: CloudSession[] }>(
            "/api/cloud/admin/sessions",
            {},
            nextSession,
          ),
          cloudFetch<{ devices: CloudDevice[] }>(
            "/api/cloud/admin/devices",
            {},
            nextSession,
          ),
          cloudFetch<{ leases: CloudLease[] }>(
            "/api/cloud/admin/provider-key-leases",
            {},
            nextSession,
          ),
          cloudFetch<{ usageReports: UsageReport[] }>(
            "/api/cloud/admin/usage-reports",
            {},
            nextSession,
          ),
          cloudFetch<{ auditLogs: AuditLog[] }>(
            "/api/cloud/admin/audit-logs",
            {},
            nextSession,
          ),
        ]);
        if (meResult.status === "rejected") {
          throw new Error(formatError(meResult.reason, locale));
        }
        const warnings: string[] = [];
        const read = <T,>(
          result: PromiseSettledResult<T>,
          label: string,
          fallback: T,
        ): T => {
          if (result.status === "fulfilled") return result.value;
          warnings.push(`${label}: ${formatError(result.reason, locale)}`);
          return fallback;
        };
        const meData = meResult.value;
        const overviewData = read<Overview | null>(
          overviewResult,
          "总览",
          null,
        );
        const accountData = read<{ accounts: CloudAccount[] }>(
          accountResult,
          "账号",
          { accounts: [] },
        );
        const workspaceData = read<{ workspaces: CloudWorkspace[] }>(
          workspaceResult,
          "工作台",
          { workspaces: [] },
        );
        const membershipData = read<{ memberships: CloudMembership[] }>(
          membershipResult,
          "成员关系",
          { memberships: [] },
        );
        const providerKeyData = read<{ providerKeys: ProviderKey[] }>(
          providerKeyResult,
          "Provider Key",
          { providerKeys: [] },
        );
        const providerCatalogData = read<ProviderCatalogResponse>(
          providerCatalogResult,
          "Provider Catalog",
          fallbackProviderCatalog,
        );
        const entitlementCatalogData = read<EntitlementCatalog>(
          entitlementCatalogResult,
          locale === "zh" ? "授权目录" : "Entitlement catalog",
          { modules: [], tiers: [] },
        );
        const subscriptionData = read<{ subscriptions: CloudSubscription[] }>(
          subscriptionResult,
          "订阅",
          { subscriptions: [] },
        );
        const quotaPolicyData = read<{
          buckets: QuotaPolicyItem[];
          quotas: QuotaPolicyItem[];
        }>(quotaPolicyResult, "额度", { buckets: [], quotas: [] });
        const sessionData = read<{ sessions: CloudSession[] }>(
          sessionResult,
          "会话",
          { sessions: [] },
        );
        const deviceData = read<{ devices: CloudDevice[] }>(
          deviceResult,
          "设备",
          { devices: [] },
        );
        const leaseData = read<{ leases: CloudLease[] }>(leaseResult, "租约", {
          leases: [],
        });
        const usageData = read<{ usageReports: UsageReport[] }>(
          usageResult,
          "用量",
          { usageReports: [] },
        );
        const auditData = read<{ auditLogs: AuditLog[] }>(auditResult, "审计", {
          auditLogs: [],
        });
        setMe(meData);
        setOverview(overviewData);
        setAccounts(accountData.accounts || []);
        setWorkspaces(workspaceData.workspaces || []);
        setMemberships(membershipData.memberships || []);
        setProviderKeys(providerKeyData.providerKeys || []);
        setProviderCatalog(providerCatalogData);
        setEntitlementCatalog(entitlementCatalogData);
        setQuotaPolicies(
          quotaPolicyData.quotas || quotaPolicyData.buckets || [],
        );
        setQuotaForm(
          Object.fromEntries(
            (quotaPolicyData.quotas || []).map((quota) => [
              quota.key,
              String(quota.defaultLimit),
            ]),
          ),
        );
        setSubscriptions(subscriptionData.subscriptions || []);
        setSessions(sessionData.sessions || []);
        setDevices(deviceData.devices || []);
        setLeases(leaseData.leases || []);
        setUsageReports(usageData.usageReports || []);
        setAuditLogs(auditData.auditLogs || []);
        setSubscriptionForm((current) => ({
          ...current,
          accountId: current.accountId || meData.account.id,
        }));
        setLoadWarnings(warnings);
        if (warnings.length) {
          setMessage(copy.warningsPrefix);
        }
      } catch (error) {
        setMessage(formatError(error, locale));
      } finally {
        setLoading(false);
      }
    },
    [cloudFetch, copy.warningsPrefix, locale],
  );

  async function refresh(nextSession = session) {
    if (!nextSession) return;
    await refreshWithSession(nextSession);
  }

  useEffect(() => {
    if (didRestoreSession.current) return;
    didRestoreSession.current = true;
    if (typeof window === "undefined") return;
    const raw = window.localStorage.getItem(sessionKey);
    if (!raw) return;
    try {
      const stored = JSON.parse(raw) as Session;
      setSession(stored);
      void refreshWithSession(stored);
    } catch {
      window.localStorage.removeItem(sessionKey);
    }
  }, [refreshWithSession]);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    try {
      const login = await parseResponse<{ expiresAt: string; token: string }>(
        await fetch(`${apiBase}/api/cloud/auth/login`, {
          body: JSON.stringify({ email, password }),
          headers: { "content-type": "application/json" },
          method: "POST",
        }),
      );
      const nextSession = {
        adminToken,
        expiresAt: login.expiresAt,
        token: login.token,
      };
      setSession(nextSession);
      window.localStorage.setItem(sessionKey, JSON.stringify(nextSession));
      await refreshWithSession(nextSession);
      setMessage((current) =>
        current ? `${copy.auth.loginDone} ${current}` : copy.auth.loginDone,
      );
    } catch (error) {
      setMessage(formatError(error, locale));
    } finally {
      setLoading(false);
    }
  }

  async function requestRegisterCode() {
    setLoading(true);
    setMessage("");
    try {
      const result = await parseResponse<{ verificationToken: string }>(
        await fetch(`${apiBase}/api/cloud/auth/register-code/request`, {
          body: JSON.stringify({ email: registerForm.email }),
          headers: { "content-type": "application/json" },
          method: "POST",
        }),
      );
      setRegisterForm((current) => ({
        ...current,
        verificationToken: result.verificationToken,
      }));
      setMessage(copy.auth.requestCodeDone);
    } catch (error) {
      setMessage(formatError(error, locale));
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    try {
      const registered = await parseResponse<{ account: CloudAccount }>(
        await fetch(`${apiBase}/api/cloud/auth/register`, {
          body: JSON.stringify({
            displayName: registerForm.displayName || undefined,
            email: registerForm.email,
            password: registerForm.password,
            verificationCode: registerForm.code,
            verificationToken: registerForm.verificationToken,
          }),
          headers: { "content-type": "application/json" },
          method: "POST",
        }),
      );
      setEmail(registered.account.email);
      setPassword(registerForm.password);
      setAuthMode("login");
      setMessage(copy.auth.createDone);
    } catch (error) {
      setMessage(formatError(error, locale));
    } finally {
      setLoading(false);
    }
  }

  function logout() {
    setSession(null);
    setMe(null);
    if (typeof window !== "undefined")
      window.localStorage.removeItem(sessionKey);
  }

  async function createProviderKey(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    try {
      await cloudFetch("/api/cloud/admin/provider-keys", {
        body: JSON.stringify({
          allowedModels: keyForm.allowedModels,
          apiKey: keyForm.apiKey,
          capabilities: keyForm.capabilities,
          dailyLimit: keyForm.dailyLimit ? Number(keyForm.dailyLimit) : null,
          environment: keyForm.environment,
          expiresAt: keyForm.expiresAt || null,
          label: keyForm.label || `${keyForm.providerId} managed key`,
          maxLeaseTtlSeconds: keyForm.maxLeaseTtlSeconds
            ? Number(keyForm.maxLeaseTtlSeconds)
            : null,
          monthlyLimit: keyForm.monthlyLimit
            ? Number(keyForm.monthlyLimit)
            : null,
          notes: keyForm.notes || null,
          planKeys: keyForm.planKey ? [keyForm.planKey] : [],
          priority: Number(keyForm.priority || 0),
          providerId: keyForm.providerId,
          rotationState: keyForm.rotationState,
          status: "active",
        }),
        method: "POST",
      });
      setKeyForm((current) => ({
        ...current,
        allowedModels: [],
        apiKey: "",
        label: `${current.providerId} managed key`,
        modelToAdd: "",
        notes: "",
      }));
      setMessage("Provider Key 已创建。");
      await refresh();
    } catch (error) {
      setMessage(formatError(error, locale));
    } finally {
      setLoading(false);
    }
  }

  async function patch(
    path: string,
    bodyValue: Record<string, unknown>,
    success: string,
  ) {
    setLoading(true);
    setMessage("");
    try {
      await cloudFetch(path, {
        body: JSON.stringify(bodyValue),
        method: "PATCH",
      });
      setMessage(success);
      await refresh();
    } catch (error) {
      setMessage(formatError(error, locale));
    } finally {
      setLoading(false);
    }
  }

  async function saveDefaultQuotas(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    try {
      await cloudFetch("/api/cloud/admin/quota-policies/defaults", {
        body: JSON.stringify({
          limits: Object.fromEntries(
            quotaPolicies.map((quota) => [
              quota.key,
              Number(quotaForm[quota.key] || 0),
            ]),
          ),
        }),
        method: "PATCH",
      });
      setMessage(
        locale === "zh" ? "全局默认额度已更新。" : "Default quotas updated.",
      );
      await refresh();
    } catch (error) {
      setMessage(formatError(error, locale));
    } finally {
      setLoading(false);
    }
  }

  async function openAccountQuotaEditor(account: CloudAccount) {
    setAccountEntitlementEditor(null);
    setLoading(true);
    setMessage("");
    try {
      const result = await cloudFetch<{
        account: CloudAccount;
        quotas: QuotaSnapshot[];
      }>(`/api/cloud/admin/accounts/${account.id}/quota-policy`);
      setAccountQuotaEditor({
        account: result.account || account,
        quotas: result.quotas || [],
        values: Object.fromEntries(
          (result.quotas || []).map((quota) => [
            quota.key,
            quota.overrideLimit === null ? "" : String(quota.overrideLimit),
          ]),
        ),
      });
      setActiveSection("accounts");
    } catch (error) {
      setMessage(formatError(error, locale));
    } finally {
      setLoading(false);
    }
  }

  function openAccountEntitlementEditor(account: CloudAccount) {
    setAccountQuotaEditor(null);
    setAccountEntitlementEditor({
      account,
      moduleAllowKeys: account.moduleAllowKeys || [],
      moduleDenyKeys: account.moduleDenyKeys || [],
      tierKey: normalizeTierKey(account.tierKey),
    });
    setActiveSection("accounts");
  }

  function setAccountModuleMode(moduleKey: string, mode: string) {
    setAccountEntitlementEditor((current) => {
      if (!current) return current;
      const allowKeys = new Set(current.moduleAllowKeys);
      const denyKeys = new Set(current.moduleDenyKeys);
      allowKeys.delete(moduleKey);
      denyKeys.delete(moduleKey);
      if (mode === "allow") {
        allowKeys.add(moduleKey);
      } else if (mode === "deny") {
        denyKeys.add(moduleKey);
      }
      return {
        ...current,
        moduleAllowKeys: Array.from(allowKeys),
        moduleDenyKeys: Array.from(denyKeys),
      };
    });
  }

  async function saveAccountEntitlement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!accountEntitlementEditor) return;
    setLoading(true);
    setMessage("");
    try {
      await cloudFetch(
        `/api/cloud/admin/accounts/${accountEntitlementEditor.account.id}`,
        {
          body: JSON.stringify({
            moduleAllowKeys: accountEntitlementEditor.moduleAllowKeys,
            moduleDenyKeys: accountEntitlementEditor.moduleDenyKeys,
            tierKey: accountEntitlementEditor.tierKey,
          }),
          method: "PATCH",
        },
      );
      setMessage(
        locale === "zh"
          ? "账号路由授权已更新。"
          : "Account entitlement updated.",
      );
      setAccountEntitlementEditor(null);
      await refresh();
    } catch (error) {
      setMessage(formatError(error, locale));
    } finally {
      setLoading(false);
    }
  }

  async function saveAccountQuotas(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!accountQuotaEditor) return;
    setLoading(true);
    setMessage("");
    try {
      await cloudFetch(
        `/api/cloud/admin/accounts/${accountQuotaEditor.account.id}/quota-policy`,
        {
          body: JSON.stringify({
            limits: Object.fromEntries(
              accountQuotaEditor.quotas.map((quota) => {
                const value = accountQuotaEditor.values[quota.key] ?? "";
                return [quota.key, value === "" ? null : Number(value)];
              }),
            ),
          }),
          method: "PATCH",
        },
      );
      setMessage(
        locale === "zh" ? "账号额度已更新。" : "Account quota updated.",
      );
      await openAccountQuotaEditor(accountQuotaEditor.account);
      await refresh();
    } catch (error) {
      setMessage(formatError(error, locale));
    } finally {
      setLoading(false);
    }
  }

  async function createSubscription(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    try {
      const metadata = subscriptionForm.metadata.trim()
        ? JSON.parse(subscriptionForm.metadata)
        : {};
      await cloudFetch("/api/cloud/admin/subscriptions", {
        body: JSON.stringify({
          accountId: subscriptionForm.accountId,
          expiresAt: subscriptionForm.expiresAt || null,
          metadata,
          planKey: subscriptionForm.planKey,
          status: subscriptionForm.status,
        }),
        method: "POST",
      });
      setMessage("订阅已创建。");
      await refresh();
    } catch (error) {
      setMessage(formatError(error, locale));
    } finally {
      setLoading(false);
    }
  }

  async function createWorkspace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    try {
      await cloudFetch("/api/cloud/admin/workspaces", {
        body: JSON.stringify(workspaceForm),
        method: "POST",
      });
      setWorkspaceForm({
        mode: "local",
        name: "",
        status: "active",
        workspaceKey: "",
      });
      setMessage("工作台已创建。");
      await refresh();
    } catch (error) {
      setMessage(formatError(error, locale));
    } finally {
      setLoading(false);
    }
  }

  async function createMembership(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    try {
      await cloudFetch("/api/cloud/admin/memberships", {
        body: JSON.stringify({
          accountId: membershipForm.accountId,
          permissions: splitCsv(membershipForm.permissions),
          roleKey: membershipForm.roleKey,
          status: membershipForm.status,
          workspaceId: membershipForm.workspaceId,
        }),
        method: "POST",
      });
      setMessage("Membership 已创建。");
      await refresh();
    } catch (error) {
      setMessage(formatError(error, locale));
    } finally {
      setLoading(false);
    }
  }

  const entitlementTierOptions = useMemo(
    () =>
      entitlementCatalog.tiers.length
        ? entitlementCatalog.tiers
        : ENTITLEMENT_TIER_KEYS.map((key) => ({
            key,
            name: key === "free" ? "Free" : key.toUpperCase(),
            description: "",
            moduleKeys: [],
          })),
    [entitlementCatalog.tiers],
  );

  const getTierLabel = useCallback(
    (tierKey: unknown) => {
      const normalizedKey = normalizeTierKey(tierKey);
      return (
        entitlementTierOptions.find((tier) => tier.key === normalizedKey)
          ?.name || normalizedKey
      );
    },
    [entitlementTierOptions],
  );

  const activeItems = useMemo(() => {
    const term = search.trim().toLowerCase();
    const filter = <T extends { status?: string }>(
      items: T[],
      text: (item: T) => string,
    ) =>
      items.filter((item) => {
        const statusOk = statusFilter === "all" || item.status === statusFilter;
        const searchOk = !term || text(item).toLowerCase().includes(term);
        return statusOk && searchOk;
      });
    return {
      accounts: filter(
        accounts,
        (item) =>
          `${item.email} ${item.id} ${item.displayName || ""} ${
            item.tierKey || ""
          }`,
      ),
      workspaces: filter(
        workspaces,
        (item) => `${item.name} ${item.workspaceKey} ${item.id}`,
      ),
      memberships: filter(
        memberships,
        (item) => `${item.accountId} ${item.workspaceId} ${item.roleKey}`,
      ),
      providers: filter(
        providerKeys,
        (item) =>
          `${item.providerId} ${item.label} ${item.allowedModels.join(" ")}`,
      ),
      subscriptions: filter(
        subscriptions,
        (item) => `${item.accountId} ${item.planKey}`,
      ),
      sessions: filter(sessions, (item) => `${item.accountId} ${item.id}`),
      leases: filter(
        leases,
        (item) => `${item.accountId} ${item.providerId} ${item.id}`,
      ),
      usage: filter(
        usageReports,
        (item) =>
          `${item.accountId} ${item.providerId || ""} ${item.model || ""}`,
      ),
      audit: auditLogs.filter((item) => {
        const searchOk =
          !term ||
          `${item.action} ${item.targetType} ${item.targetId}`
            .toLowerCase()
            .includes(term);
        return searchOk;
      }),
      devices: devices.filter(
        (item) =>
          !term ||
          `${item.accountId} ${item.deviceKey} ${item.name || ""}`
            .toLowerCase()
            .includes(term),
      ),
    };
  }, [
    accounts,
    auditLogs,
    devices,
    leases,
    memberships,
    providerKeys,
    search,
    sessions,
    statusFilter,
    subscriptions,
    usageReports,
    workspaces,
  ]);

  const syncedLabel = formatAdminDate(new Date(), locale, {
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    month: "short",
  });
  const activeSubscriptionCount = subscriptions.filter(
    (item) => item.status === "active",
  ).length;
  const activeAccountCount = accounts.filter(
    (item) => item.status === "active",
  ).length;
  const activeProviderCount = providerKeys.filter(
    (item) => item.status === "active",
  ).length;
  const retainedSessionCount = sessions.filter(
    (item) => item.status !== "revoked",
  ).length;
  const latestAuditTimestamp = (overview?.auditLogs?.[0] || auditLogs[0])
    ?.createdAt;
  const sidebarStatusCopy = loading
    ? copy.common.loading
    : `${accounts.length} ${copy.sections.accounts} · ${providerKeys.length} ${copy.sections.providers}`;
  const activeSectionSubtitle = `${copy.common.endpoint} ${endpointHost} · ${copy.common.syncedAt} ${syncedLabel}`;

  function renderHome() {
    const metrics = overview?.metrics;
    const accountCount = metrics?.accounts ?? accounts.length;
    const workspaceCount = metrics?.workspaces ?? workspaces.length;
    const providerCount = metrics?.activeProviderKeys ?? providerKeys.length;
    const leaseRatio = providerKeys.length
      ? Math.min(100, Math.round((leases.length / providerKeys.length) * 100))
      : 0;
    const activitySeries = [
      Math.max(accountCount, 1),
      Math.max(workspaceCount, 1),
      Math.max(activeSubscriptionCount, 1),
      Math.max(providerCount, 1),
      Math.max(leases.length, 1),
      Math.max(auditLogs.length, 1),
    ];
    const seriesMax = Math.max(...activitySeries, 1);
    const plotLeft = 54;
    const plotTop = 48;
    const plotWidth = 846;
    const plotHeight = 238;
    const stepX = plotWidth / Math.max(activitySeries.length - 1, 1);
    const chartPoints = activitySeries.map((value, index) => {
      const x = plotLeft + stepX * index;
      const y = plotTop + plotHeight - (value / seriesMax) * (plotHeight - 36);
      return [x, y] as const;
    });
    const lastChartPoint = chartPoints[chartPoints.length - 1];
    const linePoints = chartPoints.map(([x, y]) => `${x},${y}`).join(" ");
    const areaPath = [
      `M${chartPoints[0]?.[0] ?? plotLeft} ${plotTop + plotHeight}`,
      ...chartPoints.map(([x, y]) => `L${x} ${y}`),
      `L${lastChartPoint?.[0] ?? plotLeft + plotWidth} ${plotTop + plotHeight}`,
      "Z",
    ].join(" ");
    const categoryValues = [
      { label: copy.sections.accounts, value: Math.max(accountCount, 0) },
      { label: copy.sections.workspaces, value: Math.max(workspaceCount, 0) },
      {
        label: copy.sections.subscriptions,
        value: Math.max(activeSubscriptionCount, 0),
      },
      { label: copy.sections.providers, value: Math.max(providerCount, 0) },
    ];
    const totalCategoryValue =
      categoryValues.reduce((sum, item) => sum + item.value, 0) || 1;
    const allocationRatios = categoryValues.map((item) => ({
      ...item,
      ratio: Math.round((item.value / totalCategoryValue) * 100),
    }));
    const donutStops = allocationRatios.reduce<string[]>(
      (parts, item, index, array) => {
        const previous = array
          .slice(0, index)
          .reduce((sum, current) => sum + current.ratio, 0);
        const next = previous + item.ratio;
        const colorVar = ["var(--qg-admin-fg)", "var(--qg-admin-muted)", "color-mix(in oklch, var(--qg-admin-fg) 28%, var(--qg-admin-border))", "var(--qg-admin-border)"][index];
        parts.push(`${colorVar} ${previous}% ${Math.min(next, 100)}%`);
        return parts;
      },
      [],
    );
    const loadBars = [
      {
        label:
          locale === "zh" ? "活跃账号" : "Active accounts",
        value: accountCount
          ? Math.round((activeAccountCount / accountCount) * 100)
          : 0,
        meta: `${activeAccountCount}/${accountCount || 0}`,
      },
      {
        label:
          locale === "zh" ? "订阅覆盖" : "Subscription coverage",
        value: accountCount
          ? Math.min(
              100,
              Math.round((activeSubscriptionCount / accountCount) * 100),
            )
          : 0,
        meta: `${activeSubscriptionCount}/${accountCount || 0}`,
      },
      {
        label: locale === "zh" ? "Key 租约" : "Key leases",
        value: leaseRatio,
        meta: `${leases.length}/${providerKeys.length || 0}`,
      },
      {
        label: locale === "zh" ? "有效会话" : "Session retention",
        value: sessions.length
          ? Math.round((retainedSessionCount / sessions.length) * 100)
          : 0,
        meta: `${retainedSessionCount}/${sessions.length || 0}`,
      },
    ];
    const homeRows = accounts.slice(0, 5);
    const warningSummary = loadWarnings.length
      ? copy.home.issueWarning
      : copy.home.issueHealthy;
    const homeStates = [
      {
        title: copy.sections.accounts,
        body:
          locale === "zh"
            ? `${activeAccountCount} 个账号处于启用状态。`
            : `${activeAccountCount} accounts are currently active.`,
        meta: `${formatCompactNumber(accountCount, locale)} total`,
      },
      {
        title: copy.sections.workspaces,
        body:
          locale === "zh"
            ? `${workspaceCount} 个工作台已同步到控制面。`
            : `${workspaceCount} workspaces are synced into the control plane.`,
        meta: `${formatCompactNumber(workspaceCount, locale)} total`,
      },
      {
        title: copy.sections.subscriptions,
        body:
          locale === "zh"
            ? `${activeSubscriptionCount} 个订阅保持有效。`
            : `${activeSubscriptionCount} subscriptions remain active.`,
        meta: `${formatCompactNumber(activeSubscriptionCount, locale)} active`,
      },
      {
        title: copy.sections.providers,
        body:
          locale === "zh"
            ? `${activeProviderCount} 个 Provider Key 当前可签发。`
            : `${activeProviderCount} Provider Keys are currently assignable.`,
        meta: `${formatCompactNumber(providerCount, locale)} pool`,
      },
      {
        title: copy.sections.audit,
        body:
          locale === "zh"
            ? `最近后台动作持续写入审计日志。`
            : `Recent admin actions continue to land in audit logs.`,
        meta: latestAuditTimestamp
          ? compactDate(latestAuditTimestamp)
          : copy.empty.audit,
      },
    ];
    return (
      <div className="qg-admin-home">
        <section className="qg-admin-snapshot" aria-label={copy.home.balance}>
          <article className="qg-admin-kpi">
            <div>
              <div className="qg-admin-metric-label">{copy.home.accounts}</div>
              <div className="qg-admin-metric-value">
                {formatCompactNumber(accountCount, locale)}
              </div>
            </div>
            <div className="qg-admin-delta-row">
              <span>{locale === "zh" ? "活跃状态" : "Active status"}</span>
              <strong>{activeAccountCount}</strong>
            </div>
          </article>

          <article className="qg-admin-kpi">
            <div>
              <div className="qg-admin-metric-label">{copy.home.workspaces}</div>
              <div className="qg-admin-metric-value">
                {formatCompactNumber(workspaceCount, locale)}
              </div>
            </div>
            <div className="qg-admin-delta-row">
              <span>{locale === "zh" ? "近期同步" : "Recent sync"}</span>
              <strong>{loading ? copy.common.loading : syncedLabel}</strong>
            </div>
          </article>

          <article className="qg-admin-kpi">
            <div>
              <div className="qg-admin-metric-label">
                {copy.home.activeSubscriptions}
              </div>
              <div className="qg-admin-metric-value">
                {formatCompactNumber(activeSubscriptionCount, locale)}
              </div>
            </div>
            <div className="qg-admin-delta-row">
              <span>{locale === "zh" ? "账号覆盖" : "Account coverage"}</span>
              <strong>
                {accountCount
                  ? `${Math.round((activeSubscriptionCount / accountCount) * 100)}%`
                  : "0%"}
              </strong>
            </div>
          </article>

          <article className="qg-admin-kpi">
            <div>
              <div className="qg-admin-metric-label">
                {copy.sections.providers}
              </div>
              <div className="qg-admin-metric-value">
                {formatCompactNumber(providerCount, locale)}
              </div>
            </div>
            <div className="qg-admin-delta-row">
              <span>{copy.sections.leases}</span>
              <strong>{leases.length}</strong>
            </div>
          </article>
        </section>

        <section className="qg-admin-overview-grid">
          <article className="qg-admin-panel qg-admin-panel--chart">
            <div className="qg-admin-panel-header">
              <div className="qg-admin-panel-title">
                <div className="qg-admin-eyebrow">{copy.sections.home}</div>
                <h2>{copy.home.performance}</h2>
              </div>
              <p className="qg-admin-panel-note">{copy.home.performanceNote}</p>
            </div>
            <div className="qg-admin-panel-body">
              <div className="qg-admin-chart-shell">
                <svg
                  viewBox="0 0 920 334"
                  role="img"
                  aria-labelledby="admin-trend-title admin-trend-desc"
                >
                  <title id="admin-trend-title">{copy.home.performance}</title>
                  <desc id="admin-trend-desc">{copy.home.performanceNote}</desc>
                  <path className="qg-admin-chart-grid" d="M54 48H900M54 116H900M54 184H900M54 252H900" />
                  <path className="qg-admin-chart-grid" d="M54 48V286M223 48V286M392 48V286M561 48V286M730 48V286M900 48V286" />
                  <text className="qg-admin-axis-label" x="8" y="52">
                    {seriesMax}
                  </text>
                  <text className="qg-admin-axis-label" x="8" y="120">
                    {Math.round(seriesMax * 0.75)}
                  </text>
                  <text className="qg-admin-axis-label" x="8" y="188">
                    {Math.round(seriesMax * 0.5)}
                  </text>
                  <text className="qg-admin-axis-label" x="8" y="256">
                    {Math.round(seriesMax * 0.25)}
                  </text>
                  <text className="qg-admin-axis-label" x="54" y="318">
                    {copy.sections.accounts}
                  </text>
                  <text className="qg-admin-axis-label" x="208" y="318">
                    {copy.sections.workspaces}
                  </text>
                  <text className="qg-admin-axis-label" x="350" y="318">
                    {copy.sections.subscriptions}
                  </text>
                  <text className="qg-admin-axis-label" x="548" y="318">
                    {copy.sections.providers}
                  </text>
                  <text className="qg-admin-axis-label" x="736" y="318">
                    {copy.sections.leases}
                  </text>
                  <text className="qg-admin-axis-label" x="850" y="318">
                    {copy.sections.audit}
                  </text>
                  <path className="qg-admin-chart-area" d={areaPath} />
                  <polyline className="qg-admin-chart-line" points={linePoints} />
                </svg>
              </div>
            </div>
          </article>

          <div className="qg-admin-overview-side">
            <article className="qg-admin-panel">
              <div className="qg-admin-panel-header">
                <div className="qg-admin-panel-title">
                  <div className="qg-admin-eyebrow">{copy.sections.home}</div>
                  <h2>{copy.home.resourceMix}</h2>
                </div>
                <span className="qg-admin-pill">
                  {formatCompactNumber(totalCategoryValue, locale)}
                </span>
              </div>
              <div className="qg-admin-panel-body qg-admin-allocation">
                <div
                  className="qg-admin-donut"
                  style={{
                    background: `radial-gradient(circle at center, var(--qg-admin-surface) 0 52%, transparent 53%), conic-gradient(${donutStops.join(", ")})`,
                  }}
                >
                  <div className="qg-admin-donut-label">
                    <strong>{allocationRatios[0]?.ratio ?? 0}%</strong>
                    {allocationRatios[0]?.label ?? copy.sections.accounts}
                  </div>
                </div>
                <div className="qg-admin-legend">
                  {allocationRatios.map((item, index) => (
                    <div className="qg-admin-legend-row" key={item.label}>
                      <span className={`qg-admin-swatch qg-admin-swatch--${index + 1}`} />
                      <span>{item.label}</span>
                      <strong>{item.ratio}%</strong>
                    </div>
                  ))}
                </div>
              </div>
            </article>

            <article className="qg-admin-panel">
              <div className="qg-admin-panel-header">
                <div className="qg-admin-panel-title">
                  <div className="qg-admin-eyebrow">{copy.sections.home}</div>
                  <h2>{copy.home.serviceLoad}</h2>
                </div>
              </div>
              <div className="qg-admin-panel-body qg-admin-mini-bars">
                {loadBars.map((bar) => (
                  <div className="qg-admin-bar-row" key={bar.label}>
                    <span>{bar.label}</span>
                    <div className="qg-admin-bar-track">
                      <div
                        className="qg-admin-bar-fill"
                        style={{ width: `${bar.value}%` }}
                      />
                    </div>
                    <strong>{bar.meta}</strong>
                  </div>
                ))}
              </div>
            </article>
          </div>
        </section>

        <section className="qg-admin-panel">
          <div className="qg-admin-panel-header">
            <div className="qg-admin-panel-title">
              <div className="qg-admin-eyebrow">{copy.sections.accounts}</div>
              <h2>{copy.home.accountsTable}</h2>
            </div>
            <p className="qg-admin-panel-note">{copy.home.accountsTableNote}</p>
          </div>
          <div className="qg-admin-panel-body">
            <div className="qg-admin-table-wrap">
              <table className="qg-admin-table qg-admin-table--home">
                <thead>
                  <tr>
                    <th>{copy.columns.account}</th>
                    <th>{copy.columns.accountType}</th>
                    <th>{copy.columns.moduleCount}</th>
                    <th>{copy.columns.createdAt}</th>
                    <th>{copy.columns.status}</th>
                  </tr>
                </thead>
                <tbody>
                  {homeRows.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <button
                          className="qg-admin-entity"
                          onClick={() => setSelectedDetail(item)}
                          type="button"
                        >
                          <span className="qg-admin-entity-mark">
                            {item.email.slice(0, 2).toUpperCase()}
                          </span>
                          <span className="qg-admin-entity-copy">
                            <strong>{item.displayName || item.email}</strong>
                            <span>{item.email}</span>
                          </span>
                        </button>
                      </td>
                      <td>{getTierLabel(item.tierKey)}</td>
                      <td>{item.effectiveModuleKeys?.length ?? 0}</td>
                      <td>{compactDate(item.updatedAt || item.createdAt)}</td>
                      <td>
                        <Status labels={copy.status} value={item.status} />
                      </td>
                    </tr>
                  ))}
                  {homeRows.length === 0 ? (
                    <EmptyRow colSpan={5} label={copy.empty.accounts} />
                  ) : null}
                </tbody>
              </table>
            </div>
            <div className="qg-admin-alert" role="status">
              <Icon name={loadWarnings.length ? "audit" : "refresh"} />
              <div className="qg-admin-alert-text">
                <strong>
                  {loadWarnings.length
                    ? copy.warningsPrefix
                    : copy.home.balance}
                </strong>
                <span>{warningSummary}</span>
              </div>
            </div>
          </div>
        </section>

        <section className="qg-admin-wide-grid">
          <article className="qg-admin-panel">
            <div className="qg-admin-panel-header">
              <div className="qg-admin-panel-title">
                <div className="qg-admin-eyebrow">{copy.sections.home}</div>
                <h2>{copy.home.stateCoverage}</h2>
              </div>
              <p className="qg-admin-panel-note">{copy.home.stateCoverageNote}</p>
            </div>
            <div className="qg-admin-panel-body qg-admin-state-grid">
              {homeStates.map((state) => (
                <div className="qg-admin-state-card" key={state.title}>
                  <strong>{state.title}</strong>
                  <p>{state.body}</p>
                  <span className="qg-admin-state-meta">{state.meta}</span>
                </div>
              ))}
            </div>
          </article>

          <article className="qg-admin-panel">
            <div className="qg-admin-panel-header">
              <div className="qg-admin-panel-title">
                <div className="qg-admin-eyebrow">{copy.sections.audit}</div>
                <h2>{copy.home.recentActivity}</h2>
              </div>
              <p className="qg-admin-panel-note">{copy.home.recentActivityNote}</p>
            </div>
            <div className="qg-admin-panel-body qg-admin-activity-list">
              {(overview?.auditLogs || auditLogs).slice(0, 4).map((item) => (
                <button
                  className="qg-admin-activity-item"
                  key={item.id}
                  onClick={() => setSelectedDetail(item)}
                  type="button"
                >
                  <span className="qg-admin-time">
                    {formatAdminDate(item.createdAt, locale, {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                  <span className="qg-admin-activity-copy">
                    <strong>{item.action}</strong>
                    <span>
                      {item.targetType} / {item.targetId}
                    </span>
                  </span>
                  <Status labels={copy.status} value="pending" />
                </button>
              ))}
              {auditLogs.length === 0 ? (
                <div className="qg-admin-empty">{copy.empty.audit}</div>
              ) : null}
            </div>
          </article>
        </section>
      </div>
    );
  }

  function renderTable() {
    if (activeSection === "accounts") {
      return (
        <DataCard
          title={copy.sections.accounts}
          aside={
            accountEntitlementEditor ? (
              <AccountEntitlementForm />
            ) : accountQuotaEditor ? (
              <AccountQuotaForm />
            ) : undefined
          }
        >
          <TableTools />
          <div className="qg-admin-table-wrap">
            <table className="qg-admin-table">
              <thead>
                <tr>
                  <th>{copy.columns.email}</th>
                  <th>{copy.columns.name}</th>
                  <th>{copy.columns.accountType}</th>
                  <th>{copy.columns.moduleCount}</th>
                  <th>{copy.columns.status}</th>
                  <th>{copy.columns.createdAt}</th>
                  <th>{copy.columns.operations}</th>
                </tr>
              </thead>
              <tbody>
                {activeItems.accounts.map((item) => (
                  <tr key={item.id}>
                    <td>
                      {item.email}
                      <br />
                      <span className="qg-admin-muted">{item.id}</span>
                    </td>
                    <td>{item.displayName || item.username || "-"}</td>
                    <td>
                      {getTierLabel(item.tierKey)}
                      <br />
                      <span className="qg-admin-muted">
                        {item.tierKey || "free"}
                      </span>
                    </td>
                    <td>
                      {(item.effectiveModuleKeys || []).length}
                      <br />
                      <span className="qg-admin-muted">
                        +{(item.moduleAllowKeys || []).length} / -
                        {(item.moduleDenyKeys || []).length}
                      </span>
                    </td>
                    <td>
                      <Status labels={copy.status} value={item.status} />
                    </td>
                    <td>{compactDate(item.createdAt)}</td>
                    <td>
                      <RowActions
                        item={item}
                        actions={[
                          [
                            copy.common.entitlement,
                            () => openAccountEntitlementEditor(item),
                          ],
                          [
                            copy.common.quota,
                            () => void openAccountQuotaEditor(item),
                          ],
                          [
                            "active",
                            () =>
                              patch(
                                `/api/cloud/admin/accounts/${item.id}`,
                                { status: "active" },
                                "账号已启用。",
                              ),
                          ],
                          [
                            "disabled",
                            () =>
                              patch(
                                `/api/cloud/admin/accounts/${item.id}`,
                                { status: "disabled" },
                                "账号已禁用。",
                              ),
                          ],
                        ]}
                      />
                    </td>
                  </tr>
                ))}
                {activeItems.accounts.length === 0 ? (
                  <EmptyRow colSpan={7} label={copy.empty.accounts} />
                ) : null}
              </tbody>
            </table>
          </div>
        </DataCard>
      );
    }
    if (activeSection === "quotas") {
      return (
        <DataCard title={copy.sections.quotas}>
          <form className="qg-admin-form" onSubmit={saveDefaultQuotas}>
            <h2>{copy.forms.quotaDefaultsTitle}</h2>
            <div className="qg-admin-quota-grid">
              {quotaPolicies.map((quota) => (
                <Field key={quota.key} label={quota.label}>
                  <input
                    min={0}
                    onChange={(event) =>
                      setQuotaForm((current) => ({
                        ...current,
                        [quota.key]: event.target.value,
                      }))
                    }
                    type="number"
                    value={quotaForm[quota.key] ?? String(quota.defaultLimit)}
                  />
                  <small>
                    {quota.description} / {quota.unit}
                  </small>
                </Field>
              ))}
            </div>
            {quotaPolicies.length === 0 ? (
              <div className="qg-admin-empty">{copy.empty.quotas}</div>
            ) : null}
            <button className="qg-admin-chip is-primary" disabled={loading}>
              {copy.forms.quotaSubmit}
            </button>
          </form>
        </DataCard>
      );
    }
    if (activeSection === "workspaces") {
      return (
        <DataCard title={copy.sections.workspaces} aside={<WorkspaceForm />}>
          <TableTools />
          <div className="qg-admin-table-wrap">
            <table className="qg-admin-table">
              <thead>
                <tr>
                  <th>{copy.columns.workspace}</th>
                  <th>{copy.columns.key}</th>
                  <th>{copy.columns.mode}</th>
                  <th>{copy.columns.status}</th>
                  <th>{copy.columns.operations}</th>
                </tr>
              </thead>
              <tbody>
                {activeItems.workspaces.map((item) => (
                  <tr key={item.id}>
                    <td>
                      {item.name}
                      <br />
                      <span className="qg-admin-muted">{item.id}</span>
                    </td>
                    <td>{item.workspaceKey}</td>
                    <td>{item.mode}</td>
                    <td>
                      <Status labels={copy.status} value={item.status} />
                    </td>
                    <td>
                      <RowActions
                        item={item}
                        actions={[
                          [
                            "active",
                            () =>
                              patch(
                                `/api/cloud/admin/workspaces/${item.id}`,
                                { status: "active" },
                                "工作台已启用。",
                              ),
                          ],
                          [
                            "disabled",
                            () =>
                              patch(
                                `/api/cloud/admin/workspaces/${item.id}`,
                                { status: "disabled" },
                                "工作台已禁用。",
                              ),
                          ],
                        ]}
                      />
                    </td>
                  </tr>
                ))}
                {activeItems.workspaces.length === 0 ? (
                  <EmptyRow colSpan={5} label={copy.empty.workspaces} />
                ) : null}
              </tbody>
            </table>
          </div>
        </DataCard>
      );
    }
    if (activeSection === "memberships") {
      return (
        <DataCard title={copy.sections.memberships} aside={<MembershipForm />}>
          <TableTools />
          <div className="qg-admin-table-wrap">
            <table className="qg-admin-table">
              <thead>
                <tr>
                  <th>{copy.columns.account}</th>
                  <th>{copy.columns.workspace}</th>
                  <th>{copy.columns.role}</th>
                  <th>{copy.columns.capability}</th>
                  <th>{copy.columns.status}</th>
                  <th>{copy.columns.operations}</th>
                </tr>
              </thead>
              <tbody>
                {activeItems.memberships.map((item) => (
                  <tr key={item.id}>
                    <td>{item.accountId}</td>
                    <td>{item.workspaceId}</td>
                    <td>{item.roleKey}</td>
                    <td>{item.permissions.join(", ")}</td>
                    <td>
                      <Status labels={copy.status} value={item.status} />
                    </td>
                    <td>
                      <RowActions
                        item={item}
                        actions={[
                          [
                            "active",
                            () =>
                              patch(
                                `/api/cloud/admin/memberships/${item.id}`,
                                { status: "active" },
                                "Membership 已启用。",
                              ),
                          ],
                          [
                            "disabled",
                            () =>
                              patch(
                                `/api/cloud/admin/memberships/${item.id}`,
                                { status: "disabled" },
                                "Membership 已禁用。",
                              ),
                          ],
                        ]}
                      />
                    </td>
                  </tr>
                ))}
                {activeItems.memberships.length === 0 ? (
                  <EmptyRow colSpan={6} label={copy.empty.memberships} />
                ) : null}
              </tbody>
            </table>
          </div>
        </DataCard>
      );
    }
    if (activeSection === "subscriptions") {
      return (
        <DataCard
          title={copy.sections.subscriptions}
          aside={<SubscriptionForm />}
        >
          <TableTools />
          <div className="qg-admin-table-wrap">
            <table className="qg-admin-table">
              <thead>
                <tr>
                  <th>{copy.columns.account}</th>
                  <th>{copy.columns.plan}</th>
                  <th>{copy.columns.status}</th>
                  <th>{copy.columns.createdAt}</th>
                  <th>{copy.columns.expiresAt}</th>
                  <th>{copy.columns.operations}</th>
                </tr>
              </thead>
              <tbody>
                {activeItems.subscriptions.map((item) => (
                  <tr key={item.id}>
                    <td>{item.accountId}</td>
                    <td>{item.planKey}</td>
                    <td>
                      <Status labels={copy.status} value={item.status} />
                    </td>
                    <td>{compactDate(item.startsAt)}</td>
                    <td>{compactDate(item.expiresAt)}</td>
                    <td>
                      <RowActions
                        item={item}
                        actions={[
                          [
                            "active",
                            () =>
                              patch(
                                `/api/cloud/admin/subscriptions/${item.id}`,
                                { status: "active" },
                                "订阅已启用。",
                              ),
                          ],
                          [
                            "expired",
                            () =>
                              patch(
                                `/api/cloud/admin/subscriptions/${item.id}`,
                                { status: "expired" },
                                "订阅已过期。",
                              ),
                          ],
                          [
                            "cancelled",
                            () =>
                              patch(
                                `/api/cloud/admin/subscriptions/${item.id}`,
                                { status: "cancelled" },
                                "订阅已取消。",
                              ),
                          ],
                        ]}
                      />
                    </td>
                  </tr>
                ))}
                {activeItems.subscriptions.length === 0 ? (
                  <EmptyRow colSpan={6} label={copy.empty.subscriptions} />
                ) : null}
              </tbody>
            </table>
          </div>
        </DataCard>
      );
    }
    if (activeSection === "providers") {
      return (
        <DataCard title={copy.sections.providers} aside={<ProviderForm />}>
          <TableTools />
          <div className="qg-admin-table-wrap">
            <table className="qg-admin-table">
              <thead>
                <tr>
                  <th>{copy.columns.provider}</th>
                  <th>{copy.forms.label}</th>
                  <th>{copy.columns.status}</th>
                  <th>{copy.columns.providerCapacity}</th>
                  <th>{copy.columns.priority}</th>
                  <th>{copy.sections.leases}</th>
                  <th>{copy.columns.operations}</th>
                </tr>
              </thead>
              <tbody>
                {activeItems.providers.map((item) => (
                  <tr key={item.id}>
                    <td>
                      {item.providerId}
                      <br />
                      <span className="qg-admin-muted">
                        {item.environment} / {item.rotationState}
                      </span>
                    </td>
                    <td>
                      {item.label}
                      <br />
                      <span className="qg-admin-muted">
                        {item.apiKeyPreview}
                      </span>
                    </td>
                    <td>
                      <Status labels={copy.status} value={item.status} />
                    </td>
                    <td>
                      {item.allowedModels.join(", ") || "不限"}
                      <br />
                      <span className="qg-admin-muted">
                        {item.capabilities.join(", ") || "不限能力"}
                      </span>
                    </td>
                    <td>{item.priority}</td>
                    <td>{item.leaseCount}</td>
                    <td>
                      <RowActions
                        item={item}
                        actions={[
                          [
                            "active",
                            () =>
                              patch(
                                `/api/cloud/admin/provider-keys/${item.id}`,
                                { status: "active" },
                                "Provider 已启用。",
                              ),
                          ],
                          [
                            "disabled",
                            () =>
                              patch(
                                `/api/cloud/admin/provider-keys/${item.id}`,
                                { status: "disabled" },
                                "Provider 已停用。",
                              ),
                          ],
                          [
                            "compromised",
                            () =>
                              patch(
                                `/api/cloud/admin/provider-keys/${item.id}`,
                                { status: "compromised" },
                                "Provider 已标记泄露。",
                              ),
                          ],
                        ]}
                      />
                    </td>
                  </tr>
                ))}
                {activeItems.providers.length === 0 ? (
                  <EmptyRow colSpan={7} label={copy.empty.providers} />
                ) : null}
              </tbody>
            </table>
          </div>
        </DataCard>
      );
    }
    if (activeSection === "leases") {
      return (
        <SimpleTable
          emptyLabel={copy.empty.leases}
          title={copy.sections.leases}
          rows={activeItems.leases}
          columns={[
            "providerId",
            "accountId",
            "status",
            "expiresAt",
            "createdAt",
          ]}
        />
      );
    }
    if (activeSection === "usage") {
      return (
        <SimpleTable
          emptyLabel={copy.empty.usage}
          title={copy.sections.usage}
          rows={activeItems.usage}
          columns={[
            "providerId",
            "model",
            "capability",
            "status",
            "inputTokens",
            "outputTokens",
            "createdAt",
          ]}
        />
      );
    }
    if (activeSection === "sessions") {
      return (
        <DataCard title={copy.sections.sessions}>
          <TableTools />
          <div className="qg-admin-table-wrap">
            <table className="qg-admin-table">
              <thead>
                <tr>
                  <th>{copy.columns.session}</th>
                  <th>{copy.columns.account}</th>
                  <th>{copy.columns.status}</th>
                  <th>{copy.columns.expiresAt}</th>
                  <th>{copy.columns.operations}</th>
                </tr>
              </thead>
              <tbody>
                {activeItems.sessions.map((item) => (
                  <tr key={item.id}>
                    <td>{item.id}</td>
                    <td>{item.accountId}</td>
                    <td>
                      <Status labels={copy.status} value={item.status} />
                    </td>
                    <td>{compactDate(item.expiresAt)}</td>
                    <td>
                      <RowActions
                        item={item}
                        actions={[
                          [
                            "revoke",
                            () =>
                              patch(
                                `/api/cloud/admin/sessions/${item.id}`,
                                {},
                                "Session 已撤销。",
                              ),
                          ],
                        ]}
                      />
                    </td>
                  </tr>
                ))}
                {activeItems.sessions.length === 0 ? (
                  <EmptyRow colSpan={5} label={copy.empty.sessions} />
                ) : null}
              </tbody>
            </table>
          </div>
        </DataCard>
      );
    }
    return (
      <SimpleTable
        emptyLabel={copy.empty.audit}
        title={copy.sections.audit}
        rows={activeItems.audit}
        columns={[
          "action",
          "targetType",
          "targetId",
          "actorAccountId",
          "createdAt",
        ]}
      />
    );
  }

  function DataCard({
    title,
    aside,
    children,
  }: {
    aside?: ReactNode;
    children: ReactNode;
    title: string;
  }) {
    return (
      <div className="qg-admin-card-grid">
        <section className="qg-admin-card qg-admin-card--wide">
          <div className="qg-admin-card__head">
            <h2>{title}</h2>
            <button
              className="qg-admin-icon-button"
              onClick={() => refresh()}
              type="button"
            >
              <Icon name="refresh" />
            </button>
          </div>
          {children}
        </section>
        {aside ? (
          <section className="qg-admin-card qg-admin-card--wide">
            {aside}
          </section>
        ) : null}
      </div>
    );
  }

  function TableTools() {
    return (
      <div className="qg-admin-table-tools">
        <input
          className="qg-admin-input"
          onChange={(event) => setSearch(event.target.value)}
          placeholder={copy.common.filterPlaceholder}
          value={search}
        />
        <select
          className="qg-admin-select"
          onChange={(event) => setStatusFilter(event.target.value)}
          value={statusFilter}
        >
          <option value="all">{copy.common.allStatus}</option>
          <option value="active">{copy.status.active}</option>
          <option value="disabled">{copy.status.disabled}</option>
          <option value="expired">{copy.status.expired}</option>
          <option value="cancelled">{copy.status.cancelled}</option>
          <option value="compromised">{copy.status.compromised}</option>
        </select>
      </div>
    );
  }

  function RowActions({
    item,
    actions,
  }: {
    actions: Array<[string, () => void]>;
    item: unknown;
  }) {
    return (
      <div className="qg-admin-row-actions">
        <button onClick={() => setSelectedDetail(item)} type="button">
          {copy.common.rowView}
        </button>
        {actions.map(([label, action]) => (
          <button disabled={loading} key={label} onClick={action} type="button">
            {copy.status[label as keyof typeof copy.status] || label}
          </button>
        ))}
      </div>
    );
  }

  function SimpleTable({
    emptyLabel,
    title,
    rows,
    columns,
  }: {
    columns: string[];
    emptyLabel: string;
    rows: Array<Record<string, unknown>>;
    title: string;
  }) {
    return (
      <DataCard title={title}>
        <TableTools />
        <div className="qg-admin-table-wrap">
          <table className="qg-admin-table">
            <thead>
              <tr>
                {columns.map((column) => (
                  <th key={column}>
                    {copy.columns[column as keyof typeof copy.columns] ||
                      column}
                  </th>
                ))}
                <th>{copy.columns.operations}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={String(row.id)}>
                  {columns.map((column) => (
                    <td key={column}>
                      {typeof row[column] === "object"
                        ? asJson(row[column])
                        : String(row[column] ?? "-")}
                    </td>
                  ))}
                  <td>
                    <RowActions item={row} actions={[]} />
                  </td>
                </tr>
              ))}
              {rows.length === 0 ? (
                <EmptyRow colSpan={columns.length + 1} label={emptyLabel} />
              ) : null}
            </tbody>
          </table>
        </div>
      </DataCard>
    );
  }

  function AccountEntitlementForm() {
    if (!accountEntitlementEditor) return null;
    const selectedTier = entitlementTierOptions.find(
      (tier) => tier.key === accountEntitlementEditor.tierKey,
    );
    const effectivePreview = new Set(selectedTier?.moduleKeys || []);
    accountEntitlementEditor.moduleAllowKeys.forEach((key) =>
      effectivePreview.add(key),
    );
    accountEntitlementEditor.moduleDenyKeys.forEach((key) =>
      effectivePreview.delete(key),
    );

    return (
      <form className="qg-admin-form" onSubmit={saveAccountEntitlement}>
        <div className="qg-admin-card__head">
          <h2>{copy.forms.entitlementTitle}</h2>
          <button
            className="qg-admin-icon-button"
            onClick={() => setAccountEntitlementEditor(null)}
            type="button"
          >
            <Icon name="dots" />
          </button>
        </div>
        <p className="qg-admin-muted">
          {accountEntitlementEditor.account.email} /{" "}
          {accountEntitlementEditor.account.id}
        </p>
        <Field label={copy.forms.accountTier}>
          <select
            onChange={(event) =>
              setAccountEntitlementEditor((current) =>
                current
                  ? {
                      ...current,
                      tierKey: normalizeTierKey(event.target.value),
                    }
                  : current,
              )
            }
            value={accountEntitlementEditor.tierKey}
          >
            {entitlementTierOptions.map((tier) => (
              <option key={tier.key} value={tier.key}>
                {tier.name}
              </option>
            ))}
          </select>
        </Field>
        <div className="qg-admin-entitlement-summary">
          <span>
            {effectivePreview.size} {copy.columns.moduleCount}
          </span>
          <span>
            +{accountEntitlementEditor.moduleAllowKeys.length} / -
            {accountEntitlementEditor.moduleDenyKeys.length}
          </span>
        </div>
        <div className="qg-admin-module-grid">
          {entitlementCatalog.modules.map((module) => {
            const mode = accountEntitlementEditor.moduleDenyKeys.includes(
              module.key,
            )
              ? "deny"
              : accountEntitlementEditor.moduleAllowKeys.includes(module.key)
                ? "allow"
                : "inherit";
            const enabledByTier = selectedTier?.moduleKeys.includes(module.key);
            return (
              <div className="qg-admin-module-row" key={module.key}>
                <span>
                  <strong>{module.name}</strong>
                  <small>
                    {module.key} · {module.routeKeys.join(", ")}
                  </small>
                </span>
                <select
                  onChange={(event) =>
                    setAccountModuleMode(module.key, event.target.value)
                  }
                  value={mode}
                >
                  <option value="inherit">
                    {copy.forms.entitlementInherit}
                    {enabledByTier ? " · on" : " · off"}
                  </option>
                  <option value="allow">{copy.forms.entitlementAllow}</option>
                  <option value="deny">{copy.forms.entitlementDeny}</option>
                </select>
              </div>
            );
          })}
        </div>
        <button className="qg-admin-chip is-primary" disabled={loading}>
          {copy.forms.entitlementSubmit}
        </button>
      </form>
    );
  }

  function AccountQuotaForm() {
    if (!accountQuotaEditor) return null;
    return (
      <form className="qg-admin-form" onSubmit={saveAccountQuotas}>
        <div className="qg-admin-card__head">
          <h2>{copy.forms.quotaAccountTitle}</h2>
          <button
            className="qg-admin-icon-button"
            onClick={() => setAccountQuotaEditor(null)}
            type="button"
          >
            <Icon name="dots" />
          </button>
        </div>
        <p className="qg-admin-muted">
          {accountQuotaEditor.account.email} / {accountQuotaEditor.account.id}
        </p>
        <div className="qg-admin-quota-grid">
          {accountQuotaEditor.quotas.map((quota) => (
            <Field key={quota.key} label={quota.label}>
              <input
                min={0}
                onChange={(event) =>
                  setAccountQuotaEditor((current) =>
                    current
                      ? {
                          ...current,
                          values: {
                            ...current.values,
                            [quota.key]: event.target.value,
                          },
                        }
                      : current,
                  )
                }
                placeholder={`${copy.forms.quotaInherit}: ${quota.defaultLimit}`}
                type="number"
                value={accountQuotaEditor.values[quota.key] ?? ""}
              />
              <small>
                {locale === "zh" ? "今日已用" : "Used today"} {quota.used} /{" "}
                {locale === "zh" ? "有效上限" : "Effective limit"} {quota.limit}
              </small>
            </Field>
          ))}
        </div>
        <button className="qg-admin-chip is-primary" disabled={loading}>
          {copy.forms.quotaSubmit}
        </button>
      </form>
    );
  }

  function ProviderForm() {
    const selectedProvider = getProviderById(
      providerCatalog.providers,
      keyForm.providerId,
    );
    const providerModels = selectedProvider
      ? getManagedProviderModels(selectedProvider)
      : [];
    const modelOptions = providerModels.filter(
      (model) => !keyForm.allowedModels.includes(model),
    );
    const selectProvider = (providerId: string) => {
      const provider = getProviderById(providerCatalog.providers, providerId);
      if (!provider) return;
      const validModels = new Set(getManagedProviderModels(provider));
      setKeyForm((current) => {
        const previousDefaultLabel = `${current.providerId} managed key`;
        return {
          ...current,
          allowedModels: current.allowedModels.filter((model) =>
            validModels.has(model),
          ),
          capabilities: getDefaultCapabilities(provider),
          label:
            current.label && current.label !== previousDefaultLabel
              ? current.label
              : `${provider.id} managed key`,
          modelToAdd: "",
          providerId: provider.id,
        };
      });
    };
    const addModel = (model: string) => {
      if (!model) return;
      setKeyForm((current) => ({
        ...current,
        allowedModels: current.allowedModels.includes(model)
          ? current.allowedModels
          : [...current.allowedModels, model],
        modelToAdd: "",
      }));
    };
    const removeModel = (model: string) => {
      setKeyForm((current) => ({
        ...current,
        allowedModels: current.allowedModels.filter((item) => item !== model),
      }));
    };
    const toggleCapability = (capability: ManagedProviderCapability) => {
      setKeyForm((current) => {
        const selected = current.capabilities.includes(capability);
        const capabilities = selected
          ? current.capabilities.filter((item) => item !== capability)
          : [...current.capabilities, capability];
        return {
          ...current,
          capabilities: capabilities.length
            ? capabilities
            : getDefaultCapabilities(selectedProvider),
        };
      });
    };

    return (
      <form className="qg-admin-form" onSubmit={createProviderKey}>
        <h2>{copy.forms.providerTitle}</h2>
        <div className="qg-admin-form-row">
          <Field label={copy.forms.providerId}>
            <select
              onChange={(event) => selectProvider(event.target.value)}
              required
              value={keyForm.providerId}
            >
              {providerCatalog.providers.map((provider) => (
                <option key={provider.id} value={provider.id}>
                  {provider.name} ({provider.id})
                </option>
              ))}
            </select>
          </Field>
          <Field label={copy.forms.label}>
            <input
              onChange={(event) =>
                setKeyForm({ ...keyForm, label: event.target.value })
              }
              value={keyForm.label}
            />
          </Field>
        </div>
        <Field label={copy.forms.apiKey}>
          <input
            onChange={(event) =>
              setKeyForm({ ...keyForm, apiKey: event.target.value })
            }
            required
            type="password"
            value={keyForm.apiKey}
          />
        </Field>
        <div className="qg-admin-form-row">
          <Field label={copy.forms.models}>
            <div className="qg-admin-model-picker">
              <select
                onChange={(event) => addModel(event.target.value)}
                value={keyForm.modelToAdd}
              >
                <option value="">
                  {modelOptions.length
                    ? copy.forms.modelPlaceholder
                    : copy.forms.allModels}
                </option>
                {modelOptions.map((model) => (
                  <option key={model} value={model}>
                    {model}
                  </option>
                ))}
              </select>
              <div className="qg-admin-selection-chips">
                {keyForm.allowedModels.length ? (
                  keyForm.allowedModels.map((model) => (
                    <button
                      className="qg-admin-selection-chip"
                      key={model}
                      onClick={() => removeModel(model)}
                      type="button"
                    >
                      {model}
                      <span aria-hidden="true">×</span>
                    </button>
                  ))
                ) : (
                  <span className="qg-admin-selection-empty">
                    {copy.forms.allModels}
                  </span>
                )}
              </div>
            </div>
          </Field>
          <Field label={copy.forms.capabilities}>
            <div className="qg-admin-choice-group">
              {selectedProvider?.capabilities.map((capability) => {
                const checked = keyForm.capabilities.includes(capability);
                return (
                  <label className="qg-admin-choice" key={capability}>
                    <input
                      checked={checked}
                      disabled={checked && keyForm.capabilities.length === 1}
                      onChange={() => toggleCapability(capability)}
                      type="checkbox"
                    />
                    <span>
                      {capability === "image"
                        ? copy.forms.imageCapability
                        : copy.forms.textCapability}
                    </span>
                  </label>
                );
              })}
            </div>
          </Field>
        </div>
        <div className="qg-admin-form-row">
          <Field label={copy.forms.plan}>
            <select
              onChange={(event) =>
                setKeyForm({ ...keyForm, planKey: event.target.value })
              }
              value={keyForm.planKey}
            >
              {providerCatalog.planOptions.map((plan) => (
                <option key={plan.planKey} value={plan.planKey}>
                  {plan.planKey}
                </option>
              ))}
            </select>
          </Field>
          <Field label={copy.forms.environment}>
            <select
              onChange={(event) =>
                setKeyForm({ ...keyForm, environment: event.target.value })
              }
              value={keyForm.environment}
            >
              {providerCatalog.environmentOptions.map((environment) => (
                <option key={environment} value={environment}>
                  {environment}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="qg-admin-form-row">
          <Field label={copy.columns.priority}>
            <input
              onChange={(event) =>
                setKeyForm({ ...keyForm, priority: event.target.value })
              }
              type="number"
              value={keyForm.priority}
            />
          </Field>
          <Field label={copy.forms.rotationState}>
            <select
              onChange={(event) =>
                setKeyForm({ ...keyForm, rotationState: event.target.value })
              }
              value={keyForm.rotationState}
            >
              {providerCatalog.rotationStateOptions.map((state) => (
                <option key={state} value={state}>
                  {state}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="qg-admin-form-row">
          <Field label={copy.forms.dailyLimit}>
            <input
              onChange={(event) =>
                setKeyForm({ ...keyForm, dailyLimit: event.target.value })
              }
              type="number"
              value={keyForm.dailyLimit}
            />
          </Field>
          <Field label={copy.forms.monthlyLimit}>
            <input
              onChange={(event) =>
                setKeyForm({ ...keyForm, monthlyLimit: event.target.value })
              }
              type="number"
              value={keyForm.monthlyLimit}
            />
          </Field>
        </div>
        <div className="qg-admin-form-row">
          <Field label={copy.forms.maxLeaseTtl}>
            <input
              onChange={(event) =>
                setKeyForm({
                  ...keyForm,
                  maxLeaseTtlSeconds: event.target.value,
                })
              }
              type="number"
              value={keyForm.maxLeaseTtlSeconds}
            />
          </Field>
          <Field label={copy.forms.expiresAt}>
            <input
              onChange={(event) =>
                setKeyForm({ ...keyForm, expiresAt: event.target.value })
              }
              type="datetime-local"
              value={keyForm.expiresAt}
            />
          </Field>
        </div>
        <Field label={copy.forms.notes}>
          <textarea
            onChange={(event) =>
              setKeyForm({ ...keyForm, notes: event.target.value })
            }
            rows={3}
            value={keyForm.notes}
          />
        </Field>
        <button className="qg-admin-chip is-primary" disabled={loading}>
          {copy.forms.submitKey}
        </button>
      </form>
    );
  }

  function SubscriptionForm() {
    return (
      <form className="qg-admin-form" onSubmit={createSubscription}>
        <h2>{copy.forms.subscriptionTitle}</h2>
        <Field label={copy.forms.accountId}>
          <input
            onChange={(event) =>
              setSubscriptionForm({
                ...subscriptionForm,
                accountId: event.target.value,
              })
            }
            required
            value={subscriptionForm.accountId}
          />
        </Field>
        <div className="qg-admin-form-row">
          <Field label={copy.forms.plan}>
            <input
              onChange={(event) =>
                setSubscriptionForm({
                  ...subscriptionForm,
                  planKey: event.target.value,
                })
              }
              required
              value={subscriptionForm.planKey}
            />
          </Field>
          <Field label={copy.forms.status}>
            <select
              onChange={(event) =>
                setSubscriptionForm({
                  ...subscriptionForm,
                  status: event.target.value,
                })
              }
              value={subscriptionForm.status}
            >
              <option value="active">{copy.status.active}</option>
              <option value="expired">{copy.status.expired}</option>
              <option value="cancelled">{copy.status.cancelled}</option>
            </select>
          </Field>
        </div>
        <Field label={copy.forms.expiresAt}>
          <input
            onChange={(event) =>
              setSubscriptionForm({
                ...subscriptionForm,
                expiresAt: event.target.value,
              })
            }
            type="datetime-local"
            value={subscriptionForm.expiresAt}
          />
        </Field>
        <Field label={copy.forms.metadata}>
          <textarea
            onChange={(event) =>
              setSubscriptionForm({
                ...subscriptionForm,
                metadata: event.target.value,
              })
            }
            rows={4}
            value={subscriptionForm.metadata}
          />
        </Field>
        <button className="qg-admin-chip is-primary" disabled={loading}>
          {copy.forms.createSubscription}
        </button>
      </form>
    );
  }

  function WorkspaceForm() {
    return (
      <form className="qg-admin-form" onSubmit={createWorkspace}>
        <h2>{copy.forms.workspaceTitle}</h2>
        <div className="qg-admin-form-row">
          <Field label={copy.forms.workspaceName}>
            <input
              onChange={(event) =>
                setWorkspaceForm({ ...workspaceForm, name: event.target.value })
              }
              required
              value={workspaceForm.name}
            />
          </Field>
          <Field label={copy.forms.workspaceKey}>
            <input
              onChange={(event) =>
                setWorkspaceForm({
                  ...workspaceForm,
                  workspaceKey: event.target.value,
                })
              }
              value={workspaceForm.workspaceKey}
            />
          </Field>
        </div>
        <div className="qg-admin-form-row">
          <Field label={copy.columns.mode}>
            <input
              onChange={(event) =>
                setWorkspaceForm({ ...workspaceForm, mode: event.target.value })
              }
              value={workspaceForm.mode}
            />
          </Field>
          <Field label={copy.forms.status}>
            <input
              onChange={(event) =>
                setWorkspaceForm({
                  ...workspaceForm,
                  status: event.target.value,
                })
              }
              value={workspaceForm.status}
            />
          </Field>
        </div>
        <button className="qg-admin-chip is-primary" disabled={loading}>
          {copy.forms.createWorkspace}
        </button>
      </form>
    );
  }

  function MembershipForm() {
    return (
      <form className="qg-admin-form" onSubmit={createMembership}>
        <h2>{copy.forms.membershipTitle}</h2>
        <div className="qg-admin-form-row">
          <Field label={copy.forms.accountId}>
            <input
              onChange={(event) =>
                setMembershipForm({
                  ...membershipForm,
                  accountId: event.target.value,
                })
              }
              required
              value={membershipForm.accountId}
            />
          </Field>
          <Field label="Workspace ID">
            <input
              onChange={(event) =>
                setMembershipForm({
                  ...membershipForm,
                  workspaceId: event.target.value,
                })
              }
              required
              value={membershipForm.workspaceId}
            />
          </Field>
        </div>
        <div className="qg-admin-form-row">
          <Field label={copy.columns.role}>
            <input
              onChange={(event) =>
                setMembershipForm({
                  ...membershipForm,
                  roleKey: event.target.value,
                })
              }
              value={membershipForm.roleKey}
            />
          </Field>
          <Field label={copy.forms.status}>
            <input
              onChange={(event) =>
                setMembershipForm({
                  ...membershipForm,
                  status: event.target.value,
                })
              }
              value={membershipForm.status}
            />
          </Field>
        </div>
        <Field label={copy.columns.capability}>
          <input
            onChange={(event) =>
              setMembershipForm({
                ...membershipForm,
                permissions: event.target.value,
              })
            }
            value={membershipForm.permissions}
          />
        </Field>
        <button className="qg-admin-chip is-primary" disabled={loading}>
          {copy.forms.membershipTitle}
        </button>
      </form>
    );
  }

  if (!session) {
    return (
      <Layout title="后台管理" description="QiuGe Cloud 管理后台" noFooter>
        <Head>
          <meta name="robots" content="noindex, nofollow, noarchive" />
          <meta name="googlebot" content="noindex, nofollow, noarchive" />
        </Head>
        <main className="qg-admin-shell qg-admin-auth">
          <section className="qg-admin-auth__copy">
            <div className="qg-admin-auth__topline">
              <span className="qg-kicker">Cloud Admin</span>
              <button
                className="qg-admin-small-button"
                onClick={toggleLocale}
                type="button"
              >
                {copy.common.language}
              </button>
            </div>
            <h1>Control plane.</h1>
            <p>{copy.auth.intro}</p>
            {message ? <div className="qg-admin-message">{message}</div> : null}
          </section>
          <section className="qg-admin-auth__forms">
            {authMode === "login" ? (
              <form
                className="qg-admin-panel qg-admin-form"
                onSubmit={handleLogin}
              >
                <h2>{copy.auth.loginMode}</h2>
                <Field label={copy.auth.platformEmail}>
                  <input
                    autoComplete="email"
                    onChange={(event) => setEmail(event.target.value)}
                    required
                    type="email"
                    value={email}
                  />
                </Field>
                <Field label={copy.auth.password}>
                  <input
                    autoComplete="current-password"
                    onChange={(event) => setPassword(event.target.value)}
                    required
                    type="password"
                    value={password}
                  />
                </Field>
                <Field label={copy.auth.adminToken}>
                  <input
                    autoComplete="off"
                    onChange={(event) => setAdminToken(event.target.value)}
                    required
                    type="password"
                    value={adminToken}
                  />
                </Field>
                <button className="qg-admin-chip is-primary" disabled={loading}>
                  {loading ? copy.auth.loginConnecting : copy.auth.loginButton}
                </button>
                <button
                  className="qg-admin-link-button"
                  onClick={() => {
                    setAuthMode("register");
                    setMessage("");
                  }}
                  type="button"
                >
                  {copy.auth.switchToCreate}
                </button>
              </form>
            ) : (
              <form
                className="qg-admin-panel qg-admin-form"
                onSubmit={handleRegister}
              >
                <h2>{copy.auth.createMode}</h2>
                <Field label={copy.auth.email}>
                  <input
                    autoComplete="email"
                    onChange={(event) =>
                      setRegisterForm({
                        ...registerForm,
                        email: event.target.value,
                      })
                    }
                    required
                    type="email"
                    value={registerForm.email}
                  />
                </Field>
                <button
                  className="qg-admin-chip"
                  disabled={loading || !registerForm.email}
                  onClick={requestRegisterCode}
                  type="button"
                >
                  {copy.auth.requestCode}
                </button>
                <div className="qg-admin-form-row">
                  <Field label={copy.auth.verificationCode}>
                    <input
                      onChange={(event) =>
                        setRegisterForm({
                          ...registerForm,
                          code: event.target.value,
                        })
                      }
                      value={registerForm.code}
                    />
                  </Field>
                  <Field label={copy.auth.displayName}>
                    <input
                      onChange={(event) =>
                        setRegisterForm({
                          ...registerForm,
                          displayName: event.target.value,
                        })
                      }
                      value={registerForm.displayName}
                    />
                  </Field>
                </div>
                <Field label={copy.auth.createPassword}>
                  <input
                    autoComplete="new-password"
                    minLength={8}
                    onChange={(event) =>
                      setRegisterForm({
                        ...registerForm,
                        password: event.target.value,
                      })
                    }
                    required
                    type="password"
                    value={registerForm.password}
                  />
                </Field>
                <button
                  className="qg-admin-chip is-primary"
                  disabled={loading || !registerForm.verificationToken}
                >
                  {copy.auth.createAccount}
                </button>
                <button
                  className="qg-admin-link-button"
                  onClick={() => {
                    setAuthMode("login");
                    setMessage("");
                  }}
                  type="button"
                >
                  {copy.auth.switchToLogin}
                </button>
              </form>
            )}
          </section>
        </main>
      </Layout>
    );
  }

  return (
    <Layout title="后台管理" description="QiuGe Cloud 管理后台" noFooter>
      <Head>
        <meta name="robots" content="noindex, nofollow, noarchive" />
        <meta name="googlebot" content="noindex, nofollow, noarchive" />
      </Head>
      <main className="qg-admin-shell">
        <div className="qg-admin-layout">
          <aside className="qg-admin-sidebar">
            <div className="qg-admin-brand">
              <span className="qg-admin-logo">QG</span>
              <span>
                <strong>QiuGe Admin</strong>
                <span>{apiBase.replace(/^https?:\/\//, "")}</span>
              </span>
            </div>
            <nav className="qg-admin-nav">
              {navSections.map((group, groupIndex) => (
                <div key={group.group || groupIndex}>
                  {group.group ? (
                    <div className="qg-admin-nav__group">
                      {copy.groups[group.group]}
                    </div>
                  ) : null}
                  {group.items.map((item) => (
                    <button
                      className={activeSection === item ? "is-active" : ""}
                      key={item}
                      onClick={() => {
                        setActiveSection(item);
                        setSelectedDetail(null);
                      }}
                      type="button"
                    >
                      <Icon name={item} />
                      <span className="qg-admin-nav__label">
                        {copy.sections[item]}
                      </span>
                      {item === "providers" ? (
                        <span className="qg-admin-badge">
                          {providerKeys.length}
                        </span>
                      ) : null}
                    </button>
                  ))}
                </div>
              ))}
            </nav>
            <div className="qg-admin-sidebar-footer">
              <strong>
                {locale === "zh" ? "Cloud 同步" : "Cloud sync"}
              </strong>
              <span>
                {sidebarStatusCopy}
                {" · "}
                {endpointHost}
              </span>
            </div>
          </aside>
          <section className="qg-admin-main">
            <div className="qg-admin-topbar">
              <div className="qg-admin-title-block">
                <h1>{copy.sections[activeSection]}</h1>
                <p className="qg-admin-subtitle">{activeSectionSubtitle}</p>
              </div>
              <div className="qg-admin-top-actions">
                <div className="qg-admin-search">
                  <Icon name="search" />
                  <input
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={copy.common.searchPlaceholder}
                    value={search}
                  />
                </div>
                <button
                  className="qg-admin-pill-action"
                  onClick={() => refresh()}
                  type="button"
                >
                  {loading ? copy.common.loading : copy.common.refresh}
                </button>
                <button
                  className="qg-admin-pill-action qg-admin-pill-action--compact"
                  onClick={toggleLocale}
                  type="button"
                >
                  {copy.common.language}
                </button>
                <button
                  className="qg-admin-round-action"
                  onClick={() => setSelectedDetail(me)}
                  type="button"
                >
                  <Icon name="eye" />
                </button>
                <button
                  className="qg-admin-avatar"
                  onClick={logout}
                  title={locale === "zh" ? "退出" : "Sign out"}
                  type="button"
                >
                  {getAvatarLabel(me?.account)}
                </button>
              </div>
            </div>
            <div className="qg-admin-main-content">
              {message ? <div className="qg-admin-message">{message}</div> : null}
              {loadWarnings.length ? (
                <div className="qg-admin-warning-list">
                  {loadWarnings.map((warning) => (
                    <span key={warning}>{warning}</span>
                  ))}
                </div>
              ) : null}
              <div className="qg-admin-chip-row">
                <button
                  className="qg-admin-chip is-primary"
                  onClick={() => setActiveSection("providers")}
                  type="button"
                >
                  <Icon name="plus" /> {copy.chips.provider}
                </button>
                <button
                  className="qg-admin-chip"
                  onClick={() => setActiveSection("subscriptions")}
                  type="button"
                >
                  {copy.chips.subscription}
                </button>
                <button
                  className="qg-admin-chip"
                  onClick={() => setActiveSection("workspaces")}
                  type="button"
                >
                  {copy.chips.workspace}
                </button>
                <button
                  className="qg-admin-chip"
                  onClick={() => {
                    setSelectedDetail({ session, me });
                  }}
                  type="button"
                >
                  {copy.common.customize}
                </button>
              </div>
              {activeSection === "home" ? renderHome() : renderTable()}
              {selectedDetail ? (
                <aside className="qg-admin-detail">
                  <div className="qg-admin-panel-header">
                    <div className="qg-admin-panel-title">
                      <div className="qg-admin-eyebrow">{copy.common.detail}</div>
                      <h2>{copy.common.customize}</h2>
                    </div>
                    <button
                      className="qg-admin-small-button"
                      onClick={() => setSelectedDetail(null)}
                      type="button"
                    >
                      {copy.common.close}
                    </button>
                  </div>
                  <code>{asJson(selectedDetail)}</code>
                </aside>
              ) : null}
            </div>
          </section>
        </div>
      </main>
    </Layout>
  );
}
