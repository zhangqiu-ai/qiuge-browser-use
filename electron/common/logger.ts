import log from "electron-log";
import path from "path";

// 配置日志
const setupLogger = () => {
  // 设置日志级别
  log.transports.file.level = "info";
  // 设置日志文件的最大大小（字节）- 这里设置为 1MB
  log.transports.file.maxSize = 1024 * 1024;
  // 设置日志文件路径
  log.transports.file.resolvePathFn = () =>
    path.join(process.env.APP_ROOT || "", "logs/main.log");
  // 设置日志格式
  log.transports.file.format = "[{y}-{m}-{d} {h}:{i}:{s}] [{level}] {text}";

  // 在开发模式下同时输出到控制台
  if (process.env.NODE_ENV === "development") {
    log.transports.console.level = "debug";
    log.transports.console.format = "[{level}] {text}";
  }

  // 记录初始化信息
  log.info("Logger initialized");
  log.info(`App version: ${process.env.npm_package_version}`);
  log.info(`Running in ${process.env.NODE_ENV || "production"} mode`);
};

// 初始化日志配置
setupLogger();

// 导出配置好的日志实例
export default log;
