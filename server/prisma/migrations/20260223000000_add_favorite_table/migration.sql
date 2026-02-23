-- CreateTable
CREATE TABLE "favorite" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT NOT NULL,
    "message_id" TEXT NOT NULL,
    "conversation_id" TEXT,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT,
    "file_url" TEXT,
    "file_name" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateIndex
CREATE INDEX "favorite_user_id_idx" ON "favorite"("user_id");

-- CreateIndex
CREATE INDEX "favorite_type_idx" ON "favorite"("type");

-- CreateIndex
CREATE INDEX "favorite_message_id_idx" ON "favorite"("message_id");

-- CreateIndex
CREATE INDEX "favorite_created_at_idx" ON "favorite"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "favorite_user_id_message_id_key" ON "favorite"("user_id", "message_id");
