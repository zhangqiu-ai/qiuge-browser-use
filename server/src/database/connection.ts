// Prisma 数据库连接管理模块

import { prisma } from "../lib/prisma";
import { RoleService } from "../services/roleService";

export class DatabaseConnection {
  // 创建角色服务
  private roleService: RoleService;
  constructor() {
    this.roleService = new RoleService(prisma);
  }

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
      // 仅初始化权限模型与缺失角色，不覆盖已有角色权限配置
      await this.roleService.bootstrapAuthorizationModel();

      // 获取管理员角色ID
      const adminRole = await this.roleService.getRoleByName("admin");
      if (!adminRole) {
        console.error("❌ 未找到管理员角色");
        return;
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
          role_id: adminRole.id,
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
      throw error;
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
