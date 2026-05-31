import { ipcMain, BrowserWindow, shell } from "electron";
import {
  dialogHandler,
  filesHandler,
  appHandler,
  windowControlHandler,
  sysHandler,
  jobTaskHandler,
  notificationHandler,
  databaseHandler,
  fileAssistantHandler,
  aiHandler,
  aiToolHandler,
  aiSkillHandler,
  aiMcpHandler,
  translationHandler,
} from ".";
import config from "../../config";
import { NotificationData } from "./notificationHandler";
import log, { writeRendererLog } from "../common/logger";
import {
  checkForUpdates,
  getUpdateState,
  installDownloadedUpdate,
  syncChatUnreadState,
} from "../common";

const DEBUG_RUN_ID = "pre-fix";

type RendererLogPayload = {
  level?: "debug" | "info" | "warn" | "error";
  scope?: string;
  message?: string;
  stack?: string;
  filename?: string;
  lineno?: number;
  colno?: number;
  reason?: string;
  metadata?: Record<string, unknown>;
  timestamp?: string;
  url?: string;
};

const MAX_RENDERER_LOG_FIELD_LENGTH = 8000;
const SENSITIVE_KEY_PATTERN =
  /(authorization|token|password|passwd|secret|apikey|api_key|apiKey|验证码|code)/i;

const isDevToolsAllowed = () => Boolean(process.env["VITE_DEV_SERVER_URL"]);

const getDevToolsState = (mainWindow: BrowserWindow) => ({
  available: isDevToolsAllowed(),
  isOpen:
    !mainWindow.isDestroyed() && mainWindow.webContents.isDevToolsOpened(),
});

const truncateText = (
  value: string,
  maxLength = MAX_RENDERER_LOG_FIELD_LENGTH,
) =>
  value.length > maxLength
    ? `${value.slice(0, maxLength)}...<truncated>`
    : value;

const safeStringify = (value: unknown): string => {
  if (value instanceof Error) {
    return value.stack || value.message;
  }

  if (typeof value === "string") {
    return value;
  }

  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
};

const sanitizeRendererValue = (key: string, value: unknown): unknown => {
  if (SENSITIVE_KEY_PATTERN.test(key)) {
    return "[REDACTED]";
  }

  if (typeof value === "string") {
    return truncateText(value);
  }

  if (Array.isArray(value)) {
    return value
      .slice(0, 20)
      .map((item, index) => sanitizeRendererValue(`${key}.${index}`, item));
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .slice(0, 50)
        .map(([childKey, childValue]) => [
          childKey,
          sanitizeRendererValue(childKey, childValue),
        ]),
    );
  }

  return value;
};

const normalizeRendererLogPayload = (
  payload: RendererLogPayload | undefined,
  fallbackLevel: RendererLogPayload["level"] = "error",
): Required<Pick<RendererLogPayload, "level" | "scope" | "message">> &
  RendererLogPayload => {
  const message =
    payload?.message ||
    payload?.reason ||
    (payload ? safeStringify(payload) : "unknown renderer log");

  return {
    ...payload,
    level: payload?.level || fallbackLevel,
    scope: payload?.scope || "runtime",
    message: truncateText(message),
    stack: payload?.stack ? truncateText(payload.stack) : undefined,
    reason: payload?.reason ? truncateText(payload.reason) : undefined,
    metadata: payload?.metadata
      ? (sanitizeRendererValue("metadata", payload.metadata) as Record<
          string,
          unknown
        >)
      : undefined,
    timestamp: payload?.timestamp || new Date().toISOString(),
  };
};

