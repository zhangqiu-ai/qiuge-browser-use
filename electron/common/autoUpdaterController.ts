import { autoUpdater } from "electron-updater";
import { ipcMain, dialog, BrowserWindow } from "electron";
import log from "./logger";
import config from "../../config";

const { appKeys } = config.ipcKeys;
let mainWindow: BrowserWindow | null = null;

export const setupAutoUpdater = (window: BrowserWindow) => {
  mainWindow = window;

  log.info("AutoUpdater initialized");
  // 记录应用版本和运行环境
  log.info(`App version: ${process.env.npm_package_version}`);
  log.info(`Running in ${process.env.NODE_ENV || "production"} mode`);

  // 监听来自渲染进程的更新检查请求
  ipcMain.on(appKeys.checkingForUpdate, () => {
    log.info("Received update check request from renderer");
    autoUpdater.checkForUpdates().catch((err) => {
      log.error("Error checking for updates:", err);
      mainWindow?.webContents.send("error", err);
    });
  });

  autoUpdater.on("checking-for-update", () => {
    log.info("Checking for updates...");
    mainWindow?.webContents.send(appKeys.checkingForUpdate);
  });

  autoUpdater.on("update-available", (info) => {
    log.info("Update available:", info);
    mainWindow?.webContents.send(appKeys.updateAvailable, info);
  });

  autoUpdater.on("update-not-available", (info) => {
    log.info("Update not available:", info);
    mainWindow?.webContents.send(appKeys.updateNotAvailable, info);
  });

  autoUpdater.on("error", (err) => {
    log.error("Error in auto-updater:", err);
    mainWindow?.webContents.send(appKeys.updateError, err);
  });

  autoUpdater.on("download-progress", (progressObj) => {
    log.info(`Download progress: ${progressObj.percent}%`);
    log.info(`Download speed: ${progressObj.bytesPerSecond} B/s`);
    log.info(
      `Downloaded ${progressObj.transferred}/${progressObj.total} bytes`,
    );
    mainWindow?.webContents.send(appKeys.downloadProgress, progressObj);
  });

  autoUpdater.on("update-downloaded", async (info) => {
    log.info("Update downloaded:", info);
    mainWindow?.webContents.send(appKeys.updateDownloaded, info);

    try {
      const result = await dialog.showMessageBox(mainWindow as BrowserWindow, {
        type: "question",
        buttons: ["Install and Restart", "Later"],
        defaultId: 0,
        cancelId: 1,
        title: "Update Available",
        message:
          "A new version has been downloaded. Would you like to install it now?",
        detail: "Your application will be restarted to install the update.",
      });

      if (result.response === 0) {
        autoUpdater.quitAndInstall();
      } else {
        log.info("User chose to install the update later.");
      }
    } catch (error) {
      log.error("Error during the update confirmation dialog:", error);
    }
  });
};
