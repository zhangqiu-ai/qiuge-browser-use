import log from "electron-log";
import { app } from "electron";
import path from "path";
import fs from "fs";
import { getAppVersion } from "./utils";

const MAX_LOG_SIZE = 5 * 1024 * 1024;
const MAX_LOG_FILES = 5;

let configuredLogDir = "";
let isConsoleForwarding = false;

const originalConsole = {
  warn: console.warn.bind(console),
  error: console.error.bind(console),
};

const getElectronLogsPath = () => {
  try {
    return app.isPackaged ? app.getPath("logs") : undefined;
  } catch {
    return undefined;
  }
};

const resolveLogDir = () => {
  const candidates = [
    process.env.QIUGE_LOG_DIR,
    process.env.LOG_DIR,
    getElectronLogsPath(),
    path.join(process.env.APP_ROOT || process.cwd(), "logs"),
  ].filter((candidate): candidate is string => Boolean(candidate));

  for (const candidate of candidates) {
    try {
      fs.mkdirSync(candidate, { recursive: true });
      return candidate;
    } catch {
      // Try the next candidate.
    }
  }

  return path.join(process.cwd(), "logs");
};

const stringifyLogPart = (part: unknown): string => {
  if (part instanceof Error) {
    return part.stack || part.message;
  }

  if (typeof part === "string") {
    return part;
  }

  try {
    return JSON.stringify(part);
  } catch {
    return String(part);
  }
};

const rotateStandaloneLog = (filePath: string) => {
  if (!fs.existsSync(filePath)) {
    return;
  }

  const stats = fs.statSync(filePath);
  if (stats.size < MAX_LOG_SIZE) {
    return;
  }

  const { dir, name, ext } = path.parse(filePath);
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, -5);
  fs.renameSync(filePath, path.join(dir, `${name}.${timestamp}${ext}`));

  const rotatedFiles = fs
    .readdirSync(dir)
    .filter((file) => file.startsWith(`${name}.`) && file.endsWith(ext))
    .map((file) => ({
      file,
      filePath: path.join(dir, file),
      time: fs.statSync(path.join(dir, file)).mtime.getTime(),
    }))
    .sort((a, b) => b.time - a.time);

  rotatedFiles.slice(MAX_LOG_FILES).forEach((file) => {
    fs.unlinkSync(file.filePath);
  });
};

export const getLogDirectory = () => configuredLogDir || resolveLogDir();

export const writeRendererLog = (line: string) => {
  const logDir = getLogDirectory();
  const rendererLogPath = path.join(logDir, "renderer.log");

  try {
    fs.mkdirSync(logDir, { recursive: true });
    rotateStandaloneLog(rendererLogPath);
    fs.appendFileSync(rendererLogPath, `${line}\n`, "utf8");
  } catch (error) {
    log.error("写入渲染进程日志失败", error as Error);
  }
};

const installConsoleForwarding = () => {
  console.warn = (...args: unknown[]) => {
    if (isConsoleForwarding) {
      originalConsole.warn(...args);
      return;
    }

    isConsoleForwarding = true;
    try {
      log.warn(`[Main Console] ${args.map(stringifyLogPart).join(" ")}`);
    } finally {
      isConsoleForwarding = false;
    }
  };

  console.error = (...args: unknown[]) => {
    if (isConsoleForwarding) {
      originalConsole.error(...args);
      return;
    }

    isConsoleForwarding = true;
    try {
      log.error(`[Main Console] ${args.map(stringifyLogPart).join(" ")}`);
    } finally {
      isConsoleForwarding = false;
    }
  };
};

// 配置日志
const setupLogger = () => {
  // 确保日志目录存在
  const logDir = resolveLogDir();
  configuredLogDir = logDir;
  process.env.QIUGE_LOG_DIR = logDir;

  try {
    if (!fs.existsSync(logDir)) {
      fs.mkdirSync(logDir, { recursive: true });
    }
  } catch (error) {
    originalConsole.error("创建日志目录失败:", error);
  }

  // 设置日志级别
  log.transports.file.level =
    process.env.NODE_ENV === "development" ? "debug" : "info";

  // 设置日志文件的最大大小（字节）- 这里设置为 5MB
  log.transports.file.maxSize = MAX_LOG_SIZE;

  // 设置日志文件路径
  log.transports.file.resolvePathFn = () => path.join(logDir, "main.log");

  // 设置日志格式
  log.transports.file.format =
    "[{y}-{m}-{d} {h}:{i}:{s}.{ms}] [{level}] {text}";

  // 在开发模式下同时输出到控制台
  if (process.env.NODE_ENV === "development") {
    log.transports.console.level = "debug";
    log.transports.console.format = "[{level}] {text}";
  } else {
    // 生产模式下减少控制台输出
    log.transports.console.level = "warn";
  }

  // 捕获未处理的异常和拒绝
  log.catchErrors({
    showDialog: false,
    onError: (error) => {
      log.error("未捕获的错误:", error);
    },
  });

  installConsoleForwarding();

  // 记录初始化信息
  log.info("=".repeat(60));
  log.info("Electron Logger 初始化完成");
  log.info(`应用版本: ${getAppVersion()}`);
  log.info(`运行模式: ${process.env.NODE_ENV || "production"}`);
  log.info(`日志文件: ${path.join(logDir, "main.log")}`);
  log.info("=".repeat(60));
};

// 初始化日志配置
setupLogger();

// 导出配置好的日志实例
export default log;
