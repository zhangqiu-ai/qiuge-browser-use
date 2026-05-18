ALTER TABLE account ADD COLUMN wxid TEXT;
ALTER TABLE account ADD COLUMN avatar_object_key TEXT;
ALTER TABLE account ADD COLUMN avatar_content_type TEXT;
ALTER TABLE account ADD COLUMN avatar_etag TEXT;
ALTER TABLE account ADD COLUMN avatar_updated_at TEXT;

CREATE INDEX IF NOT EXISTS idx_account_username_profile
  ON account(username)
  WHERE username IS NOT NULL AND username != '';

CREATE INDEX IF NOT EXISTS idx_account_avatar_object_key
  ON account(avatar_object_key);
