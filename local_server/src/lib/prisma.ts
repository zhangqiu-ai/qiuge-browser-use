// Prisma 客户端实例

import { PrismaClient } from "@prisma/client";
import fs from "fs";
import path from "path";
import { jsonExtension } from "./prismaJsonExtension";

// 定义 Extended Client 类型
// 这是一个泛型返回类型，我们需要让它足够通用
export type ExtendedPrismaClient = ReturnType<typeof createExtendedClient>;

const createExtendedClient = (client: PrismaClient) => {
  return client.$extends(jsonExtension);
};

const requiredPrismaDelegates = [
  "workspace_membership_cache",
  "ai_agent_run",
  "ai_agent_step",
  "ai_agent_approval",
  "ai_business_edit_draft",
  "ai_business_edit_change",
  "ai_business_edit_apply_log",
  "ai_agent_workflow",
  "ai_agent_workflow_run",
  "ai_memory_entry",
  "searchIndex",
  "searchIndexMeta",
] as const;

const assertRequiredDelegates = (client: PrismaClient): void => {
  const clientRecord = client as unknown as Record<string, unknown>;
  const missingDelegates = requiredPrismaDelegates.filter(
    (delegateName) => typeof clientRecord[delegateName] === "undefined",
  );

  if (missingDelegates.length === 0) {
    return;
  }

  const remediation =
    process.env.NODE_ENV === "development"
      ? "请先运行 `npm run db:generate`，再重启本地服务。"
      : "请重新生成 Prisma Client 并重新构建当前应用。";

  throw new Error(
    `[Prisma] Generated client is out of date. Missing delegates: ${missingDelegates.join(
      ", ",
    )}. ${remediation}`,
  );
};

// 定义全局类型以防止开发环境下热重载导致多次实例化
const globalForPrisma = globalThis as unknown as {
  prisma: ExtendedPrismaClient | undefined;
};

const projectRoot = process.cwd();
const defaultDbPath = path.join(
  projectRoot,
  "local_server",
  "prisma",
  "qiuge_helper.db",
);

