-- AlterTable: Add popup_auto_close_seconds column to recurring_task table
-- This column controls how long the popup notification stays visible
-- 0 = never auto close, > 0 = auto close after N seconds

ALTER TABLE "recurring_task" ADD COLUMN "popup_auto_close_seconds" INTEGER NOT NULL DEFAULT 10;

