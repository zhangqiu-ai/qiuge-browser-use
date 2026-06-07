// 主服务器文件 - 模块化架构

import "./env"; // 必须在第一行导入，确保环境变量最先加载
import express from "express";
import path from "path";

// WS modules
import { registerWebSockets } from "./ws";
import cors from "cors";
import logger from "./utils/logger";

import { DatabaseConnection } from "./database/connection";
import { UserService } from "./services/userService";
import { UserRoutes } from "./routes/userRoutes";
import { RoleService } from "./services/roleService";
import { RoleRoutes } from "./routes/roleRoutes";
import { LicenseRoutes } from "./routes/licenseRoutes";
import { SystemRoutes } from "./routes/systemRoutes";
import { AuthRoutes } from "./routes/authRoutes";
import { JobTaskRoutes } from "./routes/jobTaskRoutes";
import { JobTaskService } from "./services/jobTaskService";
import { TaskTemplateRoutes } from "./routes/taskTemplateRoutes";
import { TaskTemplateService } from "./services/taskTemplateService";
import { MoldRoutes } from "./routes/moldRoutes";
import { MoldService } from "./services/moldService";
import { SteelRoutes } from "./routes/steelRoutes";
import { SteelService } from "./services/steelService";
import { PlasticRoutes } from "./routes/plasticRoutes";
import { PlasticService } from "./services/plasticService";
import { SupplierRoutes } from "./routes/supplierRoutes";
import { SupplierService } from "./services/supplierService";
import { UserSettingRoutes } from "./routes/userSettingRoutes";
import { UserSettingService } from "./services/userSettingService";
import { PositionRoutes } from "./routes/positionRoutes";
import { PositionTypeRoutes } from "./routes/positionTypeRoutes";
import { ProductRoutes } from "./routes/productRoutes";
import { ProductService } from "./services/productService";
import { ProjectRoutes } from "./routes/projectRoutes";
import { ProjectService } from "./services/projectService";
import { MoldDevelopmentRoutes } from "./routes/moldDevelopmentRoutes";
import { MoldDevelopmentService } from "./services/moldDevelopmentService";
import { MoldModificationRoutes } from "./routes/moldModificationRoutes";
import { MoldModificationService } from "./services/moldModificationService";
import { CustomerRoutes } from "./routes/customerRoutes";
import { CustomerService } from "./services/customerService";
import { QuotationRoutes } from "./routes/quotationRoutes";
import { QuotationService } from "./services/quotationService";
import { QuotationTemplateRoutes } from "./routes/quotationTemplateRoutes";
import { QuotationTemplateService } from "./services/quotationTemplateService";
import { ProductStyleRoutes } from "./routes/productStyleRoutes";
import { ProductStyleService } from "./services/productStyleService";
import { RecurringTaskRoutes } from "./routes/recurringTaskRoutes";
import { RecurringTaskService } from "./services/recurringTaskService";
import { RecurringTaskScheduler } from "./services/recurringTaskScheduler";
import { MaintenanceTaskScheduler } from "./services/maintenance/maintenanceTaskScheduler";
import { ChatFileOrphanCleanupTask } from "./services/maintenance/tasks/chatFileOrphanCleanupTask";
import { AuthMiddleware } from "./middleware/authMiddleware";
import { ChatService } from "./services/chatService";
import { ChatRoutes } from "./routes/chatRoutes";
import { FavoriteService } from "./services/favoriteService";
import { FavoriteRoutes } from "./routes/favoriteRoutes";
import { LicenseService } from "./services/licenseService";
import { MaintenanceRoutes } from "./routes/maintenanceRoutes";
import { JobTaskCardBoardService } from "./services/jobTaskCardBoardService";
import { JobTaskCardBoardRoutes } from "./routes/jobTaskCardBoardRoutes";
import { AiService } from "./services/aiService";
import { AiAgentWorkflowScheduler } from "./services/aiAgentWorkflowScheduler";
import { AiRoutes } from "./routes/aiRoutes";
import { TranslationService } from "./services/translationService";
import { TranslationRoutes } from "./routes/translationRoutes";
import { LanWorkspaceService } from "./services/lanWorkspaceService";
import { LanWorkspaceRoutes } from "./routes/lanWorkspaceRoutes";
import { ensureSearchIndexReady } from "./services/searchIndexService";
import config from "../../config";
import { DeadlineScheduler } from "./services/deadlineScheduler";

