import { idbManager } from "../../../db";

const ACTIVE_AUTH_STORAGE_KEY = "auth-storage";
const AUTH_STORAGE_PREFIX = "auth-storage";
const AUTH_TOKEN_PREFIX = "auth_token";
const BACKEND_SERVER_STORAGE_KEY = "backend-server-storage";
const FALLBACK_SERVER_PROFILE_ID = "local-server";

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

export const restoreAuthSnapshotForProfile = async (
  profileId: string,
): Promise<string | null> => {
  await idbManager.initIDB();
  const scopedKey = getServerScopedAuthStorageKey(profileId);
  const snapshot = localStorage.getItem(scopedKey);

  if (!snapshot) {
    localStorage.removeItem(ACTIVE_AUTH_STORAGE_KEY);
    await idbManager.deleteData("settings", "auth_token");
    return null;
  }

  localStorage.setItem(ACTIVE_AUTH_STORAGE_KEY, snapshot);
  const parsed = safeParse<{ state?: { token?: string | null } }>(snapshot);
  const token = parsed?.state?.token || null;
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
  persistAuthSnapshotForProfile(profileId);
  const snapshot = safeParse<{ state?: { token?: string | null } }>(
    getCurrentAuthSnapshot(),
  );
  const token = snapshot?.state?.token || null;
  await idbManager.initIDB();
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
