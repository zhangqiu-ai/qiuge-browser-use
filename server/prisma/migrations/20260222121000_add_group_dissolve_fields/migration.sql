-- AlterTable
ALTER TABLE "chat_conversation"
ADD COLUMN "is_dissolved" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "chat_conversation"
ADD COLUMN "dissolved_at" DATETIME;

-- AlterTable
ALTER TABLE "chat_conversation"
ADD COLUMN "dissolved_by_id" TEXT;
