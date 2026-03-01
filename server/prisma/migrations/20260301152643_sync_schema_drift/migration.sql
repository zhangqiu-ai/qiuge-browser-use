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

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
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
INSERT INTO "new_mold" ("actual_cost", "actual_delivery_date", "attributes", "cavity_number", "created_at", "customer_id", "design_files", "estimated_cost", "gate_count", "gate_type", "hot_runner_type", "id", "images", "is_active", "last_maintenance_date", "location", "maintenance_cycle", "mold_life_shots", "mold_material", "mold_name", "mold_number", "mold_size", "mold_transfer_date", "mold_type", "mold_year", "notes", "planned_delivery_date", "plastic_id", "project_start_date", "quotation_id", "requirement_level", "runner_type", "shared_info", "status", "steel_id", "technical_requirements", "updated_at") SELECT "actual_cost", "actual_delivery_date", "attributes", "cavity_number", "created_at", "customer_id", "design_files", "estimated_cost", "gate_count", "gate_type", "hot_runner_type", "id", "images", "is_active", "last_maintenance_date", "location", "maintenance_cycle", "mold_life_shots", "mold_material", "mold_name", "mold_number", "mold_size", "mold_transfer_date", "mold_type", "mold_year", "notes", "planned_delivery_date", "plastic_id", "project_start_date", "quotation_id", "requirement_level", "runner_type", "shared_info", "status", "steel_id", "technical_requirements", "updated_at" FROM "mold";
DROP TABLE "mold";
ALTER TABLE "new_mold" RENAME TO "mold";
CREATE INDEX "mold_mold_number_idx" ON "mold"("mold_number");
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
    "current_version" TEXT NOT NULL DEFAULT '1.0',
    "revision" INTEGER NOT NULL DEFAULT 1,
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
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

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

-- CreateIndex
CREATE INDEX "chat_conversation_is_dissolved_idx" ON "chat_conversation"("is_dissolved");

