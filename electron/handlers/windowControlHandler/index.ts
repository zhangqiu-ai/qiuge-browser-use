import { BrowserWindow } from "electron";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import { existsSync } from "node:fs";

const VITE_DEV_SERVER_URL = process.env["VITE_DEV_SERVER_URL"];

let feedbackWindow: BrowserWindow | null = null;

const getModuleDir = () => path.dirname(fileURLToPath(import.meta.url));

const getPreloadPath = () => {
  const moduleDir = getModuleDir();
  const candidates = [
    path.join(moduleDir, "index.mjs"),
    path.join(moduleDir, "..", "..", "index.mjs"),
    path.join(process.env.APP_ROOT || "", "dist-electron", "index.mjs"),
  ].filter(Boolean);
  return candidates.find((candidate) => existsSync(candidate)) || candidates[0];
};

const getRendererIndexPath = () => {
  const moduleDir = getModuleDir();
  const candidates = [
    path.join(process.env.APP_ROOT || "", "dist", "index.html"),
    path.join(moduleDir, "..", "dist", "index.html"),
    path.join(moduleDir, "..", "..", "dist", "index.html"),
  ].filter(Boolean);
  return candidates.find((candidate) => existsSync(candidate)) || candidates[0];
};

const loadFeedbackWindowContent = async (targetWindow: BrowserWindow) => {
  if (VITE_DEV_SERVER_URL) {
    await targetWindow.loadURL(`${VITE_DEV_SERVER_URL}/#/feedback`);
    return;
  }

  await targetWindow.loadURL(
    `${pathToFileURL(getRendererIndexPath()).toString()}#/feedback`,
  );
};

export const windowControlHandler = {
  // 最小化窗口
  minimize: async () => {
    const win = BrowserWindow.getFocusedWindow();
    if (win) {
      win.minimize();
      return true;
    }
    return false;
  },

  // 最大化或恢复窗口
  maximize: async () => {
    const win = BrowserWindow.getFocusedWindow();
    if (win) {
      if (win.isMaximized()) {
        win.restore();
        return false;
      } else {
        win.maximize();
        return true;
      }
    }
    return false;
  },

  // 关闭窗口
  close: async () => {
    const win = BrowserWindow.getFocusedWindow();
    if (win) {
      win.close();
      return true;
    }
    return false;
  },

  // 检查窗口是否最大化
  isMaximized: async () => {
    const win = BrowserWindow.getFocusedWindow();
    if (win) {
      return win.isMaximized();
    }
    return false;
  },

  openFeedbackWindow: async () => {
    if (feedbackWindow && !feedbackWindow.isDestroyed()) {
      if (feedbackWindow.isMinimized()) {
        feedbackWindow.restore();
      }
      feedbackWindow.show();
      feedbackWindow.focus();
      return true;
    }

    feedbackWindow = new BrowserWindow({
      width: 760,
      height: 760,
      minWidth: 620,
      minHeight: 620,
      show: false,
      title: "建议反馈",
      autoHideMenuBar: true,
      backgroundColor: "#ffffff",
      webPreferences: {
        preload: getPreloadPath(),
        nodeIntegration: false,
        contextIsolation: true,
        webSecurity: true,
        backgroundThrottling: false,
      },
    });

    feedbackWindow.once("ready-to-show", () => {
      feedbackWindow?.show();
      feedbackWindow?.focus();
    });

    feedbackWindow.on("closed", () => {
      feedbackWindow = null;
    });

    await loadFeedbackWindowContent(feedbackWindow);
    return true;
  },
};
