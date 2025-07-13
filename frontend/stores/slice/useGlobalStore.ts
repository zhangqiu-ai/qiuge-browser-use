// stores/globalStore.js
import { create } from "zustand";
import { persist } from "zustand/middleware";
import rendererConfig from "../../../config";
import { isElectron } from "../../common/utils";

interface GlobalStore {
  downloadProgress: number;
  appLatestYml: string;
  // 环境相关状态
  runtimeEnv: {
    isElectron: boolean;
    isWeb: boolean;
  };
  // Actions
  setDownloadProgress: (value: number) => void;
  setAppLatestYml: (value: string) => void;
  initRuntimeEnv: () => void;
}

export const useGlobalStore = create<GlobalStore>()(
  persist(
    (set) => ({
      downloadProgress: -1,
      appLatestYml: "",
      // 初始化环境状态为null，等待初始化
      runtimeEnv: {
        isElectron: false,
        isWeb: true,
      },

      setDownloadProgress: (value: number) => {
        set({ downloadProgress: value });
      },

      setAppLatestYml: (value: string) => {
        set({ appLatestYml: value });
      },

      // 初始化运行环境
      initRuntimeEnv: () => {
        const isElectronEnv = isElectron();
        set({
          runtimeEnv: {
            isElectron: isElectronEnv,
            isWeb: !isElectronEnv,
          },
        });
      },
    }),
    {
      name: rendererConfig.localStorageKeys.globalStorage,
      // 只持久化部分状态
      partialize: (state) => ({
        downloadProgress: state.downloadProgress,
        appLatestYml: state.appLatestYml,
      }),
    },
  ),
);