const apiPaths = config.apiPaths;
class Server {
  private app: express.Application;
  private port: number;
  private db: DatabaseConnection;
  private userService: UserService;
  private userRoutes: UserRoutes;
  private roleService: RoleService;
  private roleRoutes: RoleRoutes;
  private licenseRoutes: LicenseRoutes;
  private systemRoutes: SystemRoutes;
  private authRoutes: AuthRoutes;
  private jobTaskRoutes: JobTaskRoutes;
  private jobTaskService: JobTaskService;
  private taskTemplateRoutes: TaskTemplateRoutes;
  private moldService: MoldService;
  private moldRoutes: MoldRoutes;
  private steelRoutes: SteelRoutes;
  private plasticRoutes: PlasticRoutes;
  private supplierRoutes: SupplierRoutes;
  private userSettingService: UserSettingService;
  private userSettingRoutes: UserSettingRoutes;
  private positionRoutes: PositionRoutes;
  private positionTypeRoutes: PositionTypeRoutes;
  private productRoutes: ProductRoutes;
  private projectRoutes: ProjectRoutes;
  private moldDevelopmentRoutes: MoldDevelopmentRoutes;
  private moldModificationRoutes: MoldModificationRoutes;
  private customerRoutes: CustomerRoutes;
  private quotationRoutes: QuotationRoutes;
  private quotationTemplateRoutes: QuotationTemplateRoutes;
  private productStyleRoutes: ProductStyleRoutes;
  private recurringTaskRoutes: RecurringTaskRoutes;
  private recurringTaskService: RecurringTaskService;
  private recurringTaskScheduler: RecurringTaskScheduler | null;
  private maintenanceTaskScheduler: MaintenanceTaskScheduler | null;
  private chatService: ChatService;
  private chatRoutes: ChatRoutes;
  private favoriteRoutes: FavoriteRoutes;
  private maintenanceRoutes: MaintenanceRoutes;
  private aiRoutes: AiRoutes;
  private aiService: AiService;
  private aiAgentWorkflowScheduler: AiAgentWorkflowScheduler | null;
  private translationRoutes: TranslationRoutes;
  private lanWorkspaceRoutes: LanWorkspaceRoutes;
  private jobTaskCardBoardRoutes: JobTaskCardBoardRoutes;
  private authMiddleware: AuthMiddleware;
  private deadlineScheduler: DeadlineScheduler | null;

