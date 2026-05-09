#!/usr/bin/env node
/* eslint-env node */

import { execSync } from "child_process";

const run = (command) =>
  execSync(command, {
    stdio: "inherit",
    encoding: "utf8",
    env: {
      ...process.env,
      DATABASE_URL: process.env.DATABASE_URL || "file:./qiuge_helper.db",
    },
  });

try {
  run(
    'npx prisma migrate diff --from-migrations "local_server/prisma/migrations" --to-schema-datamodel "local_server/prisma/schema.prisma" --exit-code',
  );
  console.log("✅ Prisma drift check passed");
} catch (error) {
  console.error("\n❌ Prisma drift check failed");
  console.error(
    "migrations 与 schema.prisma 不一致，请先运行 `npm run db:migrate -- --name <migration-name>`。",
  );
  process.exit(1);
}
