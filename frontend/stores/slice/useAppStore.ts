import { create } from "zustand";
import { rendererIpc } from "../../ipc";

// App
interface AppStore {
  version: string;
  autoLaunch: boolean;
  debugMode: boolean;
  mainWindowShortcut: string;
  getAppVersion: () => Promise<string>;
  getAutoLaunch: () => Promise<boolean>;
  setAutoLaunch: (autoLaunch: boolean) => Promise<void>;
  getDebugMode: () => Promise<boolean>;
  setDebugMode: (debugMode: boolean) => Promise<void>;
  getMainWindowShortcut: () => Promise<string>;
  setMainWindowShortcut: (shortcut: string) => Promise<void>;
}

// App Store
export const useAppStore = create<AppStore>((set) => ({
  // App 版本
  version: "",
  // 开机启动
  autoLaunch: false,
  // 调试模式
  debugMode: false,
  // 主窗口快捷键
  mainWindowShortcut: "ALT+SPACE",

  // Get App Version
  getAppVersion: async () => {
    const version = await rendererIpc.getAppVersion();
    set({ version });
    return version;
  },

  // Get Auto Launch
  getAutoLaunch: async () => {
    const autoLaunch = await rendererIpc.getAutoLaunch();
    set({ autoLaunch });
    return autoLaunch;
  },

  // Set Auto Launch
  setAutoLaunch: async (autoLaunch: boolean) => {
    await rendererIpc.setAutoLaunch(autoLaunch);
    set({ autoLaunch });
  },

  // Get Debug Mode
  getDebugMode: async () => {
    const debugMode = await rendererIpc.getDebugMode();
    set({ debugMode });
    return debugMode;
  },

  // Set Debug Mode
  setDebugMode: async (debugMode: boolean) => {
    await rendererIpc.setDebugMode(debugMode);
    set({ debugMode });
  },

  // Get Main Window Shortcut
  getMainWindowShortcut: async () => {
    try {
      const shortcut = await rendererIpc.getMainWindowShortcut();
      set({ mainWindowShortcut: shortcut });
      return shortcut;
    } catch (error) {
      set({ mainWindowShortcut: "ALT+SPACE" });
      return "ALT+SPACE";
    }
  },

  // Set Main Window Shortcut
  setMainWindowShortcut: async (shortcut: string) => {
    try {
      await rendererIpc.updateMainWindowShortcut(shortcut);
      set({ mainWindowShortcut: shortcut });
    } catch (error) {
      // ignore
    }
  },
}));
