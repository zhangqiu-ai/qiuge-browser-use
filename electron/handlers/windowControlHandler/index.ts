import { BrowserWindow } from "electron";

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
};
