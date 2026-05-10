ALTER TABLE account ADD COLUMN tier_key TEXT NOT NULL DEFAULT 'free';
ALTER TABLE account ADD COLUMN module_allow_keys TEXT NOT NULL DEFAULT '[]';
ALTER TABLE account ADD COLUMN module_deny_keys TEXT NOT NULL DEFAULT '[]';

CREATE INDEX IF NOT EXISTS idx_account_tier_key ON account(tier_key);