const normalizeDatabaseUrl = (rawDatabaseUrl?: string): string | undefined => {
  const trimmed = rawDatabaseUrl?.trim();
  if (!trimmed) {
    return undefined;
  }

  if (!trimmed.startsWith("file:")) {
    return trimmed;
  }

  const urlBody = trimmed.slice(5);
  if (!urlBody || urlBody === ":memory:") {
    return trimmed;
  }

  const suffixIndex = urlBody.search(/[?#]/);
  const filePath = suffixIndex >= 0 ? urlBody.slice(0, suffixIndex) : urlBody;
  const suffix = suffixIndex >= 0 ? urlBody.slice(suffixIndex) : "";

  if (!filePath) {
    return trimmed;
  }

  const isAbsolutePath =
    path.isAbsolute(filePath) || /^[A-Za-z]:[\\/]/.test(filePath);

  let resolvedPath: string;
  if (isAbsolutePath) {
    resolvedPath = filePath;
  } else if (
    filePath.startsWith("./local_server/prisma/") ||
    filePath.startsWith("local_server/prisma/")
  ) {
    resolvedPath = path.resolve(projectRoot, filePath.replace(/^\.\//, ""));
  } else {
    resolvedPath = path.resolve(
      projectRoot,
      "local_server",
      "prisma",
      filePath,
    );
  }

  return `file:${resolvedPath.replace(/\\/g, "/")}${suffix}`;
};

const getAbsoluteSqliteFilePath = (databaseUrl?: string): string | null => {
  if (!databaseUrl?.startsWith("file:")) {
    return null;
  }

  const urlBody = databaseUrl.slice(5);
  const suffixIndex = urlBody.search(/[?#]/);
  const filePath = suffixIndex >= 0 ? urlBody.slice(0, suffixIndex) : urlBody;

  if (!filePath || filePath === ":memory:" || !path.isAbsolute(filePath)) {
    return null;
  }

  return filePath;
};

const ensureSqliteFileExists = (databaseUrl?: string): void => {
  const filePath = getAbsoluteSqliteFilePath(databaseUrl);
  if (!filePath) {
    return;
  }

  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  if (!fs.existsSync(filePath)) {
    fs.closeSync(fs.openSync(filePath, "a"));
  }
};

const ensureSqliteFileWritable = (databaseUrl?: string): void => {
  const filePath = getAbsoluteSqliteFilePath(databaseUrl);
  if (!filePath) {
    return;
  }

  const dbDir = path.dirname(filePath);

  fs.mkdirSync(dbDir, { recursive: true });

  try {
    fs.chmodSync(dbDir, 0o755);
  } catch (error) {
    console.warn(
      `[Prisma] Failed to repair sqlite directory permissions: ${dbDir}`,
      error,
    );
  }

  if (!fs.existsSync(filePath)) {
    fs.closeSync(fs.openSync(filePath, "a"));
  }

  try {
    fs.chmodSync(filePath, 0o644);
  } catch (error) {
    console.warn(
      `[Prisma] Failed to repair sqlite file permissions: ${filePath}`,
      error,
    );
  }

  try {
    fs.accessSync(filePath, fs.constants.R_OK | fs.constants.W_OK);
  } catch (error) {
    throw new Error(
      `SQLite database is not writable: ${filePath}. ${(error as Error).message}`,
    );
  }
};

// 获取 Prisma 客户端实例的函数
// 使用惰性初始化模式，确保调用时环境变量已加载
export const getPrismaClient = (): ExtendedPrismaClient => {
  if (globalForPrisma.prisma) {
    return globalForPrisma.prisma;
  }

  const databaseUrl =
    normalizeDatabaseUrl(process.env.DATABASE_URL) ||
    `file:${defaultDbPath.replace(/\\/g, "/")}`;
  process.env.DATABASE_URL = databaseUrl;
  ensureSqliteFileExists(databaseUrl);
  ensureSqliteFileWritable(databaseUrl);

  if (!databaseUrl) {
    console.warn(
      "⚠️ Warning: process.env.DATABASE_URL is undefined when initializing Prisma Client.",
    );
  } else {
    console.log(
      `[Prisma] Initializing client with DATABASE_URL: ${databaseUrl}`,
    );
  }

  // 即使 process.env.DATABASE_URL 为 undefined，我们也必须初始化 PrismaClient
  // 这样它才能在 connect 时从环境中读取变量（此时 dotenv 应该已经运行了）
  const client = new PrismaClient(
    databaseUrl
      ? {
          datasources: {
            db: {
              url: databaseUrl,
            },
          },
          // 日志配置：只在需要调试时启用 query 级别
          log: [
            // { emit: "stdout", level: "query" }, // 取消注释可查看 SQL 查询
            // { emit: "stdout", level: "info" },
            { emit: "stdout", level: "warn" },
            { emit: "stdout", level: "error" },
          ],
        }
      : undefined, // 显式传 undefined 或空对象让 Prisma 使用默认配置（包括从 process.env 读取）
  );

  assertRequiredDelegates(client);

  const extendedClient = createExtendedClient(client);

  globalForPrisma.prisma = extendedClient;

  return extendedClient;
};

// 为了保持向后兼容和方便使用，我们也导出一个代理对象或者直接导出实例
// 但由于 import 提升问题，直接导出实例会导致在 dotenv 加载前实例化
// 所以我们推荐在应用中使用 getPrismaClient() 或者重构代码以支持延迟加载
// 这里我们使用一个 Proxy 来延迟实例化（如果环境支持 Proxy）
// 或者我们只能导出一个 getter

// 注意：这里我们强制转换为 any 或者 ExtendedPrismaClient，
// 因为 Proxy 很难完美模拟复杂的 ExtendedClient 类型
export const prisma = new Proxy(
  {},
  {
    get: (_target, prop) => {
      const client = getPrismaClient();
      return (client as any)[prop];
    },
  },
) as unknown as ExtendedPrismaClient;
