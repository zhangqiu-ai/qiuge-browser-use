// 系统 API 路由模块

import { Router, Request, Response } from "express";
import config from "../../../config/index";
const apiPaths = config.apiPaths;

export class SystemRoutes {
  private router: Router;

  constructor() {
    this.router = Router();
    this.setupRoutes();
  }

  private setupRoutes() {
    // 健康检查 - 无需认证
    this.router.get(
      apiPaths.system.getSystemHealth,
      this.healthCheck.bind(this),
    );

    // 系统状态 - 需要认证
    this.router.get(
      apiPaths.system.getSystemStatus,
      this.getSystemStatus.bind(this),
    );
  }

  // 健康检查端点 - 无需认证
  private async healthCheck(_req: Request, res: Response) {
    try {
      res.json({
        status: "healthy",
        message: "Backend service is running",
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
      });
    } catch (error) {
      console.error("健康检查错误:", error);
      res.status(500).json({
        status: "unhealthy",
        message: "Backend service error",
        error: process.env.NODE_ENV === "development" ? error : undefined,
      });
    }
  }

  // 获取系统状态 - 需要认证
  private async getSystemStatus(_req: Request, res: Response) {
    try {
      // TODO: 添加用户认证中间件
      // const currentUser = req.user; // 从认证中间件获取当前用户

      res.json({
        status: "ok",
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        version: process.version,
        platform: process.platform,
        // user: currentUser ? {
        //   id: currentUser.id,
        //   username: currentUser.username,
        //   email: currentUser.email,
        // } : null,
      });
    } catch (error) {
      console.error("获取系统状态错误:", error);
      res.status(500).json({
        error: "获取系统状态失败",
        message:
          process.env.NODE_ENV === "development"
            ? (error as Error).message
            : "请稍后重试",
      });
    }
  }

  // 获取路由器实例
  getRouter(): Router {
    return this.router;
  }
}
