import { app, BrowserWindow } from "electron";
import { autoUpdater } from "electron-updater";
import type { ProgressInfo, UpdateInfo } from "builder-util-runtime";
import type { UpdateDownloadedEvent } from "electron-updater";

import config from "../../config";
import log from "./logger";
import serverManager from "./serverManager";
import { getAppVersion } from "./utils";

const { appKeys } = config.ipcKeys;

export type AppUpdateStatus =
  | "idle"
  | "checking"
  | "downloading"
  | "downloaded"
  | "not-available"
  | "error";

export interface AppUpdateState {
  status: AppUpdateStatus;
  currentVersion: string;
  latestVersion?: string;
  downloadedVersion?: string;
  lastCheckedAt?: string;
  errorMessage?: string;
  manual?: boolean;
}

interface CheckForUpdatesOptions {
  manual?: boolean;
  trigger?: "startup" | "interval" | "manual";
}

const STARTUP_CHECK_DELAY_MS = 5_000;
const PERIODIC_CHECK_INTERVAL_MS = 4 * 60 * 60 * 1_000;

let mainWindow: BrowserWindow | null = null;
let listenersRegistered = false;
let startupTimer: ReturnType<typeof setTimeout> | null = null;
let periodicTimer: ReturnType<typeof setInterval> | null = null;
let checkInFlight: Promise<AppUpdateState> | null = null;

let updateState: AppUpdateState = {
  status: "idle",
  currentVersion: getAppVersion(),
  manual: false,
};

const nowIso = () => new Date().toISOString();

const normalizeError = (error: unknown) => {
  if (error instanceof Error) {
    return error.message || error.name;
  }

  if (typeof error === "string") {
    return error;
  }

  try {
    return JSON.stringify(error);
  } catch {
    return "Unknown update error";
  }
};

const broadcast = (channel: string, ...args: unknown[]) => {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return;
  }

  mainWindow.webContents.send(channel, ...args);
};

const setUpdateState = (patch: Partial<AppUpdateState>) => {
  updateState = {
    ...updateState,
    ...patch,
    currentVersion: getAppVersion(),
  };

  broadcast(appKeys.updateStateChanged, getUpdateState());
  return updateState;
};

export const getUpdateState = (): AppUpdateState => ({ ...updateState });

export const checkForUpdates = async (
  options: CheckForUpdatesOptions = {},
): Promise<AppUpdateState> => {
  const manual = !!options.manual;
  const trigger = options.trigger || (manual ? "manual" : "interval");

  if (updateState.status === "downloaded") {
    return setUpdateState({ manual });
  }

  if (checkInFlight) {
    log.info(
      `Update check skipped because another check is running: ${trigger}`,
    );
    return getUpdateState();
  }

  setUpdateState({
    status: "checking",
    errorMessage: undefined,
    lastCheckedAt: nowIso(),
    manual,
  });

  checkInFlight = autoUpdater
    .checkForUpdates()
    .then((result) => {
      if (!result?.isUpdateAvailable && updateState.status === "checking") {
        setUpdateState({
          status: "not-available",
          latestVersion: result?.updateInfo?.version,
          errorMessage: undefined,
          lastCheckedAt: nowIso(),
          manual,
        });
      }

      return getUpdateState();
    })
    .catch((error) => {
      log.error(`Error checking for updates (${trigger}):`, error);
      setUpdateState({
        status: "error",
        errorMessage: normalizeError(error),
        lastCheckedAt: nowIso(),
        manual,
      });
      return getUpdateState();
    })
    .finally(() => {
      checkInFlight = null;
    });

  return checkInFlight;
};

export const installDownloadedUpdate = async () => {
  if (updateState.status !== "downloaded") {
    throw new Error("No downloaded update is ready to install.");
  }

  log.info("Installing downloaded update by renderer request");

  if (app.isPackaged && serverManager.isServerRunning()) {
    log.info("Stopping bundled server before update installation");
    await serverManager.stop();
  }

  (app as typeof app & { isQuitting?: boolean }).isQuitting = true;
  autoUpdater.quitAndInstall();
  return { success: true };
};

