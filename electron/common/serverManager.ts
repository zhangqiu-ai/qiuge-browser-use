import { ChildProcess, fork } from "child_process";
import path from "path";
import fs from "fs";
import log from "./logger";
import { app } from "electron";
import { appStore, initializeStore } from "../stores";
import config from "../../config";
import { initializeStorageRoot } from "./storageConfig";

/**
 * 服务器管理器
 * 负责启动、停止和管理 Node.js 后端服务器
 */
class ServerManager {
  private serverProcess: ChildProcess | null = null;
  private isStarting = false;
  private isRunning = false;
  private isReady = false;
  private hasNonRetryableStartupFailure = false;
  private nonRetryableFailureReason = "";
  private maxRetries = 3;
  private retryCount = 0;
  private retryDelay = 2000; // 2秒

  private markNonRetryableFailure(message: string): void {
    this.hasNonRetryableStartupFailure = true;
    this.nonRetryableFailureReason = message;
  }

  private assertExistingDatabaseSafe(dbPath: string): void {
    const sidecarPaths = [
      `${dbPath}-wal`,
      `${dbPath}-shm`,
      `${dbPath}-journal`,
    ];

    let header = "";
    try {
      const fileBuffer = Buffer.alloc(16);
      const fd = fs.openSync(dbPath, "r");
      fs.readSync(fd, fileBuffer, 0, 16, 0);
      fs.closeSync(fd);
      header = fileBuffer.toString("utf8", 0, 15);
    } catch (error) {
      const message = `读取现有数据库失败，已停止自动初始化以避免覆盖用户数据: ${dbPath}. ${(error as Error).message}`;
      this.markNonRetryableFailure(message);
      throw new Error(message);
    }

    if (header.startsWith("SQLite format 3")) {
      return;
    }

    const existingSidecars = sidecarPaths.filter((filePath) =>
      fs.existsSync(filePath),
    );

    const message =
      existingSidecars.length > 0
        ? `检测到现有数据库主文件异常，但存在事务日志文件，已停止自动初始化以避免覆盖用户数据: ${dbPath}`
        : `检测到现有数据库文件异常，已停止自动初始化以避免覆盖用户数据: ${dbPath}`;

    this.markNonRetryableFailure(message);
    throw new Error(message);
  }

  private ensureDatabaseWritable(dbPath: string): void {
    const dbDir = path.dirname(dbPath);

    fs.mkdirSync(dbDir, { recursive: true });

    try {
      fs.chmodSync(dbDir, 0o755);
    } catch (error) {
      log.warn(`修复数据库目录权限失败: ${dbDir}, ${(error as Error).message}`);
    }

    if (!fs.existsSync(dbPath)) {
      fs.closeSync(fs.openSync(dbPath, "a"));
    }

    try {
      fs.chmodSync(dbPath, 0o644);
    } catch (error) {
      log.warn(
        `修复数据库文件权限失败: ${dbPath}, ${(error as Error).message}`,
      );
    }

    fs.accessSync(dbPath, fs.constants.R_OK | fs.constants.W_OK);
  }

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
    this.hasNonRetryableStartupFailure = false;
    this.nonRetryableFailureReason = "";
    log.info("=".repeat(60));
    log.info("开始启动 Node.js 后端服务器");

    try {
      await initializeStore();

      const storageSnapshot = await initializeStorageRoot();
      log.info(`文件存储根目录: ${storageSnapshot.effectiveRoot}`);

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
      let dbUrl = process.env.DATABASE_URL;
      const userDataPath = app.getPath("userData");
      if (app.isPackaged) {
        const dbPath = path.join(userDataPath, "qiuge_helper.db");
        // 规范化路径分隔符，确保在 Windows 上也能正确被 Prisma 识别
        // Prisma 在 Windows 上通常需要 file:C:/path/to/db
        // 这里的 dbPath 是绝对路径
        const normalizedPath = dbPath.replace(/\\/g, "/");
        // 回退到 file: 协议头，file:/// 在某些 Prisma/SQLite 版本组合下可能会导致 Error code 14
        dbUrl = `file:${normalizedPath}`;
      }

      const configuredStorageRoot = String(
        appStore?.get?.(config.appStoreKeys.sharedStorageRoot, "") || "",
      ).trim();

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
          RESOURCES_PATH: process.resourcesPath, // 传递资源路径给子进程
          APP_STORAGE_ROOT: configuredStorageRoot,
          APP_USER_DATA_PATH: userDataPath,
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

      if (this.hasNonRetryableStartupFailure) {
        log.error(
          `❌ 检测到不可重试的启动错误，停止自动重试: ${this.nonRetryableFailureReason || "未知原因"}`,
        );
        return false;
      }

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
      const dbTarget = path.join(userDataPath, "qiuge_helper.db");
      const shouldCopy = !fs.existsSync(dbTarget);

      if (shouldCopy) {
        log.info("首次运行，正在初始化数据库...");

        // 源数据库路径（在 resources 目录下）
        // 在 electron-builder 打包后，dist-electron 目录会被打包进 app.asar
        // 我们在 package.json 的 build.files 中指定了 dist-electron/prisma/qiuge_helper.db
        const dbSource = path.join(
          process.resourcesPath,
          "app.asar",
          "dist-electron",
          "prisma",
          "qiuge_helper.db",
        );

        if (fs.existsSync(dbSource)) {
          if (fs.existsSync(dbTarget)) {
            try {
              fs.chmodSync(dbTarget, 0o644);
            } catch (error) {
              log.warn(
                `覆盖数据库前修复目标文件权限失败: ${(error as Error).message}`,
              );
            }
          }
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
            "qiuge_helper.db",
          );
          if (fs.existsSync(dbSourceAlt)) {
            if (fs.existsSync(dbTarget)) {
              try {
                fs.chmodSync(dbTarget, 0o644);
              } catch (error) {
                log.warn(
                  `覆盖数据库前修复目标文件权限失败: ${(error as Error).message}`,
                );
              }
            }
            fs.copyFileSync(dbSourceAlt, dbTarget);
            log.info(`✅ 数据库已复制到(备用路径): ${dbTarget}`);
          }
        }
      } else {
        this.assertExistingDatabaseSafe(dbTarget);
        log.info(`使用现有数据库: ${dbTarget}`);
      }

      this.ensureDatabaseWritable(dbTarget);
      log.info(`✅ 数据库文件可写性检查通过: ${dbTarget}`);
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

  hasNonRetryableFailure(): boolean {
    return this.hasNonRetryableStartupFailure;
  }

  getNonRetryableFailureReason(): string {
    return this.nonRetryableFailureReason;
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
      if (msg) {
        log.error(`[Server Error] ${msg}`);
        this.detectNonRetryableStartupFailure(msg);
      }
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

      if (this.hasNonRetryableStartupFailure) {
        log.error(
          `检测到不可重试的启动错误，停止自动重启: ${this.nonRetryableFailureReason || "未知原因"}`,
        );
        return;
      }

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

  private detectNonRetryableStartupFailure(message: string): void {
    const normalizedMessage = message.toLowerCase();
    const nonRetryablePatterns = [
      "数据库结构未升级完成",
      "数据库迁移失败",
      "the table `main.permission_definition` does not exist",
      "code: 'p2021'",
    ];
    const matched = nonRetryablePatterns.some((pattern) =>
      normalizedMessage.includes(pattern.toLowerCase()),
    );
    if (!matched) {
      return;
    }
    this.hasNonRetryableStartupFailure = true;
    this.nonRetryableFailureReason = message;
  }
}

// 导出单例
const serverManager = new ServerManager();
export default serverManager;