  constructor() {
    this.app = express();
    // 从 local_server/.env 文件获取端口，如果没有则使用默认值 8008
    this.port = parseInt(process.env.BACKEND_PORT || "8008", 10);
    this.db = new DatabaseConnection();
    this.userService = new UserService(this.db.getClient());
    this.roleService = new RoleService(this.db.getClient());
    this.systemRoutes = new SystemRoutes();
    this.authRoutes = new AuthRoutes(this.userService);

    // Get authMiddleware from authRoutes
    this.authMiddleware = this.authRoutes.getAuthMiddleware();
    this.roleRoutes = new RoleRoutes(this.roleService, this.authMiddleware);
    this.userRoutes = new UserRoutes(this.userService, this.authMiddleware);
    this.licenseRoutes = new LicenseRoutes(
      new LicenseService(this.db.getClient()),
      this.authMiddleware,
    );

    this.userSettingService = new UserSettingService(this.db.getClient());

    // 先初始化 MoldService，因为 JobTaskService 需要依赖它
    this.moldService = new MoldService(
      this.db.getClient(),
      this.userSettingService,
    );

    // 初始化 JobTaskService，传入 moldService 用于改模任务自动创建版本
    this.jobTaskService = new JobTaskService(
      this.db.getClient(),
      this.userSettingService,
      this.moldService,
    );
    this.jobTaskRoutes = new JobTaskRoutes(
      this.jobTaskService,
      this.authMiddleware,
    );

    this.deadlineScheduler = new DeadlineScheduler(
      this.jobTaskService,
      this.userSettingService,
    );
    this.taskTemplateRoutes = new TaskTemplateRoutes(
      new TaskTemplateService(this.db.getClient()),
      this.authMiddleware,
    );
    this.moldRoutes = new MoldRoutes(this.moldService, this.authMiddleware);
    this.steelRoutes = new SteelRoutes(
      new SteelService(this.db.getClient()),
      this.authMiddleware,
    );
    this.plasticRoutes = new PlasticRoutes(
      new PlasticService(this.db.getClient()),
      this.authMiddleware,
    );
    this.supplierRoutes = new SupplierRoutes(
      new SupplierService(this.db.getClient()),
      this.authMiddleware,
    );
    this.userSettingRoutes = new UserSettingRoutes(
      this.userSettingService,
      this.authMiddleware,
    );
    this.positionRoutes = new PositionRoutes(
      this.db.getClient(),
      this.authMiddleware,
    );
    this.positionTypeRoutes = new PositionTypeRoutes(this.authMiddleware);
    this.productRoutes = new ProductRoutes(
      new ProductService(this.db.getClient(), this.userSettingService),
      this.authMiddleware,
    );
    this.projectRoutes = new ProjectRoutes(
      new ProjectService(this.db.getClient()),
      this.authMiddleware,
    );
    this.moldDevelopmentRoutes = new MoldDevelopmentRoutes(
      new MoldDevelopmentService(this.db.getClient()),
      this.authMiddleware,
    );
    this.moldModificationRoutes = new MoldModificationRoutes(
      new MoldModificationService(this.db.getClient()),
      this.authMiddleware,
    );
    this.customerRoutes = new CustomerRoutes(
      new CustomerService(this.db.getClient()),
      this.authMiddleware,
    );
    this.quotationRoutes = new QuotationRoutes(
      new QuotationService(this.db.getClient()),
      this.authMiddleware,
    );
    this.quotationTemplateRoutes = new QuotationTemplateRoutes(
      new QuotationTemplateService(this.db.getClient()),
      this.authMiddleware,
    );
    this.productStyleRoutes = new ProductStyleRoutes(
      new ProductStyleService(this.db.getClient()),
      this.authMiddleware,
    );

    // 循环任务相关
    this.recurringTaskService = new RecurringTaskService(this.db.getClient());
    this.recurringTaskRoutes = new RecurringTaskRoutes(
      this.recurringTaskService,
      this.authMiddleware,
    );
    this.recurringTaskScheduler = new RecurringTaskScheduler(
      this.recurringTaskService,
    );
    this.chatService = new ChatService(this.db.getClient());
    this.chatRoutes = new ChatRoutes(this.chatService, this.authMiddleware);
    this.favoriteRoutes = new FavoriteRoutes(
      new FavoriteService(this.db.getClient()),
      this.authMiddleware,
    );
    this.jobTaskCardBoardRoutes = new JobTaskCardBoardRoutes(
      new JobTaskCardBoardService(this.db.getClient()),
      this.authMiddleware,
    );
    this.maintenanceTaskScheduler = new MaintenanceTaskScheduler();
    this.maintenanceRoutes = new MaintenanceRoutes(
      this.maintenanceTaskScheduler,
      this.authMiddleware,
    );
    this.aiService = new AiService(this.db.getClient());
    this.jobTaskService.setAiWorkflowEventEmitter(
      async (userId, eventType, payload) => {
        await this.aiService.triggerAgentWorkflowEvent(
          userId,
          eventType,
          payload,
        );
      },
    );
    this.deadlineScheduler.setAiWorkflowEventEmitter(
      async (userId, eventType, payload) => {
        await this.aiService.triggerAgentWorkflowEvent(
          userId,
          eventType,
          payload,
        );
      },
    );
    this.aiRoutes = new AiRoutes(this.aiService, this.authMiddleware);
    this.aiAgentWorkflowScheduler = new AiAgentWorkflowScheduler(
      this.aiService,
    );
    this.translationRoutes = new TranslationRoutes(
      new TranslationService(this.db.getClient()),
      this.authMiddleware,
    );
    this.lanWorkspaceRoutes = new LanWorkspaceRoutes(
      new LanWorkspaceService(this.db.getClient()),
      this.authMiddleware,
    );

    const cleanupIntervalMs = this.parseEnvMs(
      process.env.MAINTENANCE_CHAT_FILE_CLEANUP_INTERVAL_MS,
      6 * 60 * 60 * 1000,
    );
    const cleanupMinAgeMs = this.parseEnvMs(
      process.env.MAINTENANCE_CHAT_FILE_CLEANUP_MIN_AGE_MS,
      24 * 60 * 60 * 1000,
    );
    this.maintenanceTaskScheduler.registerTask(
      new ChatFileOrphanCleanupTask({
        prisma: this.db.getClient(),
        intervalMs: cleanupIntervalMs,
        minFileAgeMs: cleanupMinAgeMs,
      }),
    );

    this.setupMiddleware();
    this.setupRoutes();
  }

