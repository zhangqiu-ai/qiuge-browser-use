-- Create Agent business edit draft, change, and apply audit tables.

CREATE TABLE "ai_business_edit_draft" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "idempotency_key" TEXT,
    "user_id" TEXT NOT NULL,
    "workspace_id" TEXT,
    "server_profile_id" TEXT,
    "run_id" TEXT,
    "step_id" TEXT,
    "tool_call_id" TEXT,
    "approval_id" TEXT,
    "action_id" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT,
    "operation" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "risk_level" TEXT NOT NULL DEFAULT 'write-draft',
    "required_permissions" TEXT NOT NULL DEFAULT '[]',
    "input" TEXT NOT NULL DEFAULT '{}',
    "normalized_payload" TEXT NOT NULL DEFAULT '{}',
    "field_diff" TEXT NOT NULL DEFAULT '[]',
    "validation_result" TEXT NOT NULL DEFAULT '{}',
    "base_snapshot" TEXT NOT NULL DEFAULT '{}',
    "base_updated_at" DATETIME,
    "base_version" TEXT,
    "apply_result" TEXT NOT NULL DEFAULT '{}',
    "error" TEXT,
    "locked_at" DATETIME,
    "locked_by" TEXT,
    "metadata" TEXT NOT NULL DEFAULT '{}',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    "applied_at" DATETIME,
    "expires_at" DATETIME,
    CONSTRAINT "ai_business_edit_draft_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "ai_business_edit_change" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "draft_id" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT,
    "operation" TEXT NOT NULL,
    "field_path" TEXT NOT NULL,
    "field_label" TEXT,
    "before_value_summary" TEXT,
    "after_value_summary" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "metadata" TEXT NOT NULL DEFAULT '{}',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ai_business_edit_change_draft_id_fkey" FOREIGN KEY ("draft_id") REFERENCES "ai_business_edit_draft" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "ai_business_edit_apply_log" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "draft_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "run_id" TEXT,
    "approval_id" TEXT,
    "status" TEXT NOT NULL,
    "transaction_group_id" TEXT,
    "affected_entity_type" TEXT,
    "affected_entity_id" TEXT,
    "service_name" TEXT,
    "handler_name" TEXT,
    "error" TEXT,
    "metadata" TEXT NOT NULL DEFAULT '{}',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ai_business_edit_apply_log_draft_id_fkey" FOREIGN KEY ("draft_id") REFERENCES "ai_business_edit_draft" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ai_business_edit_apply_log_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "ai_business_edit_draft_user_id_idempotency_key_key" ON "ai_business_edit_draft"("user_id", "idempotency_key");
CREATE INDEX "ai_business_edit_draft_user_id_created_at_idx" ON "ai_business_edit_draft"("user_id", "created_at");
CREATE INDEX "ai_business_edit_draft_user_id_status_idx" ON "ai_business_edit_draft"("user_id", "status");
CREATE INDEX "ai_business_edit_draft_run_id_idx" ON "ai_business_edit_draft"("run_id");
CREATE INDEX "ai_business_edit_draft_tool_call_id_idx" ON "ai_business_edit_draft"("tool_call_id");
CREATE INDEX "ai_business_edit_draft_approval_id_idx" ON "ai_business_edit_draft"("approval_id");
CREATE INDEX "ai_business_edit_draft_action_id_idx" ON "ai_business_edit_draft"("action_id");
CREATE INDEX "ai_business_edit_draft_entity_type_entity_id_idx" ON "ai_business_edit_draft"("entity_type", "entity_id");
CREATE INDEX "ai_business_edit_draft_status_idx" ON "ai_business_edit_draft"("status");

CREATE INDEX "ai_business_edit_change_draft_id_idx" ON "ai_business_edit_change"("draft_id");
CREATE INDEX "ai_business_edit_change_entity_type_entity_id_idx" ON "ai_business_edit_change"("entity_type", "entity_id");
CREATE INDEX "ai_business_edit_change_field_path_idx" ON "ai_business_edit_change"("field_path");

CREATE INDEX "ai_business_edit_apply_log_draft_id_idx" ON "ai_business_edit_apply_log"("draft_id");
CREATE INDEX "ai_business_edit_apply_log_user_id_created_at_idx" ON "ai_business_edit_apply_log"("user_id", "created_at");
CREATE INDEX "ai_business_edit_apply_log_approval_id_idx" ON "ai_business_edit_apply_log"("approval_id");
CREATE INDEX "ai_business_edit_apply_log_status_idx" ON "ai_business_edit_apply_log"("status");
CREATE INDEX "ai_business_edit_apply_log_affected_entity_type_affected_entity_id_idx" ON "ai_business_edit_apply_log"("affected_entity_type", "affected_entity_id");
