import { ChildProcess, fork } from "child_process";
import path from "path";
import fs from "fs";
import log from "./logger";
import { app } from "electron";

/**
 * 服务器管理器
 * 负责启动、停止和管理 Node.js 后端服务器
 */
class ServerManager {
  private serverProcess: ChildProcess | null = null;
  private isStarting = false;
  private isRunning = false;
  private isReady = false;
  private maxRetries = 3;
  private retryCount = 0;
  private retryDelay = 2000; // 2秒

  /**
   * 启动服务器
   */
  async start(): Promise<boolean> {
    if (this.isStarting || this.isRunning) {
      log.warn("服务器已在运行或正在启动中");
      return true;
    }

    this.isStarting = true;
    this.isReady = false;
    log.info("=".repeat(60));
    log.info("开始启动 Node.js 后端服务器");

    try {
      // 初始化数据库
      if (app.isPackaged) {
        await this.initDatabase();
      }

      const serverPath = this.getServerPath();
      log.info(`服务器路径: ${serverPath}`);

      // 确定日志目录
      const logDir = app.isPackaged
        ? app.getPath("logs")
        : path.join(process.env.APP_ROOT || "", "logs");

      log.info(`后端日志目录: ${logDir}`);

      // 确定数据库路径（用于后端连接）
      const dbUrl = app.isPackaged
        ? `file:${path.join(app.getPath("userData"), "mold_erp.db")}`
        : process.env.DATABASE_URL;

      // 启动服务器进程
      // 使用 'pipe' 模式以捕获输出
      this.serverProcess = fork(serverPath, [], {
        stdio: ["ignore", "pipe", "pipe", "ipc"],
        env: {
          ...process.env,
          NODE_ENV: app.isPackaged ? "production" : "development",
          APP_ROOT: process.env.APP_ROOT,
          LOG_DIR: logDir,
          DATABASE_URL: dbUrl, // 覆盖数据库连接字符串
        },
      });

      // 监听服务器进程事件和输出
      this.setupProcessListeners();

      // 等待服务器启动
      await this.waitForServerReady();

      this.isRunning = true;
      this.isStarting = false;
      this.retryCount = 0;

      log.info("✅ Node.js 后端服务器启动成功");
      log.info("=".repeat(60));
      return true;
    } catch (error) {
      this.isStarting = false;
      this.isRunning = false;
      log.error("❌ 启动服务器失败", error as Error);

      // 尝试重试
      if (this.retryCount < this.maxRetries) {
        this.retryCount++;
        log.warn(
          `将在 ${this.retryDelay / 1000} 秒后进行第 ${this.retryCount} 次重试`,
        );
        await this.delay(this.retryDelay);
        return this.start();
      }

      log.error("❌ 服务器启动失败，已达到最大重试次数");
      return false;
    }
  }

  /**
   * 初始化数据库（仅生产环境）
   * 将数据库文件从 ASAR 包中复制到用户数据目录
   */
  private async initDatabase(): Promise<void> {
    try {
      const userDataPath = app.getPath("userData");
      const dbTarget = path.join(userDataPath, "mold_erp.db");

      // 如果目标数据库不存在，则复制
      if (!fs.existsSync(dbTarget)) {
        log.info("首次运行，正在初始化数据库...");

        // 源数据库路径（在 resources 目录下）
        // 注意：这里假设数据库文件被打包到了 extraResources 或者作为普通资源
        // 如果在 ASAR 中，fs.copyFile 可以直接读取 ASAR 内容
        const dbSource = path.join(
          process.resourcesPath,
          "app.asar",
          "dist-electron",
          "prisma",
          "mold_erp.db",
        );

        if (fs.existsSync(dbSource)) {
          fs.copyFileSync(dbSource, dbTarget);
          log.info(`✅ 数据库已复制到: ${dbTarget}`);
        } else {
          log.error(`❌ 找不到源数据库文件: ${dbSource}`);
          // 尝试备用路径（开发环境的路径结构）
          const dbSourceAlt = path.join(
            process.resourcesPath,
            "app.asar.unpacked",
            "dist-electron",
            "prisma",
            "mold_erp.db",
          );
          if (fs.existsSync(dbSourceAlt)) {
            fs.copyFileSync(dbSourceAlt, dbTarget);
            log.info(`✅ 数据库已复制到(备用路径): ${dbTarget}`);
          }
        }
      } else {
        log.info(`使用现有数据库: ${dbTarget}`);
      }
    } catch (error) {
      log.error("数据库初始化失败", error as Error);
      throw error;
    }
  }

