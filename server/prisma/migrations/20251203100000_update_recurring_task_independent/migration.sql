-- 循环任务独立化：移除与 Job Task 的关联

-- 1. 备份并重建 recurring_task 表（移除 auto_accept 和 auto_create_job_task 字段）
-- SQLite 不支持 DROP COLUMN，需要重建表

-- 创建临时表
CREATE TABLE "recurring_task_new" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "task_content" TEXT NOT NULL,
    "recurrence_type" TEXT NOT NULL,
    "recurrence_interval" INTEGER NOT NULL DEFAULT 1,
    "recurrence_days" TEXT NOT NULL DEFAULT '[]',
    "recurrence_day_of_month" INTEGER,
    "recurrence_month" INTEGER,
    "cron_expression" TEXT,
    "countdown_seconds" INTEGER,
    "start_date" DATETIME NOT NULL,
    "end_date" DATETIME,
    "max_occurrences" INTEGER,
    "occurrences_count" INTEGER NOT NULL DEFAULT 0,
    "time_of_day" TEXT NOT NULL DEFAULT '09:00',
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Shanghai',
    "enable_popup_reminder" BOOLEAN NOT NULL DEFAULT false,
    "reminder_before_minutes" INTEGER NOT NULL DEFAULT 0,
    "reminder_user_ids" TEXT NOT NULL DEFAULT '[]',
    "task_type" TEXT NOT NULL DEFAULT 'other',
    "priority" TEXT NOT NULL DEFAULT 'medium',
    "mold_id" TEXT,
    "product_id" TEXT,
    "assigned_to_id" TEXT,
    "handover_user_id" TEXT,
    "estimated_duration" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'active',
    "last_run_at" DATETIME,
    "next_run_at" DATETIME,
    "created_by_id" TEXT,
    "notes" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- 复制数据
INSERT INTO "recurring_task_new" (
    "id", "title", "description", "task_content",
    "recurrence_type", "recurrence_interval", "recurrence_days",
    "recurrence_day_of_month", "recurrence_month", "cron_expression", "countdown_seconds",
    "start_date", "end_date", "max_occurrences", "occurrences_count",
    "time_of_day", "timezone",
    "enable_popup_reminder", "reminder_before_minutes", "reminder_user_ids",
    "task_type", "priority", "mold_id", "product_id",
    "assigned_to_id", "handover_user_id", "estimated_duration",
    "status", "last_run_at", "next_run_at",
    "created_by_id", "notes", "created_at", "updated_at"
)
SELECT 
    "id", "title", "description", "task_content",
    "recurrence_type", "recurrence_interval", "recurrence_days",
    "recurrence_day_of_month", "recurrence_month", "cron_expression", "countdown_seconds",
    "start_date", "end_date", "max_occurrences", "occurrences_count",
    "time_of_day", "timezone",
    "enable_popup_reminder", "reminder_before_minutes", "reminder_user_ids",
    "task_type", "priority", "mold_id", "product_id",
    "assigned_to_id", "handover_user_id", "estimated_duration",
    "status", "last_run_at", "next_run_at",
    "created_by_id", "notes", "created_at", "updated_at"
FROM "recurring_task";

-- 删除旧表
DROP TABLE "recurring_task";

-- 重命名新表
ALTER TABLE "recurring_task_new" RENAME TO "recurring_task";

-- 重建索引
CREATE INDEX "recurring_task_status_idx" ON "recurring_task"("status");
CREATE INDEX "recurring_task_next_run_at_idx" ON "recurring_task"("next_run_at");
CREATE INDEX "recurring_task_created_by_id_idx" ON "recurring_task"("created_by_id");
CREATE INDEX "recurring_task_recurrence_type_idx" ON "recurring_task"("recurrence_type");

-- 2. 备份并重建 recurring_task_instance 表
-- 移除 job_task_id，添加新字段：completed_at, executor_id, result_notes

-- 创建临时表
CREATE TABLE "recurring_task_instance_new" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "recurring_task_id" TEXT NOT NULL,
    "scheduled_at" DATETIME NOT NULL,
    "executed_at" DATETIME,
    "completed_at" DATETIME,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "executor_id" TEXT,
    "result_notes" TEXT,
    "error_message" TEXT,
    "skip_reason" TEXT,
    "reminder_sent" BOOLEAN NOT NULL DEFAULT false,
    "reminder_sent_at" DATETIME,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "recurring_task_instance_recurring_task_id_fkey" FOREIGN KEY ("recurring_task_id") REFERENCES "recurring_task" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 复制数据（将 created 状态转换为 pending）
INSERT INTO "recurring_task_instance_new" (
    "id", "recurring_task_id", "scheduled_at", "executed_at",
    "status", "error_message", "skip_reason",
    "reminder_sent", "reminder_sent_at", "created_at"
)
SELECT 
    "id", "recurring_task_id", "scheduled_at", "executed_at",
    CASE WHEN "status" = 'created' THEN 'pending' ELSE "status" END,
    "error_message", "skip_reason",
    "reminder_sent", "reminder_sent_at", "created_at"
FROM "recurring_task_instance";

-- 删除旧表
DROP TABLE "recurring_task_instance";

-- 重命名新表
ALTER TABLE "recurring_task_instance_new" RENAME TO "recurring_task_instance";

-- 重建索引
CREATE INDEX "recurring_task_instance_recurring_task_id_idx" ON "recurring_task_instance"("recurring_task_id");
CREATE INDEX "recurring_task_instance_scheduled_at_idx" ON "recurring_task_instance"("scheduled_at");
CREATE INDEX "recurring_task_instance_status_idx" ON "recurring_task_instance"("status");
CREATE INDEX "recurring_task_instance_executor_id_idx" ON "recurring_task_instance"("executor_id");

