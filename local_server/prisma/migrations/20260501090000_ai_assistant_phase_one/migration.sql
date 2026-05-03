-- CreateTable
CREATE TABLE "ai_conversation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "provider_id" TEXT,
    "model" TEXT,
    "mode" TEXT NOT NULL DEFAULT 'chat',
    "status" TEXT NOT NULL DEFAULT 'active',
    "is_archived" BOOLEAN NOT NULL DEFAULT false,
    "metadata" TEXT NOT NULL DEFAULT '{}',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "ai_conversation_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ai_message" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "conversation_id" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'completed',
    "provider_id" TEXT,
    "model" TEXT,
    "metadata" TEXT NOT NULL DEFAULT '{}',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "ai_message_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "ai_conversation" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ai_asset" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "conversation_id" TEXT NOT NULL,
    "message_id" TEXT,
    "user_id" TEXT NOT NULL,
    "asset_type" TEXT NOT NULL DEFAULT 'image',
    "mime_type" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "relative_path" TEXT NOT NULL,
    "prompt" TEXT,
    "provider_id" TEXT,
    "model" TEXT,
    "metadata" TEXT NOT NULL DEFAULT '{}',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ai_asset_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "ai_conversation" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ai_asset_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "ai_message" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "ai_asset_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "ai_conversation_user_id_updated_at_idx" ON "ai_conversation"("user_id", "updated_at");

-- CreateIndex
CREATE INDEX "ai_conversation_user_id_is_archived_idx" ON "ai_conversation"("user_id", "is_archived");

-- CreateIndex
CREATE INDEX "ai_message_conversation_id_created_at_idx" ON "ai_message"("conversation_id", "created_at");

-- CreateIndex
CREATE INDEX "ai_message_status_idx" ON "ai_message"("status");

-- CreateIndex
CREATE INDEX "ai_asset_conversation_id_idx" ON "ai_asset"("conversation_id");

-- CreateIndex
CREATE INDEX "ai_asset_message_id_idx" ON "ai_asset"("message_id");

-- CreateIndex
CREATE INDEX "ai_asset_user_id_created_at_idx" ON "ai_asset"("user_id", "created_at");
