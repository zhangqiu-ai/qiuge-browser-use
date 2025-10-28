// 主服务器文件 - 模块化架构

import express from "express";
import { WebSocketServer } from "ws";
import cors from "cors";
import { DatabaseConnection } from "./database/connection";
import { UserService } from "./services/userService";
import { UserRoutes } from "./routes/userRoutes";
import { RoleService } from "./services/roleService";
import { RoleRoutes } from "./routes/roleRoutes";
import { SystemRoutes } from "./routes/systemRoutes";
import { AuthRoutes } from "./routes/authRoutes";
import config from "../../config";

const apiPaths = config.apiPaths;
class Server {
  private app: express.Application;
  private port: number;
  private db: DatabaseConnection;
  private userService: UserService;
  private userRoutes: UserRoutes;
  private roleService: RoleService;
  private roleRoutes: RoleRoutes;
  private systemRoutes: SystemRoutes;
  private authRoutes: AuthRoutes;

  constructor(port: number = 3005) {
    this.app = express();
    this.port = port;
    this.db = new DatabaseConnection();
    this.userService = new UserService(this.db.getClient());
    this.userRoutes = new UserRoutes(this.userService);
    this.roleService = new RoleService(this.db.getClient());
    this.roleRoutes = new RoleRoutes(this.roleService);
    this.systemRoutes = new SystemRoutes();
    this.authRoutes = new AuthRoutes(this.userService);

    this.setupMiddleware();
    this.setupRoutes();
  }

