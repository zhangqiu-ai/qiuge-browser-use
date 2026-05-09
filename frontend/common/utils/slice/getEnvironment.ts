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
      const activeUrl = useBackendServerStore.getState().getBackendUrl();
      if (activeUrl) return activeUrl;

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
      const activeProfile = useBackendServerStore.getState().getActiveProfile();
      if (activeProfile?.host) return activeProfile.host;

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
    const activeProfile = useBackendServerStore.getState().getActiveProfile();
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    let url = `${protocol}//${activeProfile.host || "localhost"}:${activeProfile.port || "8008"}${wsPath}`;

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