  // 设置中间件
  private setupMiddleware() {
    // CORS 支持
    this.app.use(
      cors({
        origin: [
          "http://localhost:5173",
          "http://127.0.0.1:5173",
          "http://localhost:8008",
          "http://127.0.0.1:8008",
        ],
        credentials: true,
        exposedHeaders: ["X-New-Token"], // 允许前端读取 Token 刷新响应头
      }),
    );

    // JSON 解析
    this.app.use(express.json({ limit: "10mb" }));
    this.app.use(express.urlencoded({ extended: true, limit: "10mb" }));

    // 请求日志
    this.app.use((req, _, next) => {
      logger.debug(`${req.method} ${req.path}`);
      next();
    });
  }

  // 设置路由
  private setupRoutes() {
    // API 版本信息
    this.app.get("/api", (_, res) => {
      res.json({
        message: "Mold ERP API Server",
        version: "1.0.0",
        endpoints: {
          auth: "/api/v1/login",
          users: "/api/users",
          roles: "/api/roles",
          system: "/api/system",
          health: "/health",
        },
      });
    });

    // 认证相关路由
    this.app.use(this.authRoutes.getRouter());

    // 用户相关路由
    this.app.use(this.userRoutes.getRouter());

    // 角色相关路由
    this.app.use(this.roleRoutes.getRouter());

    // 许可与模块授权相关路由
    this.app.use(this.licenseRoutes.getRouter());

    // 系统相关路由
    this.app.use(this.systemRoutes.getRouter());

    // 本地/局域网工作台身份与成员准入路由
    this.app.use(this.lanWorkspaceRoutes.getRouter());

    // 任务相关路由
    this.app.use(this.jobTaskRoutes.getRouter());

    // 任务模板相关路由
    this.app.use(this.taskTemplateRoutes.getRouter());

    // 模具相关路由
    this.app.use(this.moldRoutes.getRouter());

    // 钢材相关路由
    this.app.use(this.steelRoutes.getRouter());

    // 塑料相关路由
    this.app.use(this.plasticRoutes.getRouter());

    // 供应商相关路由
    this.app.use(this.supplierRoutes.getRouter());

    // 用户设置相关路由
    this.app.use(this.userSettingRoutes.getRouter());

    // 职务与职务类型相关路由
    this.app.use(this.positionRoutes.getRouter());
    this.app.use(this.positionTypeRoutes.getRouter());

    // 产品相关路由
    this.app.use(this.productRoutes.getRouter());

    // 项目相关路由
    this.app.use(this.projectRoutes.getRouter());

    // 模具开发相关路由
    this.app.use(this.moldDevelopmentRoutes.getRouter());

    // 模具改模相关路由
    this.app.use(this.moldModificationRoutes.getRouter());

    // 客户相关路由
    this.app.use(this.customerRoutes.getRouter());

    // 报价单相关路由
    this.app.use(this.quotationRoutes.getRouter());
    this.app.use(this.quotationTemplateRoutes.getRouter());

    // 产品款式相关路由
    this.app.use(this.productStyleRoutes.getRouter());

    // 循环任务相关路由
    this.app.use(this.recurringTaskRoutes.getRouter());

    // 聊天相关路由
    this.app.use(this.chatRoutes.getRouter());

    // 收藏相关路由
    this.app.use(this.favoriteRoutes.getRouter());

    // 工作任务卡片看板相关路由
    this.app.use(this.jobTaskCardBoardRoutes.getRouter());

    // 维护任务相关路由
    this.app.use(this.maintenanceRoutes.getRouter());

    // AI 助手相关路由
    this.app.use(this.aiRoutes.getRouter());

    // 翻译 Agent 相关路由
    this.app.use(this.translationRoutes.getRouter());

    // 404 处理
    this.app.use("*", (req, res) => {
      res.status(404).json({
        error: "接口不存在",
        path: req.originalUrl,
        method: req.method,
      });
    });

    // 错误处理中间件
    this.app.use((err: any, _: express.Request, res: express.Response) => {
      logger.error("服务器错误", err);
      res.status(500).json({
        error: "服务器内部错误",
        message:
          process.env.NODE_ENV === "development" ? err.message : "请稍后重试",
      });
    });
  }

