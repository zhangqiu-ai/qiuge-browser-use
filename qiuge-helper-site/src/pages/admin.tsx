import {
  FormEvent,
  ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import Layout from "@theme/Layout";
import type { SiteCustomFields } from "@site/src/data/siteContent";

type CloudAccount = {
  id: string;
  email: string;
  username?: string | null;
  displayName?: string | null;
  status: string;
  createdAt?: string;
  updatedAt?: string;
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

type CloudMe = {
  account: CloudAccount;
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
  | "leases"
  | "usage"
  | "sessions"
  | "audit";

const sessionKey = "qiuge.cloud.admin.session";

const sectionLabels: Record<AdminSection, string> = {
  home: "Home",
  accounts: "Accounts",
  workspaces: "Workspaces",
  memberships: "Memberships",
  subscriptions: "Subscriptions",
  providers: "Providers",
  leases: "Leases",
  usage: "Usage",
  sessions: "Sessions",
  audit: "Audit",
};

const navSections: Array<{ group?: string; items: AdminSection[] }> = [
  { items: ["home", "accounts", "workspaces", "memberships"] },
  { group: "Control Plane", items: ["subscriptions", "providers"] },
  { group: "Operations", items: ["leases", "usage", "sessions", "audit"] },
];

function splitCsv(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function compactDate(value?: string | null): string {
  if (!value) return "-";
  return value.replace("T", " ").replace(/\.\d{3}Z$/, "");
}

function asJson(value: unknown): string {
  return JSON.stringify(value ?? {}, null, 2);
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

function Status({ value }: { value?: string | null }) {
  const normalized = value || "-";
  return (
    <span className={`qg-admin-status qg-admin-status--${normalized}`}>
      {normalized}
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
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [adminToken, setAdminToken] = useState("");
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
  const [loading, setLoading] = useState(false);
  const [me, setMe] = useState<CloudMe | null>(null);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [accounts, setAccounts] = useState<CloudAccount[]>([]);
  const [workspaces, setWorkspaces] = useState<CloudWorkspace[]>([]);
  const [memberships, setMemberships] = useState<CloudMembership[]>([]);
  const [providerKeys, setProviderKeys] = useState<ProviderKey[]>([]);
  const [subscriptions, setSubscriptions] = useState<CloudSubscription[]>([]);
  const [sessions, setSessions] = useState<CloudSession[]>([]);
  const [devices, setDevices] = useState<CloudDevice[]>([]);
  const [leases, setLeases] = useState<CloudLease[]>([]);
  const [usageReports, setUsageReports] = useState<UsageReport[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [selectedDetail, setSelectedDetail] = useState<unknown>(null);
  const [keyForm, setKeyForm] = useState({
    allowedModels: "",
    apiKey: "",
    capabilities: "chat",
    dailyLimit: "",
    environment: "production",
    expiresAt: "",
    label: "",
    maxLeaseTtlSeconds: "",
    monthlyLimit: "",
    notes: "",
    planKeys: "pro",
    priority: "0",
    providerId: "openai",
    rotationState: "current",
  });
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

  useEffect(() => {
    document.body.classList.add("qg-admin-route-body");
    return () => document.body.classList.remove("qg-admin-route-body");
  }, []);

  async function cloudFetch<T>(
    path: string,
    options: RequestInit = {},
    explicitSession = session,
  ): Promise<T> {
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
  }

  const refreshWithSession = useCallback(
    async (nextSession: Session) => {
      setLoading(true);
      setMessage("");
      try {
        const [
          meData,
          overviewData,
          accountData,
          workspaceData,
          membershipData,
          providerKeyData,
          subscriptionData,
          sessionData,
          deviceData,
          leaseData,
          usageData,
          auditData,
        ] = await Promise.all([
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
        setMe(meData);
        setOverview(overviewData);
        setAccounts(accountData.accounts || []);
        setWorkspaces(workspaceData.workspaces || []);
        setMemberships(membershipData.memberships || []);
        setProviderKeys(providerKeyData.providerKeys || []);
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
      } catch (error) {
        setMessage((error as Error).message);
      } finally {
        setLoading(false);
      }
    },
    [apiBase],
  );

  async function refresh(nextSession = session) {
    if (!nextSession) return;
    await refreshWithSession(nextSession);
  }

  useEffect(() => {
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
      setMessage("登录成功，后台数据已同步。");
    } catch (error) {
      setMessage((error as Error).message);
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
      setMessage("验证码已发送，请输入邮件中的验证码。");
    } catch (error) {
      setMessage((error as Error).message);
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
      setMessage("平台账号已创建。输入 Admin Token 后即可登录后台。");
    } catch (error) {
      setMessage((error as Error).message);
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
          allowedModels: splitCsv(keyForm.allowedModels),
          apiKey: keyForm.apiKey,
          capabilities: splitCsv(keyForm.capabilities),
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
          planKeys: splitCsv(keyForm.planKeys),
          priority: Number(keyForm.priority || 0),
          providerId: keyForm.providerId,
          rotationState: keyForm.rotationState,
          status: "active",
        }),
        method: "POST",
      });
      setKeyForm((current) => ({
        ...current,
        apiKey: "",
        label: "",
        notes: "",
      }));
      setMessage("Provider Key 已创建。");
      await refresh();
    } catch (error) {
      setMessage((error as Error).message);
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
      setMessage((error as Error).message);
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
      setMessage((error as Error).message);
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
      setMessage((error as Error).message);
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
      setMessage((error as Error).message);
    } finally {
      setLoading(false);
    }
  }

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
        (item) => `${item.email} ${item.id} ${item.displayName || ""}`,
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

  function renderHome() {
    const metrics = overview?.metrics;
    const leaseRatio = providerKeys.length
      ? Math.min(
          100,
          Math.round((leases.length / Math.max(providerKeys.length, 1)) * 18),
        )
      : 0;
    return (
      <div className="qg-admin-card-grid">
        <section className="qg-admin-card">
          <div className="qg-admin-card__head">
            <h2>Cloud balance</h2>
            <button
              className="qg-admin-icon-button"
              onClick={() => setSelectedDetail(metrics)}
              type="button"
            >
              <Icon name="usage" />
            </button>
          </div>
          <div className="qg-admin-metric">
            {metrics?.accounts ?? accounts.length}
          </div>
          <div className="qg-admin-trend">
            <span>平台账号</span>
            <span>工作台 {metrics?.workspaces ?? workspaces.length}</span>
            <span>活跃订阅 {metrics?.activeSubscriptions ?? 0}</span>
          </div>
          <svg className="qg-admin-chart" role="img" viewBox="0 0 640 160">
            <defs>
              <linearGradient id="qgAdminChartFill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="#5367e9" stopOpacity="0.2" />
                <stop offset="100%" stopColor="#5367e9" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              className="area"
              d="M0 120 C60 130 80 90 130 100 S210 80 260 86 330 54 390 66 470 38 520 46 600 38 640 18 V160 H0Z"
            />
            <path
              className="line"
              d="M0 120 C60 130 80 90 130 100 S210 80 260 86 330 54 390 66 470 38 520 46 600 38 640 18"
            />
          </svg>
        </section>

        <section className="qg-admin-card">
          <div className="qg-admin-card__head">
            <h2>Provider health</h2>
            <div className="qg-admin-card__actions">
              <button
                className="qg-admin-icon-button"
                onClick={() => setActiveSection("providers")}
                type="button"
              >
                <Icon name="plus" />
              </button>
              <button className="qg-admin-icon-button" type="button">
                <Icon name="dots" />
              </button>
            </div>
          </div>
          <div className="qg-admin-list">
            {providerKeys.slice(0, 5).map((item) => (
              <button
                className="qg-admin-list-row"
                key={item.id}
                onClick={() => setSelectedDetail(item)}
                type="button"
              >
                <span className="qg-admin-token-icon">
                  {item.providerId.slice(0, 2).toUpperCase()}
                </span>
                <span>
                  <strong>{item.label}</strong>
                  <span>{item.allowedModels.join(", ") || "不限模型"}</span>
                </span>
                <Status value={item.status} />
              </button>
            ))}
            {providerKeys.length === 0 ? (
              <div className="qg-admin-empty">暂无 Provider Key。</div>
            ) : null}
          </div>
        </section>

        <section className="qg-admin-card">
          <div className="qg-admin-card__head">
            <h2>Lease pressure</h2>
            <span className="qg-admin-muted">{leases.length} leases</span>
          </div>
          <div className="qg-admin-metric">{leaseRatio}%</div>
          <div className="qg-admin-progress">
            <span style={{ width: `${leaseRatio}%` }} />
          </div>
          <div className="qg-admin-list">
            {(overview?.recentLeases || leases).slice(0, 3).map((item) => (
              <button
                className="qg-admin-list-row"
                key={item.id}
                onClick={() => setSelectedDetail(item)}
                type="button"
              >
                <span className="qg-admin-token-icon">
                  {item.providerId.slice(0, 2).toUpperCase()}
                </span>
                <span>
                  <strong>{item.providerId}</strong>
                  <span>{compactDate(item.expiresAt)}</span>
                </span>
                <Status value={item.status} />
              </button>
            ))}
          </div>
        </section>

        <section className="qg-admin-card">
          <div className="qg-admin-card__head">
            <h2>Audit trail</h2>
            <button
              className="qg-admin-icon-button"
              onClick={() => setActiveSection("audit")}
              type="button"
            >
              <Icon name="audit" />
            </button>
          </div>
          <div className="qg-admin-list">
            {(overview?.auditLogs || auditLogs).slice(0, 5).map((item) => (
              <button
                className="qg-admin-list-row"
                key={item.id}
                onClick={() => setSelectedDetail(item)}
                type="button"
              >
                <span className="qg-admin-token-icon">A</span>
                <span>
                  <strong>{item.action}</strong>
                  <span>
                    {item.targetType} / {item.targetId}
                  </span>
                </span>
                <span className="qg-admin-muted">
                  {compactDate(item.createdAt)}
                </span>
              </button>
            ))}
            {auditLogs.length === 0 ? (
              <div className="qg-admin-empty">暂无审计记录。</div>
            ) : null}
          </div>
        </section>
      </div>
    );
  }

  function renderTable() {
    if (activeSection === "accounts") {
      return (
        <DataCard title="Accounts">
          <TableTools />
          <div className="qg-admin-table-wrap">
            <table className="qg-admin-table">
              <thead>
                <tr>
                  <th>Email</th>
                  <th>名称</th>
                  <th>状态</th>
                  <th>创建</th>
                  <th>操作</th>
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
                      <Status value={item.status} />
                    </td>
                    <td>{compactDate(item.createdAt)}</td>
                    <td>
                      <RowActions
                        item={item}
                        actions={[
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
                  <EmptyRow colSpan={5} label="暂无账号。" />
                ) : null}
              </tbody>
            </table>
          </div>
        </DataCard>
      );
    }
    if (activeSection === "workspaces") {
      return (
        <DataCard title="Workspaces" aside={<WorkspaceForm />}>
          <TableTools />
          <div className="qg-admin-table-wrap">
            <table className="qg-admin-table">
              <thead>
                <tr>
                  <th>工作台</th>
                  <th>Key</th>
                  <th>模式</th>
                  <th>状态</th>
                  <th>操作</th>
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
                      <Status value={item.status} />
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
                  <EmptyRow colSpan={5} label="暂无工作台。" />
                ) : null}
              </tbody>
            </table>
          </div>
        </DataCard>
      );
    }
    if (activeSection === "memberships") {
      return (
        <DataCard title="Memberships" aside={<MembershipForm />}>
          <TableTools />
          <div className="qg-admin-table-wrap">
            <table className="qg-admin-table">
              <thead>
                <tr>
                  <th>Account</th>
                  <th>Workspace</th>
                  <th>角色</th>
                  <th>权限</th>
                  <th>状态</th>
                  <th>操作</th>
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
                      <Status value={item.status} />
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
                  <EmptyRow colSpan={6} label="暂无 Membership。" />
                ) : null}
              </tbody>
            </table>
          </div>
        </DataCard>
      );
    }
    if (activeSection === "subscriptions") {
      return (
        <DataCard title="Subscriptions" aside={<SubscriptionForm />}>
          <TableTools />
          <div className="qg-admin-table-wrap">
            <table className="qg-admin-table">
              <thead>
                <tr>
                  <th>Account</th>
                  <th>套餐</th>
                  <th>状态</th>
                  <th>开始</th>
                  <th>过期</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {activeItems.subscriptions.map((item) => (
                  <tr key={item.id}>
                    <td>{item.accountId}</td>
                    <td>{item.planKey}</td>
                    <td>
                      <Status value={item.status} />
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
                  <EmptyRow colSpan={6} label="暂无订阅。" />
                ) : null}
              </tbody>
            </table>
          </div>
        </DataCard>
      );
    }
    if (activeSection === "providers") {
      return (
        <DataCard title="Providers" aside={<ProviderForm />}>
          <TableTools />
          <div className="qg-admin-table-wrap">
            <table className="qg-admin-table">
              <thead>
                <tr>
                  <th>Provider</th>
                  <th>标签</th>
                  <th>状态</th>
                  <th>模型/能力</th>
                  <th>优先级</th>
                  <th>租约</th>
                  <th>操作</th>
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
                      <Status value={item.status} />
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
                  <EmptyRow colSpan={7} label="暂无 Provider Key。" />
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
          title="Leases"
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
          title="Usage"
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
        <DataCard title="Sessions">
          <TableTools />
          <div className="qg-admin-table-wrap">
            <table className="qg-admin-table">
              <thead>
                <tr>
                  <th>Session</th>
                  <th>Account</th>
                  <th>状态</th>
                  <th>过期</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {activeItems.sessions.map((item) => (
                  <tr key={item.id}>
                    <td>{item.id}</td>
                    <td>{item.accountId}</td>
                    <td>
                      <Status value={item.status} />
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
                  <EmptyRow colSpan={5} label="暂无 Session。" />
                ) : null}
              </tbody>
            </table>
          </div>
        </DataCard>
      );
    }
    return (
      <SimpleTable
        title="Audit"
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
          placeholder="Filter current section"
          value={search}
        />
        <select
          className="qg-admin-select"
          onChange={(event) => setStatusFilter(event.target.value)}
          value={statusFilter}
        >
          <option value="all">all status</option>
          <option value="active">active</option>
          <option value="disabled">disabled</option>
          <option value="expired">expired</option>
          <option value="cancelled">cancelled</option>
          <option value="compromised">compromised</option>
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
          view
        </button>
        {actions.map(([label, action]) => (
          <button disabled={loading} key={label} onClick={action} type="button">
            {label}
          </button>
        ))}
      </div>
    );
  }

  function SimpleTable({
    title,
    rows,
    columns,
  }: {
    columns: string[];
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
                  <th key={column}>{column}</th>
                ))}
                <th>操作</th>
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
                <EmptyRow
                  colSpan={columns.length + 1}
                  label={`暂无 ${title}。`}
                />
              ) : null}
            </tbody>
          </table>
        </div>
      </DataCard>
    );
  }

  function ProviderForm() {
    return (
      <form className="qg-admin-form" onSubmit={createProviderKey}>
        <h2>新增 Provider Key</h2>
        <div className="qg-admin-form-row">
          <Field label="Provider ID">
            <input
              onChange={(event) =>
                setKeyForm({ ...keyForm, providerId: event.target.value })
              }
              required
              value={keyForm.providerId}
            />
          </Field>
          <Field label="标签">
            <input
              onChange={(event) =>
                setKeyForm({ ...keyForm, label: event.target.value })
              }
              value={keyForm.label}
            />
          </Field>
        </div>
        <Field label="API Key">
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
          <Field label="模型">
            <input
              onChange={(event) =>
                setKeyForm({ ...keyForm, allowedModels: event.target.value })
              }
              value={keyForm.allowedModels}
            />
          </Field>
          <Field label="能力">
            <input
              onChange={(event) =>
                setKeyForm({ ...keyForm, capabilities: event.target.value })
              }
              value={keyForm.capabilities}
            />
          </Field>
        </div>
        <div className="qg-admin-form-row">
          <Field label="套餐">
            <input
              onChange={(event) =>
                setKeyForm({ ...keyForm, planKeys: event.target.value })
              }
              value={keyForm.planKeys}
            />
          </Field>
          <Field label="环境">
            <input
              onChange={(event) =>
                setKeyForm({ ...keyForm, environment: event.target.value })
              }
              value={keyForm.environment}
            />
          </Field>
        </div>
        <div className="qg-admin-form-row">
          <Field label="优先级">
            <input
              onChange={(event) =>
                setKeyForm({ ...keyForm, priority: event.target.value })
              }
              type="number"
              value={keyForm.priority}
            />
          </Field>
          <Field label="轮换状态">
            <input
              onChange={(event) =>
                setKeyForm({ ...keyForm, rotationState: event.target.value })
              }
              value={keyForm.rotationState}
            />
          </Field>
        </div>
        <div className="qg-admin-form-row">
          <Field label="日上限">
            <input
              onChange={(event) =>
                setKeyForm({ ...keyForm, dailyLimit: event.target.value })
              }
              type="number"
              value={keyForm.dailyLimit}
            />
          </Field>
          <Field label="月上限">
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
          <Field label="最大租约秒数">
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
          <Field label="过期时间">
            <input
              onChange={(event) =>
                setKeyForm({ ...keyForm, expiresAt: event.target.value })
              }
              type="datetime-local"
              value={keyForm.expiresAt}
            />
          </Field>
        </div>
        <Field label="备注">
          <textarea
            onChange={(event) =>
              setKeyForm({ ...keyForm, notes: event.target.value })
            }
            rows={3}
            value={keyForm.notes}
          />
        </Field>
        <button className="qg-admin-chip is-primary" disabled={loading}>
          新增 Key
        </button>
      </form>
    );
  }

  function SubscriptionForm() {
    return (
      <form className="qg-admin-form" onSubmit={createSubscription}>
        <h2>手动开通订阅</h2>
        <Field label="Account ID">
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
          <Field label="套餐">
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
          <Field label="状态">
            <select
              onChange={(event) =>
                setSubscriptionForm({
                  ...subscriptionForm,
                  status: event.target.value,
                })
              }
              value={subscriptionForm.status}
            >
              <option value="active">active</option>
              <option value="expired">expired</option>
              <option value="cancelled">cancelled</option>
            </select>
          </Field>
        </div>
        <Field label="过期时间">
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
        <Field label="Metadata JSON">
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
          创建订阅
        </button>
      </form>
    );
  }

  function WorkspaceForm() {
    return (
      <form className="qg-admin-form" onSubmit={createWorkspace}>
        <h2>创建工作台</h2>
        <div className="qg-admin-form-row">
          <Field label="名称">
            <input
              onChange={(event) =>
                setWorkspaceForm({ ...workspaceForm, name: event.target.value })
              }
              required
              value={workspaceForm.name}
            />
          </Field>
          <Field label="Workspace Key">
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
          <Field label="模式">
            <input
              onChange={(event) =>
                setWorkspaceForm({ ...workspaceForm, mode: event.target.value })
              }
              value={workspaceForm.mode}
            />
          </Field>
          <Field label="状态">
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
          创建工作台
        </button>
      </form>
    );
  }

  function MembershipForm() {
    return (
      <form className="qg-admin-form" onSubmit={createMembership}>
        <h2>创建 Membership</h2>
        <div className="qg-admin-form-row">
          <Field label="Account ID">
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
          <Field label="角色">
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
          <Field label="状态">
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
        <Field label="权限">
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
          创建 Membership
        </button>
      </form>
    );
  }

  if (!session) {
    return (
      <Layout title="后台管理" description="QiuGe Cloud 管理后台" noFooter>
        <main className="qg-admin-shell qg-admin-auth">
          <section className="qg-admin-auth__copy">
            <span className="qg-kicker">Cloud Admin</span>
            <h1>Control plane.</h1>
            <p>
              后台管理仅服务平台运营，前台官网不暴露任何管理能力。登录需要平台账号与
              Cloud admin token。
            </p>
            {message ? <div className="qg-admin-message">{message}</div> : null}
          </section>
          <section className="qg-admin-auth__forms">
            <form
              className="qg-admin-panel qg-admin-form"
              onSubmit={handleLogin}
            >
              <h2>登录后台</h2>
              <Field label="平台账号邮箱">
                <input
                  autoComplete="email"
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  type="email"
                  value={email}
                />
              </Field>
              <Field label="平台账号密码">
                <input
                  autoComplete="current-password"
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  type="password"
                  value={password}
                />
              </Field>
              <Field label="Admin Token">
                <input
                  autoComplete="off"
                  onChange={(event) => setAdminToken(event.target.value)}
                  required
                  type="password"
                  value={adminToken}
                />
              </Field>
              <button className="qg-admin-chip is-primary" disabled={loading}>
                {loading ? "连接中..." : "登录后台"}
              </button>
            </form>
            <form
              className="qg-admin-panel qg-admin-form"
              onSubmit={handleRegister}
            >
              <h2>首次创建平台账号</h2>
              <Field label="邮箱">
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
                发送验证码
              </button>
              <div className="qg-admin-form-row">
                <Field label="验证码">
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
                <Field label="显示名称">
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
              <Field label="密码（至少 8 位）">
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
                创建平台账号
              </button>
            </form>
          </section>
        </main>
      </Layout>
    );
  }

  return (
    <Layout title="后台管理" description="QiuGe Cloud 管理后台" noFooter>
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
                    <div className="qg-admin-nav__group">{group.group}</div>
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
                      {sectionLabels[item]}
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
          </aside>
          <section className="qg-admin-main">
            <div className="qg-admin-topbar">
              <div className="qg-admin-search">
                <Icon name="search" />
                <input
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search for anything"
                  value={search}
                />
                <kbd>⌘</kbd>
                <kbd>K</kbd>
              </div>
              <div className="qg-admin-top-actions">
                <button
                  className="qg-admin-pill-action"
                  onClick={() => refresh()}
                  type="button"
                >
                  {loading ? "Syncing" : "Refresh"}
                </button>
                <button
                  className="qg-admin-round-action"
                  onClick={() => setSelectedDetail(me)}
                  type="button"
                >
                  <Icon name="eye" />
                </button>
                <button className="qg-admin-round-action" type="button">
                  <Icon name="bell" />
                </button>
                <button
                  className="qg-admin-avatar"
                  onClick={logout}
                  title="退出"
                  type="button"
                >
                  {(me?.account.email || "A").slice(0, 1).toUpperCase()}
                </button>
              </div>
            </div>
            <div className="qg-admin-welcome">
              <div>
                <h1>
                  Welcome,{" "}
                  {me?.account.displayName || me?.account.email || "Admin"}
                </h1>
                <p>
                  {sectionLabels[activeSection]} · {accounts.length} accounts ·{" "}
                  {workspaces.length} workspaces · {providerKeys.length}{" "}
                  provider keys
                </p>
              </div>
              <button
                className="qg-admin-small-button"
                onClick={() => setSelectedDetail({ session, me })}
                type="button"
              >
                Customize
              </button>
            </div>
            {message ? <div className="qg-admin-message">{message}</div> : null}
            <div className="qg-admin-chip-row">
              <button
                className="qg-admin-chip is-primary"
                onClick={() => setActiveSection("providers")}
                type="button"
              >
                <Icon name="plus" /> Provider
              </button>
              <button
                className="qg-admin-chip"
                onClick={() => setActiveSection("subscriptions")}
                type="button"
              >
                Subscription
              </button>
              <button
                className="qg-admin-chip"
                onClick={() => setActiveSection("workspaces")}
                type="button"
              >
                Workspace
              </button>
              <button
                className="qg-admin-chip"
                onClick={() => setActiveSection("audit")}
                type="button"
              >
                Audit
              </button>
            </div>
            {activeSection === "home" ? renderHome() : renderTable()}
            {selectedDetail ? (
              <aside className="qg-admin-detail">
                <h2>Detail</h2>
                <code>{asJson(selectedDetail)}</code>
                <button
                  className="qg-admin-small-button"
                  onClick={() => setSelectedDetail(null)}
                  type="button"
                >
                  Close
                </button>
              </aside>
            ) : null}
          </section>
        </div>
      </main>
    </Layout>
  );
}
