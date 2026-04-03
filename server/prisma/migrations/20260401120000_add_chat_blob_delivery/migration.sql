-- CreateTable
CREATE TABLE "chat_blob" (
    "hash_sha256" TEXT NOT NULL PRIMARY KEY,
    "size_bytes" INTEGER NOT NULL,
    "mime_type" TEXT NOT NULL,
    "canonical_name" TEXT NOT NULL,
    "storage_path" TEXT NOT NULL,
    "storage_status" TEXT NOT NULL DEFAULT 'pending',
    "source_mode" TEXT NOT NULL DEFAULT 'relay_frozen',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "available_until" DATETIME,
    "cleanup_after" DATETIME,
    "ref_count" INTEGER NOT NULL DEFAULT 0
);

-- CreateTable
CREATE TABLE "chat_attachment_ref" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "message_id" TEXT NOT NULL,
    "blob_hash_sha256" TEXT NOT NULL,
    "display_name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "chat_attachment_ref_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "chat_message" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "chat_attachment_ref_blob_hash_sha256_fkey" FOREIGN KEY ("blob_hash_sha256") REFERENCES "chat_blob" ("hash_sha256") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "chat_delivery" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "message_id" TEXT NOT NULL,
    "recipient_user_id" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "delivered_at" DATETIME,
    "last_attempt_at" DATETIME,
    "failure_reason" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "chat_delivery_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "chat_message" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "chat_blob_storage_status_idx" ON "chat_blob"("storage_status");

-- CreateIndex
CREATE INDEX "chat_blob_cleanup_after_idx" ON "chat_blob"("cleanup_after");

-- CreateIndex
CREATE UNIQUE INDEX "chat_attachment_ref_message_id_key" ON "chat_attachment_ref"("message_id");

-- CreateIndex
CREATE INDEX "chat_attachment_ref_blob_hash_sha256_idx" ON "chat_attachment_ref"("blob_hash_sha256");

-- CreateIndex
CREATE UNIQUE INDEX "chat_delivery_message_id_recipient_user_id_key" ON "chat_delivery"("message_id", "recipient_user_id");

-- CreateIndex
CREATE INDEX "chat_delivery_recipient_user_id_status_idx" ON "chat_delivery"("recipient_user_id", "status");

-- CreateIndex
CREATE INDEX "chat_delivery_message_id_idx" ON "chat_delivery"("message_id");
