import config from "../../../config";
import type { AppUpdateState } from "../../types";
const { appKeys } = config.ipcKeys;

export interface StorageRootConfigSnapshot {
  configuredRoot: string;
  effectiveRoot: string;
  isUsingDefault: boolean;
  layout: {
    root: string;
    jobTasks: string;
    molds: string;
    products: string;
    quotationFiles: string;
    chatFiles: string;
    chatRelayBlobs: string;
    chatReceived: string;
  };
}

export interface ServerProfile {
  id: string;
  name: string;
  mode: "local" | "remote";
  iconKey?: string;
  host: string;
  port: string;
  enabled: boolean;
  isBuiltIn: boolean;
  lastHealthStatus: "unknown" | "healthy" | "unreachable";
  lastActivatedAt?: string;
  workspaceInstanceId?: string;
  workspaceFingerprint?: string;
  trustedAt?: string;
  lastVerifiedAt?: string;
}

export interface DevToolsState {
  available: boolean;
  isOpen: boolean;
}

interface TestServerProfileOptions {
  timeoutMs?: number;
}

export const appIpc = {
  // 获取 App 版本
  getAppVersion: async () => {
    return await window.ipcRenderer.invoke(appKeys.getAppVersion);
  },

  // 获取自动启动
  getAutoLaunch: async () => {
    return await window.ipcRenderer.invoke(appKeys.getAutoLaunch);
  },

  // 设置自动启动
  setAutoLaunch: async (autoLaunch: boolean) => {
    return await window.ipcRenderer.invoke(appKeys.setAutoLaunch, autoLaunch);
  },

  // 获取 DEBUG 模式
  getDebugMode: async () => {
    return await window.ipcRenderer.invoke(appKeys.getDebugMode);
  },

  // 设置 DEBUG 模式
  setDebugMode: async (debugMode: boolean) => {
    return await window.ipcRenderer.invoke(appKeys.setDebugMode, debugMode);
  },

  // 重启应用
  restartApp: async () => {
    return await window.ipcRenderer.invoke(appKeys.restartApp);
  },

  // 最小化窗口
  minimizeWindow: async () => {
    return await window.ipcRenderer.invoke(appKeys.windowMinimize);
  },

  // 最大化窗口
  maximizeWindow: async () => {
    return await window.ipcRenderer.invoke(appKeys.windowMaximize);
  },

  // 关闭窗口
  closeWindow: async () => {
    return await window.ipcRenderer.invoke(appKeys.windowClose);
  },

  // 检查窗口是否最大化
  isMaximized: async () => {
    return await window.ipcRenderer.invoke(appKeys.windowIsMaximized);
  },

  getDevToolsState: async (): Promise<DevToolsState> => {
    return await window.ipcRenderer.invoke(appKeys.getDevToolsState);
  },

  setDevToolsOpen: async (isOpen: boolean): Promise<DevToolsState> => {
    return await window.ipcRenderer.invoke(appKeys.setDevToolsOpen, isOpen);
  },

  checkForUpdates: async (options?: {
    manual?: boolean;
  }): Promise<AppUpdateState> => {
    return await window.ipcRenderer.invoke(appKeys.checkForUpdates, options);
  },

  getUpdateState: async (): Promise<AppUpdateState> => {
    return await window.ipcRenderer.invoke(appKeys.getUpdateState);
  },

  installDownloadedUpdate: async (): Promise<{ success: boolean }> => {
    return await window.ipcRenderer.invoke(appKeys.installDownloadedUpdate);
  },

  openFeedbackWindow: async (): Promise<boolean> => {
    return await window.ipcRenderer.invoke(appKeys.openFeedbackWindow);
  },

  onUpdateStateChanged: (listener: (state: AppUpdateState) => void) => {
    const handler = (_event: unknown, state: AppUpdateState) => listener(state);
    window.ipcRenderer.on(appKeys.updateStateChanged, handler);
    return () => window.ipcRenderer.off(appKeys.updateStateChanged, handler);
  },

  // 更新最小化 on esc
  updateMinimizeOnEsc: async (minimizeOnEsc: boolean) => {
    return await window.ipcRenderer.invoke(
      appKeys.updateMinimizeOnEsc,
      minimizeOnEsc,
    );
  },

  // 获取最小化 on esc
  getMinimizeOnEsc: async () => {
    return await window.ipcRenderer.invoke(appKeys.getMinimizeOnEsc);
  },

  // 获取主窗口快捷键
  getMainWindowShortcut: async () => {
    return await window.ipcRenderer.invoke(appKeys.getMainWindowShortcut);
  },

  // 更新主窗口快捷键
  updateMainWindowShortcut: async (shortcut: string) => {
    return await window.ipcRenderer.invoke(
      appKeys.updateMainWindowShortcut,
      shortcut,
    );
  },

  // 打开软件
  openSoftware: async (software: string) => {
    return await window.ipcRenderer.invoke(appKeys.openSoftware, software);
  },

  // 关闭软件
  closeSoftware: async (software: string) => {
    return await window.ipcRenderer.invoke(appKeys.closeSoftware, software);
  },

  // 查找软件路径
  findSoftwarePath: async (softwareName: string) => {
    return await window.ipcRenderer.invoke(
      appKeys.findSoftwarePath,
      softwareName,
    );
  },

  // 获取软件运行状态
  getSoftwareRunStatus: async (softwareName: string) => {
    return await window.ipcRenderer.invoke(
      appKeys.softwareRunStatus,
      softwareName,
    );
  },

  getStorageRootConfig: async (): Promise<StorageRootConfigSnapshot> => {
    return await window.ipcRenderer.invoke(appKeys.getStorageRootConfig);
  },

  applyStorageRoot: async (rootDir: string) => {
    return await window.ipcRenderer.invoke(appKeys.applyStorageRoot, rootDir);
  },

  getServerProfiles: async (): Promise<{
    profiles: ServerProfile[];
    activeServerProfileId: string;
  }> => {
    return await window.ipcRenderer.invoke(appKeys.getServerProfiles);
  },

  getActiveServerProfile: async (): Promise<ServerProfile> => {
    return await window.ipcRenderer.invoke(appKeys.getActiveServerProfile);
  },

  saveServerProfile: async (profile: Partial<ServerProfile>) => {
    return await window.ipcRenderer.invoke(appKeys.saveServerProfile, profile);
  },

  deleteServerProfile: async (profileId: string) => {
    return await window.ipcRenderer.invoke(
      appKeys.deleteServerProfile,
      profileId,
    );
  },

  activateServerProfile: async (profileId: string): Promise<ServerProfile> => {
    return await window.ipcRenderer.invoke(
      appKeys.activateServerProfile,
      profileId,
    );
  },

  testServerProfile: async (
    profile: Partial<ServerProfile>,
    options?: TestServerProfileOptions,
  ) => {
    return await window.ipcRenderer.invoke(
      appKeys.testServerProfile,
      profile,
      options,
    );
  },

  syncChatUnreadState: async (payload: {
    totalUnreadCount: number;
    mutedUnreadCount: number;
  }) => {
    return await window.ipcRenderer.invoke(
      appKeys.syncChatUnreadState,
      payload,
    );
  },
};