const handleRendererLog = (
  payload: RendererLogPayload | undefined,
  fallbackLevel: RendererLogPayload["level"] = "error",
) => {
  const normalized = normalizeRendererLogPayload(payload, fallbackLevel);
  const fields = [
    `[${normalized.timestamp}]`,
    `[${normalized.level?.toUpperCase()}]`,
    `[${normalized.scope}]`,
    normalized.message,
  ];

  if (normalized.filename) {
    fields.push(
      `source=${normalized.filename}:${normalized.lineno || 0}:${
        normalized.colno || 0
      }`,
    );
  }

  if (normalized.url) {
    fields.push(`url=${normalized.url}`);
  }

  if (normalized.reason) {
    fields.push(`reason=${normalized.reason}`);
  }

  if (normalized.metadata) {
    fields.push(`metadata=${truncateText(safeStringify(normalized.metadata))}`);
  }

  const line = fields.join(" ");
  writeRendererLog(line);

  if (normalized.stack) {
    writeRendererLog(truncateText(normalized.stack));
  }

  if (normalized.level === "error") {
    log.error(`[Renderer] ${line}`);
  } else if (normalized.level === "warn") {
    log.warn(`[Renderer] ${line}`);
  } else {
    log.info(`[Renderer] ${line}`);
  }
};

