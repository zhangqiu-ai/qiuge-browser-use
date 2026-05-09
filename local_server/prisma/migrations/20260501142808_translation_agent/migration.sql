-- CreateTable
CREATE TABLE "translation_record" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT NOT NULL,
    "source_text" TEXT NOT NULL,
    "translated_text" TEXT NOT NULL,
    "source_language" TEXT,
    "target_language" TEXT NOT NULL,
    "provider_id" TEXT,
    "model" TEXT,
    "from_cache" BOOLEAN NOT NULL DEFAULT false,
    "metadata" TEXT NOT NULL DEFAULT '{}',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "translation_record_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "translation_cache" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT NOT NULL,
    "cache_key" TEXT NOT NULL,
    "source_text" TEXT NOT NULL,
    "translated_text" TEXT NOT NULL,
    "source_language" TEXT,
    "target_language" TEXT NOT NULL,
    "provider_id" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "prompt_version" TEXT NOT NULL,
    "hit_count" INTEGER NOT NULL DEFAULT 0,
    "metadata" TEXT NOT NULL DEFAULT '{}',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    "last_used_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "translation_cache_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "translation_record_user_id_created_at_idx" ON "translation_record"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "translation_record_user_id_target_language_idx" ON "translation_record"("user_id", "target_language");

-- CreateIndex
CREATE INDEX "translation_cache_user_id_last_used_at_idx" ON "translation_cache"("user_id", "last_used_at");

-- CreateIndex
CREATE INDEX "translation_cache_user_id_target_language_idx" ON "translation_cache"("user_id", "target_language");

-- CreateIndex
CREATE UNIQUE INDEX "translation_cache_user_id_cache_key_key" ON "translation_cache"("user_id", "cache_key");
