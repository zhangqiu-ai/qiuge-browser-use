CREATE TABLE IF NOT EXISTS password_reset_code (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  reset_token_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  attempt_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_password_reset_code_email ON password_reset_code(email);
CREATE INDEX IF NOT EXISTS idx_password_reset_code_token ON password_reset_code(reset_token_hash);
