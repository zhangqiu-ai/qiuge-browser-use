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

-- CreateIndex
CREATE INDEX "steel_material_code_idx" ON "steel"("material_code");

-- CreateIndex
CREATE INDEX "steel_material_name_idx" ON "steel"("material_name");