const handleCheckingForUpdate = () => {
  log.info("Checking for updates...");
  setUpdateState({
    status: "checking",
    errorMessage: undefined,
    lastCheckedAt: nowIso(),
  });
  broadcast(appKeys.checkingForUpdate);
};

const handleUpdateAvailable = (info: UpdateInfo) => {
  log.info("Update available:", JSON.stringify(info, null, 2));
  setUpdateState({
    status: "downloading",
    latestVersion: info.version,
    errorMessage: undefined,
    lastCheckedAt: nowIso(),
  });
  broadcast(appKeys.updateAvailable, info);
};

const handleUpdateNotAvailable = (info: UpdateInfo) => {
  log.info("Update not available:", JSON.stringify(info, null, 2));

  if (updateState.status !== "downloaded") {
    setUpdateState({
      status: "not-available",
      latestVersion: info.version,
      errorMessage: undefined,
      lastCheckedAt: nowIso(),
    });
  }

  broadcast(appKeys.updateNotAvailable, info);
};

const handleUpdateError = (error: Error) => {
  log.error("Error in auto-updater:", error);
  log.error(
    "Error details:",
    JSON.stringify(error, Object.getOwnPropertyNames(error), 2),
  );
  setUpdateState({
    status: "error",
    errorMessage: normalizeError(error),
    lastCheckedAt: nowIso(),
  });
  broadcast(appKeys.updateError, normalizeError(error));
};

const handleDownloadProgress = (progress: ProgressInfo) => {
  log.info(`Download progress: ${progress.percent}%`);
  broadcast(appKeys.downloadProgress, progress);
};

const handleUpdateDownloaded = (info: UpdateDownloadedEvent) => {
  log.info("Update downloaded:", info);
  setUpdateState({
    status: "downloaded",
    latestVersion: info.version,
    downloadedVersion: info.version,
    errorMessage: undefined,
    lastCheckedAt: nowIso(),
  });
  broadcast(appKeys.updateDownloaded, info);
};

const registerAutoUpdaterListeners = () => {
  if (listenersRegistered) {
    return;
  }

  listenersRegistered = true;
  autoUpdater.on("checking-for-update", handleCheckingForUpdate);
  autoUpdater.on("update-available", handleUpdateAvailable);
  autoUpdater.on("update-not-available", handleUpdateNotAvailable);
  autoUpdater.on("error", handleUpdateError);
  autoUpdater.on("download-progress", handleDownloadProgress);
  autoUpdater.on("update-downloaded", handleUpdateDownloaded);
};

const startUpdateSchedule = () => {
  if (!app.isPackaged) {
    return;
  }

  if (startupTimer) {
    clearTimeout(startupTimer);
  }

  if (periodicTimer) {
    clearInterval(periodicTimer);
  }

  startupTimer = setTimeout(() => {
    void checkForUpdates({ manual: false, trigger: "startup" });
  }, STARTUP_CHECK_DELAY_MS);

  periodicTimer = setInterval(() => {
    void checkForUpdates({ manual: false, trigger: "interval" });
  }, PERIODIC_CHECK_INTERVAL_MS);
};

export const setupAutoUpdater = (window: BrowserWindow) => {
  mainWindow = window;
  updateState.currentVersion = getAppVersion();

  autoUpdater.logger = log;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = false;

  log.info("AutoUpdater initialized");
  log.info(`App version: ${updateState.currentVersion}`);
  log.info(`Running in ${process.env.NODE_ENV || "production"} mode`);

  registerAutoUpdaterListeners();
  startUpdateSchedule();
  broadcast(appKeys.updateStateChanged, getUpdateState());
};

app.once("before-quit", () => {
  if (startupTimer) {
    clearTimeout(startupTimer);
    startupTimer = null;
  }

  if (periodicTimer) {
    clearInterval(periodicTimer);
    periodicTimer = null;
  }
});
