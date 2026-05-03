import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("D1 migration contains required cloud account tables", async () => {
  const sql = await Promise.all([
    readFile(new URL("../migrations/0001_init.sql", import.meta.url), "utf8"),
    readFile(new URL("../migrations/0002_password_reset_code.sql", import.meta.url), "utf8"),
    readFile(new URL("../migrations/0003_email_verification_code.sql", import.meta.url), "utf8")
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
    "usage_report",
    "offline_auth_snapshot",
    "password_reset_code",
    "email_verification_code"
  ]) {
    assert.match(sql, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}`));
  }
});

test("Wrangler config binds Cloudflare D1 as the cloud database", async () => {
  const config = await readFile(new URL("../wrangler.jsonc", import.meta.url), "utf8");
  assert.match(config, /"name": "qiuge-cloud-server"/);
  assert.match(config, /"binding": "DB"/);
  assert.match(config, /"database_name": "qiuge_cloud"/);
});

test("Cloud server package does not use Node Express or Prisma runtime", async () => {
  const pkg = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
  assert.equal(pkg.dependencies.express, undefined);
  assert.equal(pkg.dependencies.prisma, undefined);
  assert.equal(pkg.dependencies["@prisma/client"], undefined);
});
