-- Create persistent Agent Runtime, workflow, approval, and memory tables.

CREATE TABLE "ai_agent_run" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT NOT NULL,
    "conversation_id" TEXT,
    "workflow_id" TEXT,
    "workflow_run_id" TEXT,
    "title" TEXT,
    "agent_id" TEXT NOT NULL,
    "capability" TEXT NOT NULL,
    "execution_mode" TEXT NOT NULL,
    "trigger_source" TEXT NOT NULL DEFAULT 'manual',
    "status" TEXT NOT NULL DEFAULT 'queued',
    "stream_id" TEXT,
    "provider_id" TEXT,
    "model" TEXT,
    "workspace_id" TEXT,
    "server_profile_id" TEXT,
    "budget" TEXT NOT NULL DEFAULT '{}',
    "input" TEXT NOT NULL DEFAULT '{}',
    "output" TEXT NOT NULL DEFAULT '{}',
    "plan" TEXT NOT NULL DEFAULT '[]',
    "summary" TEXT,
    "error" TEXT,
    "metadata" TEXT NOT NULL DEFAULT '{}',
    "started_at" DATETIME,
    "completed_at" DATETIME,
    "expires_at" DATETIME,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "ai_agent_run_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ai_agent_run_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "ai_conversation" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "ai_agent_run_workflow_id_fkey" FOREIGN KEY ("workflow_id") REFERENCES "ai_agent_workflow" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "ai_agent_step" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "run_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "step_index" INTEGER NOT NULL,
    "step_type" TEXT NOT NULL DEFAULT 'model',
    "status" TEXT NOT NULL DEFAULT 'pending',
    "title" TEXT,
    "summary" TEXT,
    "tool_call_id" TEXT,
    "input" TEXT NOT NULL DEFAULT '{}',
    "output" TEXT NOT NULL DEFAULT '{}',
    "error" TEXT,
    "metadata" TEXT NOT NULL DEFAULT '{}',
    "started_at" DATETIME,
    "completed_at" DATETIME,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "ai_agent_step_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "ai_agent_run" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ai_agent_step_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "ai_agent_approval" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "run_id" TEXT NOT NULL,
    "step_id" TEXT,
    "user_id" TEXT NOT NULL,
    "workflow_id" TEXT,
    "tool_call_id" TEXT,
    "tool_id" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "scope" TEXT NOT NULL DEFAULT 'once',
    "risk_level" TEXT NOT NULL DEFAULT 'read-public',
    "input_summary" TEXT,
    "impact_summary" TEXT,
    "expires_at" DATETIME,
    "decided_at" DATETIME,
    "decision_note" TEXT,
    "metadata" TEXT NOT NULL DEFAULT '{}',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "ai_agent_approval_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "ai_agent_run" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ai_agent_approval_step_id_fkey" FOREIGN KEY ("step_id") REFERENCES "ai_agent_step" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "ai_agent_approval_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ai_agent_approval_workflow_id_fkey" FOREIGN KEY ("workflow_id") REFERENCES "ai_agent_workflow" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "ai_agent_workflow" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "trigger_type" TEXT NOT NULL DEFAULT 'manual',
    "trigger_config" TEXT NOT NULL DEFAULT '{}',
    "agent_id" TEXT NOT NULL,
    "capability" TEXT NOT NULL,
    "input_template" TEXT NOT NULL DEFAULT '{}',
    "tool_scope" TEXT NOT NULL DEFAULT '[]',
    "risk_level" TEXT NOT NULL DEFAULT 'read-public',
    "execution_budget" TEXT NOT NULL DEFAULT '{}',
    "approval_policy" TEXT NOT NULL DEFAULT '{}',
    "notification_policy" TEXT NOT NULL DEFAULT '{}',
    "status" TEXT NOT NULL DEFAULT 'active',
    "last_run_at" DATETIME,
    "next_run_at" DATETIME,
    "metadata" TEXT NOT NULL DEFAULT '{}',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "ai_agent_workflow_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "ai_agent_workflow_run" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workflow_id" TEXT NOT NULL,
    "run_id" TEXT,
    "user_id" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'queued',
    "trigger_source" TEXT NOT NULL DEFAULT 'manual',
    "trigger_payload" TEXT NOT NULL DEFAULT '{}',
    "started_at" DATETIME,
    "completed_at" DATETIME,
    "error" TEXT,
    "metadata" TEXT NOT NULL DEFAULT '{}',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "ai_agent_workflow_run_workflow_id_fkey" FOREIGN KEY ("workflow_id") REFERENCES "ai_agent_workflow" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ai_agent_workflow_run_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "ai_memory_entry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT NOT NULL,
    "workspace_id" TEXT,
    "server_profile_id" TEXT,
    "scope" TEXT NOT NULL DEFAULT 'user',
    "category" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'candidate',
    "content_text" TEXT NOT NULL,
    "structured_value" TEXT NOT NULL DEFAULT '{}',
    "source_type" TEXT,
    "source_id" TEXT,
    "conversation_id" TEXT,
    "message_id" TEXT,
    "sensitivity" TEXT NOT NULL DEFAULT 'normal',
    "tags" TEXT NOT NULL DEFAULT '[]',
    "confirmed_at" DATETIME,
    "last_used_at" DATETIME,
    "expires_at" DATETIME,
    "metadata" TEXT NOT NULL DEFAULT '{}',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "ai_memory_entry_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "ai_agent_run_user_id_created_at_idx" ON "ai_agent_run"("user_id", "created_at");
