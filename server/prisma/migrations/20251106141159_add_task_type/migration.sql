/*
  Warnings:

  - You are about to alter the column `attributes` on the `customer` table. The data in that column could be lost. The data in that column will be cast from `String` to `Json`.
  - You are about to alter the column `images` on the `job_task` table. The data in that column could be lost. The data in that column will be cast from `String` to `Json`.
  - You are about to alter the column `images` on the `job_task_log` table. The data in that column could be lost. The data in that column will be cast from `String` to `Json`.
  - You are about to alter the column `attributes` on the `mold` table. The data in that column could be lost. The data in that column will be cast from `String` to `Json`.
  - You are about to alter the column `design_files` on the `mold` table. The data in that column could be lost. The data in that column will be cast from `String` to `Json`.
  - You are about to alter the column `images` on the `mold` table. The data in that column could be lost. The data in that column will be cast from `String` to `Json`.
  - You are about to alter the column `attachments` on the `mold_development` table. The data in that column could be lost. The data in that column will be cast from `String` to `Json`.
  - You are about to alter the column `attributes` on the `mold_development` table. The data in that column could be lost. The data in that column will be cast from `String` to `Json`.
  - You are about to alter the column `issues` on the `mold_development` table. The data in that column could be lost. The data in that column will be cast from `String` to `Json`.
  - You are about to alter the column `attachments` on the `mold_modification` table. The data in that column could be lost. The data in that column will be cast from `String` to `Json`.
  - You are about to alter the column `attributes` on the `mold_modification` table. The data in that column could be lost. The data in that column will be cast from `String` to `Json`.
  - You are about to alter the column `modification_details` on the `mold_modification` table. The data in that column could be lost. The data in that column will be cast from `String` to `Json`.
  - You are about to alter the column `verification_result` on the `mold_modification` table. The data in that column could be lost. The data in that column will be cast from `String` to `Json`.
  - You are about to alter the column `attributes` on the `plastic` table. The data in that column could be lost. The data in that column will be cast from `String` to `Json`.
  - You are about to alter the column `attributes` on the `product` table. The data in that column could be lost. The data in that column will be cast from `String` to `Json`.
  - You are about to alter the column `design_files` on the `product` table. The data in that column could be lost. The data in that column will be cast from `String` to `Json`.
  - You are about to alter the column `images` on the `product` table. The data in that column could be lost. The data in that column will be cast from `String` to `Json`.
  - You are about to alter the column `packaging_info` on the `product` table. The data in that column could be lost. The data in that column will be cast from `String` to `Json`.
  - You are about to alter the column `specifications` on the `product` table. The data in that column could be lost. The data in that column will be cast from `String` to `Json`.
  - You are about to alter the column `technical_parameters` on the `product` table. The data in that column could be lost. The data in that column will be cast from `String` to `Json`.
  - You are about to alter the column `attributes` on the `product_assembly` table. The data in that column could be lost. The data in that column will be cast from `String` to `Json`.
  - You are about to alter the column `attributes` on the `project` table. The data in that column could be lost. The data in that column will be cast from `String` to `Json`.
  - You are about to alter the column `mold_ids` on the `project` table. The data in that column could be lost. The data in that column will be cast from `String` to `Json`.
  - You are about to alter the column `product_ids` on the `project` table. The data in that column could be lost. The data in that column will be cast from `String` to `Json`.
  - You are about to alter the column `attributes` on the `quotation` table. The data in that column could be lost. The data in that column will be cast from `String` to `Json`.
  - You are about to alter the column `items` on the `quotation` table. The data in that column could be lost. The data in that column will be cast from `String` to `Json`.
  - You are about to alter the column `attributes` on the `steel` table. The data in that column could be lost. The data in that column will be cast from `String` to `Json`.
  - You are about to alter the column `attributes` on the `supplier` table. The data in that column could be lost. The data in that column will be cast from `String` to `Json`.
  - You are about to alter the column `template_data` on the `task_template` table. The data in that column could be lost. The data in that column will be cast from `String` to `Json`.
  - You are about to alter the column `setting_value` on the `user_setting` table. The data in that column could be lost. The data in that column will be cast from `String` to `Json`.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_customer" (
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
INSERT INTO "new_customer" ("address", "attributes", "contact_name", "created_at", "email", "id", "is_active", "name", "notes", "phone", "tax_id", "updated_at") SELECT "address", "attributes", "contact_name", "created_at", "email", "id", "is_active", "name", "notes", "phone", "tax_id", "updated_at" FROM "customer";
DROP TABLE "customer";
ALTER TABLE "new_customer" RENAME TO "customer";
CREATE INDEX "customer_name_idx" ON "customer"("name");
CREATE INDEX "customer_tax_id_idx" ON "customer"("tax_id");
CREATE TABLE "new_job_task" (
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
INSERT INTO "new_job_task" ("accepted_at", "actual_completion_at", "assigned_to_id", "created_at", "created_by_id", "drawing_upload_status", "handover_user_id", "id", "images", "mold_id", "notes", "parent_task_id", "planned_completion_at", "priority", "product_id", "product_update_status", "required_completion_at", "status", "task_content", "task_level", "task_order", "title", "updated_at") SELECT "accepted_at", "actual_completion_at", "assigned_to_id", "created_at", "created_by_id", "drawing_upload_status", "handover_user_id", "id", "images", "mold_id", "notes", "parent_task_id", "planned_completion_at", "priority", "product_id", "product_update_status", "required_completion_at", "status", "task_content", "task_level", "task_order", "title", "updated_at" FROM "job_task";
DROP TABLE "job_task";
ALTER TABLE "new_job_task" RENAME TO "job_task";
CREATE TABLE "new_job_task_log" (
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
INSERT INTO "new_job_task_log" ("content", "created_at", "id", "images", "log_type", "task_id", "user_id") SELECT "content", "created_at", "id", "images", "log_type", "task_id", "user_id" FROM "job_task_log";
DROP TABLE "job_task_log";
ALTER TABLE "new_job_task_log" RENAME TO "job_task_log";
CREATE TABLE "new_mold" (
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
    "images" TEXT NOT NULL DEFAULT '[]',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);
INSERT INTO "new_mold" ("actual_cost", "actual_delivery_date", "attributes", "cavity_number", "created_at", "customer_id", "design_files", "estimated_cost", "gate_count", "gate_type", "hot_runner_type", "id", "images", "is_active", "last_maintenance_date", "location", "maintenance_cycle", "mold_life_shots", "mold_material", "mold_name", "mold_number", "mold_size", "mold_transfer_date", "mold_type", "mold_year", "notes", "planned_delivery_date", "plastic_id", "project_start_date", "quotation_id", "requirement_level", "runner_type", "status", "steel_id", "technical_requirements", "updated_at") SELECT "actual_cost", "actual_delivery_date", "attributes", "cavity_number", "created_at", "customer_id", "design_files", "estimated_cost", "gate_count", "gate_type", "hot_runner_type", "id", "images", "is_active", "last_maintenance_date", "location", "maintenance_cycle", "mold_life_shots", "mold_material", "mold_name", "mold_number", "mold_size", "mold_transfer_date", "mold_type", "mold_year", "notes", "planned_delivery_date", "plastic_id", "project_start_date", "quotation_id", "requirement_level", "runner_type", "status", "steel_id", "technical_requirements", "updated_at" FROM "mold";
DROP TABLE "mold";
ALTER TABLE "new_mold" RENAME TO "mold";
CREATE INDEX "mold_mold_number_idx" ON "mold"("mold_number");
CREATE TABLE "new_mold_development" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "stage" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'not_started',
    "mold_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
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
INSERT INTO "new_mold_development" ("actual_end_date", "actual_start_date", "assigned_to_id", "attachments", "attributes", "created_at", "delay_days", "id", "issues", "mold_id", "notes", "planned_end_date", "planned_start_date", "progress", "project_id", "stage", "status", "updated_at") SELECT "actual_end_date", "actual_start_date", "assigned_to_id", "attachments", "attributes", "created_at", "delay_days", "id", "issues", "mold_id", "notes", "planned_end_date", "planned_start_date", "progress", "project_id", "stage", "status", "updated_at" FROM "mold_development";
DROP TABLE "mold_development";
ALTER TABLE "new_mold_development" RENAME TO "mold_development";
CREATE INDEX "mold_development_mold_id_idx" ON "mold_development"("mold_id");
CREATE INDEX "mold_development_project_id_idx" ON "mold_development"("project_id");
CREATE INDEX "mold_development_stage_idx" ON "mold_development"("stage");
CREATE INDEX "mold_development_status_idx" ON "mold_development"("status");
CREATE INDEX "mold_development_assigned_to_id_idx" ON "mold_development"("assigned_to_id");
CREATE TABLE "new_mold_modification" (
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
INSERT INTO "new_mold_modification" ("actual_cost", "actual_end_date", "actual_start_date", "assigned_to_id", "attachments", "attributes", "created_at", "development_id", "estimated_cost", "id", "modification_details", "modification_number", "mold_id", "notes", "planned_end_date", "planned_start_date", "priority", "quality_standards", "reason_description", "reason_type", "status", "technical_requirements", "updated_at", "verification_method", "verification_result") SELECT "actual_cost", "actual_end_date", "actual_start_date", "assigned_to_id", "attachments", "attributes", "created_at", "development_id", "estimated_cost", "id", "modification_details", "modification_number", "mold_id", "notes", "planned_end_date", "planned_start_date", "priority", "quality_standards", "reason_description", "reason_type", "status", "technical_requirements", "updated_at", "verification_method", "verification_result" FROM "mold_modification";
DROP TABLE "mold_modification";
ALTER TABLE "new_mold_modification" RENAME TO "mold_modification";
CREATE INDEX "mold_modification_modification_number_idx" ON "mold_modification"("modification_number");
CREATE INDEX "mold_modification_mold_id_idx" ON "mold_modification"("mold_id");
CREATE INDEX "mold_modification_development_id_idx" ON "mold_modification"("development_id");
CREATE INDEX "mold_modification_reason_type_idx" ON "mold_modification"("reason_type");
CREATE INDEX "mold_modification_status_idx" ON "mold_modification"("status");
CREATE INDEX "mold_modification_assigned_to_id_idx" ON "mold_modification"("assigned_to_id");
CREATE TABLE "new_plastic" (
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
INSERT INTO "new_plastic" ("attributes", "color", "created_at", "density", "id", "is_active", "material_code", "material_name", "material_standard", "notes", "plastic_type", "status", "supplier_id", "unit_price", "updated_at") SELECT "attributes", "color", "created_at", "density", "id", "is_active", "material_code", "material_name", "material_standard", "notes", "plastic_type", "status", "supplier_id", "unit_price", "updated_at" FROM "plastic";
DROP TABLE "plastic";
ALTER TABLE "new_plastic" RENAME TO "plastic";
CREATE INDEX "plastic_material_code_idx" ON "plastic"("material_code");
CREATE INDEX "plastic_material_name_idx" ON "plastic"("material_name");
CREATE TABLE "new_product" (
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
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);
INSERT INTO "new_product" ("annual_demand", "attributes", "created_at", "customer_id", "design_files", "id", "images", "is_active", "min_order_quantity", "mold_id", "notes", "packaging_info", "plastic_id", "product_name", "product_number", "product_type", "production_cycle", "quality_requirements", "quotation_id", "specifications", "status", "target_price", "technical_parameters", "unit_cost", "updated_at") SELECT "annual_demand", "attributes", "created_at", "customer_id", "design_files", "id", "images", "is_active", "min_order_quantity", "mold_id", "notes", "packaging_info", "plastic_id", "product_name", "product_number", "product_type", "production_cycle", "quality_requirements", "quotation_id", "specifications", "status", "target_price", "technical_parameters", "unit_cost", "updated_at" FROM "product";
DROP TABLE "product";
ALTER TABLE "new_product" RENAME TO "product";
CREATE INDEX "product_product_number_idx" ON "product"("product_number");
CREATE INDEX "product_product_name_idx" ON "product"("product_name");
CREATE INDEX "product_customer_id_idx" ON "product"("customer_id");
CREATE INDEX "product_status_idx" ON "product"("status");
CREATE TABLE "new_product_assembly" (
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
INSERT INTO "new_product_assembly" ("assembly_name", "attributes", "child_product_id", "created_at", "id", "is_active", "is_deleted", "notes", "parent_product_id", "position", "quantity", "updated_at") SELECT "assembly_name", "attributes", "child_product_id", "created_at", "id", "is_active", "is_deleted", "notes", "parent_product_id", "position", "quantity", "updated_at" FROM "product_assembly";
DROP TABLE "product_assembly";
ALTER TABLE "new_product_assembly" RENAME TO "product_assembly";
CREATE INDEX "product_assembly_parent_product_id_idx" ON "product_assembly"("parent_product_id");
CREATE INDEX "product_assembly_child_product_id_idx" ON "product_assembly"("child_product_id");
CREATE INDEX "product_assembly_is_active_idx" ON "product_assembly"("is_active");
CREATE TABLE "new_project" (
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
INSERT INTO "new_project" ("actual_end_date", "actual_start_date", "attributes", "created_at", "customer_id", "description", "id", "manager_id", "mold_ids", "name", "planned_end_date", "planned_start_date", "product_ids", "project_number", "project_type", "quotation_id", "status", "updated_at") SELECT "actual_end_date", "actual_start_date", "attributes", "created_at", "customer_id", "description", "id", "manager_id", "mold_ids", "name", "planned_end_date", "planned_start_date", "product_ids", "project_number", "project_type", "quotation_id", "status", "updated_at" FROM "project";
DROP TABLE "project";
ALTER TABLE "new_project" RENAME TO "project";
CREATE UNIQUE INDEX "project_project_number_key" ON "project"("project_number");
CREATE INDEX "project_project_number_idx" ON "project"("project_number");
CREATE INDEX "project_name_idx" ON "project"("name");
CREATE INDEX "project_customer_id_idx" ON "project"("customer_id");
CREATE INDEX "project_status_idx" ON "project"("status");
CREATE INDEX "project_project_type_idx" ON "project"("project_type");
CREATE TABLE "new_quotation" (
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
INSERT INTO "new_quotation" ("attributes", "created_at", "currency", "customer_id", "gate_count", "gate_type", "hot_runner_type", "id", "items", "mold_life_shots", "mold_type", "notes", "plastic_type", "quotation_number", "quotation_type", "requirement_level", "runner_type", "status", "steel_type", "terms_and_conditions", "title", "total", "updated_at") SELECT "attributes", "created_at", "currency", "customer_id", "gate_count", "gate_type", "hot_runner_type", "id", "items", "mold_life_shots", "mold_type", "notes", "plastic_type", "quotation_number", "quotation_type", "requirement_level", "runner_type", "status", "steel_type", "terms_and_conditions", "title", "total", "updated_at" FROM "quotation";
DROP TABLE "quotation";
ALTER TABLE "new_quotation" RENAME TO "quotation";
CREATE INDEX "quotation_quotation_number_idx" ON "quotation"("quotation_number");
CREATE INDEX "quotation_customer_id_idx" ON "quotation"("customer_id");
CREATE INDEX "quotation_status_idx" ON "quotation"("status");
CREATE INDEX "quotation_title_idx" ON "quotation"("title");
CREATE TABLE "new_steel" (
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
INSERT INTO "new_steel" ("attributes", "created_at", "density", "id", "is_active", "material_code", "material_name", "material_standard", "notes", "status", "steel_type", "supplier_id", "surface_treatment", "unit_price", "updated_at") SELECT "attributes", "created_at", "density", "id", "is_active", "material_code", "material_name", "material_standard", "notes", "status", "steel_type", "supplier_id", "surface_treatment", "unit_price", "updated_at" FROM "steel";
DROP TABLE "steel";
ALTER TABLE "new_steel" RENAME TO "steel";
CREATE INDEX "steel_material_code_idx" ON "steel"("material_code");
CREATE INDEX "steel_material_name_idx" ON "steel"("material_name");
CREATE TABLE "new_supplier" (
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
INSERT INTO "new_supplier" ("address", "attributes", "bank_account", "bank_name", "contact_name", "created_at", "email", "id", "is_active", "name", "notes", "payment_terms", "phone", "tax_id", "updated_at") SELECT "address", "attributes", "bank_account", "bank_name", "contact_name", "created_at", "email", "id", "is_active", "name", "notes", "payment_terms", "phone", "tax_id", "updated_at" FROM "supplier";
DROP TABLE "supplier";
ALTER TABLE "new_supplier" RENAME TO "supplier";
CREATE INDEX "supplier_name_idx" ON "supplier"("name");
CREATE INDEX "supplier_tax_id_idx" ON "supplier"("tax_id");
CREATE TABLE "new_task_template" (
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
INSERT INTO "new_task_template" ("category", "created_at", "created_by_id", "description", "id", "is_active", "is_system", "module_type", "name", "template_data", "updated_at") SELECT "category", "created_at", "created_by_id", "description", "id", "is_active", "is_system", "module_type", "name", "template_data", "updated_at" FROM "task_template";
DROP TABLE "task_template";
ALTER TABLE "new_task_template" RENAME TO "task_template";
CREATE TABLE "new_user_setting" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT NOT NULL,
    "setting_key" TEXT NOT NULL,
    "setting_value" TEXT,
    "description" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);
INSERT INTO "new_user_setting" ("created_at", "description", "id", "setting_key", "setting_value", "updated_at", "user_id") SELECT "created_at", "description", "id", "setting_key", "setting_value", "updated_at", "user_id" FROM "user_setting";
DROP TABLE "user_setting";
ALTER TABLE "new_user_setting" RENAME TO "user_setting";
CREATE INDEX "user_setting_user_id_idx" ON "user_setting"("user_id");
CREATE INDEX "user_setting_setting_key_idx" ON "user_setting"("setting_key");
CREATE UNIQUE INDEX "user_setting_user_id_setting_key_key" ON "user_setting"("user_id", "setting_key");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
