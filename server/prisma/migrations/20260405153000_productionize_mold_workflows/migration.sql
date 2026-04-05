PRAGMA foreign_keys=OFF;

CREATE TABLE "new_mold_development" (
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
  "updated_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO "new_mold_development" (
  "id",
  "development_number",
  "stage",
  "status",
  "mold_id",
  "project_id",
  "assigned_to_id",
  "planned_start_date",
  "planned_end_date",
  "actual_start_date",
  "actual_end_date",
  "progress",
  "delay_days",
  "issues",
  "attachments",
  "notes",
  "attributes",
  "created_at",
  "updated_at"
)
SELECT
  "id",
  'DEV-' || strftime('%Y%m%d', COALESCE("created_at", CURRENT_TIMESTAMP)) || '-' || upper(substr(replace("id", '-', ''), 1, 6)),
  "stage",
  COALESCE("status", 'not_started'),
  "mold_id",
  "project_id",
  "assigned_to_id",
  "planned_start_date",
  "planned_end_date",
  "actual_start_date",
  "actual_end_date",
  COALESCE("progress", 0),
  COALESCE("delay_days", 0),
  COALESCE("issues", '[]'),
  COALESCE("attachments", '[]'),
  "notes",
  COALESCE("attributes", '{}'),
  COALESCE("created_at", CURRENT_TIMESTAMP),
  COALESCE("updated_at", CURRENT_TIMESTAMP)
FROM "mold_development";

DROP TABLE "mold_development";
ALTER TABLE "new_mold_development" RENAME TO "mold_development";

CREATE UNIQUE INDEX "mold_development_development_number_key" ON "mold_development"("development_number");
CREATE INDEX "mold_development_mold_id_idx" ON "mold_development"("mold_id");
CREATE INDEX "mold_development_project_id_idx" ON "mold_development"("project_id");
CREATE INDEX "mold_development_stage_idx" ON "mold_development"("stage");
CREATE INDEX "mold_development_status_idx" ON "mold_development"("status");
CREATE INDEX "mold_development_assigned_to_id_idx" ON "mold_development"("assigned_to_id");

UPDATE "mold_modification"
SET "modification_number" = 'MOD-' || strftime('%Y%m%d', COALESCE("created_at", CURRENT_TIMESTAMP)) || '-' || upper(substr(replace("id", '-', ''), 1, 6))
WHERE "modification_number" IS NULL OR trim("modification_number") = '';

WITH ranked_modifications AS (
  SELECT
    "id",
    "modification_number",
    ROW_NUMBER() OVER (
      PARTITION BY "modification_number"
      ORDER BY "created_at", "id"
    ) AS row_num
  FROM "mold_modification"
)
UPDATE "mold_modification"
SET "modification_number" = "modification_number" || '-' || (
  SELECT row_num
  FROM ranked_modifications
  WHERE ranked_modifications.id = mold_modification.id
)
WHERE "id" IN (
  SELECT "id"
  FROM ranked_modifications
  WHERE row_num > 1
);

CREATE UNIQUE INDEX "mold_modification_modification_number_key" ON "mold_modification"("modification_number");

WITH ranked_assignees AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (
      PARTITION BY "modification_id", "user_id", "position_id"
      ORDER BY "created_at", "id"
    ) AS row_num
  FROM "mold_modification_assignee"
)
DELETE FROM "mold_modification_assignee"
WHERE "id" IN (
  SELECT "id"
  FROM ranked_assignees
  WHERE row_num > 1
);

CREATE UNIQUE INDEX "mold_modification_assignee_modification_id_user_id_position_id_key"
ON "mold_modification_assignee"("modification_id", "user_id", "position_id");

CREATE TABLE "mold_development_history" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "development_id" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "summary" TEXT NOT NULL,
  "actor_id" TEXT,
  "details" TEXT NOT NULL DEFAULT '{}',
  "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX "mold_development_history_development_id_created_at_idx"
ON "mold_development_history"("development_id", "created_at");
CREATE INDEX "mold_development_history_actor_id_idx"
ON "mold_development_history"("actor_id");

CREATE TABLE "mold_modification_history" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "modification_id" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "summary" TEXT NOT NULL,
  "actor_id" TEXT,
  "details" TEXT NOT NULL DEFAULT '{}',
  "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX "mold_modification_history_modification_id_created_at_idx"
ON "mold_modification_history"("modification_id", "created_at");
CREATE INDEX "mold_modification_history_actor_id_idx"
ON "mold_modification_history"("actor_id");

PRAGMA foreign_keys=ON;
