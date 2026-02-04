-- AlterTable: Add shared_info column to mold table
-- This column stores shared/common information for molds

ALTER TABLE "mold" ADD COLUMN "shared_info" TEXT;

