import { FormEvent, ReactNode, useCallback, useEffect, useState } from "react";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import Layout from "@theme/Layout";
import type { SiteCustomFields } from "@site/src/data/siteContent";

type CloudAccount = {
  id: string;
  email: string;
  displayName?: string | null;
  status: string;
};

type CloudWorkspace = {
  id: string;
  name: string;
  workspaceKey: string;
  status: string;
};

type CloudMembership = {
  id: string;
  workspaceId: string;
  roleKey: string;
  status: string;
  permissions: string[];
};

type CloudSubscription = {
  id: string;
  accountId: string;
  createdAt?: string;
  planKey: string;
  status: string;
  startsAt: string;
  expiresAt?: string | null;
  metadata?: Record<string, unknown>;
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
  leaseCount: number;
  lastLeaseAt?: string | null;
  apiKeyPreview: string;
};

type CloudMe = {
  account: CloudAccount;
  memberships: CloudMembership[];
  subscription: CloudSubscription | null;
  workspaces: CloudWorkspace[];
};

type Session = {
  adminToken: string;
  expiresAt: string;
  token: string;
};

const sessionKey = "qiuge.cloud.admin.session";

function splitCsv(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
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

export default function AdminPage() {
  const { siteConfig } = useDocusaurusContext();
  const fields = siteConfig.customFields as SiteCustomFields;
  const apiBase = fields.cloudApiBaseUrl;

  const [session, setSession] = useState<Session | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [adminToken, setAdminToken] = useState("");
  const [registerForm, setRegisterForm] = useState({
    displayName: "",
    email: "",
    password: "",
  });
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [me, setMe] = useState<CloudMe | null>(null);
  const [providerKeys, setProviderKeys] = useState<ProviderKey[]>([]);
  const [subscriptions, setSubscriptions] = useState<CloudSubscription[]>([]);
  const [keyForm, setKeyForm] = useState({
    allowedModels: "",
    apiKey: "",
    capabilities: "chat",
    dailyLimit: "",
    label: "",
    monthlyLimit: "",
    planKeys: "pro",
    providerId: "openai",
  });
  const [subscriptionForm, setSubscriptionForm] = useState({
    accountId: "",
    expiresAt: "",
    metadata: "{}",
    planKey: "pro",
    status: "active",
  });

  async function cloudFetch<T>(
    path: string,
    options: RequestInit = {},
  ): Promise<T> {
    const headers = new Headers(options.headers);
    if (session) {
      headers.set("authorization", `Bearer ${session.token}`);
    }
    if (session?.adminToken) {
      headers.set("x-qiuge-admin-token", session.adminToken);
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
        const headers = {
          authorization: `Bearer ${nextSession.token}`,
          "x-qiuge-admin-token": nextSession.adminToken,
        };
        const [meData, providerKeyData, subscriptionData] = await Promise.all([
          parseResponse<CloudMe>(
            await fetch(`${apiBase}/api/cloud/me`, { headers }),
          ),
          parseResponse<{ providerKeys: ProviderKey[] }>(
            await fetch(`${apiBase}/api/cloud/admin/provider-keys`, {
              headers,
            }),
          ),
          parseResponse<{ subscriptions: CloudSubscription[] }>(
            await fetch(`${apiBase}/api/cloud/admin/subscriptions`, {
              headers,
            }),
          ),
        ]);
        setMe(meData);
        setProviderKeys(providerKeyData.providerKeys || []);
        setSubscriptions(subscriptionData.subscriptions || []);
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
      const login = await parseResponse<{
        expiresAt: string;
        token: string;
      }>(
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
      await refresh(nextSession);
      setMessage("登录成功，已连接 cloud_server。");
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
          }),
          headers: { "content-type": "application/json" },
          method: "POST",
        }),
      );
      setEmail(registered.account.email);
      setPassword(registerForm.password);
      setRegisterForm({ displayName: "", email: "", password: "" });
      setMessage(
        "平台账号已创建，邮箱和密码已填入登录表单。请输入 Admin Token 后登录后台。",
      );
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setLoading(false);
    }
  }

  function logout() {
    setSession(null);
    setMe(null);
    setProviderKeys([]);
    setSubscriptions([]);
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(sessionKey);
    }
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
          label: keyForm.label || `${keyForm.providerId} managed key`,
          monthlyLimit: keyForm.monthlyLimit
            ? Number(keyForm.monthlyLimit)
            : null,
          planKeys: splitCsv(keyForm.planKeys),
          providerId: keyForm.providerId,
          status: "active",
        }),
        method: "POST",
      });
      setKeyForm((current) => ({ ...current, apiKey: "", label: "" }));
      setMessage("Provider Key 已创建。");
      await refresh();
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function patchProviderKey(id: string, status: string) {
    setLoading(true);
    setMessage("");
    try {
      await cloudFetch(`/api/cloud/admin/provider-keys/${id}`, {
        body: JSON.stringify({ status }),
        method: "PATCH",
      });
      setMessage(`Provider Key 已更新为 ${status}。`);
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

  async function patchSubscription(id: string, status: string) {
    setLoading(true);
    setMessage("");
    try {
      await cloudFetch(`/api/cloud/admin/subscriptions/${id}`, {
        body: JSON.stringify({ status }),
        method: "PATCH",
      });
      setMessage(`订阅已更新为 ${status}。`);
      await refresh();
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Layout title="后台管理" description="QiuGe Cloud 管理后台">
      <main className="qg-admin-page">
        <section className="qg-admin-hero">
          <div>
            <span className="qg-kicker">Cloud Admin</span>
            <h1>QiuGe Cloud 后台管理</h1>
            <p>
              连接已上线的 cloud_server，管理平台账号订阅、工作台身份和 Provider
              Key 池。此页面只保存浏览器本地 session。
            </p>
          </div>
          <div className="qg-admin-endpoint">
            <span>API</span>
            <strong>{apiBase}</strong>
          </div>
        </section>

        {message ? <div className="qg-admin-message">{message}</div> : null}

        {!session ? (
          <div className="qg-admin-auth-grid">
            <form className="qg-admin-panel" onSubmit={handleLogin}>
              <div className="qg-admin-panel__head">
                <div>
                  <span className="qg-kicker">Sign In</span>
                  <h2>登录后台</h2>
                </div>
              </div>
              <div className="qg-admin-form">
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
                <p className="qg-admin-help">
                  平台账号用于登录 cloud_server；Admin Token
                  用于确认你有后台管理权限。
                </p>
                <button
                  className="button button--primary button--lg"
                  disabled={loading}
                >
                  {loading ? "连接中..." : "登录后台"}
                </button>
              </div>
            </form>

            <form className="qg-admin-panel" onSubmit={handleRegister}>
              <div className="qg-admin-panel__head">
                <div>
                  <span className="qg-kicker">First Setup</span>
                  <h2>首次创建平台账号</h2>
                </div>
              </div>
              <div className="qg-admin-form">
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
                <Field label="显示名称">
                  <input
                    onChange={(event) =>
                      setRegisterForm({
                        ...registerForm,
                        displayName: event.target.value,
                      })
                    }
                    placeholder="管理员"
                    value={registerForm.displayName}
                  />
                </Field>
                <p className="qg-admin-help">
                  这里创建的是平台账号和默认工作台。创建完成后，仍需回到左侧输入
                  Admin Token 才能进入后台。
                </p>
                <button
                  className="button button--secondary button--lg"
                  disabled={loading}
                >
                  创建平台账号
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="qg-admin-grid">
            <section className="qg-admin-panel qg-admin-panel--wide">
              <div className="qg-admin-panel__head">
                <div>
                  <span className="qg-kicker">Session</span>
                  <h2>{me?.account.email || "已登录"}</h2>
                </div>
                <div className="qg-admin-actions">
                  <button
                    className="button button--secondary"
                    onClick={() => refresh()}
                    type="button"
                  >
                    刷新
                  </button>
                  <button
                    className="button button--outline"
                    onClick={logout}
                    type="button"
                  >
                    退出
                  </button>
                </div>
              </div>
              <div className="qg-admin-summary">
                <div>
                  <span>账号 ID</span>
                  <strong>{me?.account.id || "-"}</strong>
                </div>
                <div>
                  <span>工作台</span>
                  <strong>{me?.workspaces.length ?? 0}</strong>
                </div>
                <div>
                  <span>Membership</span>
                  <strong>{me?.memberships.length ?? 0}</strong>
                </div>
                <div>
                  <span>当前订阅</span>
                  <strong>
                    {me?.subscription
                      ? `${me.subscription.planKey} / ${me.subscription.status}`
                      : "未开通"}
                  </strong>
                </div>
              </div>
            </section>

            <section className="qg-admin-panel">
              <div className="qg-admin-panel__head">
                <div>
                  <span className="qg-kicker">Provider Keys</span>
                  <h2>Key 池</h2>
                </div>
              </div>
              <form className="qg-admin-form" onSubmit={createProviderKey}>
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
                    placeholder="OpenAI 主 Key"
                    value={keyForm.label}
                  />
                </Field>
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
                <Field label="允许模型（逗号分隔，留空代表不限）">
                  <input
                    onChange={(event) =>
                      setKeyForm({
                        ...keyForm,
                        allowedModels: event.target.value,
                      })
                    }
                    value={keyForm.allowedModels}
                  />
                </Field>
                <Field label="能力（逗号分隔）">
                  <input
                    onChange={(event) =>
                      setKeyForm({
                        ...keyForm,
                        capabilities: event.target.value,
                      })
                    }
                    value={keyForm.capabilities}
                  />
                </Field>
                <Field label="套餐可见性（逗号分隔）">
                  <input
                    onChange={(event) =>
                      setKeyForm({ ...keyForm, planKeys: event.target.value })
                    }
                    value={keyForm.planKeys}
                  />
                </Field>
                <div className="qg-admin-form-row">
                  <Field label="日上限">
                    <input
                      min="0"
                      onChange={(event) =>
                        setKeyForm({
                          ...keyForm,
                          dailyLimit: event.target.value,
                        })
                      }
                      type="number"
                      value={keyForm.dailyLimit}
                    />
                  </Field>
                  <Field label="月上限">
                    <input
                      min="0"
                      onChange={(event) =>
                        setKeyForm({
                          ...keyForm,
                          monthlyLimit: event.target.value,
                        })
                      }
                      type="number"
                      value={keyForm.monthlyLimit}
                    />
                  </Field>
                </div>
                <button className="button button--primary" disabled={loading}>
                  新增 Key
                </button>
              </form>
            </section>

            <section className="qg-admin-panel">
              <div className="qg-admin-panel__head">
                <div>
                  <span className="qg-kicker">Subscriptions</span>
                  <h2>手动开通订阅</h2>
                </div>
              </div>
              <form className="qg-admin-form" onSubmit={createSubscription}>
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
                <button className="button button--primary" disabled={loading}>
                  创建订阅
                </button>
              </form>
            </section>

            <section className="qg-admin-panel qg-admin-panel--wide">
              <div className="qg-admin-panel__head">
                <div>
                  <span className="qg-kicker">Audit</span>
                  <h2>Provider Key 列表</h2>
                </div>
              </div>
              <div className="qg-admin-table-wrap">
                <table className="qg-admin-table">
                  <thead>
                    <tr>
                      <th>Provider</th>
                      <th>标签</th>
                      <th>状态</th>
                      <th>模型</th>
                      <th>租约次数</th>
                      <th>Key</th>
                      <th>操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {providerKeys.map((item) => (
                      <tr key={item.id}>
                        <td>{item.providerId}</td>
                        <td>{item.label}</td>
                        <td>{item.status}</td>
                        <td>{item.allowedModels.join(", ") || "不限"}</td>
                        <td>{item.leaseCount}</td>
                        <td>{item.apiKeyPreview}</td>
                        <td>
                          <div className="qg-admin-row-actions">
                            <button
                              className="button button--sm button--secondary"
                              disabled={loading || item.status === "active"}
                              onClick={() =>
                                patchProviderKey(item.id, "active")
                              }
                              type="button"
                            >
                              启用
                            </button>
                            <button
                              className="button button--sm button--outline"
                              disabled={loading || item.status === "disabled"}
                              onClick={() =>
                                patchProviderKey(item.id, "disabled")
                              }
                              type="button"
                            >
                              停用
                            </button>
                            <button
                              className="button button--sm button--outline"
                              disabled={
                                loading || item.status === "compromised"
                              }
                              onClick={() =>
                                patchProviderKey(item.id, "compromised")
                              }
                              type="button"
                            >
                              泄露禁用
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {providerKeys.length === 0 ? (
                      <tr>
                        <td colSpan={7}>暂无 Provider Key。</td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="qg-admin-panel qg-admin-panel--wide">
              <div className="qg-admin-panel__head">
                <div>
                  <span className="qg-kicker">Subscriptions</span>
                  <h2>订阅列表</h2>
                </div>
              </div>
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
                    {subscriptions.map((item) => (
                      <tr key={item.id}>
                        <td>{item.accountId}</td>
                        <td>{item.planKey}</td>
                        <td>{item.status}</td>
                        <td>{item.startsAt}</td>
                        <td>{item.expiresAt || "长期"}</td>
                        <td>
                          <div className="qg-admin-row-actions">
                            <button
                              className="button button--sm button--secondary"
                              disabled={loading || item.status === "active"}
                              onClick={() =>
                                patchSubscription(item.id, "active")
                              }
                              type="button"
                            >
                              active
                            </button>
                            <button
                              className="button button--sm button--outline"
                              disabled={loading || item.status === "expired"}
                              onClick={() =>
                                patchSubscription(item.id, "expired")
                              }
                              type="button"
                            >
                              expired
                            </button>
                            <button
                              className="button button--sm button--outline"
                              disabled={loading || item.status === "cancelled"}
                              onClick={() =>
                                patchSubscription(item.id, "cancelled")
                              }
                              type="button"
                            >
                              cancelled
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {subscriptions.length === 0 ? (
                      <tr>
                        <td colSpan={6}>暂无订阅。</td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="qg-admin-panel qg-admin-panel--wide">
              <div className="qg-admin-panel__head">
                <div>
                  <span className="qg-kicker">Workspaces</span>
                  <h2>当前账号工作台身份</h2>
                </div>
              </div>
              <div className="qg-admin-card-list">
                {me?.workspaces.map((workspace) => {
                  const membership = me.memberships.find(
                    (item) => item.workspaceId === workspace.id,
                  );
                  return (
                    <article className="qg-admin-mini-card" key={workspace.id}>
                      <strong>{workspace.name}</strong>
                      <span>{workspace.workspaceKey}</span>
                      <span>
                        {membership?.roleKey || "-"} / {workspace.status}
                      </span>
                    </article>
                  );
                })}
              </div>
            </section>
          </div>
        )}
      </main>
    </Layout>
  );
}