  // 启动服务器
  async start() {
    try {
      // 记录环境信息用于调试
      logger.info(`[Server] NODE_ENV: ${process.env.NODE_ENV}`);
      logger.info(
        `[Server] RESOURCES_PATH: ${process.env.RESOURCES_PATH || "(未设置)"}`,
      );

      await this.applyDatabaseMigrations();

      await this.assertCoreSchemaReady();

      // 初始化数据库
      logger.info("🔄 正在初始化数据库...");
      await this.db.initialize();
      logger.info("✅ 数据库初始化完成");

      logger.info("🔄 正在检查拼音搜索索引...");
      await ensureSearchIndexReady(this.db.getClient());
      logger.info("✅ 拼音搜索索引已就绪");

      // 启动 HTTP 服务器
      const server = this.app.listen(this.port, () => {
        logger.info("🚀 Node.js 后端服务 (TS) 启动成功!");
        logger.info(`📡 本地访问地址: http://localhost:${this.port}`);
        logger.info(`📡 局域网访问地址: http://<您的主机IP>:${this.port}`);
      });

      // 添加服务器错误处理
      server.on("error", (err: any) => {
        if (err.code === "EADDRINUSE") {
          logger.error(
            `❌ 端口 ${this.port} 已被占用，请检查是否有其他服务在使用此端口`,
          );
          logger.error("💡 解决方案:");
          logger.error("   1. 等待几秒后重试");
          logger.error("   2. 手动终止占用端口的进程");
          logger.error("   3. 修改配置文件中的端口号");
        } else {
          logger.error("❌ 服务器启动失败", err);
        }
        process.exit(1);
      });

      // 启动 WebSocket 服务
      this.setupWebSockets(server);
      this.maintenanceTaskScheduler?.start();
      logger.info("✅ 维护任务调度器已启动");
      this.aiAgentWorkflowScheduler?.start();
      logger.info("✅ AI Agent 工作流调度器已启动");

      // 优雅关闭处理
      this.setupGracefulShutdown(server);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (message.includes("数据库结构未升级完成")) {
        logger.error(
          "💡 请重启应用重试迁移；若仍失败，请备份数据库后联系技术支持",
        );
      }
      logger.error("❌ 服务器启动失败", error as Error);
      process.exit(1);
    }
  }

