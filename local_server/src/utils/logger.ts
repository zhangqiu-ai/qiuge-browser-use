import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";

// 兼容 ES module 和 CommonJS
// 开发模式（tsx）：ES module，使用 import.meta.url
// 生产模式（编译后）：CommonJS，使用原生 __dirname
let moduleDir: string;

try {
  // 尝试 ES module 方式
  // 使用 new Function 绕过 TypeScript 在 CommonJS 模式下的 import.meta 检查
  const importMetaUrl = new Function("return import.meta.url")();
  moduleDir = path.dirname(fileURLToPath(importMetaUrl));
} catch {
  // CommonJS 模式 - TypeScript 编译后会注入全局 __dirname
  moduleDir = typeof __dirname !== "undefined" ? __dirname : process.cwd();
}

const currentDir = moduleDir;

// 日志级别
export enum LogLevel {
  DEBUG = "DEBUG",
  INFO = "INFO",
  WARN = "WARN",
  ERROR = "ERROR",
}

// 日志级别优先级
const logLevelPriority: Record<LogLevel, number> = {
  [LogLevel.DEBUG]: 0,
  [LogLevel.INFO]: 1,
  [LogLevel.WARN]: 2,
  [LogLevel.ERROR]: 3,
};

class Logger {
  private logDir: string;
  private logFile: string;
  private logLevel: LogLevel;
  private maxLogSize: number;
  private maxLogFiles: number;

  constructor() {
    this.logDir = this.resolveLogDirectory();

    this.logFile = path.join(this.logDir, "backend.log");
    this.logLevel = (process.env.LOG_LEVEL as LogLevel) || LogLevel.INFO;
    this.maxLogSize = 5 * 1024 * 1024; // 5MB
    this.maxLogFiles = 5; // 保留最近5个日志文件

    this.ensureLogDirectory();
  }

  // 解析日志目录（跨平台，优先可写目录）
  private resolveLogDirectory(): string {
    const candidates = [
      process.env.LOG_DIR,
      path.join(process.cwd(), "logs"),
      path.join(currentDir, "../../../logs"),
      path.join(process.cwd(), "local_server", "logs"),
      path.join(os.homedir(), ".qiuge-helper", "logs"),
    ].filter((candidate): candidate is string => Boolean(candidate));

    for (const candidate of candidates) {
      try {
        fs.mkdirSync(candidate, { recursive: true });
        return candidate;
      } catch {
        // 当前候选目录不可写，尝试下一个
      }
    }

    // 最后兜底到系统临时目录
    const fallback = path.join(os.tmpdir(), "qiuge-helper", "logs");
    fs.mkdirSync(fallback, { recursive: true });
    return fallback;
  }

  // 确保日志目录存在
  private ensureLogDirectory(): void {
    try {
      if (!fs.existsSync(this.logDir)) {
        fs.mkdirSync(this.logDir, { recursive: true });
      }
    } catch (error) {
      console.error("创建日志目录失败:", error);
    }
  }

  // 格式化日期时间
  private formatDateTime(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    const hours = String(now.getHours()).padStart(2, "0");
    const minutes = String(now.getMinutes()).padStart(2, "0");
    const seconds = String(now.getSeconds()).padStart(2, "0");
    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
  }

  // 格式化日志消息
  private formatMessage(level: LogLevel, message: string): string {
    const timestamp = this.formatDateTime();
    return `[${timestamp}] [${level}] ${message}\n`;
  }

  // 检查并轮转日志文件
  private rotateLogFiles(): void {
    try {
      if (!fs.existsSync(this.logFile)) {
        return;
      }

      const stats = fs.statSync(this.logFile);

      if (stats.size >= this.maxLogSize) {
        // 轮转日志文件
        const timestamp = new Date()
          .toISOString()
          .replace(/[:.]/g, "-")
          .slice(0, -5);
        const backupFile = path.join(this.logDir, `backend.${timestamp}.log`);

        fs.renameSync(this.logFile, backupFile);

        // 清理旧的日志文件
        this.cleanOldLogFiles();
      }
    } catch (error) {
      console.error("日志轮转失败:", error);
    }
  }

  // 清理旧的日志文件
  private cleanOldLogFiles(): void {
    try {
      const files = fs
        .readdirSync(this.logDir)
        .filter((file) => file.startsWith("backend.") && file.endsWith(".log"))
        .map((file) => ({
          name: file,
          path: path.join(this.logDir, file),
          time: fs.statSync(path.join(this.logDir, file)).mtime.getTime(),
        }))
        .sort((a, b) => b.time - a.time);

      // 删除超过最大数量的日志文件
      if (files.length > this.maxLogFiles) {
        files.slice(this.maxLogFiles).forEach((file) => {
          try {
            fs.unlinkSync(file.path);
          } catch (error) {
            console.error(`删除旧日志文件失败 ${file.name}:`, error);
          }
        });
      }
    } catch (error) {
      console.error("清理旧日志文件失败:", error);
    }
  }

  // 写入日志
  private writeLog(level: LogLevel, message: string): void {
    try {
      // 检查日志级别
      if (logLevelPriority[level] < logLevelPriority[this.logLevel]) {
        return;
      }

      // 检查是否需要轮转日志
      this.rotateLogFiles();

      const formattedMessage = this.formatMessage(level, message);

      // 写入日志文件
      fs.appendFileSync(this.logFile, formattedMessage, "utf8");

      // 始终输出到控制台，以便父进程 (Electron Main) 可以捕获日志并监控状态
      const consoleMethod =
        level === LogLevel.ERROR
          ? console.error
          : level === LogLevel.WARN
            ? console.warn
            : console.log;
      consoleMethod(formattedMessage.trim());
    } catch (error) {
      console.error("写入日志失败:", error);
    }
  }

  // 公共日志方法
  debug(message: string): void {
    this.writeLog(LogLevel.DEBUG, message);
  }

  info(message: string): void {
    this.writeLog(LogLevel.INFO, message);
  }

  warn(message: string): void {
    this.writeLog(LogLevel.WARN, message);
  }

  error(message: string, error?: Error): void {
    let errorMessage = message;

    if (error) {
      errorMessage += ` - ${error.message}`;

      if (error.stack) {
        errorMessage += `\n${error.stack}`;
      }
    }

    this.writeLog(LogLevel.ERROR, errorMessage);
  }
}

// 导出单例
const logger = new Logger();

export default logger;
