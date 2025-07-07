import { Tray, Menu, BrowserWindow } from "electron";
import path from "path";

// 定义扩展的App类型
interface ElectronApp {
  isQuitting: boolean;
  quit: () => void;
  getAppPath: () => string;
  restart: () => void;
}

let tray: Tray | null = null;

export const createTray = (app: ElectronApp, mainWindow: BrowserWindow) => {
  if (tray) {
    tray.destroy();
  }

  const trayIcon = path.join(app.getAppPath(), "src", "icon.png");
  tray = new Tray(trayIcon);

  const updateContextMenu = () => {
    const contextMenu = Menu.buildFromTemplate([
      {
        label: "重启",
        click: () => {
          app.isQuitting = true;
          app.restart();
        },
      },
      {
        label: "退出",
        click: () => {
          app.isQuitting = true;
          app.quit();
        },
      },
    ]);
    if (tray) {
      tray.setContextMenu(contextMenu);
    }
  };

  updateContextMenu();

  tray.setToolTip("Electron Desktop App");

  tray.on("click", () => {
    if (
      mainWindow &&
      typeof mainWindow.hide === "function" &&
      typeof mainWindow.show === "function"
    ) {
      if (mainWindow.isVisible()) {
        mainWindow.hide();
      } else {
        mainWindow.show();
        mainWindow.focus();
      }
    } else {
      console.error(
        "mainWindow is not defined or is not a valid BrowserWindow instance",
      );
    }
  });
};
