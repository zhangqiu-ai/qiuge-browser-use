// stores/globalStore.js
import { create } from "zustand";
import { persist } from "zustand/middleware";
import rendererConfig from "../../../config";
import { isElectron } from "../../common/utils";
import type { AppUpdateState } from "../../types";

const initialUpdateState: AppUpdateState = {
  status: "idle",
  currentVersion: "",
  manual: false,
};

interface GlobalStore {
  downloadProgress: number;
  appLatestYml: string;
  updateState: AppUpdateState;
  isUpdatePromptOpen: boolean;
  dismissedUpdateVersion: string;
  // 环境相关状态
  runtimeEnv: {
    isElectron: boolean;
    isWeb: boolean;
  };
  // Actions
  setDownloadProgress: (value: number) => void;
  setAppLatestYml: (value: string) => void;
  setUpdateState: (value: AppUpdateState) => void;
  openUpdatePrompt: () => void;
  closeUpdatePrompt: () => void;
  dismissCurrentUpdatePrompt: () => void;
  initRuntimeEnv: () => void;
}

export const useGlobalStore = create<GlobalStore>()(
  persist(
    (set) => ({
      downloadProgress: -1,
      appLatestYml: "",
      updateState: initialUpdateState,
      isUpdatePromptOpen: false,
      dismissedUpdateVersion: "",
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

      setUpdateState: (value: AppUpdateState) => {
        set((state) => {
          const nextVersion =
            value.downloadedVersion || value.latestVersion || "";
          const shouldOpenPrompt =
            value.status === "downloaded" &&
            !!nextVersion &&
            state.dismissedUpdateVersion !== nextVersion;

          return {
            updateState: value,
            appLatestYml: value.latestVersion || state.appLatestYml,
            isUpdatePromptOpen: shouldOpenPrompt
              ? true
              : state.isUpdatePromptOpen,
          };
        });
      },

      openUpdatePrompt: () => {
        set({ isUpdatePromptOpen: true });
      },

      closeUpdatePrompt: () => {
        set({ isUpdatePromptOpen: false });
      },

      dismissCurrentUpdatePrompt: () => {
        set((state) => ({
          isUpdatePromptOpen: false,
          dismissedUpdateVersion:
            state.updateState.downloadedVersion ||
            state.updateState.latestVersion ||
            state.dismissedUpdateVersion,
        }));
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