  // 启动 WebSocket 服务：委托模块注册 Upgrade 路由
  private setupWebSockets(server: any) {
    const { jobTask, chat } = registerWebSockets(server, {
      systemPath: apiPaths.system.systemStatusWs,
      jobTaskPath: apiPaths.JobTask.jobTaskWs,
      chatPath: apiPaths.chat.chatWs,
    });

    if (jobTask && this.deadlineScheduler) {
      this.deadlineScheduler.setWebSocketHelper({
        sendDeadlineReminder: jobTask.sendDeadlineReminder,
        getConnectedUserIds: jobTask.getConnectedUserIds,
      });
      this.deadlineScheduler.start();
    }

    // 启动循环任务调度器
    if (this.recurringTaskScheduler && jobTask) {
      this.recurringTaskScheduler.setWebSocketHelper({
        sendRecurringTaskReminder: jobTask.sendRecurringTaskReminder,
        getConnectedUserIds: jobTask.getConnectedUserIds,
      });
      this.recurringTaskScheduler.start();
      logger.info("✅ 循环任务调度器已启动");
    }

    if (chat) {
      this.chatService.setWsHelper({
        sendToChatUser: chat.sendToChatUser,
        getConnectedUserIds: chat.getConnectedUserIds,
      });
      logger.info("✅ 聊天 WebSocket 服务已接入 ChatService");
    }
  }

  // 设置优雅关闭
  private setupGracefulShutdown(server: any) {
    const shutdown = async (signal: string) => {
      logger.info(`\n📡 收到 ${signal} 信号，正在关闭服务器...`);

      try {
        // 关闭HTTP服务器
        server.close(() => {
          logger.info("✅ HTTP服务器已关闭");
        });

        this.deadlineScheduler?.stop();
        this.recurringTaskScheduler?.stop();
        this.aiAgentWorkflowScheduler?.stop();
        this.maintenanceTaskScheduler?.stop();
        await this.db.close();
        logger.info("✅ 数据库连接已关闭");
        logger.info("✅ 服务器已安全关闭");
        process.exit(0);
      } catch (error) {
        logger.error("❌ 关闭服务器时发生错误", error as Error);
        process.exit(1);
      }
    };

    process.on("SIGINT", () => shutdown("SIGINT"));
    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("uncaughtException", (error: any) => {
      logger.error("❌ 未捕获的异常", error);
      shutdown("uncaughtException");
    });
    process.on("unhandledRejection", (reason: any) => {
      logger.error("❌ 未处理的 Promise 拒绝", reason);
      shutdown("unhandledRejection");
    });
  }

