CREATE TABLE IF NOT EXISTS "job_task_card_board" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT NOT NULL,
    "board_state" TEXT NOT NULL DEFAULT '{}',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "job_task_card_board_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "job_task_card_board_user_id_key" ON "job_task_card_board"("user_id");
CREATE INDEX IF NOT EXISTS "job_task_card_board_user_id_idx" ON "job_task_card_board"("user_id");
