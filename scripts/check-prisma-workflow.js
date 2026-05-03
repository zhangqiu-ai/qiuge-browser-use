#!/usr/bin/env node
/* eslint-env node */

import { execSync } from "child_process";

const SCHEMA_FILE = "local_server/prisma/schema.prisma";
const MIGRATIONS_DIR = "local_server/prisma/migrations/";

const runGit = (command) => {
  try {
    return execSync(command, { encoding: "utf8" }).trim();
  } catch {
    return "";
  }
};

const stagedFiles = runGit("git diff --cached --name-only --diff-filter=ACMR")
  .split("\n")
  .map((file) => file.trim())
  .filter(Boolean);

const hasSchemaChange = stagedFiles.includes(SCHEMA_FILE);
const hasMigrationChange = stagedFiles.some((file) =>
  file.startsWith(MIGRATIONS_DIR),
);

if (hasSchemaChange && !hasMigrationChange) {
  console.error("\n❌ Prisma 提交流程校验失败");
  console.error(
    `检测到 ${SCHEMA_FILE} 已变更，但没有检测到 ${MIGRATIONS_DIR} 下的迁移文件变更。`,
  );
  console.error(
    "\n为避免生产环境升级失败，禁止使用 `prisma db push` 作为提交流程。",
  );
  console.error("请改用以下命令生成并提交迁移：");
  console.error("  npm run db:migrate -- --name <migration-name>");
  console.error("\n如确需实验，可在本地临时使用 db push，但不得提交到仓库。");
  process.exit(1);
}
