-- Add local/LAN workspace identity, member admission, devices, join requests, and audit log.

CREATE TABLE "lan_workspace_identity" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_instance_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "join_policy" TEXT NOT NULL DEFAULT 'invite_approval',
    "offline_policy" TEXT NOT NULL DEFAULT 'invite_approval',
    "invitation_code_hash" TEXT,
    "invitation_rotated_at" DATETIME,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "lan_workspace_member" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT,
    "identity_source" TEXT NOT NULL,
    "account_id" TEXT,
    "email" TEXT,
    "username" TEXT,
    "display_name" TEXT,
    "role_key" TEXT NOT NULL DEFAULT 'member',
    "status" TEXT NOT NULL DEFAULT 'active',
    "approved_by" TEXT,
    "approved_at" DATETIME,
    "last_seen_at" DATETIME,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "lan_workspace_member_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "lan_workspace_member_device" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "member_id" TEXT NOT NULL,
    "user_id" TEXT,
    "device_key" TEXT NOT NULL,
    "device_name" TEXT,
    "platform" TEXT,
    "trusted_at" DATETIME,
    "first_seen_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_seen_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "lan_workspace_member_device_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "lan_workspace_member" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "lan_workspace_member_device_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "lan_workspace_join_request" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "identity_source" TEXT NOT NULL,
    "account_id" TEXT,
    "user_id" TEXT,
    "email" TEXT,
    "username" TEXT,
    "display_name" TEXT,
    "device_key" TEXT,
    "device_name" TEXT,
    "platform" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "requested_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decided_at" DATETIME,
    "decided_by" TEXT,
    "decision_note" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "lan_workspace_join_request_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "lan_workspace_audit_log" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "actor_user_id" TEXT,
    "action" TEXT NOT NULL,
    "target_type" TEXT,
    "target_id" TEXT,
    "metadata" TEXT NOT NULL DEFAULT '{}',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX "lan_workspace_identity_workspace_instance_id_key" ON "lan_workspace_identity"("workspace_instance_id");
CREATE UNIQUE INDEX "lan_workspace_identity_fingerprint_key" ON "lan_workspace_identity"("fingerprint");
CREATE UNIQUE INDEX "lan_workspace_member_identity_source_account_id_key" ON "lan_workspace_member"("identity_source", "account_id");
CREATE INDEX "lan_workspace_member_user_id_idx" ON "lan_workspace_member"("user_id");
CREATE INDEX "lan_workspace_member_status_idx" ON "lan_workspace_member"("status");
CREATE INDEX "lan_workspace_member_email_idx" ON "lan_workspace_member"("email");
CREATE UNIQUE INDEX "lan_workspace_member_device_device_key_key" ON "lan_workspace_member_device"("device_key");
CREATE INDEX "lan_workspace_member_device_member_id_idx" ON "lan_workspace_member_device"("member_id");
CREATE INDEX "lan_workspace_member_device_user_id_idx" ON "lan_workspace_member_device"("user_id");
CREATE INDEX "lan_workspace_join_request_identity_source_account_id_idx" ON "lan_workspace_join_request"("identity_source", "account_id");
CREATE INDEX "lan_workspace_join_request_device_key_idx" ON "lan_workspace_join_request"("device_key");
CREATE INDEX "lan_workspace_join_request_status_idx" ON "lan_workspace_join_request"("status");
CREATE INDEX "lan_workspace_audit_log_actor_user_id_idx" ON "lan_workspace_audit_log"("actor_user_id");
CREATE INDEX "lan_workspace_audit_log_action_idx" ON "lan_workspace_audit_log"("action");
CREATE INDEX "lan_workspace_audit_log_created_at_idx" ON "lan_workspace_audit_log"("created_at");

INSERT INTO "lan_workspace_identity" (
    "id",
    "workspace_instance_id",
    "name",
    "fingerprint",
    "join_policy",
    "offline_policy",
    "created_at",
    "updated_at"
) VALUES (
    lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-' || lower(hex(randomblob(2))) || '-' || lower(hex(randomblob(2))) || '-' || lower(hex(randomblob(6))),
    'lan_' || lower(hex(randomblob(16))),
    '默认工作台',
    'fp_' || lower(hex(randomblob(32))),
    'invite_approval',
    'invite_approval',
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
);

INSERT INTO "lan_workspace_member" (
    "id",
    "user_id",
    "identity_source",
    "account_id",
    "email",
    "username",
    "display_name",
    "role_key",
    "status",
    "approved_at",
    "last_seen_at",
    "created_at",
    "updated_at"
)
SELECT
    lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-' || lower(hex(randomblob(2))) || '-' || lower(hex(randomblob(2))) || '-' || lower(hex(randomblob(6))),
    "id",
    COALESCE("identity_source", 'local'),
    COALESCE("account_id", CASE WHEN COALESCE("identity_source", 'local') = 'offline' THEN 'legacy-offline' ELSE "id" END),
    "email",
    "username",
    COALESCE("nickname", "username", "email"),
    CASE WHEN "is_superuser" = 1 OR "is_admin" = 1 THEN 'admin' ELSE 'member' END,
    CASE WHEN "is_active" = 1 THEN 'active' ELSE 'disabled' END,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM "users";

UPDATE "users"
SET "is_admin" = 0,
    "is_superuser" = 0
WHERE COALESCE("identity_source", 'local') = 'offline'
  AND ("username" = 'offline-user' OR "email" = 'offline@qiuge.local');

UPDATE "lan_workspace_member"
SET "role_key" = 'member'
WHERE "identity_source" = 'offline'
  AND ("username" = 'offline-user' OR "email" = 'offline@qiuge.local');

INSERT INTO "lan_workspace_audit_log" (
    "id",
    "actor_user_id",
    "action",
    "target_type",
    "target_id",
    "metadata",
    "created_at"
) VALUES (
    lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-' || lower(hex(randomblob(2))) || '-' || lower(hex(randomblob(2))) || '-' || lower(hex(randomblob(6))),
    NULL,
    'lan_workspace.bootstrap',
    'workspace',
    NULL,
    '{"source":"migration"}',
    CURRENT_TIMESTAMP
);
