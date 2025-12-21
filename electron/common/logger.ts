import log from "electron-log";
import path from "path";
import fs from "fs";
import { getAppVersion } from "./utils";

// 配置日志
const setupLogger = () => {
  // 确保日志目录存在
  const logDir = path.join(process.env.APP_ROOT || "", "logs");

  try {
    if (!fs.existsSync(logDir)) {
      fs.mkdirSync(logDir, { recursive: true });
    }
  } catch (error) {
    console.error("创建日志目录失败:", error);
  }

  // 设置日志级别
  log.transports.file.level =
    process.env.NODE_ENV === "development" ? "debug" : "info";

  // 设置日志文件的最大大小（字节）- 这里设置为 5MB
  log.transports.file.maxSize = 5 * 1024 * 1024;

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
