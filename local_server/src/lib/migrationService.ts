/**
 * 数据库迁移服务
 * 用于在生产环境中自动应用 Prisma migrations
 */

import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";
import logger from "../utils/logger";

interface AppliedMigration {
  id: string;
  migration_name: string;
  finished_at: Date | null;
  applied_steps_count: number;
}

interface TableColumnInfo {
  name: string;
  notnull?: number;
}

const cloudUserColumnDefinitions: Array<{ name: string; sql: string }> = [
  { name: "account_id", sql: `"account_id" TEXT` },
  { name: "workspace_id", sql: `"workspace_id" TEXT` },
  { name: "membership_id", sql: `"membership_id" TEXT` },
  {
    name: "identity_source",
    sql: `"identity_source" TEXT NOT NULL DEFAULT 'local'`,
  },
  { name: "cloud_synced_at", sql: `"cloud_synced_at" DATETIME` },
];

const workspaceMembershipColumns = [
  "id",
  "user_id",
  "account_id",
  "workspace_id",
  "membership_id",
  "role_key",
  "status",
  "permissions",
  "subscription",
  "offline_payload",
  "signature",
  "expires_at",
  "synced_at",
  "created_at",
  "updated_at",
];

async function tableExists(
  prisma: PrismaClient,
  tableName: string,
): Promise<boolean> {
  const rows = await prisma.$queryRawUnsafe<{ name: string }[]>(
    `
    SELECT name
    FROM sqlite_master
    WHERE type = 'table' AND name = ?
    LIMIT 1
    `,
    tableName,
  );
  return rows.length > 0;
}

async function getTableColumns(
  prisma: PrismaClient,
  tableName: string,
): Promise<TableColumnInfo[]> {
  return prisma.$queryRawUnsafe<TableColumnInfo[]>(
    `PRAGMA table_info("${tableName}")`,
  );
}

async function ensureCloudUserColumns(prisma: PrismaClient): Promise<void> {
  if (!(await tableExists(prisma, "users"))) return;

  const columns = await getTableColumns(prisma, "users");
  const existingColumns = new Set(columns.map((column) => column.name));
  const missingColumns = cloudUserColumnDefinitions.filter(
    (column) => !existingColumns.has(column.name),
  );

  for (const column of missingColumns) {
    logger.warn(`[Migration] 修复 users 缺失字段: ${column.name}`);
    await prisma.$executeRawUnsafe(
      `ALTER TABLE "users" ADD COLUMN ${column.sql}`,
    );
  }

  await prisma.$executeRawUnsafe(
    `CREATE INDEX IF NOT EXISTS "users_account_id_idx" ON "users"("account_id")`,
  );
  await prisma.$executeRawUnsafe(
    `CREATE INDEX IF NOT EXISTS "users_workspace_id_idx" ON "users"("workspace_id")`,
  );
  await prisma.$executeRawUnsafe(
    `CREATE INDEX IF NOT EXISTS "users_membership_id_idx" ON "users"("membership_id")`,
  );
}

async function ensureWorkspaceMembershipIndexes(
  prisma: PrismaClient,
): Promise<void> {
  await prisma.$executeRawUnsafe(
    `CREATE UNIQUE INDEX IF NOT EXISTS "workspace_membership_cache_user_id_key" ON "workspace_membership_cache"("user_id")`,
  );
  await prisma.$executeRawUnsafe(
    `CREATE INDEX IF NOT EXISTS "workspace_membership_cache_account_id_idx" ON "workspace_membership_cache"("account_id")`,
  );
  await prisma.$executeRawUnsafe(
    `CREATE INDEX IF NOT EXISTS "workspace_membership_cache_workspace_id_idx" ON "workspace_membership_cache"("workspace_id")`,
  );
  await prisma.$executeRawUnsafe(
    `CREATE INDEX IF NOT EXISTS "workspace_membership_cache_membership_id_idx" ON "workspace_membership_cache"("membership_id")`,
  );
}

