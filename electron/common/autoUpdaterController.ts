import { autoUpdater } from "electron-updater";
import { ipcMain, dialog, BrowserWindow, app } from "electron";
import log from "./logger";
import config from "../../config";
import { getAppVersion } from "./utils";

const { appKeys } = config.ipcKeys;
let mainWindow: BrowserWindow | null = null;

// 更新服务器配置（从 package.json 的 build.publish 配置读取）
const UPDATE_SERVER_URL = "http://47.116.21.233:9000/qiuge-helper";

export const setupAutoUpdater = (window: BrowserWindow) => {
  mainWindow = window;

  // 获取并记录应用版本
  const appVersion = getAppVersion();
  log.info("AutoUpdater initialized");
  log.info(`App version: ${appVersion}`);
  log.info(`Running in ${process.env.NODE_ENV || "production"} mode`);

  // 配置更新服务器 URL（仅在生产环境）
  // electron-updater 会自动从 package.json 的 build.publish 配置读取
  // 但我们可以显式设置以确保配置正确
  if (app.isPackaged) {
    // 对于 generic provider，electron-updater 会自动从 package.json 读取
    // 但我们可以通过设置 updateConfigPath 或直接配置来确保正确
    // 注意：URL 应该指向包含 latest.yml 的目录，不需要 /latest.yml 后缀
    log.info(`AutoUpdater will check updates from: ${UPDATE_SERVER_URL}`);
    log.info(
      "Note: Update server URL should be configured in package.json build.publish",
    );
  }

  // 确保 autoUpdater 使用正确的版本信息
  // electron-updater 会自动从 app.getVersion() 获取版本，但我们可以显式设置
  if (appVersion !== "未知") {
    log.info(`AutoUpdater will check for updates from version: ${appVersion}`);
  }

  // 在生产环境中，应用启动后延迟 5 秒自动检查更新
  if (app.isPackaged) {
    setTimeout(() => {
      log.info("Auto-checking for updates on startup...");
      autoUpdater.checkForUpdates().catch((err) => {
        log.error("Error auto-checking for updates:", err);
      });
    }, 5000); // 延迟 5 秒，确保应用完全启动
  }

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
    log.info("Update available:", JSON.stringify(info, null, 2));
    log.info(`New version: ${info.version}, current version: ${appVersion}`);
    mainWindow?.webContents.send(appKeys.updateAvailable, info);
  });

  autoUpdater.on("update-not-available", (info) => {
    log.info("Update not available:", JSON.stringify(info, null, 2));
    log.info(`Current version: ${appVersion} is up to date`);
    mainWindow?.webContents.send(appKeys.updateNotAvailable, info);
  });

  autoUpdater.on("error", (err) => {
    log.error("Error in auto-updater:", err);
    log.error(
      "Error details:",
      JSON.stringify(err, Object.getOwnPropertyNames(err), 2),
    );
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
