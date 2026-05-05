ALTER TABLE provider_key_pool ADD COLUMN priority INTEGER NOT NULL DEFAULT 0;
ALTER TABLE provider_key_pool ADD COLUMN environment TEXT NOT NULL DEFAULT 'production';
ALTER TABLE provider_key_pool ADD COLUMN notes TEXT;
ALTER TABLE provider_key_pool ADD COLUMN expires_at TEXT;
ALTER TABLE provider_key_pool ADD COLUMN rotation_state TEXT NOT NULL DEFAULT 'current';
ALTER TABLE provider_key_pool ADD COLUMN max_lease_ttl_seconds INTEGER;

CREATE TABLE IF NOT EXISTS admin_audit_log (
  id TEXT PRIMARY KEY,
  actor_account_id TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  metadata TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  FOREIGN KEY (actor_account_id) REFERENCES account(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_log_actor ON admin_audit_log(actor_account_id);
CREATE INDEX IF NOT EXISTS idx_admin_audit_log_target ON admin_audit_log(target_type, target_id);
CREATE INDEX IF NOT EXISTS idx_provider_key_pool_priority ON provider_key_pool(provider_id, status, priority);
