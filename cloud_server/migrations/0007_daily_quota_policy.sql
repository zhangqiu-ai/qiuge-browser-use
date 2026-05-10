CREATE TABLE IF NOT EXISTS quota_policy (
  quota_key TEXT PRIMARY KEY,
  default_limit INTEGER NOT NULL CHECK (default_limit >= 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS account_quota_policy (
  account_id TEXT NOT NULL,
  quota_key TEXT NOT NULL,
  override_limit INTEGER CHECK (override_limit IS NULL OR override_limit >= 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (account_id, quota_key),
  FOREIGN KEY (account_id) REFERENCES account(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS quota_usage (
  account_id TEXT NOT NULL,
  quota_key TEXT NOT NULL,
  usage_date TEXT NOT NULL,
  used_count INTEGER NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (account_id, quota_key, usage_date),
  FOREIGN KEY (account_id) REFERENCES account(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS quota_reservation_event (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  source_event_id TEXT NOT NULL,
  quota_key TEXT NOT NULL,
  usage_date TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount >= 0),
  created_at TEXT NOT NULL,
  UNIQUE (account_id, source_event_id),
  FOREIGN KEY (account_id) REFERENCES account(id) ON DELETE CASCADE
);

ALTER TABLE provider_key_lease ADD COLUMN requested_capability TEXT;

INSERT OR IGNORE INTO quota_policy (quota_key, default_limit, created_at, updated_at)
VALUES
  ('ai_chat', 100, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('ai_image', 5, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('ai_translation', 500, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('lan_upload', 200, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('lan_download', 200, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));

CREATE INDEX IF NOT EXISTS idx_account_quota_policy_account ON account_quota_policy(account_id);
CREATE INDEX IF NOT EXISTS idx_quota_usage_account_date ON quota_usage(account_id, usage_date);
CREATE INDEX IF NOT EXISTS idx_quota_reservation_account_date ON quota_reservation_event(account_id, usage_date);
