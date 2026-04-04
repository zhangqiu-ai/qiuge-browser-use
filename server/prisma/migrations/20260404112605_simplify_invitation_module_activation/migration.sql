/*
  Warnings:

  - You are about to drop the `license_grant` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the column `source_grant_id` on the `system_module_state` table. All the data in the column will be lost.

*/
-- DropIndex
DROP INDEX "license_grant_expires_at_idx";

-- DropIndex
DROP INDEX "license_grant_starts_at_idx";

-- DropIndex
DROP INDEX "license_grant_status_idx";

-- DropIndex
DROP INDEX "license_grant_grant_code_key";

-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "license_grant";
PRAGMA foreign_keys=on;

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

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_system_module_state" (
    "module_key" TEXT NOT NULL PRIMARY KEY,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "source_activation_id" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    "updated_by" TEXT,
    CONSTRAINT "system_module_state_module_key_fkey" FOREIGN KEY ("module_key") REFERENCES "module_definition" ("key") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "system_module_state_source_activation_id_fkey" FOREIGN KEY ("source_activation_id") REFERENCES "invitation_activation" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_system_module_state" ("created_at", "enabled", "module_key", "updated_at", "updated_by") SELECT "created_at", "enabled", "module_key", "updated_at", "updated_by" FROM "system_module_state";
DROP TABLE "system_module_state";
ALTER TABLE "new_system_module_state" RENAME TO "system_module_state";
CREATE INDEX "system_module_state_enabled_idx" ON "system_module_state"("enabled");
CREATE INDEX "system_module_state_source_activation_id_idx" ON "system_module_state"("source_activation_id");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "invitation_activation_invitation_code_idx" ON "invitation_activation"("invitation_code");

-- CreateIndex
CREATE INDEX "invitation_activation_package_key_idx" ON "invitation_activation"("package_key");

-- CreateIndex
CREATE INDEX "invitation_activation_is_active_idx" ON "invitation_activation"("is_active");
