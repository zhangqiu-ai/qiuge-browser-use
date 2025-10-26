// 主服务器文件 - 模块化架构

import express from "express";
import cors from "cors";
import { DatabaseConnection } from "./database/connection";
import { UserService } from "./services/userService";
import { UserRoutes } from "./routes/userRoutes";
import { RoleService } from "./services/roleService";
import { RoleRoutes } from "./routes/roleRoutes";

class Server {
  private app: express.Application;
  private port: number;
  private db: DatabaseConnection;
  private userService: UserService;
  private userRoutes: UserRoutes;
  private roleService: RoleService;
  private roleRoutes: RoleRoutes;

  constructor(port: number = 3000) {
    this.app = express();
    this.port = port;
    this.db = new DatabaseConnection();
    this.userService = new UserService(this.db.getClient());
    this.userRoutes = new UserRoutes(this.userService);
    this.roleService = new RoleService(this.db.getClient());
    this.roleRoutes = new RoleRoutes(this.roleService);

    this.setupMiddleware();
    this.setupRoutes();
  }

  // 设置中间件
  private setupMiddleware() {
    // CORS 支持
    this.app.use(
      cors({
        origin: ["http://localhost:5173", "http://localhost:3000"],
        credentials: true,
      }),
    );

    // JSON 解析
    this.app.use(express.json({ limit: "10mb" }));
    this.app.use(express.urlencoded({ extended: true, limit: "10mb" }));

    // 请求日志
    this.app.use((req, _, next) => {
      console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
      next();
    });
  }

  // 设置路由
  private setupRoutes() {
    // 健康检查
    this.app.get("/health", (_, res) => {
      res.json({
        status: "ok",
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
      });
    });

    // API 版本信息
    this.app.get("/api", (_, res) => {
      res.json({
        message: "Mold ERP API Server",
        version: "1.0.0",
        endpoints: {
          users: "/api/users",
          roles: "/api/roles",
          health: "/health",
        },
      });
    });

    // 用户相关路由
    this.app.use("/api/users", this.userRoutes.getRouter());

    // 角色相关路由
    this.app.use("/api/roles", this.roleRoutes.getRouter());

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
      console.error("服务器错误:", err);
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
      // 初始化数据库
      console.log("🔄 正在初始化数据库...");
      await this.db.initialize();
      console.log("✅ 数据库初始化完成");

      // 启动 HTTP 服务器
      this.app.listen(this.port, () => {
        console.log("🚀 Node.js 后端服务 (TS) 启动成功!");
        console.log(`📡 本地访问地址: http://localhost:${this.port}`);
        console.log(`📡 局域网访问地址: http://<您的主机IP>:${this.port}`);
        console.log(`💡 API 文档地址: http://localhost:${this.port}/api`);
        console.log(`💡 健康检查地址: http://localhost:${this.port}/health`);
        console.log(
          `💡 用户 API 地址: http://localhost:${this.port}/api/users`,
        );
      });

      // 优雅关闭处理
      this.setupGracefulShutdown();
    } catch (error) {
      console.error("❌ 服务器启动失败:", error);
      process.exit(1);
    }
  }

  // 设置优雅关闭
  private setupGracefulShutdown() {
    const shutdown = async (signal: string) => {
      console.log(`\n📡 收到 ${signal} 信号，正在关闭服务器...`);

      try {
        await this.db.close();
        console.log("✅ 数据库连接已关闭");
        console.log("✅ 服务器已安全关闭");
        process.exit(0);
      } catch (error) {
        console.error("❌ 关闭服务器时发生错误:", error);
        process.exit(1);
      }
    };

    process.on("SIGINT", () => shutdown("SIGINT"));
    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("uncaughtException", (error: any) => {
      console.error("❌ 未捕获的异常:", error);
      shutdown("uncaughtException");
    });
    process.on("unhandledRejection", (reason: any) => {
      console.error("❌ 未处理的 Promise 拒绝:", reason);
      shutdown("unhandledRejection");
    });
  }
}

// 启动服务器
const server = new Server();
server.start();
