-- CreateTable
CREATE TABLE "job_task" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "parent_task_id" TEXT,
    "task_level" INTEGER NOT NULL DEFAULT 0,
    "task_order" INTEGER NOT NULL DEFAULT 0,
    "created_by_id" TEXT,
    "assigned_to_id" TEXT,
    "handover_user_id" TEXT,
    "mold_id" TEXT,
    "product_id" TEXT,
    "title" TEXT NOT NULL,
    "task_content" TEXT NOT NULL,
    "priority" TEXT NOT NULL DEFAULT 'medium',
    "notes" TEXT,
    "accepted_at" DATETIME,
    "required_completion_at" DATETIME,
    "planned_completion_at" DATETIME,
    "actual_completion_at" DATETIME,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "images" JSONB NOT NULL DEFAULT [],
    "product_update_status" TEXT NOT NULL DEFAULT 'pending',
    "drawing_upload_status" TEXT NOT NULL DEFAULT 'pending',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "job_task_parent_task_id_fkey" FOREIGN KEY ("parent_task_id") REFERENCES "job_task" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "job_task_user_state" (
    "task_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "last_viewed_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,

    PRIMARY KEY ("task_id", "user_id"),
    CONSTRAINT "job_task_user_state_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "job_task" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "job_task_user_state_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "job_task_log" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "task_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "log_type" TEXT NOT NULL,
    "content" TEXT,
    "images" JSONB NOT NULL DEFAULT [],
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "job_task_log_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "job_task" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "job_task_log_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "task_template" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT NOT NULL,
    "module_type" TEXT NOT NULL,
    "template_data" JSONB NOT NULL,
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "task_template_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
