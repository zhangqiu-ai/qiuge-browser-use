import {
  BrowserWindow,
  clipboard,
  globalShortcut,
  ipcMain,
  screen,
} from "electron";
import path from "node:path";
import { fileURLToPath } from "node:url";
import config from "../../config";
import log from "./logger";

interface TranslationSelectionSettings {
  enabled: boolean;
  shortcut?: string;
}

interface SelectionPayload {
  text: string;
  source: "global-selection" | "shortcut";
  createdAt: string;
}

const DEFAULT_SETTINGS: TranslationSelectionSettings = {
  enabled: true,
  shortcut: "CommandOrControl+Shift+T",
};

let mainWindowRef: BrowserWindow | null = null;
let iconWindow: BrowserWindow | null = null;
let miniWindow: BrowserWindow | null = null;
let pendingSelection: SelectionPayload | null = null;
let settings: TranslationSelectionSettings = DEFAULT_SETTINGS;
let uiohookModule: any = null;
let mouseDownPoint: { x: number; y: number } | null = null;
let hookStarted = false;
let registeredShortcut = "";

const { translationKeys } = config.ipcKeys;

const VITE_DEV_SERVER_URL = process.env["VITE_DEV_SERVER_URL"];
const RENDERER_DIST = path.join(process.env.APP_ROOT || process.cwd(), "dist");
const ELECTRON_DIST_DIR = path.dirname(fileURLToPath(import.meta.url));
const PRELOAD_PATH = path.join(ELECTRON_DIST_DIR, "..", "index.mjs");

const loadRoute = async (targetWindow: BrowserWindow, routePath: string) => {
  if (VITE_DEV_SERVER_URL) {
    await targetWindow.loadURL(`${VITE_DEV_SERVER_URL}#${routePath}`);
    return;
  }

  await targetWindow.loadFile(path.join(RENDERER_DIST, "index.html"), {
    hash: routePath,
  });
};

const clampToDisplay = (
  x: number,
  y: number,
  width: number,
  height: number,
) => {
  const display = screen.getDisplayNearestPoint({ x, y });
  const bounds = display.workArea;
  return {
    x: Math.min(Math.max(x, bounds.x), bounds.x + bounds.width - width),
    y: Math.min(Math.max(y, bounds.y), bounds.y + bounds.height - height),
  };
};

const createIconWindow = () => {
  if (iconWindow && !iconWindow.isDestroyed()) return iconWindow;
  iconWindow = new BrowserWindow({
    width: 38,
    height: 38,
    show: false,
    frame: false,
    resizable: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    focusable: false,
    webPreferences: {
      preload: PRELOAD_PATH,
      nodeIntegration: false,
      contextIsolation: true,
    },
  });
  iconWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  void iconWindow.loadURL(
    `data:text/html;charset=utf-8,${encodeURIComponent(`
    <!doctype html>
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          html, body { margin: 0; width: 38px; height: 38px; background: transparent; overflow: hidden; }
          button {
            width: 34px;
            height: 34px;
            margin: 2px;
            border: 1px solid rgba(255,255,255,.5);
            border-radius: 999px;
            background: rgba(18, 25, 38, .92);
            color: white;
            box-shadow: 0 12px 30px rgba(0,0,0,.24);
            font: 700 15px system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
            cursor: pointer;
          }
          button:hover { background: rgba(42, 93, 255, .96); }
        </style>
      </head>
      <body>
        <button type="button" aria-label="Translate">译</button>
        <script>
          document.querySelector('button').addEventListener('click', () => {
            window.ipcRenderer?.send('translation:selectionIconClicked');
          });
        </script>
      </body>
    </html>
  `)}`,
  );
  iconWindow.on("closed", () => {
    iconWindow = null;
  });
  return iconWindow;
};

const showIconWindow = (x: number, y: number) => {
  if (!settings.enabled) return;
  const target = createIconWindow();
  const point = clampToDisplay(x + 8, y + 12, 38, 38);
  target.setBounds({ ...point, width: 38, height: 38 });
  target.showInactive();
};

const hideIconWindow = () => {
  if (iconWindow && !iconWindow.isDestroyed()) {
    iconWindow.hide();
  }
};

const createMiniWindow = async () => {
  if (miniWindow && !miniWindow.isDestroyed()) return miniWindow;
  miniWindow = new BrowserWindow({
    width: 420,
    height: 320,
    minWidth: 360,
    minHeight: 260,
    show: false,
    frame: false,
    resizable: true,
    alwaysOnTop: true,
    skipTaskbar: false,
    backgroundColor: "#111827",
    webPreferences: {
      preload: PRELOAD_PATH,
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: true,
      backgroundThrottling: false,
    },
  });
  miniWindow.on("closed", () => {
    miniWindow = null;
  });
  await loadRoute(miniWindow, config.routeKeys.translationMini.path);
  return miniWindow;
};

