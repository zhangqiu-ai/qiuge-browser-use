import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import AutoLaunch from "auto-launch";
import { app, BrowserWindow } from "electron";

import { appStore } from "../../stores";
import config from "../../../config";
import { registerShortcut } from "../../common";

const appLauncher = new AutoLaunch({
  name: "qiu-ge-1",
  path: process.execPath,
});

// 获取当前文件的目录路径
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 通过向上查找到达项目根目录，而不是使用硬编码相对路径
const findProjectRoot = (startDir: string): string => {
  let currentDir = startDir;
  while (!fs.existsSync(path.join(currentDir, "package.json"))) {
    const parentDir = path.dirname(currentDir);
    if (parentDir === currentDir) {
      throw new Error("无法找到项目根目录的package.json");
    }
    currentDir = parentDir;
  }
  console.log("currentDir", currentDir);
  return currentDir;
};

// 找到项目根目录
const projectRoot = findProjectRoot(__dirname);
// 读取 package.json
const packageJsonPath = path.join(projectRoot, "package.json");
const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, "utf-8"));

export const appHandler = {
  // 获取 App 版本
  getAppVersion: async () => {
    try {
      console.log("getAppVersion", packageJson.version);
      return packageJson.version;
    } catch (error) {
      console.error("Failed to get App version:", error);
      return null;
    }
  },

  // 获取自动启动
  getAutoLaunch: async () => {
    return appLauncher.isEnabled();
  },

  // 设置自动启动
  setAutoLaunch: async (autoLaunch: boolean) => {
    if (autoLaunch) {
      await appLauncher.enable();
    } else {
      await appLauncher.disable();
    }
  },

  // 获取 DEBUG 模式
  getDebugMode: async () => {
    return appStore.get(config.appStoreKeys.debugMode, false);
  },

  // 设置 DEBUG 模式
  setDebugMode: async (debugMode: boolean) => {
    appStore.set(config.appStoreKeys.debugMode, debugMode);
  },

  // 重启应用
  restartApp: async () => {
    app.relaunch();
    app.exit();
  },

  // 获取最小化 on esc
  getMinimizeOnEsc: async () => {
    return appStore.get(config.appStoreKeys.minimizeOnEsc, false);
  },

  // 更新最小化 on esc
  updateMinimizeOnEsc: async (minimizeOnEsc: boolean) => {
    appStore.set(config.appStoreKeys.minimizeOnEsc, minimizeOnEsc);
  },  

  // 获取主窗口快捷键
  getMainWindowShortcut: async () => {
    return appStore.get(config.appStoreKeys.mainWindowShortcut, "ALT+SPACE");
  },

  // 更新主窗口快捷键
  updateMainWindowShortcut: async (
    mainWindow: BrowserWindow,
    shortcut: string
  ) => {
    // 存储快捷键
    appStore.set(config.appStoreKeys.mainWindowShortcut, shortcut);

    // 注册快捷键
    registerShortcut.registerMainWindowShortcut(mainWindow, shortcut);
  },
};