  /**
   * 停止服务器
   */
  async stop(): Promise<void> {
    if (!this.serverProcess || !this.isRunning) {
      log.info("服务器未运行，无需停止");
      return;
    }

    log.info("正在停止 Node.js 后端服务器...");

    return new Promise((resolve) => {
      if (!this.serverProcess) {
        resolve();
        return;
      }

      const timeout = setTimeout(() => {
        if (this.serverProcess && !this.serverProcess.killed) {
          log.warn("服务器未能在规定时间内停止，强制终止");
          this.serverProcess.kill("SIGKILL");
        }
        resolve();
      }, 5000); // 5秒超时

      this.serverProcess.once("exit", () => {
        clearTimeout(timeout);
        this.serverProcess = null;
        this.isRunning = false;
        log.info("✅ Node.js 后端服务器已停止");
        resolve();
      });

      // 发送 SIGTERM 信号，让服务器优雅关闭
      this.serverProcess.kill("SIGTERM");
    });
  }

  /**
   * 重启服务器
   */
  async restart(): Promise<boolean> {
    log.info("正在重启服务器...");
    await this.stop();
    await this.delay(1000);
    return this.start();
  }

  /**
   * 获取服务器运行状态
   */
  isServerRunning(): boolean {
    return this.isRunning;
  }

  /**
   * 获取服务器路径
   */
  private getServerPath(): string {
    const isDev = !app.isPackaged;

    if (isDev) {
      return path.join(
        process.env.APP_ROOT || "",
        "dist-electron",
        "server.cjs",
      );
    }

    return path.join(
      process.resourcesPath,
      "app.asar",
      "dist-electron",
      "server.cjs",
    );
  }

  /**
   * 设置进程监听器
   */
  private setupProcessListeners(): void {
    if (!this.serverProcess) return;

    // 监听标准输出
    this.serverProcess.stdout?.on("data", (data) => {
      const msg = data.toString().trim();
      if (msg) {
        log.info(`[Server] ${msg}`);
        // 检查启动成功标志
        if (msg.includes("启动成功")) {
          this.isReady = true;
        }
      }
    });

    // 监听标准错误
    this.serverProcess.stderr?.on("data", (data) => {
      const msg = data.toString().trim();
      if (msg) log.error(`[Server Error] ${msg}`);
    });

    this.serverProcess.on("error", (error) => {
      log.error("服务器进程错误", error);
      this.isRunning = false;
      this.isStarting = false;
    });

    this.serverProcess.on("exit", (code, signal) => {
      log.info(`服务器进程退出 - 代码: ${code}, 信号: ${signal}`);
      this.isRunning = false;
      this.isStarting = false;

      // 如果是非正常退出，尝试重启
      if (code !== 0 && code !== null && this.retryCount < this.maxRetries) {
        log.warn("服务器异常退出，尝试重启");
        this.retryCount++;
        setTimeout(() => {
          this.start();
        }, this.retryDelay);
      }
    });
  }

  /**
   * 等待服务器就绪
   */
  private async waitForServerReady(): Promise<void> {
    const maxWaitTime = 30000; // 30秒
    const checkInterval = 500; // 500毫秒
    let waited = 0;

    log.info("等待服务器就绪...");

    while (waited < maxWaitTime) {
      // 如果进程已退出，直接抛出错误
      if (this.serverProcess && this.serverProcess.killed) {
        throw new Error("服务器进程已退出");
      }

      // 检查是否已就绪
      if (this.isReady) {
        return;
      }

      await this.delay(checkInterval);
      waited += checkInterval;
    }

    throw new Error("服务器启动超时");
  }

  /**
   * 延迟函数
   */
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

// 导出单例
const serverManager = new ServerManager();
export default serverManager;