CREATE INDEX "ai_agent_run_user_id_status_idx" ON "ai_agent_run"("user_id", "status");
CREATE INDEX "ai_agent_run_conversation_id_idx" ON "ai_agent_run"("conversation_id");
CREATE INDEX "ai_agent_run_workflow_id_idx" ON "ai_agent_run"("workflow_id");
CREATE INDEX "ai_agent_run_workflow_run_id_idx" ON "ai_agent_run"("workflow_run_id");
CREATE INDEX "ai_agent_run_trigger_source_idx" ON "ai_agent_run"("trigger_source");
CREATE INDEX "ai_agent_run_status_idx" ON "ai_agent_run"("status");

CREATE UNIQUE INDEX "ai_agent_step_run_id_step_index_key" ON "ai_agent_step"("run_id", "step_index");
CREATE INDEX "ai_agent_step_run_id_created_at_idx" ON "ai_agent_step"("run_id", "created_at");
CREATE INDEX "ai_agent_step_user_id_created_at_idx" ON "ai_agent_step"("user_id", "created_at");
CREATE INDEX "ai_agent_step_status_idx" ON "ai_agent_step"("status");
CREATE INDEX "ai_agent_step_tool_call_id_idx" ON "ai_agent_step"("tool_call_id");

CREATE INDEX "ai_agent_approval_run_id_created_at_idx" ON "ai_agent_approval"("run_id", "created_at");
CREATE INDEX "ai_agent_approval_step_id_idx" ON "ai_agent_approval"("step_id");
CREATE INDEX "ai_agent_approval_user_id_status_idx" ON "ai_agent_approval"("user_id", "status");
CREATE INDEX "ai_agent_approval_workflow_id_idx" ON "ai_agent_approval"("workflow_id");
CREATE INDEX "ai_agent_approval_tool_call_id_idx" ON "ai_agent_approval"("tool_call_id");
CREATE INDEX "ai_agent_approval_status_idx" ON "ai_agent_approval"("status");

CREATE INDEX "ai_agent_workflow_user_id_enabled_idx" ON "ai_agent_workflow"("user_id", "enabled");
CREATE INDEX "ai_agent_workflow_user_id_status_idx" ON "ai_agent_workflow"("user_id", "status");
CREATE INDEX "ai_agent_workflow_trigger_type_idx" ON "ai_agent_workflow"("trigger_type");
CREATE INDEX "ai_agent_workflow_next_run_at_idx" ON "ai_agent_workflow"("next_run_at");

CREATE INDEX "ai_agent_workflow_run_workflow_id_created_at_idx" ON "ai_agent_workflow_run"("workflow_id", "created_at");
CREATE INDEX "ai_agent_workflow_run_run_id_idx" ON "ai_agent_workflow_run"("run_id");
CREATE INDEX "ai_agent_workflow_run_user_id_created_at_idx" ON "ai_agent_workflow_run"("user_id", "created_at");
CREATE INDEX "ai_agent_workflow_run_status_idx" ON "ai_agent_workflow_run"("status");

CREATE INDEX "ai_memory_entry_user_id_status_idx" ON "ai_memory_entry"("user_id", "status");
CREATE INDEX "ai_memory_entry_user_id_category_idx" ON "ai_memory_entry"("user_id", "category");
CREATE INDEX "ai_memory_entry_workspace_id_idx" ON "ai_memory_entry"("workspace_id");
CREATE INDEX "ai_memory_entry_conversation_id_idx" ON "ai_memory_entry"("conversation_id");
CREATE INDEX "ai_memory_entry_source_type_source_id_idx" ON "ai_memory_entry"("source_type", "source_id");
