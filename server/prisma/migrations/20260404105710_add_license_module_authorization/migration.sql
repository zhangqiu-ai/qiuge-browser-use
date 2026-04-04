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
CREATE TABLE "license_grant" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "grant_code" TEXT NOT NULL,
    "customer_name" TEXT NOT NULL,
    "customer_ref" TEXT,
    "edition" TEXT,
    "version_range" TEXT,
    "granted_modules" TEXT NOT NULL DEFAULT '[]',
    "starts_at" DATETIME,
    "expires_at" DATETIME,
    "status" TEXT NOT NULL DEFAULT 'active',
    "issued_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "remark" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "system_module_state" (
    "module_key" TEXT NOT NULL PRIMARY KEY,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "source_grant_id" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    "updated_by" TEXT,
    CONSTRAINT "system_module_state_module_key_fkey" FOREIGN KEY ("module_key") REFERENCES "module_definition" ("key") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "system_module_state_source_grant_id_fkey" FOREIGN KEY ("source_grant_id") REFERENCES "license_grant" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "license_grant_grant_code_key" ON "license_grant"("grant_code");

-- CreateIndex
CREATE INDEX "license_grant_status_idx" ON "license_grant"("status");

-- CreateIndex
CREATE INDEX "license_grant_starts_at_idx" ON "license_grant"("starts_at");

-- CreateIndex
CREATE INDEX "license_grant_expires_at_idx" ON "license_grant"("expires_at");

-- CreateIndex
CREATE INDEX "system_module_state_enabled_idx" ON "system_module_state"("enabled");

-- CreateIndex
CREATE INDEX "system_module_state_source_grant_id_idx" ON "system_module_state"("source_grant_id");
