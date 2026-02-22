-- AlterTable
ALTER TABLE "chat_conversation"
ADD COLUMN "announcement" TEXT;

-- AlterTable
ALTER TABLE "chat_conversation_member"
ADD COLUMN "group_nickname" TEXT;

-- AlterTable
ALTER TABLE "chat_conversation_member"
ADD COLUMN "show_member_nickname" BOOLEAN NOT NULL DEFAULT true;
