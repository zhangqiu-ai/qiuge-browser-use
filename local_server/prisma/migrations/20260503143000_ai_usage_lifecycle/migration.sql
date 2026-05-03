-- Add lifecycle fields for AI usage audit records.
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
    "updated_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ai_usage_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

INSERT INTO "new_ai_usage" (
    "id",
    "user_id",
    "execution_mode",
    "capability",
    "provider_id",
    "model",
    "input_tokens",
    "output_tokens",
    "cost_micros",
    "status",
    "metadata",
    "created_at",
    "updated_at"
)
SELECT
    "id",
    "user_id",
    "execution_mode",
    "capability",
    "provider_id",
    "model",
    "input_tokens",
    "output_tokens",
    "cost_micros",
    "status",
    "metadata",
    "created_at",
    "created_at"
FROM "ai_usage";

DROP TABLE "ai_usage";
ALTER TABLE "new_ai_usage" RENAME TO "ai_usage";

CREATE INDEX "ai_usage_user_id_created_at_idx" ON "ai_usage"("user_id", "created_at");
CREATE INDEX "ai_usage_execution_mode_capability_idx" ON "ai_usage"("execution_mode", "capability");
CREATE INDEX "ai_usage_status_idx" ON "ai_usage"("status");

PRAGMA foreign_keys=ON;
