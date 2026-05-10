CREATE TABLE IF NOT EXISTS payment_order (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  plan_key TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'CNY',
  status TEXT NOT NULL DEFAULT 'pending',
  provider TEXT NOT NULL DEFAULT 'mock',
  subscription_id TEXT,
  metadata TEXT NOT NULL DEFAULT '{}',
  paid_at TEXT,
  expires_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (account_id) REFERENCES account(id) ON DELETE CASCADE,
  FOREIGN KEY (subscription_id) REFERENCES subscription(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_payment_order_account_status ON payment_order(account_id, status);
CREATE INDEX IF NOT EXISTS idx_payment_order_subscription_id ON payment_order(subscription_id);
