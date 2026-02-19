-- CreateTable
CREATE TABLE "chat_conversation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "chat_type" TEXT NOT NULL DEFAULT 'private',
    "name" TEXT,
    "avatar" TEXT,
    "created_by_id" TEXT,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "chat_conversation_member" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "conversation_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "is_pinned" BOOLEAN NOT NULL DEFAULT false,
    "is_muted" BOOLEAN NOT NULL DEFAULT false,
    "last_read_at" DATETIME,
    "left_at" DATETIME,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "chat_conversation_member_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "chat_conversation" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "chat_message" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "conversation_id" TEXT NOT NULL,
    "sender_id" TEXT NOT NULL,
    "receiver_id" TEXT,
    "group_id" TEXT,
    "content" TEXT,
    "message_type" TEXT NOT NULL DEFAULT 'text',
    "file_url" TEXT,
    "file_name" TEXT,
    "file_size" INTEGER,
    "file_type" TEXT,
    "task_id" TEXT,
    "reference_type" TEXT,
    "reference_id" TEXT,
    "reference_data" TEXT,
    "read_by" TEXT NOT NULL DEFAULT '[]',
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "is_recalled" BOOLEAN NOT NULL DEFAULT false,
    "local_id" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "chat_message_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "chat_conversation" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "chat_conversation_chat_type_idx" ON "chat_conversation"("chat_type");

-- CreateIndex
CREATE INDEX "chat_conversation_is_deleted_idx" ON "chat_conversation"("is_deleted");

-- CreateIndex
CREATE INDEX "chat_conversation_member_user_id_idx" ON "chat_conversation_member"("user_id");

-- CreateIndex
CREATE INDEX "chat_conversation_member_conversation_id_idx" ON "chat_conversation_member"("conversation_id");

-- CreateIndex
CREATE UNIQUE INDEX "chat_conversation_member_conversation_id_user_id_key" ON "chat_conversation_member"("conversation_id", "user_id");

-- CreateIndex
CREATE INDEX "chat_message_conversation_id_created_at_idx" ON "chat_message"("conversation_id", "created_at");

-- CreateIndex
CREATE INDEX "chat_message_sender_id_idx" ON "chat_message"("sender_id");

-- CreateIndex
CREATE INDEX "chat_message_receiver_id_idx" ON "chat_message"("receiver_id");

-- CreateIndex
CREATE INDEX "chat_message_group_id_idx" ON "chat_message"("group_id");

