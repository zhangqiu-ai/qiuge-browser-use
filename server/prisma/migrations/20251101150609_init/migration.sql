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
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "attributes" TEXT NOT NULL DEFAULT '{}',
    "image_data" TEXT,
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
CREATE TABLE "user_setting" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT NOT NULL,
    "setting_key" TEXT NOT NULL,
    "setting_value" TEXT,
    "description" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "roles_name_key" ON "roles"("name");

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
CREATE INDEX "user_setting_user_id_idx" ON "user_setting"("user_id");

-- CreateIndex
CREATE INDEX "user_setting_setting_key_idx" ON "user_setting"("setting_key");

-- CreateIndex
CREATE UNIQUE INDEX "user_setting_user_id_setting_key_key" ON "user_setting"("user_id", "setting_key");
