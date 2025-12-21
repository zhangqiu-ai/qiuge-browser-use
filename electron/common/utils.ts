import { app } from "electron";

/**
 * 获取应用版本的辅助函数
 * 优先使用 app.getVersion()（生产环境和开发环境都可用）
 * app.getVersion() 在应用准备好之前也可以调用
 */
export const getAppVersion = (): string => {
  try {
    return app.getVersion();
  } catch (error) {
    // 如果获取失败，尝试使用环境变量（主要用于开发环境）
    return process.env.npm_package_version || "未知";
  }
};
