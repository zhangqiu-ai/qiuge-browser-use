import { create } from "zustand";
import { persist } from "zustand/middleware";
import { systemApi } from "../../api";
// import { useAuthStore } from "./useAuthStore";
// import { message } from "antd";

// 后端服务状态
interface BackendServerStore {
  isStartBackendService: boolean;
  customBackendIp: string | null;
  customBackendPort: string | null;
  initBackendServiceStatus: () => Promise<void>;
  setCustomBackendIp: (ip: string, port?: string) => void;
  clearCustomBackendIp: () => void;
  getBackendUrl: () => string;
}

// 后端服务 Store
export const useBackendServerStore = create<BackendServerStore>()(
  persist(
    (set, get) => ({
      // 后端服务状态
      isStartBackendService: false,
      // 自定义后端IP
      customBackendIp: null,
      // 自定义后端端口
      customBackendPort: null,

      // 初始化后端服务状态
      initBackendServiceStatus: async () => {
        try {
          const status = await systemApi.getPlayActionStatus();
          set({ isStartBackendService: status });
        } catch (error) {
          // await useAuthStore.getState().logout();
          console.error("Error getting backend service status:", error);
          // message.error("获取服务状态失败");
        }
      },

      // 设置自定义后端IP
      setCustomBackendIp: (ip: string, port = "8000") => {
        set({
          customBackendIp: ip,
          customBackendPort: port,
        });
      },

      // 清除自定义后端IP
      clearCustomBackendIp: () => {
        set({
          customBackendIp: null,
          customBackendPort: null,
        });
      },

      // 获取后端URL
      getBackendUrl: () => {
        const { customBackendIp, customBackendPort } = get();
        if (customBackendIp) {
          const port = customBackendPort || "8000";
          console.log("customBackendIp", customBackendIp);
          console.log("customBackendPort", customBackendPort);
          console.log("port", port);
          console.log("getBackendUrl", `http://${customBackendIp}:${port}`);
          return `http://${customBackendIp}:${port}`;
        }
        return "";
      },
    }),
    {
      name: "backend-server-storage",
      partialize: (state) => ({
        customBackendIp: state.customBackendIp,
        customBackendPort: state.customBackendPort,
      }),
    },
  ),
);
