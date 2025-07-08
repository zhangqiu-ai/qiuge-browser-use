import config from "../../../config";
const { appKeys } = config.ipcKeys;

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
};
