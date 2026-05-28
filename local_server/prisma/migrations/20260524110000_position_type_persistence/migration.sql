-- Persist position type records so Agent business edit can create/update them.

CREATE TABLE "position_types" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'general',
    "description" TEXT,
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 999,
    "parent_id" TEXT,
    "attributes" TEXT NOT NULL DEFAULT '{}',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

CREATE UNIQUE INDEX "position_types_code_key" ON "position_types"("code");
CREATE INDEX "position_types_category_idx" ON "position_types"("category");
CREATE INDEX "position_types_is_active_idx" ON "position_types"("is_active");
CREATE INDEX "position_types_parent_id_idx" ON "position_types"("parent_id");

INSERT INTO "position_types" (
    "id",
    "code",
    "name",
    "category",
    "description",
    "is_system",
    "is_active",
    "sort_order",
    "attributes",
    "updated_at"
)
SELECT
    'pt-dev',
    'DEV',
    '开发',
    'engineering',
    '研发与开发岗位',
    true,
    true,
    1,
    '{}',
    CURRENT_TIMESTAMP
WHERE NOT EXISTS (
    SELECT 1 FROM "position_types" WHERE "code" = 'DEV'
);

INSERT INTO "position_types" (
    "id",
    "code",
    "name",
    "category",
    "description",
    "is_system",
    "is_active",
    "sort_order",
    "attributes",
    "updated_at"
)
SELECT
    'pt-mgr',
    'MGR',
    '管理',
    'management',
    '管理岗位',
    true,
    true,
    2,
    '{}',
    CURRENT_TIMESTAMP
WHERE NOT EXISTS (
    SELECT 1 FROM "position_types" WHERE "code" = 'MGR'
);