// 处理主进程事件
const mainHandle = (mainWindow: BrowserWindow) => {
  // 设置 notificationHandler 的主窗口引用
  notificationHandler.setMainWindow(mainWindow);

  // 移除所有现有的 IPC 处理程序
  const {
    dirKeys,
    fileKeys,
    appKeys,
    httpKeys,
    otherKeys,
    sysKeys,
    jobTaskKeys,
    notificationKeys,
    fileAssistantKeys,
    databaseKeys,
    aiKeys,
    aiToolKeys,
    aiSkillKeys,
    aiMcpKeys,
    translationKeys,
  } = config.ipcKeys;
  [
    ...Object.values(dirKeys),
    ...Object.values(fileKeys),
    ...Object.values(appKeys),
    ...Object.values(httpKeys),
    ...Object.values(otherKeys),
    ...Object.values(sysKeys),
    ...Object.values(jobTaskKeys),
    ...Object.values(notificationKeys),
    ...Object.values(fileAssistantKeys),
    ...Object.values(databaseKeys),
    ...Object.values(aiKeys),
    ...Object.values(aiToolKeys),
    ...Object.values(aiSkillKeys),
    ...Object.values(aiMcpKeys),
    ...Object.values(translationKeys),
  ].forEach((key) => {
    if (typeof key === "string") {
      ipcMain.removeHandler(key);
    }
  });

  ipcMain.removeAllListeners(appKeys.reportRendererRuntimeError);
  ipcMain.removeAllListeners(appKeys.reportRendererLog);

  // 目录相关
  ipcMain.handle(dirKeys.getDirPath, async () => {
    return await dialogHandler.getDirPath();
  });

  ipcMain.handle(
    dirKeys.moveDir,
    async (_event, sourceDir: string, targetDir: string) => {
      return await filesHandler.moveDir(sourceDir, targetDir);
    },
  );

  ipcMain.handle(dirKeys.getDirList, async (_event, dirPath: string) => {
    return await filesHandler.getDirList(dirPath);
  });

  ipcMain.handle(
    dirKeys.openFileDirectory,
    async (_event, filePath: string) => {
      return await filesHandler.openFileDirectory(filePath);
    },
  );

  ipcMain.handle(
    dirKeys.openChatFileDirectory,
    async (_event, relativePath: string) => {
      return await filesHandler.openChatFileDirectory(relativePath);
    },
  );

  ipcMain.handle(dirKeys.openChatFile, async (_event, relativePath: string) => {
    return await filesHandler.openChatFile(relativePath);
  });

  // 文件相关
  ipcMain.handle(fileKeys.getFilePath, async () => {
    return await dialogHandler.getFilePath();
  });

  ipcMain.handle(
    fileKeys.saveToLocalFileJson,
    async (_event, data: any, filename: string) => {
      return await filesHandler.saveToLocalFileJson(data, filename);
    },
  );

  ipcMain.handle(
    fileKeys.saveBinaryFile,
    async (
      _event,
      rootDir: string,
      preferredName: string,
      binaryContent: unknown,
    ) => {
      return await filesHandler.saveBinaryFile(
        rootDir,
        preferredName,
        binaryContent,
      );
    },
  );

  ipcMain.handle(fileKeys.getDefaultChatReceiveRootPath, async () => {
    return await filesHandler.getDefaultChatReceiveRootPath();
  });

  ipcMain.handle(
    fileKeys.readLocalFileJson,
    async (_event, filePath: string) => {
      return await filesHandler.readLocalFileJson(filePath);
    },
  );

  ipcMain.handle(fileKeys.openFile, async (_event, filePath: string) => {
    return await filesHandler.openFile(filePath);
  });

  ipcMain.handle(
    fileKeys.previewLocalFile,
    async (_event, filePath: string, displayName?: string) => {
      return await filesHandler.previewLocalFile(
        mainWindow,
        filePath,
        displayName,
      );
    },
  );

  ipcMain.handle(fileKeys.closeFilePreview, async () => {
    return await filesHandler.closeFilePreview(mainWindow);
  });

  ipcMain.handle(
    fileKeys.resolvePreviewDescriptor,
    async (_event, filePath: string, displayName?: string) => {
      return await filesHandler.resolvePreviewDescriptor(filePath, displayName);
    },
  );

  ipcMain.handle(
    fileKeys.loadPreviewPayload,
    async (_event, filePath: string) => {
      return await filesHandler.loadPreviewPayload(filePath);
    },
  );

  ipcMain.handle(
    fileKeys.loadEditableContent,
    async (_event, filePath: string) => {
      return await filesHandler.loadEditableContent(filePath);
    },
  );

  ipcMain.handle(
    fileKeys.saveWorkbenchFile,
    async (_event, filePath: string, text: string) => {
      return await filesHandler.saveWorkbenchFile(filePath, text);
    },
  );

  ipcMain.handle(
    fileKeys.saveWorkbenchFileAs,
    async (
      _event,
      sourcePath: string,
      text: string,
      suggestedName?: string,
    ) => {
      return await filesHandler.saveWorkbenchFileAs(
        sourcePath,
        text,
        suggestedName,
      );
    },
  );

  ipcMain.handle(
    fileKeys.saveWorkbenchDataUrl,
    async (_event, sourcePath: string, dataUrl: string, saveAs?: boolean) => {
      return await filesHandler.saveWorkbenchDataUrl(
        sourcePath,
        dataUrl,
        Boolean(saveAs),
      );
    },
  );

  ipcMain.handle(fileKeys.exportMediaEdit, async (_event, input: any) => {
    return await filesHandler.exportMediaEdit(input);
  });

  ipcMain.handle(
    fileKeys.cleanupPreviewTemp,
    async (_event, tempPath: string) => {
      await fileAssistantHandler.cleanupPreviewTemp(tempPath);
      return await filesHandler.cleanupPreviewTemp(tempPath);
    },
  );

  ipcMain.handle(fileKeys.fileExists, async (_event, filePath: string) => {
    return await filesHandler.fileExists(filePath);
  });

  ipcMain.handle(
    fileKeys.prepareRemotePreview,
    async (
      _event,
      site,
      remotePath: string,
      fileName: string,
      metadata?: { size?: number; modifiedAt?: string },
    ) => {
      return await fileAssistantHandler.prepareRemotePreview(
        site,
        remotePath,
        fileName,
        metadata,
      );
    },
  );

  ipcMain.handle(
    fileKeys.previewRemoteDirectory,
    async (_event, site, remotePath: string) => {
      return await fileAssistantHandler.previewRemoteDirectory(
        site,
        remotePath,
      );
    },
  );

  // 应用相关
  ipcMain.handle(appKeys.getAppVersion, async () => {
    return await appHandler.getAppVersion();
  });

  ipcMain.on(appKeys.reportRendererLog, (_event, payload) => {
    handleRendererLog(payload, payload?.level || "info");
  });

  ipcMain.on(appKeys.reportRendererRuntimeError, (_event, payload) => {
    handleRendererLog(payload, "error");
  });

  ipcMain.handle(appKeys.getAutoLaunch, async () => {
    return await appHandler.getAutoLaunch();
  });

  ipcMain.handle(appKeys.setAutoLaunch, async (_event, autoLaunch: boolean) => {
    return await appHandler.setAutoLaunch(autoLaunch);
  });

  ipcMain.handle(appKeys.getDebugMode, async () => {
    return await appHandler.getDebugMode();
  });

  ipcMain.handle(appKeys.setDebugMode, async (_event, debugMode: boolean) => {
    return await appHandler.setDebugMode(debugMode);
  });

  ipcMain.handle(appKeys.restartApp, async () => {
    return await appHandler.restartApp();
  });

  ipcMain.handle(appKeys.windowMinimize, async () => {
    return await windowControlHandler.minimize();
  });

  ipcMain.handle(appKeys.windowMaximize, async () => {
    return await windowControlHandler.maximize();
  });

  ipcMain.handle(appKeys.windowClose, async () => {
    return await windowControlHandler.close();
  });

  ipcMain.handle(appKeys.windowIsMaximized, async () => {
    return await windowControlHandler.isMaximized();
  });

  ipcMain.handle(appKeys.getDevToolsState, async () => {
    return getDevToolsState(mainWindow);
  });

  ipcMain.handle(appKeys.setDevToolsOpen, async (_event, isOpen: boolean) => {
    if (!isDevToolsAllowed() || mainWindow.isDestroyed()) {
      return getDevToolsState(mainWindow);
    }

    if (isOpen) {
      mainWindow.webContents.openDevTools();
    } else {
      mainWindow.webContents.closeDevTools();
    }

    return getDevToolsState(mainWindow);
  });

  ipcMain.handle(
    appKeys.checkForUpdates,
    async (_event, options?: { manual?: boolean }) => {
      return await checkForUpdates({
        manual: !!options?.manual,
        trigger: options?.manual ? "manual" : "interval",
      });
    },
  );

  ipcMain.handle(appKeys.getUpdateState, async () => {
    return getUpdateState();
  });

  ipcMain.handle(appKeys.installDownloadedUpdate, async () => {
    return await installDownloadedUpdate();
  });

  ipcMain.handle(appKeys.openFeedbackWindow, async () => {
    return await windowControlHandler.openFeedbackWindow();
  });

  ipcMain.handle(appKeys.getMinimizeOnEsc, async () => {
    return await appHandler.getMinimizeOnEsc();
  });

  ipcMain.handle(
    appKeys.updateMinimizeOnEsc,
    async (_event, minimizeOnEsc: boolean) => {
      return await appHandler.updateMinimizeOnEsc(minimizeOnEsc);
    },
  );

  ipcMain.handle(appKeys.getMainWindowShortcut, async () => {
    return await appHandler.getMainWindowShortcut();
  });

  ipcMain.handle(
    appKeys.updateMainWindowShortcut,
    async (_event, shortcut: string) => {
      return await appHandler.updateMainWindowShortcut(mainWindow, shortcut);
    },
  );

  ipcMain.handle(appKeys.getStorageRootConfig, async () => {
    return await appHandler.getStorageRootConfig();
  });

  ipcMain.handle(appKeys.applyStorageRoot, async (_event, rootDir: string) => {
    return await appHandler.applyStorageRoot(rootDir);
  });

  ipcMain.handle(appKeys.getServerProfiles, async () => {
    return await appHandler.getServerProfiles();
  });

  ipcMain.handle(appKeys.getActiveServerProfile, async () => {
    return await appHandler.getActiveServerProfile();
  });

  ipcMain.handle(
    appKeys.syncChatUnreadState,
    async (
      _event,
      payload: { totalUnreadCount?: number; mutedUnreadCount?: number },
    ) => {
      return syncChatUnreadState({
        totalUnreadCount: payload?.totalUnreadCount || 0,
        mutedUnreadCount: payload?.mutedUnreadCount || 0,
      });
    },
  );

  ipcMain.handle(appKeys.saveServerProfile, async (_event, profile: any) => {
    return await appHandler.saveServerProfile(profile);
  });

  ipcMain.handle(
    appKeys.deleteServerProfile,
    async (_event, profileId: string) => {
      return await appHandler.deleteServerProfile(profileId);
    },
  );

  ipcMain.handle(
    appKeys.activateServerProfile,
    async (_event, profileId: string) => {
      return await appHandler.activateServerProfile(profileId);
    },
  );

  ipcMain.handle(
    appKeys.testServerProfile,
    async (
      _event,
      profile: any,
      options?: {
        timeoutMs?: number;
      },
    ) => {
      return await appHandler.testServerProfile(profile, options);
    },
  );

  ipcMain.handle(
    aiKeys.saveProviderSecret,
    async (_event, providerId: string, apiKey: string) => {
      return await aiHandler.saveProviderSecret(providerId, apiKey);
    },
  );

  ipcMain.handle(
    aiKeys.deleteProviderSecret,
    async (_event, providerId: string) => {
      return await aiHandler.deleteProviderSecret(providerId);
    },
  );

  ipcMain.handle(
    aiKeys.getProviderSecretStatus,
    async (_event, providerId: string) => {
      return await aiHandler.getProviderSecretStatus(providerId);
    },
  );

  ipcMain.handle(
    aiKeys.getProviderSecretValue,
    async (_event, providerId: string) => {
      return await aiHandler.getProviderSecretValue(providerId);
    },
  );

  ipcMain.handle(aiKeys.fetchProviderModels, async (_event, provider: any) => {
    return await aiHandler.fetchProviderModels(provider);
  });

  ipcMain.handle(
    aiKeys.testProvider,
    async (_event, provider: any, model: string) => {
      return await aiHandler.testProvider(provider, model);
    },
  );

  ipcMain.handle(aiKeys.startStream, async (_event, request: any) => {
    return await aiHandler.startStream(mainWindow, request);
  });

  ipcMain.handle(aiKeys.cancelStream, async (_event, streamId: string) => {
    return await aiHandler.cancelStream(streamId);
  });

  ipcMain.handle(aiKeys.pauseStream, async (_event, streamId: string) => {
    return await aiHandler.pauseStream(streamId);
  });

  ipcMain.handle(aiToolKeys.listDefinitions, async () => {
    return await aiToolHandler.listDefinitions();
  });

  ipcMain.handle(aiToolKeys.callTool, async (_event, request: any) => {
    return await aiToolHandler.callTool(request);
  });

  ipcMain.handle(aiSkillKeys.listDefinitions, async () => {
    return await aiSkillHandler.listDefinitions();
  });

  ipcMain.handle(aiSkillKeys.runSkill, async (_event, request: any) => {
    return await aiSkillHandler.runSkill(mainWindow, request);
  });

  ipcMain.handle(aiMcpKeys.listServers, async () => {
    return await aiMcpHandler.listServers();
  });

  ipcMain.handle(aiMcpKeys.listTools, async () => {
    return await aiMcpHandler.listTools();
  });

  ipcMain.handle(translationKeys.startStream, async (event, request: any) => {
    const targetWindow =
      BrowserWindow.fromWebContents(event.sender) || mainWindow;
    return await translationHandler.startStream(targetWindow, request);
  });

  ipcMain.handle(
    translationKeys.cancelStream,
    async (_event, streamId: string) => {
      return await translationHandler.cancelStream(streamId);
    },
  );

  ipcMain.handle(
    translationKeys.pauseStream,
    async (_event, streamId: string) => {
      return await translationHandler.pauseStream(streamId);
    },
  );

  ipcMain.handle(translationKeys.getSelectionRequest, async () => {
    return await translationHandler.getSelectionRequest();
  });

  ipcMain.handle(
    translationKeys.updateMiniWindow,
    async (_event, action: string) => {
      return await translationHandler.updateMiniWindow(action);
    },
  );

  ipcMain.handle(translationKeys.copyResult, async (_event, text: string) => {
    return await translationHandler.copyResult(text);
  });

  ipcMain.handle(translationKeys.getGlobalSelectionState, async () => {
    return await translationHandler.getGlobalSelectionState();
  });

  ipcMain.handle(
    translationKeys.updateGlobalSelectionSettings,
    async (_event, settings: any) => {
      return await translationHandler.updateGlobalSelectionSettings(settings);
    },
  );

  ipcMain.handle(sysKeys.openExternalLink, async (_event, url: string) => {
    try {
      await shell.openExternal(url);
      return true;
    } catch (error) {
      log.error("Failed to open external link:", error as Error);
      return false;
    }
  });

  ipcMain.handle(sysKeys.getLocalIP, async () => {
    return await sysHandler.getLocalIP();
  });

  ipcMain.handle(
    jobTaskKeys.exportExcel,
    async (_event, data: any[], defaultFilename: string) => {
      return await jobTaskHandler.exportExcel(data, defaultFilename);
    },
  );

  // 通知相关
  ipcMain.handle(
    notificationKeys.showNotification,
    async (_event, data: NotificationData) => {
      return await notificationHandler.show(data);
    },
  );

  ipcMain.handle(
    notificationKeys.hideNotification,
    async (_event, id: string) => {
      await notificationHandler.hide(id);
      return true;
    },
  );

  ipcMain.handle(notificationKeys.hideAllNotifications, async () => {
    await notificationHandler.hideAll();
    return true;
  });

  // 监听通知窗口的操作事件
  ipcMain.on(
    "notification-action",
    (
      _event,
      payload: {
        id: string;
        action: "accept" | "complete" | "skip" | "view" | "close";
        actionData?: Record<string, unknown>;
      },
    ) => {
      // #region agent log
      fetch(
        "http://127.0.0.1:7287/ingest/8c38877b-b50e-407c-8bb1-d4cf9113fb90",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Debug-Session-Id": "3324eb",
          },
          body: JSON.stringify({
            sessionId: "3324eb",
            runId: DEBUG_RUN_ID,
            hypothesisId: "H4",
            location:
              "electron/handlers/mainHandle.ts:ipcMain.on(notification-action)",
            message: "main process received notification-action",
            data: {
              id: payload.id,
              action: payload.action,
              hasActionData: !!payload.actionData,
            },
            timestamp: Date.now(),
          }),
        },
      ).catch(() => {});
      // #endregion
      notificationHandler.handleAction(
        payload.id,
        payload.action,
        payload.actionData,
      );
    },
  );

  // 监听通知窗口关闭事件
  ipcMain.on("notification-close", (_event, id: string) => {
    // #region agent log
    fetch("http://127.0.0.1:7287/ingest/8c38877b-b50e-407c-8bb1-d4cf9113fb90", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Debug-Session-Id": "3324eb",
      },
      body: JSON.stringify({
        sessionId: "3324eb",
        runId: DEBUG_RUN_ID,
        hypothesisId: "H1",
        location:
          "electron/handlers/mainHandle.ts:ipcMain.on(notification-close)",
        message: "main process received notification-close",
        data: { id },
        timestamp: Date.now(),
      }),
    }).catch(() => {});
    // #endregion
    notificationHandler.hide(id);
  });

  // 数据库备份/恢复相关
  ipcMain.handle(databaseKeys.backupDatabase, async () => {
    return await databaseHandler.backupDatabase();
  });

  ipcMain.handle(databaseKeys.restoreDatabase, async () => {
    return await databaseHandler.restoreDatabase();
  });

  ipcMain.handle(databaseKeys.getDatabasePath, async () => {
    return databaseHandler.getDatabasePath();
  });

  ipcMain.handle(databaseKeys.getDatabaseSize, async () => {
    return await databaseHandler.getDatabaseSize();
  });

  ipcMain.handle(
    fileAssistantKeys.testConnection,
    async (_event, site: any) => {
      return await fileAssistantHandler.testConnection(site);
    },
  );

  ipcMain.handle(fileAssistantKeys.connect, async (_event, site: any) => {
    return await fileAssistantHandler.connect(site);
  });

  ipcMain.handle(
    fileAssistantKeys.disconnect,
    async (_event, siteId: string) => {
      return await fileAssistantHandler.disconnect(siteId);
    },
  );

  ipcMain.handle(
    fileAssistantKeys.listLocal,
    async (_event, localPath?: string, options?: any) => {
      return await fileAssistantHandler.listLocal(localPath, options);
    },
  );

  ipcMain.handle(fileAssistantKeys.listLocalDrives, async () => {
    return await fileAssistantHandler.listLocalDrives();
  });

  ipcMain.handle(fileAssistantKeys.listSmbShares, async (_event, site: any) => {
    return await fileAssistantHandler.listSmbShares(site);
  });

  ipcMain.handle(
    fileAssistantKeys.getNativeFileIcons,
    async (_event, filePaths: string[]) => {
      return await fileAssistantHandler.getNativeFileIcons(filePaths);
    },
  );

  ipcMain.handle(
    fileAssistantKeys.getNativeFileExtensionIcons,
    async (_event, extensions: string[]) => {
      return await fileAssistantHandler.getNativeFileExtensionIcons(extensions);
    },
  );

  ipcMain.handle(
    fileAssistantKeys.copyLocalEntriesToDirectory,
    async (_event, sourcePaths: string[], targetDirectory: string) => {
      return await fileAssistantHandler.copyLocalEntriesToDirectory(
        sourcePaths,
        targetDirectory,
      );
    },
  );

  ipcMain.handle(
    fileAssistantKeys.listRemote,
    async (_event, siteId: string, remotePath?: string, options?: any) => {
      return await fileAssistantHandler.listRemote(siteId, remotePath, options);
    },
  );

  ipcMain.handle(fileAssistantKeys.selectLocalDirectory, async () => {
    return await fileAssistantHandler.selectLocalDirectory();
  });

  ipcMain.handle(
    fileAssistantKeys.mkdir,
    async (
      _event,
      siteId: string,
      target: "local" | "remote",
      targetPath: string,
    ) => {
      return await fileAssistantHandler.mkdir(siteId, target, targetPath);
    },
  );

  ipcMain.handle(
    fileAssistantKeys.createEmptyFile,
    async (
      _event,
      siteId: string,
      target: "local" | "remote",
      targetPath: string,
    ) => {
      return await fileAssistantHandler.createEmptyFile(
        siteId,
        target,
        targetPath,
      );
    },
  );

  ipcMain.handle(
    fileAssistantKeys.rename,
    async (
      _event,
      siteId: string,
      target: "local" | "remote",
      fromPath: string,
      toPath: string,
    ) => {
      return await fileAssistantHandler.rename(
        siteId,
        target,
        fromPath,
        toPath,
      );
    },
  );

  ipcMain.handle(
    fileAssistantKeys.copy,
    async (
      _event,
      siteId: string,
      target: "local" | "remote",
      sourcePath: string,
    ) => {
      return await fileAssistantHandler.copy(siteId, target, sourcePath);
    },
  );

  ipcMain.handle(
    fileAssistantKeys.delete,
    async (
      _event,
      siteId: string,
      target: "local" | "remote",
      targets: Array<{ path: string; kind: "file" | "directory" }>,
    ) => {
      return await fileAssistantHandler.delete(siteId, target, targets);
    },
  );

  ipcMain.handle(
    fileAssistantKeys.enqueueUpload,
    async (
      _event,
      site: any,
      sourcePaths: string[],
      targetDirectory: string,
      resolution?: any,
      quotaContext?: any,
    ) => {
      return await fileAssistantHandler.enqueueUpload(
        site,
        sourcePaths,
        targetDirectory,
        resolution,
        quotaContext,
      );
    },
  );

  ipcMain.handle(
    fileAssistantKeys.enqueueDownload,
    async (
      _event,
      site: any,
      sourcePaths: Array<{ path: string; kind: "file" | "directory" }>,
      targetDirectory: string,
      resolution?: any,
      quotaContext?: any,
    ) => {
      return await fileAssistantHandler.enqueueDownload(
        site,
        sourcePaths,
        targetDirectory,
        resolution,
        quotaContext,
      );
    },
  );

  ipcMain.handle(
    fileAssistantKeys.getTransferQuota,
    async (_event, accountId?: string, limits?: any) => {
      return fileAssistantHandler.getTransferQuota(accountId, limits);
    },
  );

  ipcMain.handle(fileAssistantKeys.getQueue, async () => {
    return fileAssistantHandler.getQueue();
  });

  ipcMain.handle(
    fileAssistantKeys.cancelQueueItem,
    async (_event, queueItemId: string) => {
      return await fileAssistantHandler.cancelQueueItem(queueItemId);
    },
  );

  ipcMain.handle(
    fileAssistantKeys.retryQueueItem,
    async (_event, queueItemId: string, site?: any) => {
      return await fileAssistantHandler.retryQueueItem(queueItemId, site);
    },
  );

  ipcMain.handle(fileAssistantKeys.getTrustedHosts, async () => {
    return fileAssistantHandler.getTrustedHosts();
  });

  ipcMain.handle(fileAssistantKeys.trustHost, async (_event, record: any) => {
    return fileAssistantHandler.trustHost(record);
  });

  ipcMain.handle(
    fileAssistantKeys.getConnectionState,
    async (_event, siteId: string) => {
      return await fileAssistantHandler.getConnectionState(siteId);
    },
  );

  ipcMain.handle(
    fileAssistantKeys.saveSessionSnapshot,
    async (_event, snapshot: any) => {
      return await fileAssistantHandler.saveSessionSnapshot(snapshot);
    },
  );

  ipcMain.handle(
    fileAssistantKeys.getSessionSnapshot,
    async (_event, siteId?: string) => {
      return await fileAssistantHandler.getSessionSnapshot(siteId);
    },
  );

  ipcMain.handle(
    fileAssistantKeys.restoreLastSession,
    async (_event, site: any) => {
      return await fileAssistantHandler.restoreLastSession(site);
    },
  );

  ipcMain.handle(
    fileAssistantKeys.clearSessionRestore,
    async (_event, siteId: string) => {
      return await fileAssistantHandler.clearSessionRestore(siteId);
    },
  );

  ipcMain.handle(
    fileAssistantKeys.checkPathExists,
    async (
      _event,
      siteId: string,
      target: "local" | "remote",
      targetPath: string,
    ) => {
      return await fileAssistantHandler.checkPathExists(
        siteId,
        target,
        targetPath,
      );
    },
  );

  ipcMain.handle(
    fileAssistantKeys.inspectUploadConflicts,
    async (
      _event,
      site: any,
      sourcePaths: string[],
      targetDirectory: string,
    ) => {
      return await fileAssistantHandler.inspectUploadConflicts(
        site,
        sourcePaths,
        targetDirectory,
      );
    },
  );

  ipcMain.handle(
    fileAssistantKeys.inspectDownloadConflicts,
    async (
      _event,
      site: any,
      sourcePaths: Array<{ path: string; kind: "file" | "directory" }>,
      targetDirectory: string,
    ) => {
      return await fileAssistantHandler.inspectDownloadConflicts(
        site,
        sourcePaths,
        targetDirectory,
      );
    },
  );

  ipcMain.handle(
    fileAssistantKeys.saveRemoteWorkbenchFile,
    async (
      _event,
      site: any,
      workingCopyPath: string,
      remotePath: string,
      expectedRevision?: any,
      force?: boolean,
    ) => {
      return await fileAssistantHandler.saveRemoteWorkbenchFile(
        site,
        workingCopyPath,
        remotePath,
        expectedRevision,
        Boolean(force),
      );
    },
  );

  ipcMain.handle(fileAssistantKeys.listSyncTasks, async () => {
    return fileAssistantHandler.listSyncTasks();
  });

  ipcMain.handle(fileAssistantKeys.saveSyncTask, async (_event, task: any) => {
    return fileAssistantHandler.saveSyncTask(task);
  });

  ipcMain.handle(
    fileAssistantKeys.deleteSyncTask,
    async (_event, taskId: string) => {
      return fileAssistantHandler.deleteSyncTask(taskId);
    },
  );

  ipcMain.handle(
    fileAssistantKeys.scanSyncTask,
    async (_event, taskId: string) => {
      return fileAssistantHandler.scanSyncTask(taskId);
    },
  );

  ipcMain.handle(
    fileAssistantKeys.runSyncTask,
    async (_event, taskId: string, trigger?: any) => {
      return fileAssistantHandler.runSyncTask(taskId, trigger || "manual");
    },
  );

  ipcMain.handle(
    fileAssistantKeys.getSyncHistory,
    async (_event, taskId?: string) => {
      return fileAssistantHandler.getSyncHistory(taskId);
    },
  );
};

export { mainHandle };
