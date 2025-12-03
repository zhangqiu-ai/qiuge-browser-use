-- CreateTable: recurring_task (循环任务)
CREATE TABLE "recurring_task" (
    "id" TEXT NOT NULL PRIMARY KEY,
    
    -- 基础信息
    "title" TEXT NOT NULL,
    "description" TEXT,
    "task_content" TEXT NOT NULL,
    
    -- 循环规则
    "recurrence_type" TEXT NOT NULL,
    "recurrence_interval" INTEGER NOT NULL DEFAULT 1,
    "recurrence_days" TEXT NOT NULL DEFAULT '[]',
    "recurrence_day_of_month" INTEGER,
    "recurrence_month" INTEGER,
    "cron_expression" TEXT,
    
    -- 倒计时模式
    "countdown_seconds" INTEGER,
    
    -- 时间控制
    "start_date" DATETIME NOT NULL,
    "end_date" DATETIME,
    "max_occurrences" INTEGER,
    "occurrences_count" INTEGER NOT NULL DEFAULT 0,
    "time_of_day" TEXT NOT NULL DEFAULT '09:00',
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Shanghai',
    
    -- 提醒设置
    "enable_popup_reminder" BOOLEAN NOT NULL DEFAULT false,
    "reminder_before_minutes" INTEGER NOT NULL DEFAULT 0,
    "reminder_user_ids" TEXT NOT NULL DEFAULT '[]',
    
    -- 任务模板字段
    "task_type" TEXT NOT NULL DEFAULT 'other',
    "priority" TEXT NOT NULL DEFAULT 'medium',
    "mold_id" TEXT,
    "product_id" TEXT,
    "assigned_to_id" TEXT,
    "handover_user_id" TEXT,
    "estimated_duration" INTEGER,
    "auto_accept" BOOLEAN NOT NULL DEFAULT false,
    "auto_create_job_task" BOOLEAN NOT NULL DEFAULT true,
    
    -- 状态控制
    "status" TEXT NOT NULL DEFAULT 'active',
    "last_run_at" DATETIME,
    "next_run_at" DATETIME,
    
    -- 审计字段
    "created_by_id" TEXT,
    "notes" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable: recurring_task_instance (循环任务执行记录)
CREATE TABLE "recurring_task_instance" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "recurring_task_id" TEXT NOT NULL,
    "job_task_id" TEXT,
    
    "scheduled_at" DATETIME NOT NULL,
    "executed_at" DATETIME,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "error_message" TEXT,
    "skip_reason" TEXT,
    
    -- 提醒状态
    "reminder_sent" BOOLEAN NOT NULL DEFAULT false,
    "reminder_sent_at" DATETIME,
    
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT "recurring_task_instance_recurring_task_id_fkey" 
        FOREIGN KEY ("recurring_task_id") 
        REFERENCES "recurring_task" ("id") 
        ON DELETE CASCADE 
        ON UPDATE CASCADE
);

-- CreateIndex: recurring_task indexes
CREATE INDEX "recurring_task_status_idx" ON "recurring_task"("status");
CREATE INDEX "recurring_task_next_run_at_idx" ON "recurring_task"("next_run_at");
CREATE INDEX "recurring_task_created_by_id_idx" ON "recurring_task"("created_by_id");
CREATE INDEX "recurring_task_recurrence_type_idx" ON "recurring_task"("recurrence_type");

-- CreateIndex: recurring_task_instance indexes
CREATE INDEX "recurring_task_instance_recurring_task_id_idx" ON "recurring_task_instance"("recurring_task_id");
CREATE INDEX "recurring_task_instance_scheduled_at_idx" ON "recurring_task_instance"("scheduled_at");
CREATE INDEX "recurring_task_instance_status_idx" ON "recurring_task_instance"("status");

