import { globalShortcut, BrowserWindow } from "electron";
import log from "./logger";

import { appStore } from "../stores";
// 直接引用 index 文件
import config from "../../config/index";

// 验证快捷键
const validateShortcut = (shortcut: string) => {
  if (shortcut.split("+").length < 2) {
    log.error("Invalid shortcut:", shortcut);
    return false;
  }
  return true;
};

// 注册快捷键
export const registerShortcut = {
  // 注册主窗口快捷键
  registerMainWindowShortcut: async (
    mainWindow: BrowserWindow,
    shortcut: string,
  ) => {
    // 注销所有快捷键
    globalShortcut.unregisterAll();

    // 注册快捷键
    globalShortcut.register(shortcut, () => {
      if (!validateShortcut(shortcut)) {
        return;
      }

      if (mainWindow.isVisible()) {
        mainWindow.hide();
      } else {
        mainWindow.show();
      }
      console.log("Shortcut registered:", shortcut);
    });
  },
};

// 应用启动时注册快捷键
export const appStartRegisterShortcut = (mainWindow: BrowserWindow) => {
  // 注销所有快捷键
  globalShortcut.unregisterAll();

  // 获取快捷键
  const shortcut = appStore.get(
    config.appStoreKeys.mainWindowShortcut,
    "ALT+SPACE",
  );
  registerShortcut.registerMainWindowShortcut(mainWindow, shortcut);
};
