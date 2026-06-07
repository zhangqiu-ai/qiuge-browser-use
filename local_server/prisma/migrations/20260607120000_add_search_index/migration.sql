CREATE TABLE "search_index" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "module_key" TEXT,
    "owner_user_id" TEXT,
    "title" TEXT,
    "subtitle" TEXT,
    "primary_text" TEXT NOT NULL DEFAULT '',
    "primary_pinyin" TEXT NOT NULL DEFAULT '',
    "primary_initials" TEXT NOT NULL DEFAULT '',
    "secondary_text" TEXT NOT NULL DEFAULT '',
    "secondary_pinyin" TEXT NOT NULL DEFAULT '',
    "secondary_initials" TEXT NOT NULL DEFAULT '',
    "content_text" TEXT NOT NULL DEFAULT '',
    "content_pinyin" TEXT NOT NULL DEFAULT '',
    "content_initials" TEXT NOT NULL DEFAULT '',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "source_updated_at" DATETIME,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "search_index_meta" (
    "key" TEXT NOT NULL PRIMARY KEY,
    "value" TEXT NOT NULL,
    "updated_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX "search_index_entity_type_entity_id_key" ON "search_index"("entity_type", "entity_id");
CREATE INDEX "search_index_entity_type_idx" ON "search_index"("entity_type");
CREATE INDEX "search_index_module_key_idx" ON "search_index"("module_key");
CREATE INDEX "search_index_owner_user_id_idx" ON "search_index"("owner_user_id");
CREATE INDEX "search_index_is_active_idx" ON "search_index"("is_active");
