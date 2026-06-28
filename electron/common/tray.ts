import { BrowserWindow, Menu, Tray, nativeImage } from "electron";
import path from "path";

interface ElectronApp {
  isQuitting: boolean;
  quit: () => void;
  getAppPath: () => string;
  restart: () => void;
}

let tray: Tray | null = null;
let trayIconImage: Electron.NativeImage | null = null;
let trayBlankImage: Electron.NativeImage | null = null;
let trackedWindow: BrowserWindow | null = null;
let unreadBlinkTimer: NodeJS.Timeout | null = null;
let unreadVisible = true;

const BLANK_ICON_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAQAAAC1+jfqAAAADElEQVR42mP8z8AARMAAAX8AAl8kY5QAAAAASUVORK5CYII=";

const stopTrayBlinking = () => {
  if (unreadBlinkTimer) {
    clearInterval(unreadBlinkTimer);
    unreadBlinkTimer = null;
  }
  unreadVisible = true;
};

const applyTrayImage = () => {
  if (!tray || !trayIconImage || !trayBlankImage) {
    return;
  }
  tray.setImage(unreadVisible ? trayIconImage : trayBlankImage);
};

export const syncChatUnreadState = (payload: {
  totalUnreadCount: number;
  mutedUnreadCount: number;
}) => {
  if (!tray) {
    return { success: false };
  }

  const totalUnreadCount = Math.max(0, payload.totalUnreadCount || 0);
  const mutedUnreadCount = Math.max(0, payload.mutedUnreadCount || 0);

  tray.setToolTip(
    totalUnreadCount > 0
      ? `QiuGe Browser Use · ${totalUnreadCount} unread messages`
      : "QiuGe Browser Use",
  );

  if (trackedWindow && process.platform === "win32") {
    trackedWindow.flashFrame(totalUnreadCount > 0);
  }

  stopTrayBlinking();

  if (mutedUnreadCount > 0) {
    unreadBlinkTimer = setInterval(() => {
      unreadVisible = !unreadVisible;
      applyTrayImage();
    }, 700);
  } else {
    unreadVisible = true;
    applyTrayImage();
  }

  return {
    success: true,
    totalUnreadCount,
    mutedUnreadCount,
  };
};

export const createTray = (app: ElectronApp, mainWindow: BrowserWindow) => {
  if (tray) {
    tray.destroy();
    stopTrayBlinking();
  }

  const trayIconPath = path.join(app.getAppPath(), "icon.png");
  trayIconImage = nativeImage.createFromPath(trayIconPath);
  trayBlankImage = nativeImage.createFromDataURL(BLANK_ICON_DATA_URL);
  tray = new Tray(trayIconImage);
  trackedWindow = mainWindow;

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
    tray?.setContextMenu(contextMenu);
  };

  updateContextMenu();
  tray.setToolTip("QiuGe Browser Use");

  tray.on("click", () => {
    if (!trackedWindow) {
      return;
    }
    if (trackedWindow.isVisible()) {
      trackedWindow.hide();
      return;
    }
    trackedWindow.show();
    trackedWindow.focus();
  });
};
