// 导入开源组件
import { app, BrowserWindow, dialog, net, protocol } from "electron";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import { open } from "node:fs/promises";
import WinState from "electron-win-state";
import { autoUpdater } from "electron-updater";

// 导入自定义组件
import { mainHandle } from "./handlers/mainHandle";
import { handleWarnings } from "./warningHandler";
import { localAgentRuntime } from "./ai-runtime";
import {
  createTray,
  appStartRegisterShortcut,
  setupAutoUpdater,
  serverManager,
  initializeTranslationSelection,
} from "./common";
import { initializeStore, appStore } from "./stores";
import config from "../config";
import log from "./common/logger";

// 使用类型断言扩展app对象
interface ElectronApp extends Electron.App {
  isQuitting: boolean;
  restart: () => void;
}

const electronApp: ElectronApp = app as ElectronApp;
electronApp.restart = () => {
  app.relaunch();
  app.exit();
};

protocol.registerSchemesAsPrivileged([
  {
    scheme: "local-media",
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      corsEnabled: true,
    },
  },
]);

const detectMimeTypeFromHeader = (header: Buffer): string | null => {
  if (header.length < 4) return null;
  if (header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    header.length >= 8 &&
    header[0] === 0x89 &&
    header[1] === 0x50 &&
    header[2] === 0x4e &&
    header[3] === 0x47 &&
    header[4] === 0x0d &&
    header[5] === 0x0a &&
    header[6] === 0x1a &&
    header[7] === 0x0a
  ) {
    return "image/png";
  }
  const firstFour = header.subarray(0, 4).toString("ascii");
  const firstSix = header.subarray(0, 6).toString("ascii");
  if (firstSix === "GIF87a" || firstSix === "GIF89a") return "image/gif";
  if (
    header.length >= 12 &&
    firstFour === "RIFF" &&
    header.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  if (header[0] === 0x42 && header[1] === 0x4d) return "image/bmp";
  if (firstFour === "%PDF") return "application/pdf";
  if (header.subarray(0, 3).toString("ascii") === "ID3") {
    return "audio/mpeg";
  }
  if (header[0] === 0xff && (header[1] & 0xe0) === 0xe0) {
    return "audio/mpeg";
  }
  if (
    header.length >= 12 &&
    firstFour === "RIFF" &&
    header.subarray(8, 12).toString("ascii") === "WAVE"
  ) {
    return "audio/wav";
  }
  if (firstFour === "OggS") return "audio/ogg";
  if (
    header.length >= 12 &&
    header.subarray(4, 8).toString("ascii") === "ftyp"
  ) {
    return "video/mp4";
  }
  if (
    header[0] === 0x1a &&
    header[1] === 0x45 &&
    header[2] === 0xdf &&
    header[3] === 0xa3
  ) {
    return "video/webm";
  }
  return null;
};

const sniffLocalMediaMimeType = async (
  localPath: string,
): Promise<string | null> => {
  let handle: Awaited<ReturnType<typeof open>> | null = null;
  try {
    handle = await open(localPath, "r");
    const header = Buffer.alloc(32);
    const { bytesRead } = await handle.read(header, 0, header.length, 0);
    return detectMimeTypeFromHeader(header.subarray(0, bytesRead));
  } catch {
    return null;
  } finally {
    await handle?.close().catch(() => undefined);
  }
};

// 初始化退出标志
electronApp.isQuitting = false;

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// The built directory structure
//
// ├─┬─┬ dist
// │ │ └── index.html
// │ │
// │ ├─┬ dist-electron
// │ │ ├── main.js
// │ │ └── preload.mjs
// │
process.env.APP_ROOT = path.join(__dirname, "..");

// 🚧 Use ['ENV_NAME'] avoid vite:define plugin - Vite@2.x
export const VITE_DEV_SERVER_URL = process.env["VITE_DEV_SERVER_URL"];
export const MAIN_DIST = path.join(process.env.APP_ROOT, "dist-electron");
export const RENDERER_DIST = path.join(process.env.APP_ROOT, "dist");

process.env.VITE_PUBLIC = VITE_DEV_SERVER_URL
  ? path.join(process.env.APP_ROOT, "public")
  : RENDERER_DIST;

let win: BrowserWindow | null;
let mainWindowRecoveryAttempt = 0;
let lastMainWindowRecoveryAt = 0;
let isHandlingBeforeQuit = false;

const loadMainWindowContent = async (targetWindow: BrowserWindow) => {
  if (VITE_DEV_SERVER_URL) {
    await targetWindow.loadURL(VITE_DEV_SERVER_URL);
    return;
  }

  await targetWindow.loadFile(path.join(RENDERER_DIST, "index.html"));
};

const recoverMainWindow = async (
  reason: string,
  details?: Record<string, unknown>,
) => {
  if (!win || win.isDestroyed()) {
    log.error("主窗口恢复失败：窗口不存在或已销毁");
    return;
  }

  const now = Date.now();
  if (now - lastMainWindowRecoveryAt > 60_000) {
    mainWindowRecoveryAttempt = 0;
  }

  lastMainWindowRecoveryAt = now;
  mainWindowRecoveryAttempt += 1;

  log.error(
    `检测到主窗口渲染异常，开始恢复。reason=${reason} attempt=${mainWindowRecoveryAttempt}`,
    details || {},
  );

  try {
    await loadMainWindowContent(win);
    if (!win.isVisible()) {
      win.show();
    }
    win.focus();
    log.info("主窗口渲染恢复完成");
  } catch (error) {
    log.error("主窗口恢复失败", error as Error);
  }
};

// 防止应用多开
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  // 如果无法获取锁，说明已经有一个实例在运行，退出当前实例
  app.quit();
} else {
  // 监听第二个实例的启动请求
  app.on("second-instance", () => {
    log.warn("检测到第二个实例启动，将焦点移至现有窗口");
    // 有人试图运行第二个实例，我们应该关注我们的窗口
    if (win) {
      if (win.isMinimized()) win.restore();
      if (!win.isVisible()) win.show();
      win.focus();
    }
  });

  app.on("child-process-gone", (_event, details) => {
    log.error(
      `Electron 子进程退出: type=${details.type} reason=${details.reason} exitCode=${details.exitCode}`,
    );
  });

  // 创建主窗口
  const createWindow = async () => {
    log.info("开始创建主窗口");

    // 创建窗口状态管理器
    const winState = new WinState({
      defaultWidth: 1200,
      defaultHeight: 800,
    });

    win = new BrowserWindow({
      ...winState.winOptions, // 使用窗口状态
      icon: path.join(process.env.VITE_PUBLIC, "icon.png"),
      show: false,
      backgroundColor: "#0b1220",
      autoHideMenuBar: false, // 隐藏菜单栏
      frame: false, // 移除标题栏
      webPreferences: {
        preload: path.join(__dirname, "index.mjs"),
        nodeIntegration: false,
        contextIsolation: true,
        webSecurity: true,
        backgroundThrottling: false,
      },
    });

    log.info("主窗口创建成功");

    win.once("ready-to-show", () => {
      win?.show();
    });

    // 仅在开发模式下打开调试工具
    if (VITE_DEV_SERVER_URL) {
      win?.webContents.openDevTools();
    }

    // 管理窗口状态
    winState.manage(win);

    // Test active push message to Renderer-process.
    win.webContents.on("did-finish-load", () => {
      win?.webContents.send(
        "main-process-message",
        new Date().toLocaleString(),
      );
    });

    win.webContents.on(
      "render-process-gone",
      (_event, details: Electron.RenderProcessGoneDetails) => {
        log.error(
          `主窗口 renderer 进程退出: reason=${details.reason} exitCode=${details.exitCode}`,
        );

        if (details.reason === "clean-exit") {
          return;
        }

        void recoverMainWindow("render-process-gone", {
          reason: details.reason,
          exitCode: details.exitCode,
        });
      },
    );

    win.webContents.on(
      "did-fail-load",
      (_event, errorCode, errorDescription, validatedURL) => {
        log.error(
          `主窗口加载失败: errorCode=${errorCode} url=${validatedURL} error=${errorDescription}`,
        );
      },
    );

    win.webContents.on(
      "console-message",
      (_event, level, message, line, sourceId) => {
        if (level < 3) {
          return;
        }

        log.error(
          `[Renderer Console] level=${level} ${sourceId}:${line} ${message}`,
        );
      },
    );

    win.on("unresponsive", () => {
      log.error("主窗口无响应");
    });

    win.on("responsive", () => {
      log.info("主窗口恢复响应");
    });

    // 加载前端页面
    await loadMainWindowContent(win);

    createTray(electronApp, win);

    // win.on("minimize", (event: any) => {
    //   event.preventDefault();
    //   win?.minimize();
    //   win?.hide();
    // });

    win.on("close", (event) => {
      if (!electronApp.isQuitting) {
        // 如果不是真正要退出
        event.preventDefault(); // 阻止默认行为
        win?.hide(); // 隐藏窗口到托盘
        return false;
      }

      return true; // 允许继续关闭
    });

    // 设置自动更新
    setupAutoUpdater(win);

    // 如果应用没有被打包，在开发模式下强制检查更新
    if (!app.isPackaged) {
      autoUpdater.updateConfigPath = path.join(__dirname, "dev-app-update.yml");
      autoUpdater.forceDevUpdateConfig = true;
    }

    // 更新最小化 on esc
    const minimizeOnEsc = appStore.get(
      config.appStoreKeys.minimizeOnEsc,
      false,
    );
    win?.webContents.on("before-input-event", (event, input) => {
      if (minimizeOnEsc && input.key === "Escape") {
        event.preventDefault();
        win?.minimize();
      }
    });

    // 应用启动时注册快捷键
    appStartRegisterShortcut(win);
    initializeTranslationSelection(win);
  };

  // Quit when all windows are closed, except on macOS. There, it's common
  // for applications and their menu bar to stay active until the user quits
  // explicitly with Cmd + Q.
  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
      app.quit();
      win = null;
    }
  });

  app.on("activate", () => {
    // On OS X it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow().then(() => {
        // 处理主进程事件
        mainHandle(win as BrowserWindow);
      });
    }
  });

  app.whenReady().then(async () => {
    // 处理警告
    handleWarnings();
    await initializeStore();

    protocol.handle("local-media", async (request) => {
      try {
        const parsedUrl = new URL(request.url);
        const localPath =
          parsedUrl.hostname === "file"
            ? decodeURIComponent(parsedUrl.pathname.replace(/^\/+/, ""))
            : decodeURIComponent(request.url.replace(/^local-media:\/\//, ""));
        if (!localPath) {
          return new Response("Not found", { status: 404 });
        }
        const response = await net.fetch(pathToFileURL(localPath).toString());
        const mimeType = await sniffLocalMediaMimeType(localPath);
        if (!mimeType) {
          return response;
        }
        const headers = new Headers(response.headers);
        headers.set("Content-Type", mimeType);
        return new Response(response.body, {
          status: response.status,
          statusText: response.statusText,
          headers,
        });
      } catch (error) {
        log.error("local-media 协议读取失败", error as Error);
        return new Response("Not found", { status: 404 });
      }
    });

    // 只在生产模式下启动 Node.js 服务器
    // 开发模式下通过 nodemon 独立启动服务器
    if (app.isPackaged) {
      log.info("正在启动 Node.js 后端服务器...");
      const serverStarted = await serverManager.start();

      if (!serverStarted) {
        log.error("服务器启动失败，应用将继续运行但功能可能受限");
        if (serverManager.hasNonRetryableFailure()) {
          const reason = serverManager.getNonRetryableFailureReason();
          await dialog.showMessageBox({
            type: "error",
            title: "数据库升级失败",
            message: "启动失败：检测到数据库结构未升级完成。",
            detail:
              `系统已停止自动重试，避免反复重启。\n\n` +
              `建议操作：\n` +
              `1. 关闭并重新打开应用后重试\n` +
              `2. 若仍失败，请先备份用户数据目录下的 qiuge_helper.db\n` +
              `3. 将日志和数据库备份提供给技术支持\n\n` +
              `错误详情：\n${reason || "未知原因"}`,
            buttons: ["我知道了"],
            defaultId: 0,
            noLink: true,
          });
        }
      }
    } else {
      log.info("开发模式：服务器由 nodemon 独立管理");
    }

    // 创建窗口
    createWindow().then(() => {
      // 处理主进程事件
      mainHandle(win as BrowserWindow);
    });
  });

  // 应用退出前中断本地 Agent Run 并关闭服务器（仅生产模式）
  app.on("before-quit", async (event) => {
    if (isHandlingBeforeQuit) {
      return;
    }

    event.preventDefault();
    isHandlingBeforeQuit = true;
    electronApp.isQuitting = true;

    log.info("应用退出中，正在中断本地 Agent Run...");
    try {
      await localAgentRuntime.interruptActiveRuns("Application quit");
    } catch (error) {
      log.error("中断本地 Agent Run 失败", error as Error);
    }

    if (app.isPackaged && serverManager.isServerRunning()) {
      log.info("应用退出中，正在关闭服务器...");
      await serverManager.stop();
    }

    app.quit();
  });
}
