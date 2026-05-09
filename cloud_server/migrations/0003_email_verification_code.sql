CREATE TABLE IF NOT EXISTS email_verification_code (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  purpose TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  verification_token_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  attempt_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_email_verification_code_email ON email_verification_code(email);
CREATE INDEX IF NOT EXISTS idx_email_verification_code_token ON email_verification_code(verification_token_hash);
CREATE INDEX IF NOT EXISTS idx_email_verification_code_purpose ON email_verification_code(purpose);
