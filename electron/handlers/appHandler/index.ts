import fs from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { fileURLToPath } from "url";
import AutoLaunch from "auto-launch";
import { app, BrowserWindow } from "electron";

import { appStore } from "../../stores";
import config from "../../../config";
import { registerShortcut } from "../../common";
import log from "../../common/logger";
import serverManager from "../../common/serverManager";
import {
  applyStorageRootMigration,
  getStorageRootConfigSnapshot,
} from "../../common/storageConfig";

interface ServerProfile {
  id: string;
  name: string;
  mode: "local" | "remote";
  iconKey?: string;
  host: string;
  port: string;
  enabled: boolean;
  isBuiltIn: boolean;
  lastHealthStatus: "unknown" | "healthy" | "unreachable";
  lastActivatedAt?: string;
  workspaceInstanceId?: string;
  workspaceFingerprint?: string;
  trustedAt?: string;
  lastVerifiedAt?: string;
}

const appLauncher = new AutoLaunch({
  name: "qiu-ge-1",
  path: process.execPath,
});

const LOCAL_SERVER_PROFILE_ID = "local-server";

const getDefaultLocalServerProfile = (): ServerProfile => ({
  id: LOCAL_SERVER_PROFILE_ID,
  name: "默认工作台",
  mode: "local",
  iconKey: "desktop",
  host: "localhost",
  port: "8008",
  enabled: true,
  isBuiltIn: true,
  lastHealthStatus: "unknown",
});

const normalizeServerProfiles = (profiles: any[]): ServerProfile[] => {
  const normalized = Array.isArray(profiles)
    ? profiles
        .map(
          (profile): ServerProfile => ({
            id: String(profile?.id || "").trim(),
            name: String(profile?.name || "").trim(),
            mode: profile?.mode === "remote" ? "remote" : "local",
            iconKey:
              typeof profile?.iconKey === "string" &&
              profile.iconKey.trim().length > 0
                ? profile.iconKey.trim()
                : profile?.mode === "remote"
                  ? "global"
                  : "desktop",
            host: String(profile?.host || "localhost").trim() || "localhost",
            port: String(profile?.port || "8008").trim() || "8008",
            enabled: profile?.enabled !== false,
            isBuiltIn: !!profile?.isBuiltIn,
            lastHealthStatus:
              profile?.lastHealthStatus === "healthy" ||
              profile?.lastHealthStatus === "unreachable"
                ? profile.lastHealthStatus
                : "unknown",
            lastActivatedAt:
              typeof profile?.lastActivatedAt === "string"
                ? profile.lastActivatedAt
                : undefined,
            workspaceInstanceId:
              typeof profile?.workspaceInstanceId === "string"
                ? profile.workspaceInstanceId
                : undefined,
            workspaceFingerprint:
              typeof profile?.workspaceFingerprint === "string"
                ? profile.workspaceFingerprint
                : undefined,
            trustedAt:
              typeof profile?.trustedAt === "string"
                ? profile.trustedAt
                : undefined,
            lastVerifiedAt:
              typeof profile?.lastVerifiedAt === "string"
                ? profile.lastVerifiedAt
                : undefined,
          }),
        )
        .filter((profile) => profile.id && profile.name)
    : [];

  const localProfile = getDefaultLocalServerProfile();
  const remoteProfiles = normalized.filter(
    (profile) => profile.id !== LOCAL_SERVER_PROFILE_ID,
  );
  return [localProfile, ...remoteProfiles];
};

const readServerProfiles = (): ServerProfile[] => {
  const stored = appStore.get(config.appStoreKeys.serverProfiles, []) as any[];
  return normalizeServerProfiles(stored);
};

const writeServerProfiles = (profiles: ServerProfile[]) => {
  appStore.set(
    config.appStoreKeys.serverProfiles,
    normalizeServerProfiles(profiles),
  );
};

const readActiveServerProfileId = (): string => {
  const profiles = readServerProfiles();
  const stored = String(
    appStore.get(config.appStoreKeys.activeServerProfileId, "") || "",
  ).trim();
  return profiles.some((profile) => profile.id === stored)
    ? stored
    : LOCAL_SERVER_PROFILE_ID;
};

const updateServerProfileHealth = (
  profileId: string,
  health: ServerProfile["lastHealthStatus"],
) => {
  writeServerProfiles(
    readServerProfiles().map((profile) =>
      profile.id === profileId
        ? { ...profile, lastHealthStatus: health }
        : profile,
    ),
  );
};

