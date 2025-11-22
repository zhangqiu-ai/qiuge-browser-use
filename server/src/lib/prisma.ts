// Prisma 客户端实例

import { PrismaClient } from "@prisma/client";

// 定义全局类型以防止开发环境下热重载导致多次实例化
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

// 获取 Prisma 客户端实例的函数
// 使用惰性初始化模式，确保调用时环境变量已加载
export const getPrismaClient = (): PrismaClient => {
  if (globalForPrisma.prisma) {
    return globalForPrisma.prisma;
  }

  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    console.warn(
      "⚠️ Warning: process.env.DATABASE_URL is undefined when initializing Prisma Client.",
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
        }
      : undefined, // 显式传 undefined 或空对象让 Prisma 使用默认配置（包括从 process.env 读取）
  );

  if (process.env.NODE_ENV !== "production") {
    globalForPrisma.prisma = client;
  }

  return client;
};

// 为了保持向后兼容和方便使用，我们也导出一个代理对象或者直接导出实例
// 但由于 import 提升问题，直接导出实例会导致在 dotenv 加载前实例化
// 所以我们推荐在应用中使用 getPrismaClient() 或者重构代码以支持延迟加载
// 这里我们使用一个 Proxy 来延迟实例化（如果环境支持 Proxy）
// 或者我们只能导出一个 getter

export const prisma = new Proxy(
  {},
  {
    get: (_target, prop) => {
      const client = getPrismaClient();
      return client[prop as keyof typeof client];
    },
  },
) as PrismaClient;
