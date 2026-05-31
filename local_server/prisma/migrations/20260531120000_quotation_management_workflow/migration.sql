CREATE TABLE "quotation_history" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "quotation_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "summary" TEXT,
    "actor_id" TEXT,
    "details" TEXT NOT NULL DEFAULT '{}',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "quotation_export" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "quotation_id" TEXT NOT NULL,
    "export_type" TEXT NOT NULL,
    "file_name" TEXT,
    "snapshot" TEXT NOT NULL DEFAULT '{}',
    "created_by_id" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX "quotation_history_quotation_id_created_at_idx" ON "quotation_history"("quotation_id", "created_at");
CREATE INDEX "quotation_history_actor_id_idx" ON "quotation_history"("actor_id");
CREATE INDEX "quotation_export_quotation_id_created_at_idx" ON "quotation_export"("quotation_id", "created_at");
CREATE INDEX "quotation_export_created_by_id_idx" ON "quotation_export"("created_by_id");