const openMiniWindow = async (payload: SelectionPayload) => {
  pendingSelection = payload;
  const target = await createMiniWindow();
  const cursor = screen.getCursorScreenPoint();
  const point = clampToDisplay(cursor.x + 14, cursor.y + 18, 420, 320);
  target.setBounds({ ...point, width: 420, height: 320 });
  target.show();
  target.focus();
  target.webContents.send(translationKeys.getSelectionRequest, payload);
};

const captureSelectedText = async (): Promise<string> => {
  const previous = clipboard.readText();
  const { uIOhook, UiohookKey } = uiohookModule || {};
  if (!uIOhook || !UiohookKey) return "";

  clipboard.clear();
  const modifier =
    process.platform === "darwin" ? UiohookKey.Meta : UiohookKey.Ctrl;
  uIOhook.keyTap(UiohookKey.C, [modifier]);

  await new Promise((resolve) => setTimeout(resolve, 120));
  const selected = clipboard.readText().trim();
  if (previous) {
    clipboard.writeText(previous);
  } else {
    clipboard.clear();
  }
  return selected;
};

const translateCurrentSelection = async (
  source: SelectionPayload["source"],
) => {
  try {
    hideIconWindow();
    const text = await captureSelectedText();
    if (!text) return;
    await openMiniWindow({
      text,
      source,
      createdAt: new Date().toISOString(),
    });
  } catch (error) {
    log.error("全局滑词翻译失败", error as Error);
  }
};

const setupHook = async () => {
  if (hookStarted || !settings.enabled) return;
  try {
    uiohookModule = await import("uiohook-napi");
    const { uIOhook } = uiohookModule;
    uIOhook.on("mousedown", (event: any) => {
      mouseDownPoint = { x: event.x, y: event.y };
    });
    uIOhook.on("mouseup", (event: any) => {
      if (!mouseDownPoint) return;
      const distance = Math.hypot(
        event.x - mouseDownPoint.x,
        event.y - mouseDownPoint.y,
      );
      mouseDownPoint = null;
      if (distance < 8) return;
      showIconWindow(event.x, event.y);
    });
    uIOhook.start();
    hookStarted = true;
  } catch (error) {
    log.error("全局鼠标 Hook 初始化失败，已降级为快捷键", error as Error);
  }
};

const registerShortcut = () => {
  if (registeredShortcut) {
    globalShortcut.unregister(registeredShortcut);
    registeredShortcut = "";
  }
  const shortcut = settings.shortcut || DEFAULT_SETTINGS.shortcut;
  if (!shortcut) return;
  try {
    const registered = globalShortcut.register(shortcut, () => {
      void translateCurrentSelection("shortcut");
    });
    if (registered) {
      registeredShortcut = shortcut;
    }
  } catch (error) {
    log.error("翻译快捷键注册失败", error as Error);
  }
};

export const initializeTranslationSelection = (
  mainWindow: BrowserWindow,
  initialSettings?: Partial<TranslationSelectionSettings>,
) => {
  mainWindowRef = mainWindow;
  settings = { ...DEFAULT_SETTINGS, ...initialSettings };
  registerShortcut();
  void setupHook();

  ipcMain.removeAllListeners("translation:selectionIconClicked");
  ipcMain.on("translation:selectionIconClicked", () => {
    void translateCurrentSelection("global-selection");
  });
};

export const updateTranslationSelectionSettings = (
  nextSettings: Partial<TranslationSelectionSettings>,
) => {
  settings = { ...settings, ...nextSettings };
  registerShortcut();
  if (settings.enabled) {
    void setupHook();
  } else {
    hideIconWindow();
  }
  return { success: true, settings };
};

export const getTranslationSelectionState = () => ({
  success: true,
  hookStarted,
  settings,
});

export const getPendingTranslationSelection = () => pendingSelection;

export const handleMiniWindowAction = async (action: string) => {
  if (action === "close") {
    miniWindow?.hide();
    return { success: true };
  }
  if (action === "open-full-page") {
    if (mainWindowRef && !mainWindowRef.isDestroyed()) {
      if (!mainWindowRef.isVisible()) mainWindowRef.show();
      mainWindowRef.focus();
      await mainWindowRef.webContents.executeJavaScript(
        `window.location.hash = "#${config.routeKeys.aiAssistant.path}?mode=translation"`,
      );
    }
    miniWindow?.hide();
    return { success: true };
  }
  if (action === "toggle-pin") {
    const pinned = !(miniWindow?.isAlwaysOnTop() ?? true);
    miniWindow?.setAlwaysOnTop(pinned);
    return { success: true, pinned };
  }
  return { success: false, message: "unknown action" };
};