async function createWorkspaceMembershipTable(
  prisma: PrismaClient,
  tableName = "workspace_membership_cache",
): Promise<void> {
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "${tableName}" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "user_id" TEXT NOT NULL,
      "account_id" TEXT NOT NULL,
      "workspace_id" TEXT NOT NULL,
      "membership_id" TEXT NOT NULL,
      "role_key" TEXT NOT NULL,
      "status" TEXT NOT NULL DEFAULT 'active',
      "permissions" TEXT NOT NULL DEFAULT '[]',
      "subscription" TEXT NOT NULL DEFAULT '{}',
      "offline_payload" TEXT NOT NULL DEFAULT '{}',
      "signature" TEXT,
      "expires_at" DATETIME,
      "synced_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updated_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "${tableName}_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
    )
  `);
}

function selectColumnExpression(
  existingColumns: Set<string>,
  columnName: string,
  fallbackSql: string,
): string {
  if (!existingColumns.has(columnName)) return fallbackSql;
  return `"${columnName}"`;
}

function selectRequiredColumnExpression(
  existingColumns: Set<string>,
  columnName: string,
  fallbackSql: string,
): string {
  if (!existingColumns.has(columnName)) return fallbackSql;
  return `COALESCE("${columnName}", ${fallbackSql})`;
}

async function rebuildWorkspaceMembershipTable(
  prisma: PrismaClient,
  existingColumns: Set<string>,
): Promise<void> {
  const repairTableName = "new_workspace_membership_cache_repair";

  await prisma.$executeRawUnsafe(`PRAGMA foreign_keys=OFF`);
  try {
    await prisma.$executeRawUnsafe(`DROP TABLE IF EXISTS "${repairTableName}"`);
    await createWorkspaceMembershipTable(prisma, repairTableName);

    if (existingColumns.has("user_id")) {
      const selectExpressions = [
        selectRequiredColumnExpression(
          existingColumns,
          "id",
          `lower(hex(randomblob(16)))`,
        ),
        `"user_id"`,
        selectRequiredColumnExpression(existingColumns, "account_id", `''`),
        selectRequiredColumnExpression(existingColumns, "workspace_id", `''`),
        selectRequiredColumnExpression(existingColumns, "membership_id", `''`),
        selectRequiredColumnExpression(existingColumns, "role_key", `'member'`),
        selectRequiredColumnExpression(existingColumns, "status", `'active'`),
        selectRequiredColumnExpression(existingColumns, "permissions", `'[]'`),
        selectRequiredColumnExpression(existingColumns, "subscription", `'{}'`),
        selectRequiredColumnExpression(
          existingColumns,
          "offline_payload",
          `'{}'`,
        ),
        selectColumnExpression(existingColumns, "signature", `NULL`),
        selectColumnExpression(existingColumns, "expires_at", `NULL`),
        selectRequiredColumnExpression(
          existingColumns,
          "synced_at",
          `CURRENT_TIMESTAMP`,
        ),
        selectRequiredColumnExpression(
          existingColumns,
          "created_at",
          `CURRENT_TIMESTAMP`,
        ),
        selectRequiredColumnExpression(
          existingColumns,
          "updated_at",
          `CURRENT_TIMESTAMP`,
        ),
      ];

      await prisma.$executeRawUnsafe(`
        INSERT OR IGNORE INTO "${repairTableName}" (
          "id",
          "user_id",
          "account_id",
          "workspace_id",
          "membership_id",
          "role_key",
          "status",
          "permissions",
          "subscription",
          "offline_payload",
          "signature",
          "expires_at",
          "synced_at",
          "created_at",
          "updated_at"
        )
        SELECT ${selectExpressions.join(", ")}
        FROM "workspace_membership_cache"
        WHERE "user_id" IS NOT NULL
      `);
    }

    await prisma.$executeRawUnsafe(`DROP TABLE "workspace_membership_cache"`);
    await prisma.$executeRawUnsafe(
      `ALTER TABLE "${repairTableName}" RENAME TO "workspace_membership_cache"`,
    );
  } finally {
    await prisma.$executeRawUnsafe(`PRAGMA foreign_keys=ON`);
  }
}

async function ensureWorkspaceMembershipSchema(
  prisma: PrismaClient,
): Promise<void> {
  if (!(await tableExists(prisma, "workspace_membership_cache"))) {
    logger.warn("[Migration] 修复缺失表: workspace_membership_cache");
    await createWorkspaceMembershipTable(prisma);
    await ensureWorkspaceMembershipIndexes(prisma);
    return;
  }

  const columns = await getTableColumns(prisma, "workspace_membership_cache");
  const existingColumns = new Set(columns.map((column) => column.name));
  const missingColumns = workspaceMembershipColumns.filter(
    (columnName) => !existingColumns.has(columnName),
  );
  const updatedAtColumn = columns.find(
    (column) => column.name === "updated_at",
  );
  const needsRebuild =
    missingColumns.length > 0 || updatedAtColumn?.notnull !== 1;

  if (needsRebuild) {
    logger.warn(
      `[Migration] 修复 workspace_membership_cache 结构: ${
        missingColumns.length > 0
          ? `缺失字段 ${missingColumns.join(", ")}`
          : "updated_at 约束不完整"
      }`,
    );
    await rebuildWorkspaceMembershipTable(prisma, existingColumns);
  }

  await ensureWorkspaceMembershipIndexes(prisma);
}

async function repairCloudSessionSchema(prisma: PrismaClient): Promise<void> {
  await ensureCloudUserColumns(prisma);
  await ensureWorkspaceMembershipSchema(prisma);
}

/**
 * 获取迁移目录路径
 * 根据运行环境返回正确的路径
 */
function getMigrationsDir(): string {
  const isPackaged = process.env.NODE_ENV === "production";

  if (isPackaged) {
    // 生产环境：从 app.asar 中读取
    // 根据 package.json 的 build.files 配置，migrations 在 local_server/prisma/migrations
    // 使用 serverManager 传递的 RESOURCES_PATH 环境变量
    const resourcesPath = process.env.RESOURCES_PATH || "";
    return path.join(
      resourcesPath,
      "app.asar",
      "local_server",
      "prisma",
      "migrations",
    );
  }

  // 开发环境
  return path.join(
    process.env.APP_ROOT || "",
    "local_server",
    "prisma",
    "migrations",
  );
}

/**
 * 确保 _prisma_migrations 表存在
 */
async function ensureMigrationsTable(prisma: PrismaClient): Promise<void> {
  try {
    // 检查表是否存在
    await prisma.$queryRaw`SELECT 1 FROM _prisma_migrations LIMIT 1`;
  } catch {
    // 表不存在，创建它
    logger.info("[Migration] 创建 _prisma_migrations 表...");
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "checksum" TEXT NOT NULL,
        "finished_at" DATETIME,
        "migration_name" TEXT NOT NULL,
        "logs" TEXT,
        "rolled_back_at" DATETIME,
        "started_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "applied_steps_count" INTEGER NOT NULL DEFAULT 0
      )
    `);
  }
}

