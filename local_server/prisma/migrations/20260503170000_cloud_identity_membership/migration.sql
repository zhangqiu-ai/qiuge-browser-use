-- Add cloud account identity and workspace membership cache.
ALTER TABLE "users" ADD COLUMN "account_id" TEXT;
ALTER TABLE "users" ADD COLUMN "workspace_id" TEXT;
ALTER TABLE "users" ADD COLUMN "membership_id" TEXT;
ALTER TABLE "users" ADD COLUMN "identity_source" TEXT NOT NULL DEFAULT 'local';
ALTER TABLE "users" ADD COLUMN "cloud_synced_at" DATETIME;

CREATE TABLE "workspace_membership_cache" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "workspace_id" TEXT NOT NULL,
    "membership_id" TEXT NOT NULL,
    "role_key" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "permissions" TEXT NOT NULL DEFAULT '[]',
    "subscription" TEXT NOT NULL DEFAULT '{}',
    "offline_payload" TEXT NOT NULL DEFAULT '{}',
    "signature" TEXT,
    "expires_at" DATETIME,
    "synced_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "workspace_membership_cache_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "workspace_membership_cache_user_id_key" ON "workspace_membership_cache"("user_id");
CREATE INDEX "users_account_id_idx" ON "users"("account_id");
CREATE INDEX "users_workspace_id_idx" ON "users"("workspace_id");
CREATE INDEX "users_membership_id_idx" ON "users"("membership_id");
CREATE INDEX "workspace_membership_cache_account_id_idx" ON "workspace_membership_cache"("account_id");
CREATE INDEX "workspace_membership_cache_workspace_id_idx" ON "workspace_membership_cache"("workspace_id");
CREATE INDEX "workspace_membership_cache_membership_id_idx" ON "workspace_membership_cache"("membership_id");