// 获取当前文件的目录路径
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 通过向上查找到达项目根目录，而不是使用硬编码相对路径
const findProjectRoot = (startDir: string): string => {
  let currentDir = startDir;
  while (!fs.existsSync(path.join(currentDir, "package.json"))) {
    const parentDir = path.dirname(currentDir);
    if (parentDir === currentDir) {
      throw new Error("无法找到项目根目录的package.json");
    }
    currentDir = parentDir;
  }
  return currentDir;
};

// 找到项目根目录
const projectRoot = findProjectRoot(__dirname);
// 读取 package.json
const packageJsonPath = path.join(projectRoot, "package.json");
const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, "utf-8"));

export const appHandler = {
  // 获取 App 版本
  getAppVersion: async () => {
    try {
      return packageJson.version;
    } catch (error) {
      log.error("Failed to get App version:", error as Error);
      return null;
    }
  },

  // 获取自动启动
  getAutoLaunch: async () => {
    return appLauncher.isEnabled();
  },

  // 设置自动启动
  setAutoLaunch: async (autoLaunch: boolean) => {
    if (autoLaunch) {
      await appLauncher.enable();
    } else {
      await appLauncher.disable();
    }
  },

  // 获取 DEBUG 模式
  getDebugMode: async () => {
    return appStore.get(config.appStoreKeys.debugMode, false);
  },

  // 设置 DEBUG 模式
  setDebugMode: async (debugMode: boolean) => {
    appStore.set(config.appStoreKeys.debugMode, debugMode);
  },

  // 重启应用
  restartApp: async () => {
    app.relaunch();
    app.exit();
  },

  // 获取最小化 on esc
  getMinimizeOnEsc: async () => {
    return appStore.get(config.appStoreKeys.minimizeOnEsc, false);
  },

  // 更新最小化 on esc
  updateMinimizeOnEsc: async (minimizeOnEsc: boolean) => {
    appStore.set(config.appStoreKeys.minimizeOnEsc, minimizeOnEsc);
  },

  // 获取主窗口快捷键
  getMainWindowShortcut: async () => {
    return appStore.get(config.appStoreKeys.mainWindowShortcut, "ALT+SPACE");
  },

  // 更新主窗口快捷键
  updateMainWindowShortcut: async (
    mainWindow: BrowserWindow,
    shortcut: string,
  ) => {
    appStore.set(config.appStoreKeys.mainWindowShortcut, shortcut);
    registerShortcut.registerMainWindowShortcut(mainWindow, shortcut);
  },

  getStorageRootConfig: async () => {
    return await getStorageRootConfigSnapshot();
  },

  applyStorageRoot: async (rootDir: string) => {
    const targetRoot = String(rootDir || "").trim();
    if (!targetRoot) {
      throw new Error("存储根目录不能为空");
    }

    const shouldRestartServer =
      app.isPackaged && serverManager.isServerRunning();

    if (shouldRestartServer) {
      await serverManager.stop();
    }

    try {
      const layout = await applyStorageRootMigration(targetRoot);
      appStore.set(
        config.appStoreKeys.sharedStorageRoot,
        path.resolve(targetRoot),
      );

      if (app.isPackaged) {
        await serverManager.start();
      }

      return {
        success: true,
        rootDir: layout.root,
        layout,
      };
    } catch (error) {
      if (
        shouldRestartServer &&
        app.isPackaged &&
        !serverManager.isServerRunning()
      ) {
        await serverManager.start();
      }
      throw error;
    }
  },

  getServerProfiles: async () => {
    return {
      profiles: readServerProfiles(),
      activeServerProfileId: readActiveServerProfileId(),
    };
  },

  getActiveServerProfile: async () => {
    const profiles = readServerProfiles();
    const activeId = readActiveServerProfileId();
    return (
      profiles.find((profile) => profile.id === activeId) ||
      getDefaultLocalServerProfile()
    );
  },

  saveServerProfile: async (profile: Partial<ServerProfile>) => {
    const profiles = readServerProfiles();
    const isEditing = !!profile.id && profile.id !== LOCAL_SERVER_PROFILE_ID;
    const nextProfile: ServerProfile = {
      id:
        typeof profile.id === "string" && profile.id.trim()
          ? profile.id.trim()
          : randomUUID(),
      name: String(
        profile.name ||
          (profile.mode === "remote" ? "远程服务器" : "本机服务器"),
      ).trim(),
      mode: profile.mode === "remote" ? "remote" : "local",
      iconKey:
        typeof profile.iconKey === "string" && profile.iconKey.trim().length > 0
          ? profile.iconKey.trim()
          : profile.mode === "remote"
            ? "global"
            : "desktop",
      host: String(profile.host || "localhost").trim() || "localhost",
      port: String(profile.port || "8008").trim() || "8008",
      enabled: profile.enabled !== false,
      isBuiltIn: !!profile.isBuiltIn || profile.mode !== "remote",
      lastHealthStatus:
        profile.lastHealthStatus === "healthy" ||
        profile.lastHealthStatus === "unreachable"
          ? profile.lastHealthStatus
          : "unknown",
      lastActivatedAt:
        typeof profile.lastActivatedAt === "string"
          ? profile.lastActivatedAt
          : undefined,
      workspaceInstanceId:
        typeof profile.workspaceInstanceId === "string"
          ? profile.workspaceInstanceId
          : undefined,
      workspaceFingerprint:
        typeof profile.workspaceFingerprint === "string"
          ? profile.workspaceFingerprint
          : undefined,
      trustedAt:
        typeof profile.trustedAt === "string" ? profile.trustedAt : undefined,
      lastVerifiedAt:
        typeof profile.lastVerifiedAt === "string"
          ? profile.lastVerifiedAt
          : undefined,
    };

    if (nextProfile.id === LOCAL_SERVER_PROFILE_ID) {
      return {
        profiles: readServerProfiles(),
        activeServerProfileId: readActiveServerProfileId(),
      };
    }

    const updatedProfiles = isEditing
      ? profiles.map((item) =>
          item.id === nextProfile.id ? { ...item, ...nextProfile } : item,
        )
      : [...profiles, nextProfile];

    writeServerProfiles(updatedProfiles);
    return {
      profiles: readServerProfiles(),
      activeServerProfileId: readActiveServerProfileId(),
    };
  },

  deleteServerProfile: async (profileId: string) => {
    if (!profileId || profileId === LOCAL_SERVER_PROFILE_ID) {
      throw new Error("不能删除本机服务器");
    }

    writeServerProfiles(
      readServerProfiles().filter((profile) => profile.id !== profileId),
    );

    if (readActiveServerProfileId() === profileId) {
      appStore.set(
        config.appStoreKeys.activeServerProfileId,
        LOCAL_SERVER_PROFILE_ID,
      );
    }

    return {
      profiles: readServerProfiles(),
      activeServerProfileId: readActiveServerProfileId(),
    };
  },

  activateServerProfile: async (profileId: string) => {
    const profiles = readServerProfiles();
    const target =
      profiles.find((profile) => profile.id === profileId) ||
      getDefaultLocalServerProfile();

    if (
      target.mode === "local" &&
      app.isPackaged &&
      !serverManager.isServerRunning()
    ) {
      await serverManager.start();
    }

    const activatedAt = new Date().toISOString();
    writeServerProfiles(
      profiles.map((profile) =>
        profile.id === target.id
          ? { ...profile, lastActivatedAt: activatedAt }
          : profile,
      ),
    );
    appStore.set(config.appStoreKeys.activeServerProfileId, target.id);

    return (
      readServerProfiles().find((profile) => profile.id === target.id) || target
    );
  },

  testServerProfile: async (
    profile: Partial<ServerProfile>,
    options?: { timeoutMs?: number },
  ) => {
    const host = String(profile.host || "localhost").trim() || "localhost";
    const port = String(profile.port || "8008").trim() || "8008";
    const url = `http://${host}:${port}${config.apiPaths.system.getSystemHealth}`;
    const timeoutMs = Math.max(500, options?.timeoutMs ?? 3000);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        method: "GET",
        signal: controller.signal,
      });
      const ok = response.ok;
      if (profile.id) {
        updateServerProfileHealth(profile.id, ok ? "healthy" : "unreachable");
      }

      return {
        ok,
        status: response.status,
        message: ok
          ? "连接成功！后端服务可用。"
          : `连接失败 (${response.status})`,
      };
    } catch (error) {
      if (profile.id) {
        updateServerProfileHealth(profile.id, "unreachable");
      }

      return {
        ok: false,
        status: 0,
        message:
          error instanceof Error
            ? error.name === "AbortError"
              ? `连接超时（>${timeoutMs}ms）`
              : error.message
            : "无法连接到后端服务",
      };
    } finally {
      clearTimeout(timeout);
    }
  },
};