  private parseEnvMs(value: string | undefined, fallback: number): number {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      return fallback;
    }
    return parsed;
  }

  private normalizeSqliteDatabaseUrl(rawDatabaseUrl: string): string {
    const trimmed = rawDatabaseUrl.trim();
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

    const normalizedRelativePath = filePath.replace(/^\.\//, "");
    const isAbsolutePath =
      path.isAbsolute(filePath) || /^[A-Za-z]:[\\/]/.test(filePath);
    const resolvedPath = isAbsolutePath
      ? filePath
      : normalizedRelativePath.startsWith("local_server/prisma/")
        ? path.resolve(process.cwd(), normalizedRelativePath)
        : path.resolve(
            process.cwd(),
            "local_server",
            "prisma",
            normalizedRelativePath,
          );

    return `file:${resolvedPath.replace(/\\/g, "/")}${suffix}`;
  }

  private getDatabaseUrlForMigrations(): string {
    if (process.env.DATABASE_URL?.trim()) {
      const databaseUrl = this.normalizeSqliteDatabaseUrl(
        process.env.DATABASE_URL,
      );
      process.env.DATABASE_URL = databaseUrl;
      return databaseUrl;
    }

    const dbPath = path
      .join(process.cwd(), "local_server", "prisma", "qiuge_helper.db")
      .replace(/\\/g, "/");
    const databaseUrl = `file:${dbPath}`;
    process.env.DATABASE_URL = databaseUrl;
    return databaseUrl;
  }

  private async applyDatabaseMigrations(): Promise<void> {
    logger.info("🔄 正在检查并应用数据库迁移...");
    const databaseUrl = this.getDatabaseUrlForMigrations();

    try {
      const migrationModule = await import("./lib/migrationService");
      const migrationResult =
        await migrationModule.applyMigrations(databaseUrl);
      logger.info("[Server] 迁移服务加载成功");
      if (migrationResult.success) {
        if (migrationResult.applied.length > 0) {
          logger.info(`✅ 成功应用 ${migrationResult.applied.length} 个迁移`);
          migrationResult.applied.forEach((migrationName) =>
            logger.info(`   - ${migrationName}`),
          );
        } else {
          logger.info("✅ 数据库已是最新版本，无需迁移");
        }
        return;
      }

      logger.error("❌ 数据库迁移失败");
      migrationResult.failed.forEach((migrationName) =>
        logger.error(`   - ${migrationName}`),
      );
      throw new Error("数据库迁移失败，已阻止服务器启动");
    } catch (migrationError: any) {
      logger.error(`❌ 数据库迁移异常: ${migrationError.message}`);
      throw migrationError;
    }
  }

  private async assertCoreSchemaReady(): Promise<void> {
    const requiredTables = [
      "permission_definition",
      "module_definition",
      "invitation_activation",
      "role_permission",
      "system_module_state",
      "user_permission",
      "workspace_membership_cache",
      "lan_workspace_identity",
      "lan_workspace_member",
      "lan_workspace_member_device",
      "lan_workspace_join_request",
      "lan_workspace_audit_log",
    ];
    const rows = await this.db.getClient().$queryRawUnsafe<{ name: string }[]>(
      `
      SELECT name
      FROM sqlite_master
      WHERE type = 'table'
        AND name IN ('permission_definition', 'module_definition', 'invitation_activation', 'role_permission', 'system_module_state', 'user_permission', 'workspace_membership_cache', 'lan_workspace_identity', 'lan_workspace_member', 'lan_workspace_member_device', 'lan_workspace_join_request', 'lan_workspace_audit_log')
      `,
    );
    const existing = new Set(rows.map((row) => row.name));
    const missing = requiredTables.filter(
      (tableName) => !existing.has(tableName),
    );
    if (missing.length > 0) {
      throw new Error(
        `数据库结构未升级完成，缺少表: ${missing.join(", ")}。请重启应用后重试`,
      );
    }

    const userColumns = await this.db
      .getClient()
      .$queryRawUnsafe<{ name: string }[]>(`PRAGMA table_info("users")`);
    const existingUserColumns = new Set(userColumns.map((row) => row.name));
    const missingUserColumns = [
      "account_id",
      "workspace_id",
      "membership_id",
      "identity_source",
    ].filter((columnName) => !existingUserColumns.has(columnName));
    if (missingUserColumns.length > 0) {
      throw new Error(
        `数据库结构未升级完成，users 缺少字段: ${missingUserColumns.join(", ")}。请重启应用后重试`,
      );
    }

    const membershipColumns = await this.db
      .getClient()
      .$queryRawUnsafe<
        { name: string }[]
      >(`PRAGMA table_info("workspace_membership_cache")`);
    const existingMembershipColumns = new Set(
      membershipColumns.map((row) => row.name),
    );
    const missingMembershipColumns = [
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
      "synced_at",
      "created_at",
      "updated_at",
    ].filter((columnName) => !existingMembershipColumns.has(columnName));
    if (missingMembershipColumns.length > 0) {
      throw new Error(
        `数据库结构未升级完成，workspace_membership_cache 缺少字段: ${missingMembershipColumns.join(", ")}。请重启应用后重试`,
      );
    }
  }
}

// 启动服务器
const server = new Server();
server.start();
