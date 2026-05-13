import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("D1 migration contains required cloud account tables", async () => {
  const sql = await Promise.all([
    readFile(new URL("../migrations/0001_init.sql", import.meta.url), "utf8"),
    readFile(
      new URL("../migrations/0002_password_reset_code.sql", import.meta.url),
      "utf8",
    ),
    readFile(
      new URL(
        "../migrations/0003_email_verification_code.sql",
        import.meta.url,
      ),
      "utf8",
    ),
    readFile(
      new URL(
        "../migrations/0004_admin_console_expansion.sql",
        import.meta.url,
      ),
      "utf8",
    ),
    readFile(
      new URL("../migrations/0005_subscription_checkout.sql", import.meta.url),
      "utf8",
    ),
    readFile(
      new URL("../migrations/0006_account_profile.sql", import.meta.url),
      "utf8",
    ),
    readFile(
      new URL("../migrations/0007_daily_quota_policy.sql", import.meta.url),
      "utf8",
    ),
    readFile(
      new URL("../migrations/0008_account_entitlements.sql", import.meta.url),
      "utf8",
    ),
  ]).then((parts) => parts.join("\n"));
  for (const table of [
    "account",
    "session",
    "device",
    "workspace",
    "workspace_membership",
    "subscription",
    "provider_key_pool",
    "provider_key_lease",
    "payment_order",
    "usage_report",
    "offline_auth_snapshot",
    "password_reset_code",
    "email_verification_code",
    "admin_audit_log",
    "quota_policy",
    "account_quota_policy",
    "quota_usage",
    "quota_reservation_event",
  ]) {
    assert.match(sql, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}`));
  }
});

test("Daily quota migration seeds configurable quota buckets", async () => {
  const sql = await readFile(
    new URL("../migrations/0007_daily_quota_policy.sql", import.meta.url),
    "utf8",
  );
  for (const quotaKey of [
    "ai_chat",
    "ai_image",
    "ai_translation",
    "lan_upload",
    "lan_download",
  ]) {
    assert.match(sql, new RegExp(`'${quotaKey}'`));
  }
  assert.match(sql, /ADD COLUMN requested_capability/);
});

test("Daily quota reservation guards idempotent source events before usage increment", async () => {
  const source = await readFile(
    new URL("../src/index.ts", import.meta.url),
    "utf8",
  );
  const start = source.indexOf("async function reserveDailyQuota");
  const end = source.indexOf("function readQuotaLimitPatch", start);
  assert.notEqual(start, -1);
  assert.notEqual(end, -1);
  const implementation = source.slice(start, end);
  const sourceEventInsert = implementation.indexOf(
    "INSERT OR IGNORE INTO quota_reservation_event",
  );
  const quotaUsageUpdate = implementation.indexOf(
    "UPDATE quota_usage SET used_count = used_count + ?",
  );
  assert.notEqual(sourceEventInsert, -1);
  assert.notEqual(quotaUsageUpdate, -1);
  assert.ok(sourceEventInsert < quotaUsageUpdate);
  assert.match(
    implementation,
    /DELETE FROM quota_reservation_event WHERE account_id = \? AND source_event_id = \?/,
  );
  assert.match(
    implementation,
    /UPDATE quota_usage SET used_count = used_count \+ \?, updated_at = \? WHERE account_id = \? AND quota_key = \? AND usage_date = \?"/,
  );
});

test("Credential leases do not synchronously reserve daily quota", async () => {
  const source = await readFile(
    new URL("../src/index.ts", import.meta.url),
    "utf8",
  );
  const start = source.indexOf("async function routeCredentialLease");
  const end = source.indexOf("async function routeUsageReport", start);
  assert.notEqual(start, -1);
  assert.notEqual(end, -1);
  const implementation = source.slice(start, end);
  assert.doesNotMatch(implementation, /reserveDailyQuota/);
  assert.match(implementation, /dailyQuotaKey/);
});

test("Admin expansion migration adds provider key controls", async () => {
  const sql = await readFile(
    new URL("../migrations/0004_admin_console_expansion.sql", import.meta.url),
    "utf8",
  );
  for (const column of [
    "priority",
    "environment",
    "notes",
    "expires_at",
    "rotation_state",
    "max_lease_ttl_seconds",
  ]) {
    assert.match(sql, new RegExp(`ADD COLUMN ${column}`));
  }
});

test("Account profile migration adds cloud profile columns", async () => {
  const sql = await readFile(
    new URL("../migrations/0006_account_profile.sql", import.meta.url),
    "utf8",
  );
  for (const column of [
    "wxid",
    "avatar_object_key",
    "avatar_content_type",
    "avatar_etag",
    "avatar_updated_at",
  ]) {
    assert.match(sql, new RegExp(`ADD COLUMN ${column}`));
  }
  assert.match(sql, /idx_account_username_profile/);
});

test("Account entitlement migration adds cloud route authorization fields", async () => {
  const sql = await readFile(
    new URL("../migrations/0008_account_entitlements.sql", import.meta.url),
    "utf8",
  );
  for (const column of ["tier_key", "module_allow_keys", "module_deny_keys"]) {
    assert.match(sql, new RegExp(`ADD COLUMN ${column}`));
  }
  assert.match(sql, /DEFAULT 'free'/);
  assert.match(sql, /idx_account_tier_key/);
});

test("Wrangler config binds Cloudflare D1 as the cloud database", async () => {
  const config = await readFile(
    new URL("../wrangler.jsonc", import.meta.url),
    "utf8",
  );
  assert.match(config, /"name": "qiuge-cloud-server"/);
  assert.match(config, /"binding": "DB"/);
  assert.match(config, /"database_name": "qiuge_cloud"/);
  assert.match(config, /"binding": "AVATAR_BUCKET"/);
  assert.match(config, /"bucket_name": "qiuge-cloud-avatars"/);
});

test("Cloud server package does not use Node Express or Prisma runtime", async () => {
  const pkg = JSON.parse(
    await readFile(new URL("../package.json", import.meta.url), "utf8"),
  );
  assert.equal(pkg.dependencies.express, undefined);
  assert.equal(pkg.dependencies.prisma, undefined);
  assert.equal(pkg.dependencies["@prisma/client"], undefined);
});

test("Subscription routes expose mock payment and cancellation endpoints", async () => {
  const source = await readFile(
    new URL("../src/index.ts", import.meta.url),
    "utf8",
  );
  assert.ok(source.includes("/api/cloud/subscription/checkout"));
  assert.ok(source.includes("routeCompleteMockPayment"));
  assert.ok(source.includes("/api/cloud/subscription/cancel"));
});

test("Admin routes expose entitlement catalog", async () => {
  const source = await readFile(
    new URL("../src/index.ts", import.meta.url),
    "utf8",
  );
  assert.ok(source.includes("/api/cloud/admin/entitlement-catalog"));
  assert.ok(source.includes("routeAdminEntitlementCatalog"));
});
