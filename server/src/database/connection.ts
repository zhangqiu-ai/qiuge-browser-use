// Prisma 数据库连接管理模块

import { prisma } from "../lib/prisma";

export class DatabaseConnection {
  // 初始化数据库连接
  async initialize(): Promise<void> {
    try {
      console.log("🔄 正在初始化 Prisma 数据库连接...");

      // 测试数据库连接
      await prisma.$connect();
      console.log("✅ Prisma 数据库连接成功");

      // 插入默认数据
      await this.insertDefaultData();
      console.log("✅ 默认数据插入完成");
    } catch (error) {
      console.error("❌ Prisma 数据库初始化错误:", error);
      throw error;
    }
  }

  // 插入默认数据
  private async insertDefaultData(): Promise<void> {
    try {
      // 插入默认角色
      const defaultRoles = [
        {
          id: "admin-role",
          name: "管理员",
          description: "系统管理员角色",
          permissions: JSON.stringify([
            "user:read",
            "user:write",
            "user:delete",
            "role:read",
            "role:write",
            "role:delete",
          ]),
        },
        {
          id: "user-role",
          name: "普通用户",
          description: "普通用户角色",
          permissions: JSON.stringify(["user:read"]),
        },
      ];

      for (const roleData of defaultRoles) {
        await prisma.role.upsert({
          where: { id: roleData.id },
          update: roleData,
          create: roleData,
        });
      }

      // 插入默认用户
      const defaultUsers = [
        {
          id: "admin-user",
          email: "admin@local.com",
          username: "admin",
          nickname: "管理员",
          is_admin: true,
          hashed_password: "$2b$10$example_hash_admin",
          role_id: "admin-role",
        },
        {
          id: "user-1",
          email: "alice@local.com",
          username: "alice",
          nickname: "Alice",
          is_admin: false,
          hashed_password: "$2b$10$example_hash_alice",
          role_id: "user-role",
        },
        {
          id: "user-2",
          email: "bob@local.com",
          username: "bob",
          nickname: "Bob",
          is_admin: false,
          hashed_password: "$2b$10$example_hash_bob",
          role_id: "user-role",
        },
      ];

      for (const userData of defaultUsers) {
        await prisma.user.upsert({
          where: { id: userData.id },
          update: userData,
          create: userData,
        });
      }

      console.log("✅ 默认数据插入完成");
    } catch (error) {
      console.error("❌ 插入默认数据错误:", error);
    }
  }

  // 获取 Prisma 客户端实例
  getClient() {
    return prisma;
  }

  // 关闭数据库连接
  async close(): Promise<void> {
    try {
      await prisma.$disconnect();
      console.log("✅ Prisma 数据库连接已关闭");
    } catch (error) {
      console.error("❌ 关闭 Prisma 数据库连接错误:", error);
      throw error;
    }
  }
}
