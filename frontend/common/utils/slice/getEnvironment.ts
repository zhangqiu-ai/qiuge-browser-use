import { backendBaseUrl } from "./backendApiUrl";
import { useBackendServerStore } from "../../../stores";

interface EnvironmentConfig {
  ip: string;
  apiBaseUrl: string;
}

export const getEnvironment = {
  /**
   * 获取当前环境的API基础URL
   */
  getUrl() {
    try {
      // 优先使用自定义的后端URL
      const customUrl = useBackendServerStore.getState().getBackendUrl();
      if (customUrl) {
        return customUrl;
      }

      // 否则使用默认配置
      let API_BASE_URL = "";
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
  },

  /**
   * 获取当前环境的IP地址
   */
  getIp() {
    try {
      // 优先使用自定义的后端IP
      const customIp = useBackendServerStore.getState().customBackendIp;
      if (customIp) {
        return customIp;
      }

      // 否则使用默认配置
      let ip = "";
      if (process.env.NODE_ENV === "development") {
        ip = backendBaseUrl.DEV_IP;
      } else {
        ip = backendBaseUrl.PROD_IP;
      }

      return ip;
    } catch (error) {
      console.error("获取ip失败:", error);
      return null;
    }
  },

  /**
   * 获取完整的环境配置
   */
  getConfig(): EnvironmentConfig {
    const ip = this.getIp() || "localhost";
    const apiBaseUrl = this.getUrl() || "http://localhost:8000";

    return {
      ip,
      apiBaseUrl,
    };
  },

  /**
   * 检查是否为本地开发环境
   */
  isLocalDevelopment(): boolean {
    return this.getIp() === backendBaseUrl.LOCAL_IP;
  },

  /**
   * 获取WebSocket URL，自动替换IP占位符，替换端口
   */
  getWebSocketUrl(
    wsPath: string,
    params?: Record<string, string | number>,
  ): string {
    const customBackendPort =
      useBackendServerStore.getState().customBackendPort || "8008";
    let url = `ws://${this.getIp() || "localhost"}:${customBackendPort}${wsPath}`;

    if (params) {
      const searchParams = new URLSearchParams();
      Object.entries(params).forEach(([key, value]) => {
        searchParams.append(key, String(value));
      });
      url += `?${searchParams.toString()}`;
    }

    return url;
  },

  /**
   * 动态设置本地开发模式（仅用于调试）
   */
  switchToLocal() {
    if (process.env.NODE_ENV === "development") {
      console.warn("切换到本地开发模式，仅限调试使用");
      // 这里可以添加动态切换逻辑，比如存储到localStorage
      localStorage.setItem("force-local-mode", "true");
    }
  },

  /**
   * 恢复默认环境配置
   */
  resetToDefault() {
    localStorage.removeItem("force-local-mode");
    console.log("已恢复默认环境配置");
  },
};
