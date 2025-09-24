import { create } from "zustand";
import { systemApi } from "../../api";
// import { useAuthStore } from "./useAuthStore";
// import { message } from "antd";

// 后端服务状态
interface BackendServerStore {
  isStartBackendService: boolean;
  initBackendServiceStatus: () => Promise<void>;
}

// 后端服务 Store
export const useBackendServerStore = create<BackendServerStore>((set) => ({
  // 后端服务状态
  isStartBackendService: false,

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
}));