  // 设置中间件
  private setupMiddleware() {
    // CORS 支持
    this.app.use(
      cors({
        origin: ["http://localhost:5173", "http://localhost:3005"],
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

    // 系统相关路由
    this.app.use(this.systemRoutes.getRouter());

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
      const server = this.app.listen(this.port, () => {
        console.log("🚀 Node.js 后端服务 (TS) 启动成功!");
        console.log(`📡 本地访问地址: http://localhost:${this.port}`);
        console.log(`📡 局域网访问地址: http://<您的主机IP>:${this.port}`);
      });

      // 添加服务器错误处理
      server.on("error", (err: any) => {
        if (err.code === "EADDRINUSE") {
          console.error(
            `❌ 端口 ${this.port} 已被占用，请检查是否有其他服务在使用此端口`,
          );
          console.error("💡 解决方案:");
          console.error("   1. 等待几秒后重试");
          console.error("   2. 手动终止占用端口的进程");
          console.error("   3. 修改配置文件中的端口号");
        } else {
          console.error("❌ 服务器启动失败:", err);
        }
        process.exit(1);
      });

      // 启动 WebSocket 服务
      this.setupWebSockets(server);

      // 优雅关闭处理
      this.setupGracefulShutdown(server);
    } catch (error) {
      console.error("❌ 服务器启动失败:", error);
      process.exit(1);
    }
  }

  // 启动 WebSocket 服务：统一 Upgrade 路由，避免多 path 冲突
  private setupWebSockets(server: any) {
    const systemPath = apiPaths.system.systemStatusWs;
    const jobTaskPath = apiPaths.JobTask.jobTaskWs;
    const chatPath = apiPaths.chat.chatWs;

    // System WS（noServer 模式）
    const wssSystem = new WebSocketServer({ noServer: true });
    wssSystem.on("connection", (ws: any) => {
      ws.send(
        JSON.stringify({
          type: "SYSTEM_HEALTH_CHECK",
          payload: { ok: true, ts: Date.now() },
        }),
      );

      const heartbeat = setInterval(() => {
        if (ws.readyState === ws.OPEN) {
          ws.send(
            JSON.stringify({ type: "HEARTBEAT", ts: new Date().toISOString() }),
          );
        }
      }, 30000);

      ws.on("message", () => {
        // ignore
      });

      ws.on("close", () => {
        clearInterval(heartbeat);
      });
    });

    // JobTask WS（noServer 模式）
    const wssJob = new WebSocketServer({ noServer: true });

    // 用户 -> 连接集合 映射
    const userIdToClients = new Map<string, Set<any>>();

    const addClient = (userId: string, ws: any) => {
      const set = userIdToClients.get(userId) || new Set();
      set.add(ws);
      userIdToClients.set(userId, set);
    };

    const removeClient = (userId: string, ws: any) => {
      const set = userIdToClients.get(userId);
      if (!set) return;
      set.delete(ws);
      if (set.size === 0) userIdToClients.delete(userId);
    };

    const sendTo = (ws: any, message: unknown) => {
      try {
        if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(message));
      } catch (e) {
        console.error("JobTask WS send error:", e);
      }
    };

    // const sendToUser = (userId: string, message: unknown) => {
    //   const set = userIdToClients.get(userId)
    //   if (!set) return
    //   for (const client of set) sendTo(client, message)
    // }

    wssJob.on("connection", (ws: any, req: any) => {
      const url = new URL(req.url || "", `http://${req.headers.host}`);
      const userId = url.searchParams.get("user_id") || "unknown";

      addClient(userId, ws);

      sendTo(ws, {
        type: "JOB_TASK_WS_READY",
        payload: { ok: true, ts: Date.now() },
      });

      const heartbeat = setInterval(() => {
        sendTo(ws, { type: "HEARTBEAT", ts: new Date().toISOString() });
      }, 30000);

      ws.on("message", (msg: any) => {
        try {
          const data = JSON.parse(msg.toString());
          if (data?.type === "PING")
            sendTo(ws, { type: "PONG", ts: Date.now() });
        } catch {
          // ignore
        }
      });

      ws.on("close", () => {
        clearInterval(heartbeat);
        removeClient(userId, ws);
      });

      // 生产环境不发送示例通知；如需调试，可在此处按需发送
    });

    // Chat WS（noServer 模式）
    const wssChat = new WebSocketServer({ noServer: true });

    // 用户 -> 连接集合 映射（聊天专用）
    const chatUserIdToClients = new Map<string, Set<any>>();

    const addChatClient = (userId: string, ws: any) => {
      const set = chatUserIdToClients.get(userId) || new Set();
      set.add(ws);
      chatUserIdToClients.set(userId, set);
    };

    const removeChatClient = (userId: string, ws: any) => {
      const set = chatUserIdToClients.get(userId);
      if (!set) return;
      set.delete(ws);
      if (set.size === 0) chatUserIdToClients.delete(userId);
    };

    const sendToChatClient = (ws: any, message: unknown) => {
      try {
        if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(message));
      } catch (e) {
        console.error("Chat WS send error:", e);
      }
    };

    const sendToChatUser = (userId: string, message: unknown) => {
      const set = chatUserIdToClients.get(userId);
      if (!set) return;
      for (const client of set) sendToChatClient(client, message);
    };

    wssChat.on("connection", (ws: any, req: any) => {
      const url = new URL(req.url || "", `http://${req.headers.host}`);
      const userId = url.searchParams.get("user_id") || "unknown";
      const token = url.searchParams.get("token") || "";

      // 简单的 token 验证（实际项目中应该验证 JWT）
      if (!token) {
        console.log("Chat WS: No token provided, closing connection");
        ws.close(1008, "No token provided");
        return;
      }

      addChatClient(userId, ws);

      // 发送连接建立确认
      sendToChatClient(ws, {
        type: "connection_established",
        data: { userId, timestamp: Date.now() },
      });

      // 心跳处理
      const heartbeat = setInterval(() => {
        sendToChatClient(ws, { type: "pong", data: { timestamp: Date.now() } });
      }, 30000);

      ws.on("message", (msg: any) => {
        try {
          const data = JSON.parse(msg.toString());

          if (data.type === "ping") {
            // 响应心跳
            sendToChatClient(ws, {
              type: "pong",
              data: { timestamp: Date.now() },
            });
          } else if (data.type === "send_message") {
            // 处理发送消息
            const messageData = data.data;
            console.log("Chat WS: Received message:", messageData);

            // 发送消息发送成功确认
            sendToChatClient(ws, {
              type: "message_sent",
              data: { local_id: messageData.local_id, timestamp: Date.now() },
            });

            // 这里应该将消息保存到数据库，然后广播给相关用户
            // 示例：广播给接收者（如果是私聊）
            if (messageData.receiver_id) {
              sendToChatUser(messageData.receiver_id, {
                type: "new_message",
                data: {
                  ...messageData,
                  sender_id: userId,
                  timestamp: Date.now(),
                },
              });
            }
            // 如果是群聊，应该广播给群组所有成员
            // if (messageData.group_id) { ... }
          }
        } catch (e) {
          console.error("Chat WS message parse error:", e);
        }
      });

      ws.on("close", () => {
        clearInterval(heartbeat);
        removeChatClient(userId, ws);
      });
    });

    // 统一处理 Upgrade，按路径分发到不同 WS 实例
    server.on("upgrade", (req: any, socket: any, head: any) => {
      try {
        const { pathname } = new URL(
          req.url || "",
          `http://${req.headers.host}`,
        );
        if (pathname === systemPath) {
          wssSystem.handleUpgrade(req, socket, head, (ws) =>
            wssSystem.emit("connection", ws, req),
          );
          return;
        }
        if (pathname === jobTaskPath) {
          wssJob.handleUpgrade(req, socket, head, (ws) =>
            wssJob.emit("connection", ws, req),
          );
          return;
        }
        if (pathname === chatPath) {
          wssChat.handleUpgrade(req, socket, head, (ws) =>
            wssChat.emit("connection", ws, req),
          );
          return;
        }
        socket.destroy();
      } catch (e) {
        console.error("WS upgrade error:", e);
        try {
          socket.destroy();
        } catch {
          // ignore
        }
      }
    });
  }

  // 设置优雅关闭
  private setupGracefulShutdown(server: any) {
    const shutdown = async (signal: string) => {
      console.log(`\n📡 收到 ${signal} 信号，正在关闭服务器...`);

      try {
        // 关闭HTTP服务器
        server.close(() => {
          console.log("✅ HTTP服务器已关闭");
        });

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
