CREATE TABLE IF NOT EXISTS account (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  username TEXT,
  display_name TEXT,
  password_salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS session (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  token_jti TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (account_id) REFERENCES account(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS device (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  device_key TEXT NOT NULL,
  name TEXT,
  platform TEXT,
  last_seen_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (account_id) REFERENCES account(id) ON DELETE CASCADE,
  UNIQUE (account_id, device_key)
);

CREATE TABLE IF NOT EXISTS workspace (
  id TEXT PRIMARY KEY,
  workspace_key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  mode TEXT NOT NULL DEFAULT 'local',
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS workspace_membership (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  role_key TEXT NOT NULL DEFAULT 'owner',
  status TEXT NOT NULL DEFAULT 'active',
  permissions TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (account_id) REFERENCES account(id) ON DELETE CASCADE,
  FOREIGN KEY (workspace_id) REFERENCES workspace(id) ON DELETE CASCADE,
  UNIQUE (account_id, workspace_id)
);

CREATE TABLE IF NOT EXISTS subscription (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  plan_key TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  starts_at TEXT NOT NULL,
  expires_at TEXT,
  metadata TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (account_id) REFERENCES account(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS provider_key_pool (
  id TEXT PRIMARY KEY,
  provider_id TEXT NOT NULL,
  label TEXT NOT NULL,
  api_key TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  allowed_models TEXT NOT NULL DEFAULT '[]',
  capabilities TEXT NOT NULL DEFAULT '[]',
  plan_keys TEXT NOT NULL DEFAULT '[]',
  daily_limit INTEGER,
  monthly_limit INTEGER,
  lease_count INTEGER NOT NULL DEFAULT 0,
  last_lease_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS provider_key_lease (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  provider_key_id TEXT NOT NULL,
  provider_id TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  allowed_models TEXT NOT NULL DEFAULT '[]',
  capabilities TEXT NOT NULL DEFAULT '[]',
  quota_hint TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  FOREIGN KEY (account_id) REFERENCES account(id) ON DELETE CASCADE,
  FOREIGN KEY (provider_key_id) REFERENCES provider_key_pool(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS usage_report (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  workspace_id TEXT,
  membership_id TEXT,
  lease_id TEXT,
  provider_id TEXT,
  model TEXT,
  capability TEXT NOT NULL,
  input_tokens INTEGER,
  output_tokens INTEGER,
  status TEXT NOT NULL,
  metadata TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  FOREIGN KEY (account_id) REFERENCES account(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS offline_auth_snapshot (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  membership_id TEXT,
  payload TEXT NOT NULL DEFAULT '{}',
  signature TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (account_id) REFERENCES account(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_session_account_id ON session(account_id);
CREATE INDEX IF NOT EXISTS idx_device_account_id ON device(account_id);
CREATE INDEX IF NOT EXISTS idx_workspace_membership_account_id ON workspace_membership(account_id);
CREATE INDEX IF NOT EXISTS idx_workspace_membership_workspace_id ON workspace_membership(workspace_id);
CREATE INDEX IF NOT EXISTS idx_subscription_account_status ON subscription(account_id, status);
CREATE INDEX IF NOT EXISTS idx_provider_key_pool_provider_status ON provider_key_pool(provider_id, status);
CREATE INDEX IF NOT EXISTS idx_provider_key_lease_account_id ON provider_key_lease(account_id);
CREATE INDEX IF NOT EXISTS idx_usage_report_account_id ON usage_report(account_id);
CREATE INDEX IF NOT EXISTS idx_offline_auth_snapshot_account_id ON offline_auth_snapshot(account_id);
