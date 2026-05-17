// Prisma 数据库连接管理模块

import bcrypt from "bcrypt";
import { prisma } from "../lib/prisma";
import { LicenseService } from "../services/licenseService";
import { LanWorkspaceService } from "../services/lanWorkspaceService";
import { RoleService } from "../services/roleService";
import logger from "../utils/logger";

const DEFAULT_ADMIN_PASSWORD = "admin123456";
const LEGACY_ADMIN_PLACEHOLDER_HASH = "$2b$10$example_hash_admin";

export class DatabaseConnection {
  // 创建角色服务
  private roleService: RoleService;
  private licenseService: LicenseService;
  private lanWorkspaceService: LanWorkspaceService;
  constructor() {
    this.roleService = new RoleService(prisma);
    this.licenseService = new LicenseService(prisma);
    this.lanWorkspaceService = new LanWorkspaceService(prisma);
  }

  // 初始化数据库连接
  async initialize(): Promise<void> {
    try {
      logger.info("🔄 正在初始化 Prisma 数据库连接...");

      // 测试数据库连接
      await prisma.$connect();
      logger.info("✅ Prisma 数据库连接成功");

      // 插入默认数据
      await this.insertDefaultData();
      logger.info("✅ 默认数据插入完成");
    } catch (error) {
      logger.error("❌ Prisma 数据库初始化错误:", error);
      throw error;
    }
  }

  // 插入默认数据
  private async insertDefaultData(): Promise<void> {
    try {
      // 仅初始化权限模型与缺失角色，不覆盖已有角色权限配置
      await this.roleService.bootstrapAuthorizationModel();
      await this.licenseService.bootstrapLicenseModel();

      // 获取管理员角色ID
      const adminRole = await this.roleService.getRoleByName("admin");
      if (!adminRole) {
        logger.error("❌ 未找到管理员角色");
        return;
      }

      await this.ensureDefaultAdmin(adminRole.id);
      await this.lanWorkspaceService.bootstrapExistingUsers();

      logger.info("✅ 默认数据插入完成");
    } catch (error) {
      logger.error("❌ 插入默认数据错误:", error);
      throw error;
    }
  }

  private async ensureDefaultAdmin(adminRoleId: string): Promise<void> {
    const existingAdmin = await prisma.user.findUnique({
      where: { id: "admin-user" },
    });

    if (!existingAdmin) {
      const hashedPassword = await bcrypt.hash(DEFAULT_ADMIN_PASSWORD, 10);
      await prisma.user.create({
        data: {
          id: "admin-user",
          email: "admin@local.com",
          username: "admin",
          nickname: "管理员",
          is_admin: true,
          is_active: true,
          hashed_password: hashedPassword,
          role_id: adminRoleId,
        },
      });
      logger.info("✅ 已创建默认管理员账号：admin / [REDACTED]");
      return;
    }

    if (existingAdmin.hashed_password !== LEGACY_ADMIN_PLACEHOLDER_HASH) {
      return;
    }

    const hashedPassword = await bcrypt.hash(DEFAULT_ADMIN_PASSWORD, 10);
    await prisma.user.update({
      where: { id: existingAdmin.id },
      data: {
        is_admin: true,
        is_active: true,
        role_id: existingAdmin.role_id || adminRoleId,
        hashed_password: hashedPassword,
      },
    });
    logger.info("✅ 已修复默认管理员账号密码：admin / [REDACTED]");
  }

  // 获取 Prisma 客户端实例
  getClient() {
    return prisma;
  }

  // 关闭数据库连接
  async close(): Promise<void> {
    try {
      await prisma.$disconnect();
      logger.info("✅ Prisma 数据库连接已关闭");
    } catch (error) {
      logger.error("❌ 关闭 Prisma 数据库连接错误:", error);
      throw error;
    }
  }
}
