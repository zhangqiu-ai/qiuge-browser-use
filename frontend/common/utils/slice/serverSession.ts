import { idbManager } from "../../../db";

const ACTIVE_AUTH_STORAGE_KEY = "auth-storage";
const AUTH_STORAGE_PREFIX = "auth-storage";
const AUTH_TOKEN_PREFIX = "auth_token";
const BACKEND_SERVER_STORAGE_KEY = "backend-server-storage";
const FALLBACK_SERVER_PROFILE_ID = "local-server";
const LAN_DEVICE_KEY = "lan-workspace-device-key";

const safeParse = <T>(raw: string | null): T | null => {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
};

export const getServerScopedAuthStorageKey = (profileId: string): string =>
  `${AUTH_STORAGE_PREFIX}:${profileId}`;

export const getServerScopedAuthTokenKey = (profileId: string): string =>
  `${AUTH_TOKEN_PREFIX}:${profileId}`;

export const getActiveServerProfileIdFromStorage = (): string => {
  const persisted = safeParse<{
    state?: { activeServerProfileId?: string };
  }>(localStorage.getItem(BACKEND_SERVER_STORAGE_KEY));
  return persisted?.state?.activeServerProfileId || FALLBACK_SERVER_PROFILE_ID;
};

export const getLegacyBackendServerConfig = (): {
  customBackendIp: string;
  customBackendPort: string;
} | null => {
  const persisted = safeParse<{
    state?: {
      customBackendIp?: string | null;
      customBackendPort?: string | null;
    };
  }>(localStorage.getItem(BACKEND_SERVER_STORAGE_KEY));
  const customBackendIp = persisted?.state?.customBackendIp?.trim() || "";
  if (!customBackendIp) return null;
  return {
    customBackendIp,
    customBackendPort: persisted?.state?.customBackendPort?.trim() || "8008",
  };
};

export const getCurrentAuthSnapshot = (): string | null => {
  return localStorage.getItem(ACTIVE_AUTH_STORAGE_KEY);
};

const buildAuthSnapshot = (
  token: string,
  extras?: Record<string, unknown>,
): string =>
  JSON.stringify({
    state: {
      isLoggedIn: false,
      token,
      userInfo: null,
      ...extras,
    },
    version: 0,
  });

export const persistAuthSnapshotForProfile = (profileId: string): void => {
  const current = getCurrentAuthSnapshot();
  if (!current || !profileId) return;
  localStorage.setItem(getServerScopedAuthStorageKey(profileId), current);
};

export const clearAuthSnapshotForProfile = async (
  profileId: string,
): Promise<void> => {
  if (!profileId) return;
  localStorage.removeItem(getServerScopedAuthStorageKey(profileId));
  await idbManager.initIDB();
  await idbManager.deleteData(
    "settings",
    getServerScopedAuthTokenKey(profileId),
  );
};

export const getLanWorkspaceDeviceKey = (): string => {
  const existing = localStorage.getItem(LAN_DEVICE_KEY);
  if (existing) return existing;
  const generated =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `dev-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  localStorage.setItem(LAN_DEVICE_KEY, generated);
  return generated;
};

export const getLanWorkspaceDeviceName = (): string => {
  const platform =
    typeof navigator !== "undefined" && navigator.platform
      ? navigator.platform
      : "Desktop";
  return `QiuGe ${platform}`;
};

export const restoreAuthSnapshotForProfile = async (
  profileId: string,
): Promise<string | null> => {
  await idbManager.initIDB();
  const scopedKey = getServerScopedAuthStorageKey(profileId);
  const scopedSnapshot = localStorage.getItem(scopedKey);
  const activeSnapshot = getCurrentAuthSnapshot();
  const scopedToken =
    (await idbManager.getData(
      "settings",
      getServerScopedAuthTokenKey(profileId),
    )) || null;
  const activeToken =
    (await idbManager.getData("settings", "auth_token")) || null;

  let snapshot = scopedSnapshot || activeSnapshot;

  if (!snapshot) {
    const fallbackToken = scopedToken || activeToken;
    if (fallbackToken) {
      snapshot = buildAuthSnapshot(fallbackToken);
    }
  }

  if (!snapshot) {
    localStorage.removeItem(ACTIVE_AUTH_STORAGE_KEY);
    await idbManager.deleteData("settings", "auth_token");
    return null;
  }

  localStorage.setItem(ACTIVE_AUTH_STORAGE_KEY, snapshot);
  localStorage.setItem(scopedKey, snapshot);
  const parsed = safeParse<{ state?: { token?: string | null } }>(snapshot);
  const token = parsed?.state?.token || scopedToken || activeToken || null;
  if (token) {
    await idbManager.putData("settings", "auth_token", token);
    await idbManager.putData(
      "settings",
      getServerScopedAuthTokenKey(profileId),
      token,
    );
  } else {
    await idbManager.deleteData("settings", "auth_token");
  }
  return token;
};

export const persistActiveAuthToCurrentServer = async (): Promise<void> => {
  const profileId = getActiveServerProfileIdFromStorage();
  await idbManager.initIDB();
  let current = getCurrentAuthSnapshot();
  let snapshot = safeParse<{ state?: { token?: string | null } }>(current);
  let token = snapshot?.state?.token || null;

  if (!current || !token) {
    token = (await idbManager.getData("settings", "auth_token")) || null;
    if (token) {
      current = buildAuthSnapshot(token);
      localStorage.setItem(ACTIVE_AUTH_STORAGE_KEY, current);
      snapshot = safeParse<{ state?: { token?: string | null } }>(current);
    }
  }

  if (current) {
    localStorage.setItem(getServerScopedAuthStorageKey(profileId), current);
  }

  if (token) {
    await idbManager.putData(
      "settings",
      getServerScopedAuthTokenKey(profileId),
      token,
    );
  }
};

export const clearActiveRuntimeAuth = async (): Promise<void> => {
  localStorage.removeItem(ACTIVE_AUTH_STORAGE_KEY);
  await idbManager.initIDB();
  await idbManager.deleteData("settings", "auth_token");
};

export const updateActiveServerScopedToken = async (
  newToken: string,
): Promise<void> => {
  const profileId = getActiveServerProfileIdFromStorage();
  const raw = getCurrentAuthSnapshot();
  const parsed = safeParse<{ state?: Record<string, any> }>(raw);
  if (parsed?.state) {
    parsed.state.token = newToken;
    const nextRaw = JSON.stringify(parsed);
    localStorage.setItem(ACTIVE_AUTH_STORAGE_KEY, nextRaw);
    localStorage.setItem(getServerScopedAuthStorageKey(profileId), nextRaw);
  }
  await idbManager.initIDB();
  await idbManager.putData("settings", "auth_token", newToken);
  await idbManager.putData(
    "settings",
    getServerScopedAuthTokenKey(profileId),
    newToken,
  );
};
