-- Align updated_at columns with the current Prisma schema contract.
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;

CREATE TABLE "new_ai_usage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT NOT NULL,
    "execution_mode" TEXT NOT NULL,
    "capability" TEXT NOT NULL,
    "provider_id" TEXT,
    "model" TEXT,
    "input_tokens" INTEGER,
    "output_tokens" INTEGER,
    "cost_micros" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'reserved',
    "error" TEXT,
    "metadata" TEXT NOT NULL DEFAULT '{}',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "ai_usage_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

INSERT INTO "new_ai_usage" (
    "capability",
    "cost_micros",
    "created_at",
    "error",
    "execution_mode",
    "id",
    "input_tokens",
    "metadata",
    "model",
    "output_tokens",
    "provider_id",
    "status",
    "updated_at",
    "user_id"
)
SELECT
    "capability",
    "cost_micros",
    "created_at",
    "error",
    "execution_mode",
    "id",
    "input_tokens",
    "metadata",
    "model",
    "output_tokens",
    "provider_id",
    "status",
    "updated_at",
    "user_id"
FROM "ai_usage";

DROP TABLE "ai_usage";
ALTER TABLE "new_ai_usage" RENAME TO "ai_usage";
CREATE INDEX "ai_usage_user_id_created_at_idx" ON "ai_usage"("user_id", "created_at");
CREATE INDEX "ai_usage_execution_mode_capability_idx" ON "ai_usage"("execution_mode", "capability");
CREATE INDEX "ai_usage_status_idx" ON "ai_usage"("status");

CREATE TABLE "new_workspace_membership_cache" (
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
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "workspace_membership_cache_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

INSERT INTO "new_workspace_membership_cache" (
    "account_id",
    "created_at",
    "expires_at",
    "id",
    "membership_id",
    "offline_payload",
    "permissions",
    "role_key",
    "signature",
    "status",
    "subscription",
    "synced_at",
    "updated_at",
    "user_id",
    "workspace_id"
)
SELECT
    "account_id",
    "created_at",
    "expires_at",
    "id",
    "membership_id",
    "offline_payload",
    "permissions",
    "role_key",
    "signature",
    "status",
    "subscription",
    "synced_at",
    "updated_at",
    "user_id",
    "workspace_id"
FROM "workspace_membership_cache";

DROP TABLE "workspace_membership_cache";
ALTER TABLE "new_workspace_membership_cache" RENAME TO "workspace_membership_cache";
CREATE UNIQUE INDEX "workspace_membership_cache_user_id_key" ON "workspace_membership_cache"("user_id");
CREATE INDEX "workspace_membership_cache_account_id_idx" ON "workspace_membership_cache"("account_id");
CREATE INDEX "workspace_membership_cache_workspace_id_idx" ON "workspace_membership_cache"("workspace_id");
CREATE INDEX "workspace_membership_cache_membership_id_idx" ON "workspace_membership_cache"("membership_id");

PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
