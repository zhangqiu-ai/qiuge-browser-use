import { backendBaseUrl } from "./backendApiUrl";

export function getEnvironment() {
  try {
    // 从全局变量中读取 API 基础 URL
    let API_BASE_URL = "";
    // 自动适配环境
    if (process.env.NODE_ENV === "development") {
      API_BASE_URL = backendBaseUrl.DEV_API_BASE_URL;
    } else {
      API_BASE_URL = backendBaseUrl.PROD_API_BASE_URL;
    }

    return API_BASE_URL;
  } catch (error) {
    console.error("获取环境变量失败:", error);
    return null;
  }
}
