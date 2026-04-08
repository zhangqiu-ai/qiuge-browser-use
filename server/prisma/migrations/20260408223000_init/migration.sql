-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_superuser" BOOLEAN NOT NULL DEFAULT false,
    "is_admin" BOOLEAN NOT NULL DEFAULT false,
    "username" TEXT,
    "nickname" TEXT,
    "wxid" TEXT,
    "avatar" TEXT,
    "employee_id" TEXT,
    "hashed_password" TEXT NOT NULL,
    "role_id" TEXT,
    "permissions" TEXT NOT NULL DEFAULT '[]',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "users_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "roles" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "permissions" TEXT NOT NULL DEFAULT '[]',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "permission_definition" (
    "code" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "resource" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "scope" TEXT,
    "route_key" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "module_definition" (
    "key" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "route_keys" TEXT NOT NULL DEFAULT '[]',
    "permission_codes" TEXT NOT NULL DEFAULT '[]',
    "default_enabled" BOOLEAN NOT NULL DEFAULT true,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "invitation_activation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "invitation_code" TEXT NOT NULL,
    "package_key" TEXT NOT NULL,
    "package_name" TEXT NOT NULL,
    "granted_modules" TEXT NOT NULL DEFAULT '[]',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "activated_by_user_id" TEXT,
    "activated_by_email" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "system_module_state" (
    "module_key" TEXT NOT NULL PRIMARY KEY,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "source_activation_id" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    "updated_by" TEXT,
    CONSTRAINT "system_module_state_module_key_fkey" FOREIGN KEY ("module_key") REFERENCES "module_definition" ("key") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "system_module_state_source_activation_id_fkey" FOREIGN KEY ("source_activation_id") REFERENCES "invitation_activation" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "role_permission" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "role_id" TEXT NOT NULL,
    "permission_code" TEXT NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "role_permission_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "role_permission_permission_code_fkey" FOREIGN KEY ("permission_code") REFERENCES "permission_definition" ("code") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "user_permission" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT NOT NULL,
    "permission_code" TEXT NOT NULL,
    "effect" TEXT NOT NULL DEFAULT 'allow',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "user_permission_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "user_permission_permission_code_fkey" FOREIGN KEY ("permission_code") REFERENCES "permission_definition" ("code") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "positions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "level" TEXT NOT NULL,
    "department" TEXT,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "start_date" DATETIME NOT NULL,
    "end_date" DATETIME,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "positions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "job_task" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "parent_task_id" TEXT,
    "task_level" INTEGER NOT NULL DEFAULT 0,
    "task_order" INTEGER NOT NULL DEFAULT 0,
    "created_by_id" TEXT,
    "assigned_to_id" TEXT,
    "handover_user_id" TEXT,
    "mold_id" TEXT,
    "product_id" TEXT,
    "title" TEXT NOT NULL,
    "task_content" TEXT NOT NULL,
    "task_type" TEXT NOT NULL DEFAULT 'other',
    "priority" TEXT NOT NULL DEFAULT 'medium',
    "notes" TEXT,
    "accepted_at" DATETIME,
    "required_completion_at" DATETIME,
    "planned_completion_at" DATETIME,
    "actual_completion_at" DATETIME,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "images" TEXT NOT NULL DEFAULT '[]',
    "product_update_status" TEXT NOT NULL DEFAULT 'pending',
    "drawing_upload_status" TEXT NOT NULL DEFAULT 'pending',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "job_task_parent_task_id_fkey" FOREIGN KEY ("parent_task_id") REFERENCES "job_task" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "job_task_user_state" (
    "task_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "last_viewed_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,

    PRIMARY KEY ("task_id", "user_id"),
    CONSTRAINT "job_task_user_state_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "job_task" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "job_task_user_state_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "job_task_log" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "task_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "log_type" TEXT NOT NULL,
    "content" TEXT,
    "images" TEXT NOT NULL DEFAULT '[]',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "job_task_log_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "job_task" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "job_task_log_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "job_task_card_board" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT NOT NULL,
    "board_state" TEXT NOT NULL DEFAULT '{}',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "job_task_card_board_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "task_template" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT NOT NULL,
    "module_type" TEXT NOT NULL,
    "template_data" TEXT NOT NULL,
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "task_template_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "mold" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "mold_number" TEXT NOT NULL,
    "mold_name" TEXT NOT NULL,
    "mold_year" INTEGER NOT NULL DEFAULT 2025,
    "mold_type" TEXT,
    "requirement_level" TEXT,
    "customer_id" TEXT NOT NULL,
    "quotation_id" TEXT,
    "steel_id" TEXT,
    "plastic_id" TEXT,
    "project_start_date" DATETIME,
    "planned_delivery_date" DATETIME,
    "actual_delivery_date" DATETIME,
    "mold_transfer_date" DATETIME,
    "cavity_number" TEXT,
    "mold_size" TEXT,
    "mold_material" TEXT,
    "mold_life_shots" INTEGER,
    "runner_type" TEXT,
    "gate_type" TEXT,
    "gate_count" INTEGER,
    "hot_runner_type" TEXT,
    "status" TEXT NOT NULL DEFAULT 'planning',
    "location" TEXT,
    "maintenance_cycle" INTEGER,
    "last_maintenance_date" DATETIME,
    "technical_requirements" TEXT,
    "design_files" TEXT NOT NULL DEFAULT '[]',
    "estimated_cost" REAL,
    "actual_cost" REAL,
    "shared_info" TEXT,
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "attributes" TEXT NOT NULL DEFAULT '{}',
    "images" TEXT NOT NULL DEFAULT '[]',
    "current_version" TEXT NOT NULL DEFAULT '1.0',
    "revision" INTEGER NOT NULL DEFAULT 1,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "steel" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "material_code" TEXT NOT NULL,
    "material_name" TEXT NOT NULL,
    "steel_type" TEXT,
    "density" REAL,
    "material_standard" TEXT,
    "surface_treatment" TEXT,
    "unit_price" REAL,
    "status" TEXT NOT NULL DEFAULT 'available',
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "supplier_id" TEXT,
    "attributes" TEXT NOT NULL DEFAULT '{}',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "plastic" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "material_code" TEXT NOT NULL,
    "material_name" TEXT NOT NULL,
    "plastic_type" TEXT,
    "density" REAL,
    "material_standard" TEXT,
    "color" TEXT,
    "unit_price" REAL,
    "status" TEXT NOT NULL DEFAULT 'available',
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "supplier_id" TEXT,
    "attributes" TEXT NOT NULL DEFAULT '{}',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "supplier" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "contact_name" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "address" TEXT,
    "tax_id" TEXT,
    "bank_name" TEXT,
    "bank_account" TEXT,
    "payment_terms" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "attributes" TEXT NOT NULL DEFAULT '{}',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "product" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "product_number" TEXT NOT NULL,
    "product_name" TEXT NOT NULL,
    "product_type" TEXT NOT NULL,
    "customer_id" TEXT NOT NULL,
    "quotation_id" TEXT,
    "mold_id" TEXT,
    "plastic_id" TEXT,
    "images" TEXT NOT NULL DEFAULT '[]',
    "specifications" TEXT NOT NULL DEFAULT '{}',
    "technical_parameters" TEXT NOT NULL DEFAULT '{}',
    "packaging_info" TEXT NOT NULL DEFAULT '{}',
    "quality_requirements" TEXT,
    "production_cycle" INTEGER,
    "min_order_quantity" INTEGER,
    "annual_demand" INTEGER,
    "unit_cost" REAL,
    "target_price" REAL,
    "design_files" TEXT NOT NULL DEFAULT '[]',
    "status" TEXT NOT NULL DEFAULT 'planning',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "attributes" TEXT NOT NULL DEFAULT '{}',
    "current_version" TEXT NOT NULL DEFAULT '1.0',
    "revision" INTEGER NOT NULL DEFAULT 1,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "project" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "project_number" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "project_type" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'planning',
    "description" TEXT,
    "customer_id" TEXT NOT NULL,
    "manager_id" TEXT,
    "quotation_id" TEXT,
    "planned_start_date" DATETIME,
    "planned_end_date" DATETIME,
    "actual_start_date" DATETIME,
    "actual_end_date" DATETIME,
    "product_ids" TEXT NOT NULL DEFAULT '[]',
    "mold_ids" TEXT NOT NULL DEFAULT '[]',
    "attributes" TEXT NOT NULL DEFAULT '{}',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "mold_development" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "development_number" TEXT NOT NULL,
    "stage" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'not_started',
    "mold_id" TEXT NOT NULL,
    "project_id" TEXT,
    "assigned_to_id" TEXT,
    "planned_start_date" DATETIME,
    "planned_end_date" DATETIME,
    "actual_start_date" DATETIME,
    "actual_end_date" DATETIME,
    "progress" INTEGER NOT NULL DEFAULT 0,
    "delay_days" INTEGER NOT NULL DEFAULT 0,
    "issues" TEXT NOT NULL DEFAULT '[]',
    "attachments" TEXT NOT NULL DEFAULT '[]',
    "notes" TEXT,
    "attributes" TEXT NOT NULL DEFAULT '{}',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "mold_modification" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "modification_number" TEXT NOT NULL,
    "reason_type" TEXT NOT NULL,
    "reason_description" TEXT NOT NULL,
    "mold_id" TEXT NOT NULL,
    "development_id" TEXT,
    "assigned_to_id" TEXT,
    "modification_details" TEXT NOT NULL DEFAULT '[]',
    "planned_start_date" DATETIME,
    "planned_end_date" DATETIME,
    "actual_start_date" DATETIME,
    "actual_end_date" DATETIME,
    "estimated_cost" REAL,
    "actual_cost" REAL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "priority" INTEGER NOT NULL DEFAULT 0,
    "verification_method" TEXT,
    "verification_result" TEXT,
    "attachments" TEXT NOT NULL DEFAULT '[]',
    "notes" TEXT,
    "technical_requirements" TEXT,
    "quality_standards" TEXT,
    "attributes" TEXT NOT NULL DEFAULT '{}',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "mold_modification_assignee" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "modification_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "position_id" TEXT NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "mold_development_history" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "development_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "actor_id" TEXT,
    "details" TEXT NOT NULL DEFAULT '{}',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "mold_modification_history" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "modification_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "actor_id" TEXT,
    "details" TEXT NOT NULL DEFAULT '{}',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "customer" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "contact_name" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "address" TEXT,
    "tax_id" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "attributes" TEXT NOT NULL DEFAULT '{}',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "quotation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "quotation_number" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "currency" TEXT NOT NULL DEFAULT 'CNY',
    "quotation_type" TEXT,
    "plastic_type" TEXT,
    "steel_type" TEXT,
    "total" REAL NOT NULL,
    "notes" TEXT,
    "terms_and_conditions" TEXT,
    "items" TEXT NOT NULL DEFAULT '[]',
    "attributes" TEXT NOT NULL DEFAULT '{}',
    "customer_id" TEXT NOT NULL,
    "mold_type" TEXT,
    "requirement_level" TEXT,
    "mold_life_shots" INTEGER,
    "runner_type" TEXT,
    "gate_type" TEXT,
    "gate_count" INTEGER,
    "hot_runner_type" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "product_assembly" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "assembly_name" TEXT,
    "parent_product_id" TEXT NOT NULL,
    "child_product_id" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "position" TEXT,
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "attributes" TEXT NOT NULL DEFAULT '{}',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "product_style" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "style_name" TEXT NOT NULL,
    "style_code" TEXT NOT NULL,
    "description" TEXT,
    "year" INTEGER,
    "category" TEXT,
    "cover_image" TEXT,
    "images" TEXT NOT NULL DEFAULT '[]',
    "attributes" TEXT NOT NULL DEFAULT '{}',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "product_style_item" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "style_id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "quantity" INTEGER,
    "notes" TEXT,
    "versions" TEXT NOT NULL DEFAULT '[]',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "product_style_item_style_id_fkey" FOREIGN KEY ("style_id") REFERENCES "product_style" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "user_setting" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT NOT NULL,
    "setting_key" TEXT NOT NULL,
    "setting_value" TEXT,
    "description" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "chat_conversation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "chat_type" TEXT NOT NULL DEFAULT 'private',
    "name" TEXT,
    "avatar" TEXT,
    "announcement" TEXT,
    "created_by_id" TEXT,
    "is_dissolved" BOOLEAN NOT NULL DEFAULT false,
    "dissolved_at" DATETIME,
    "dissolved_by_id" TEXT,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "chat_conversation_member" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "conversation_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "is_pinned" BOOLEAN NOT NULL DEFAULT false,
    "is_muted" BOOLEAN NOT NULL DEFAULT false,
    "group_nickname" TEXT,
    "show_member_nickname" BOOLEAN NOT NULL DEFAULT true,
    "last_read_at" DATETIME,
    "left_at" DATETIME,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "chat_conversation_member_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "chat_conversation" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "chat_message" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "conversation_id" TEXT NOT NULL,
    "sender_id" TEXT NOT NULL,
    "receiver_id" TEXT,
    "group_id" TEXT,
    "content" TEXT,
    "message_type" TEXT NOT NULL DEFAULT 'text',
    "file_url" TEXT,
    "file_name" TEXT,
    "file_size" INTEGER,
    "file_type" TEXT,
    "task_id" TEXT,
    "reference_type" TEXT,
    "reference_id" TEXT,
    "reference_data" TEXT,
    "read_by" TEXT NOT NULL DEFAULT '[]',
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "is_recalled" BOOLEAN NOT NULL DEFAULT false,
    "local_id" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "chat_message_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "chat_conversation" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "chat_blob" (
    "hash_sha256" TEXT NOT NULL PRIMARY KEY,
    "size_bytes" INTEGER NOT NULL,
    "mime_type" TEXT NOT NULL,
    "canonical_name" TEXT NOT NULL,
    "storage_path" TEXT NOT NULL,
    "storage_status" TEXT NOT NULL DEFAULT 'pending',
    "source_mode" TEXT NOT NULL DEFAULT 'relay_frozen',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "available_until" DATETIME,
    "cleanup_after" DATETIME,
    "ref_count" INTEGER NOT NULL DEFAULT 0
);

-- CreateTable
CREATE TABLE "chat_attachment_ref" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "message_id" TEXT NOT NULL,
    "blob_hash_sha256" TEXT NOT NULL,
    "display_name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "chat_attachment_ref_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "chat_message" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "chat_attachment_ref_blob_hash_sha256_fkey" FOREIGN KEY ("blob_hash_sha256") REFERENCES "chat_blob" ("hash_sha256") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "chat_delivery" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "message_id" TEXT NOT NULL,
    "recipient_user_id" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "delivered_at" DATETIME,
    "last_attempt_at" DATETIME,
    "failure_reason" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "chat_delivery_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "chat_message" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "favorite" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT NOT NULL,
    "message_id" TEXT NOT NULL,
    "conversation_id" TEXT,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT,
    "file_url" TEXT,
    "file_name" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "recurring_task" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "task_content" TEXT NOT NULL,
    "recurrence_type" TEXT NOT NULL,
    "recurrence_interval" INTEGER NOT NULL DEFAULT 1,
    "recurrence_days" TEXT NOT NULL DEFAULT '[]',
    "recurrence_day_of_month" INTEGER,
    "recurrence_month" INTEGER,
    "cron_expression" TEXT,
    "countdown_seconds" INTEGER,
    "start_date" DATETIME NOT NULL,
    "end_date" DATETIME,
    "max_occurrences" INTEGER,
    "occurrences_count" INTEGER NOT NULL DEFAULT 0,
    "time_of_day" TEXT NOT NULL DEFAULT '09:00',
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Shanghai',
    "enable_popup_reminder" BOOLEAN NOT NULL DEFAULT false,
    "popup_auto_close_seconds" INTEGER NOT NULL DEFAULT 10,
    "reminder_before_minutes" INTEGER NOT NULL DEFAULT 0,
    "reminder_user_ids" TEXT NOT NULL DEFAULT '[]',
    "task_type" TEXT NOT NULL DEFAULT 'other',
    "priority" TEXT NOT NULL DEFAULT 'medium',
    "mold_id" TEXT,
    "product_id" TEXT,
    "assigned_to_id" TEXT,
    "handover_user_id" TEXT,
    "estimated_duration" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'active',
    "last_run_at" DATETIME,
    "next_run_at" DATETIME,
    "created_by_id" TEXT,
    "notes" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "recurring_task_instance" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "recurring_task_id" TEXT NOT NULL,
    "scheduled_at" DATETIME NOT NULL,
    "executed_at" DATETIME,
    "completed_at" DATETIME,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "executor_id" TEXT,
    "result_notes" TEXT,
    "error_message" TEXT,
    "skip_reason" TEXT,
    "reminder_sent" BOOLEAN NOT NULL DEFAULT false,
    "reminder_sent_at" DATETIME,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "recurring_task_instance_recurring_task_id_fkey" FOREIGN KEY ("recurring_task_id") REFERENCES "recurring_task" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "mold_version" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "mold_id" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "change_type" TEXT,
    "change_description" TEXT,
    "changed_fields" TEXT NOT NULL DEFAULT '[]',
    "snapshot_data" TEXT NOT NULL,
    "images" TEXT NOT NULL DEFAULT '[]',
    "created_by" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "mold_version_mold_id_fkey" FOREIGN KEY ("mold_id") REFERENCES "mold" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "product_version" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "product_id" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "change_type" TEXT,
    "change_description" TEXT,
    "changed_fields" TEXT NOT NULL DEFAULT '[]',
    "snapshot_data" TEXT NOT NULL,
    "images" TEXT NOT NULL DEFAULT '[]',
    "created_by" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "product_version_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "roles_name_key" ON "roles"("name");

-- CreateIndex
CREATE INDEX "permission_definition_resource_action_idx" ON "permission_definition"("resource", "action");

-- CreateIndex
CREATE INDEX "permission_definition_route_key_idx" ON "permission_definition"("route_key");

-- CreateIndex
CREATE INDEX "invitation_activation_invitation_code_idx" ON "invitation_activation"("invitation_code");

-- CreateIndex
CREATE INDEX "invitation_activation_package_key_idx" ON "invitation_activation"("package_key");

-- CreateIndex
CREATE INDEX "invitation_activation_is_active_idx" ON "invitation_activation"("is_active");

-- CreateIndex
CREATE INDEX "system_module_state_enabled_idx" ON "system_module_state"("enabled");

-- CreateIndex
CREATE INDEX "system_module_state_source_activation_id_idx" ON "system_module_state"("source_activation_id");

-- CreateIndex
CREATE INDEX "role_permission_role_id_idx" ON "role_permission"("role_id");

-- CreateIndex
CREATE INDEX "role_permission_permission_code_idx" ON "role_permission"("permission_code");

-- CreateIndex
CREATE UNIQUE INDEX "role_permission_role_id_permission_code_key" ON "role_permission"("role_id", "permission_code");

-- CreateIndex
CREATE INDEX "user_permission_user_id_idx" ON "user_permission"("user_id");

-- CreateIndex
CREATE INDEX "user_permission_permission_code_idx" ON "user_permission"("permission_code");

-- CreateIndex
CREATE UNIQUE INDEX "user_permission_user_id_permission_code_key" ON "user_permission"("user_id", "permission_code");

-- CreateIndex
CREATE UNIQUE INDEX "job_task_card_board_user_id_key" ON "job_task_card_board"("user_id");

-- CreateIndex
CREATE INDEX "job_task_card_board_user_id_idx" ON "job_task_card_board"("user_id");

-- CreateIndex
CREATE INDEX "mold_mold_number_idx" ON "mold"("mold_number");

-- CreateIndex
CREATE INDEX "steel_material_code_idx" ON "steel"("material_code");

-- CreateIndex
CREATE INDEX "steel_material_name_idx" ON "steel"("material_name");

-- CreateIndex
CREATE INDEX "plastic_material_code_idx" ON "plastic"("material_code");

-- CreateIndex
CREATE INDEX "plastic_material_name_idx" ON "plastic"("material_name");

-- CreateIndex
CREATE INDEX "supplier_name_idx" ON "supplier"("name");

-- CreateIndex
CREATE INDEX "supplier_tax_id_idx" ON "supplier"("tax_id");

-- CreateIndex
CREATE INDEX "product_product_number_idx" ON "product"("product_number");

-- CreateIndex
CREATE INDEX "product_product_name_idx" ON "product"("product_name");

-- CreateIndex
CREATE INDEX "product_customer_id_idx" ON "product"("customer_id");

-- CreateIndex
CREATE INDEX "product_status_idx" ON "product"("status");

-- CreateIndex
CREATE UNIQUE INDEX "project_project_number_key" ON "project"("project_number");

-- CreateIndex
CREATE INDEX "project_project_number_idx" ON "project"("project_number");

-- CreateIndex
CREATE INDEX "project_name_idx" ON "project"("name");

-- CreateIndex
CREATE INDEX "project_customer_id_idx" ON "project"("customer_id");

-- CreateIndex
CREATE INDEX "project_status_idx" ON "project"("status");

-- CreateIndex
CREATE INDEX "project_project_type_idx" ON "project"("project_type");

-- CreateIndex
CREATE INDEX "mold_development_mold_id_idx" ON "mold_development"("mold_id");

-- CreateIndex
CREATE INDEX "mold_development_project_id_idx" ON "mold_development"("project_id");

-- CreateIndex
CREATE INDEX "mold_development_stage_idx" ON "mold_development"("stage");

-- CreateIndex
CREATE INDEX "mold_development_status_idx" ON "mold_development"("status");

-- CreateIndex
CREATE INDEX "mold_development_assigned_to_id_idx" ON "mold_development"("assigned_to_id");

-- CreateIndex
CREATE UNIQUE INDEX "mold_development_development_number_key" ON "mold_development"("development_number");

-- CreateIndex
CREATE INDEX "mold_modification_modification_number_idx" ON "mold_modification"("modification_number");

-- CreateIndex
CREATE INDEX "mold_modification_mold_id_idx" ON "mold_modification"("mold_id");

-- CreateIndex
CREATE INDEX "mold_modification_development_id_idx" ON "mold_modification"("development_id");

-- CreateIndex
CREATE INDEX "mold_modification_reason_type_idx" ON "mold_modification"("reason_type");

-- CreateIndex
CREATE INDEX "mold_modification_status_idx" ON "mold_modification"("status");

-- CreateIndex
CREATE INDEX "mold_modification_assigned_to_id_idx" ON "mold_modification"("assigned_to_id");

-- CreateIndex
CREATE UNIQUE INDEX "mold_modification_modification_number_key" ON "mold_modification"("modification_number");

-- CreateIndex
CREATE INDEX "mold_modification_assignee_modification_id_idx" ON "mold_modification_assignee"("modification_id");

-- CreateIndex
CREATE INDEX "mold_modification_assignee_user_id_idx" ON "mold_modification_assignee"("user_id");

-- CreateIndex
CREATE INDEX "mold_modification_assignee_position_id_idx" ON "mold_modification_assignee"("position_id");

-- CreateIndex
CREATE UNIQUE INDEX "mold_modification_assignee_modification_id_user_id_position_id_key" ON "mold_modification_assignee"("modification_id", "user_id", "position_id");

-- CreateIndex
CREATE INDEX "mold_development_history_development_id_created_at_idx" ON "mold_development_history"("development_id", "created_at");

-- CreateIndex
CREATE INDEX "mold_development_history_actor_id_idx" ON "mold_development_history"("actor_id");

-- CreateIndex
CREATE INDEX "mold_modification_history_modification_id_created_at_idx" ON "mold_modification_history"("modification_id", "created_at");

-- CreateIndex
CREATE INDEX "mold_modification_history_actor_id_idx" ON "mold_modification_history"("actor_id");

-- CreateIndex
CREATE INDEX "customer_name_idx" ON "customer"("name");

-- CreateIndex
CREATE INDEX "customer_tax_id_idx" ON "customer"("tax_id");

-- CreateIndex
CREATE INDEX "quotation_quotation_number_idx" ON "quotation"("quotation_number");

-- CreateIndex
CREATE INDEX "quotation_customer_id_idx" ON "quotation"("customer_id");

-- CreateIndex
CREATE INDEX "quotation_status_idx" ON "quotation"("status");

-- CreateIndex
CREATE INDEX "quotation_title_idx" ON "quotation"("title");

-- CreateIndex
CREATE INDEX "product_assembly_parent_product_id_idx" ON "product_assembly"("parent_product_id");

-- CreateIndex
CREATE INDEX "product_assembly_child_product_id_idx" ON "product_assembly"("child_product_id");

-- CreateIndex
CREATE INDEX "product_assembly_is_active_idx" ON "product_assembly"("is_active");

-- CreateIndex
CREATE INDEX "product_style_style_code_idx" ON "product_style"("style_code");

-- CreateIndex
CREATE INDEX "product_style_year_idx" ON "product_style"("year");

-- CreateIndex
CREATE INDEX "product_style_category_idx" ON "product_style"("category");

-- CreateIndex
CREATE INDEX "product_style_is_active_idx" ON "product_style"("is_active");

-- CreateIndex
CREATE UNIQUE INDEX "product_style_style_code_key" ON "product_style"("style_code");

-- CreateIndex
CREATE INDEX "product_style_item_style_id_idx" ON "product_style_item"("style_id");

-- CreateIndex
CREATE INDEX "product_style_item_product_id_idx" ON "product_style_item"("product_id");

-- CreateIndex
CREATE UNIQUE INDEX "product_style_item_style_id_product_id_key" ON "product_style_item"("style_id", "product_id");

-- CreateIndex
CREATE INDEX "user_setting_user_id_idx" ON "user_setting"("user_id");

-- CreateIndex
CREATE INDEX "user_setting_setting_key_idx" ON "user_setting"("setting_key");

-- CreateIndex
CREATE UNIQUE INDEX "user_setting_user_id_setting_key_key" ON "user_setting"("user_id", "setting_key");

-- CreateIndex
CREATE INDEX "chat_conversation_chat_type_idx" ON "chat_conversation"("chat_type");

-- CreateIndex
CREATE INDEX "chat_conversation_is_deleted_idx" ON "chat_conversation"("is_deleted");

-- CreateIndex
CREATE INDEX "chat_conversation_is_dissolved_idx" ON "chat_conversation"("is_dissolved");

-- CreateIndex
CREATE INDEX "chat_conversation_member_user_id_idx" ON "chat_conversation_member"("user_id");

-- CreateIndex
CREATE INDEX "chat_conversation_member_conversation_id_idx" ON "chat_conversation_member"("conversation_id");

-- CreateIndex
CREATE UNIQUE INDEX "chat_conversation_member_conversation_id_user_id_key" ON "chat_conversation_member"("conversation_id", "user_id");

-- CreateIndex
CREATE INDEX "chat_message_conversation_id_created_at_idx" ON "chat_message"("conversation_id", "created_at");

-- CreateIndex
CREATE INDEX "chat_message_sender_id_idx" ON "chat_message"("sender_id");

-- CreateIndex
CREATE INDEX "chat_message_receiver_id_idx" ON "chat_message"("receiver_id");

-- CreateIndex
CREATE INDEX "chat_message_group_id_idx" ON "chat_message"("group_id");

-- CreateIndex
CREATE INDEX "chat_blob_storage_status_idx" ON "chat_blob"("storage_status");

-- CreateIndex
CREATE INDEX "chat_blob_cleanup_after_idx" ON "chat_blob"("cleanup_after");

-- CreateIndex
CREATE INDEX "chat_attachment_ref_blob_hash_sha256_idx" ON "chat_attachment_ref"("blob_hash_sha256");

-- CreateIndex
CREATE UNIQUE INDEX "chat_attachment_ref_message_id_key" ON "chat_attachment_ref"("message_id");

-- CreateIndex
CREATE INDEX "chat_delivery_recipient_user_id_status_idx" ON "chat_delivery"("recipient_user_id", "status");

-- CreateIndex
CREATE INDEX "chat_delivery_message_id_idx" ON "chat_delivery"("message_id");

-- CreateIndex
CREATE UNIQUE INDEX "chat_delivery_message_id_recipient_user_id_key" ON "chat_delivery"("message_id", "recipient_user_id");

-- CreateIndex
CREATE INDEX "favorite_user_id_idx" ON "favorite"("user_id");

-- CreateIndex
CREATE INDEX "favorite_type_idx" ON "favorite"("type");

-- CreateIndex
CREATE INDEX "favorite_message_id_idx" ON "favorite"("message_id");

-- CreateIndex
CREATE INDEX "favorite_created_at_idx" ON "favorite"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "favorite_user_id_message_id_key" ON "favorite"("user_id", "message_id");

-- CreateIndex
CREATE INDEX "recurring_task_status_idx" ON "recurring_task"("status");

-- CreateIndex
CREATE INDEX "recurring_task_next_run_at_idx" ON "recurring_task"("next_run_at");

-- CreateIndex
CREATE INDEX "recurring_task_created_by_id_idx" ON "recurring_task"("created_by_id");

-- CreateIndex
CREATE INDEX "recurring_task_recurrence_type_idx" ON "recurring_task"("recurrence_type");

-- CreateIndex
CREATE INDEX "recurring_task_instance_recurring_task_id_idx" ON "recurring_task_instance"("recurring_task_id");

-- CreateIndex
CREATE INDEX "recurring_task_instance_scheduled_at_idx" ON "recurring_task_instance"("scheduled_at");

-- CreateIndex
CREATE INDEX "recurring_task_instance_status_idx" ON "recurring_task_instance"("status");

-- CreateIndex
CREATE INDEX "recurring_task_instance_executor_id_idx" ON "recurring_task_instance"("executor_id");

-- CreateIndex
CREATE INDEX "mold_version_mold_id_idx" ON "mold_version"("mold_id");

-- CreateIndex
CREATE INDEX "mold_version_version_idx" ON "mold_version"("version");

-- CreateIndex
CREATE INDEX "mold_version_created_at_idx" ON "mold_version"("created_at");

-- CreateIndex
CREATE INDEX "product_version_product_id_idx" ON "product_version"("product_id");

-- CreateIndex
CREATE INDEX "product_version_version_idx" ON "product_version"("version");

-- CreateIndex
CREATE INDEX "product_version_created_at_idx" ON "product_version"("created_at");