/**
 * 获取已应用的迁移列表
 */
async function getAppliedMigrations(
  prisma: PrismaClient,
): Promise<Set<string>> {
  try {
    const migrations = await prisma.$queryRaw<AppliedMigration[]>`
      SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL
    `;
    return new Set(migrations.map((m) => m.migration_name));
  } catch {
    return new Set();
  }
}

/**
 * 读取所有迁移文件夹
 */
function getMigrationFolders(migrationsDir: string): string[] {
  if (!fs.existsSync(migrationsDir)) {
    logger.warn(`[Migration] 迁移目录不存在: ${migrationsDir}`);
    return [];
  }

  return fs
    .readdirSync(migrationsDir)
    .filter((f) => {
      const fullPath = path.join(migrationsDir, f);
      // 排除 migration_lock.toml 等文件，只保留目录
      return fs.statSync(fullPath).isDirectory();
    })
    .sort(); // 按名称排序（时间戳前缀确保顺序正确）
}

/**
 * 生成简单的校验和
 */
function generateChecksum(sql: string): string {
  let hash = 0;
  for (let i = 0; i < sql.length; i++) {
    const char = sql.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return Math.abs(hash).toString(16).padStart(8, "0");
}

/**
 * 生成 UUID
 */
function generateUUID(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * 执行单个迁移
 */
async function executeMigration(
  prisma: PrismaClient,
  migrationName: string,
  sql: string,
): Promise<boolean> {
  const migrationId = generateUUID();
  const startedAt = new Date();

  try {
    logger.info(`[Migration] 开始执行迁移: ${migrationName}`);

    // 预处理 SQL：移除纯注释行，保留有效代码
    const cleanedSql = sql
      .split("\n")
      .map((line) => {
        // 移除行内注释后的内容，但保留字符串内的 --
        const trimmed = line.trim();
        // 如果整行都是注释，返回空
        if (trimmed.startsWith("--")) {
          return "";
        }
        return line;
      })
      .join("\n");

    // 将 SQL 按语句分割执行
    const statements = cleanedSql
      .split(";")
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    for (const statement of statements) {
      try {
        await prisma.$executeRawUnsafe(statement);
      } catch (stmtError: any) {
        // 某些语句可能因为表已存在等原因失败，记录但继续
        logger.warn(`[Migration] 语句执行警告: ${stmtError.message}`);
        // 如果是严重错误（非"已存在"类型），抛出
        if (
          !stmtError.message?.includes("already exists") &&
          !stmtError.message?.includes("duplicate") &&
          !stmtError.message?.includes("UNIQUE constraint failed")
        ) {
          throw stmtError;
        }
      }
    }

    // 记录迁移完成
    const checksum = generateChecksum(sql);
    await prisma.$executeRawUnsafe(`
      INSERT INTO _prisma_migrations (id, checksum, finished_at, migration_name, started_at, applied_steps_count)
      VALUES ('${migrationId}', '${checksum}', '${new Date().toISOString()}', '${migrationName}', '${startedAt.toISOString()}', ${statements.length})
    `);

    logger.info(`[Migration] ✅ 迁移完成: ${migrationName}`);
    return true;
  } catch (error: any) {
    logger.error(`[Migration] ❌ 迁移失败: ${migrationName}`, error);
    return false;
  }
}

/**
 * 应用所有待执行的迁移
 */
export async function applyMigrations(databaseUrl: string): Promise<{
  success: boolean;
  applied: string[];
  failed: string[];
  skipped: string[];
}> {
  const result = {
    success: true,
    applied: [] as string[],
    failed: [] as string[],
    skipped: [] as string[],
  };

  // 创建临时 Prisma 客户端用于迁移
  const prisma = new PrismaClient({
    datasources: {
      db: {
        url: databaseUrl,
      },
    },
  });

  try {
    logger.info("[Migration] 开始检查数据库迁移...");
    logger.info(`[Migration] 数据库 URL: ${databaseUrl}`);

    // 确保迁移表存在
    await ensureMigrationsTable(prisma);

    // 获取已应用的迁移
    const appliedMigrations = await getAppliedMigrations(prisma);
    logger.info(`[Migration] 已应用的迁移数量: ${appliedMigrations.size}`);

    // 获取迁移目录
    const migrationsDir = getMigrationsDir();
    logger.info(`[Migration] 迁移目录: ${migrationsDir}`);

    // 获取所有迁移文件夹
    const migrationFolders = getMigrationFolders(migrationsDir);
    logger.info(`[Migration] 发现 ${migrationFolders.length} 个迁移`);

    // 应用未执行的迁移
    for (const folder of migrationFolders) {
      if (appliedMigrations.has(folder)) {
        result.skipped.push(folder);
        continue;
      }

      const sqlPath = path.join(migrationsDir, folder, "migration.sql");
      if (!fs.existsSync(sqlPath)) {
        logger.warn(`[Migration] 跳过 ${folder}: 找不到 migration.sql`);
        result.skipped.push(folder);
        continue;
      }

      const sql = fs.readFileSync(sqlPath, "utf-8");
      const success = await executeMigration(prisma, folder, sql);

      if (success) {
        result.applied.push(folder);
      } else {
        result.failed.push(folder);
        result.success = false;
        // 一旦有迁移失败，停止后续迁移
        break;
      }
    }

    logger.info("[Migration] 迁移检查完成");
    logger.info(`[Migration] - 已跳过: ${result.skipped.length}`);
    logger.info(`[Migration] - 新应用: ${result.applied.length}`);
    logger.info(`[Migration] - 失败: ${result.failed.length}`);

    if (result.success) {
      await repairCloudSessionSchema(prisma);
    }

    return result;
  } catch (error: any) {
    logger.error("[Migration] 迁移过程出错:", error);
    result.success = false;
    return result;
  } finally {
    await prisma.$disconnect();
  }
}

/**
 * 检查是否需要迁移（快速检查，不执行）
 */
export async function checkMigrationsNeeded(databaseUrl: string): Promise<{
  needed: boolean;
  pendingCount: number;
}> {
  const prisma = new PrismaClient({
    datasources: {
      db: {
        url: databaseUrl,
      },
    },
  });

  try {
    await ensureMigrationsTable(prisma);
    const appliedMigrations = await getAppliedMigrations(prisma);
    const migrationsDir = getMigrationsDir();
    const migrationFolders = getMigrationFolders(migrationsDir);

    const pendingCount = migrationFolders.filter(
      (f) => !appliedMigrations.has(f),
    ).length;

    return {
      needed: pendingCount > 0,
      pendingCount,
    };
  } finally {
    await prisma.$disconnect();
  }
}
