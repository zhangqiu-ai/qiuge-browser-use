// Prisma 客户端实例

import { PrismaClient } from "@prisma/client";
import { jsonExtension } from "./prismaJsonExtension";

// 定义 Extended Client 类型
// 这是一个泛型返回类型，我们需要让它足够通用
export type ExtendedPrismaClient = ReturnType<typeof createExtendedClient>;

const createExtendedClient = (client: PrismaClient) => {
  return client.$extends(jsonExtension);
};

// 定义全局类型以防止开发环境下热重载导致多次实例化
const globalForPrisma = globalThis as unknown as {
  prisma: ExtendedPrismaClient | undefined;
};

// 获取 Prisma 客户端实例的函数
// 使用惰性初始化模式，确保调用时环境变量已加载
export const getPrismaClient = (): ExtendedPrismaClient => {
  if (globalForPrisma.prisma) {
    return globalForPrisma.prisma;
  }

  const databaseUrl = process.env.DATABASE_URL;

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

  const extendedClient = createExtendedClient(client);

  if (process.env.NODE_ENV !== "production") {
    globalForPrisma.prisma = extendedClient;
  }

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
