-- CreateTable
CREATE TABLE "ai_usage" (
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
    "metadata" TEXT NOT NULL DEFAULT '{}',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ai_usage_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ai_tool_call" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT NOT NULL,
    "tool_id" TEXT NOT NULL,
    "execution_mode" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'reserved',
    "input" TEXT NOT NULL DEFAULT '{}',
    "output" TEXT NOT NULL DEFAULT '{}',
    "error" TEXT,
    "requires_confirmation" BOOLEAN NOT NULL DEFAULT false,
    "confirmed_at" DATETIME,
    "metadata" TEXT NOT NULL DEFAULT '{}',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "ai_tool_call_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ai_skill_run" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT NOT NULL,
    "skill_id" TEXT NOT NULL,
    "execution_mode" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'reserved',
    "input" TEXT NOT NULL DEFAULT '{}',
    "output" TEXT NOT NULL DEFAULT '{}',
    "error" TEXT,
    "metadata" TEXT NOT NULL DEFAULT '{}',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "ai_skill_run_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ai_mcp_server" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "config" TEXT NOT NULL DEFAULT '{}',
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "metadata" TEXT NOT NULL DEFAULT '{}',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "ai_mcp_server_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "ai_usage_user_id_created_at_idx" ON "ai_usage"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "ai_usage_execution_mode_capability_idx" ON "ai_usage"("execution_mode", "capability");

-- CreateIndex
CREATE INDEX "ai_usage_status_idx" ON "ai_usage"("status");

-- CreateIndex
CREATE INDEX "ai_tool_call_user_id_created_at_idx" ON "ai_tool_call"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "ai_tool_call_tool_id_idx" ON "ai_tool_call"("tool_id");

-- CreateIndex
CREATE INDEX "ai_tool_call_status_idx" ON "ai_tool_call"("status");

-- CreateIndex
CREATE INDEX "ai_skill_run_user_id_created_at_idx" ON "ai_skill_run"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "ai_skill_run_skill_id_idx" ON "ai_skill_run"("skill_id");

-- CreateIndex
CREATE INDEX "ai_skill_run_status_idx" ON "ai_skill_run"("status");

-- CreateIndex
CREATE UNIQUE INDEX "ai_mcp_server_user_id_name_key" ON "ai_mcp_server"("user_id", "name");

-- CreateIndex
CREATE INDEX "ai_mcp_server_user_id_enabled_idx" ON "ai_mcp_server"("user_id", "enabled");
