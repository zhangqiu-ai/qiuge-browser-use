import { safeStorage } from "electron";
import config from "../../../config";
import { appStore } from "../../stores";

interface SecretRecord {
  encrypted: string;
  updatedAt: string;
  preview?: string;
}

const getSecretStore = (): Record<string, SecretRecord> =>
  (appStore.get(config.appStoreKeys.aiProviderSecrets, {}) || {}) as Record<
    string,
    SecretRecord
  >;

const getActiveProfileId = (): string =>
  String(appStore.get(config.appStoreKeys.activeServerProfileId, "default"));

const getSecretStorageKey = (providerId: string): string =>
  `${getActiveProfileId()}:${providerId}`;

const maskApiKey = (apiKey: string): string => {
  const trimmed = apiKey.trim();
  const suffix = trimmed.slice(-4);
  return suffix ? `•••• •••• ${suffix}` : "•••• ••••";
};

export const providerSecretVault = {
  requireApiKey(providerId: string): string {
    const key = getSecretStorageKey(providerId);
    const record = getSecretStore()[key];
    if (!record) {
      throw new Error("API Key 未设置");
    }
    if (!safeStorage.isEncryptionAvailable()) {
      throw new Error("当前系统不支持安全密钥解密");
    }
    return safeStorage.decryptString(Buffer.from(record.encrypted, "base64"));
  },

  saveProviderSecret(providerId: string, apiKey: string) {
    if (!safeStorage.isEncryptionAvailable()) {
      return {
        success: false,
        message: "当前系统不支持安全密钥存储",
      };
    }

    const store = getSecretStore();
    const key = getSecretStorageKey(providerId);
    store[key] = {
      encrypted: safeStorage.encryptString(apiKey).toString("base64"),
      updatedAt: new Date().toISOString(),
      preview: maskApiKey(apiKey),
    };
    appStore.set(config.appStoreKeys.aiProviderSecrets, store);

    return {
      success: true,
      updatedAt: store[key].updatedAt,
      preview: store[key].preview,
    };
  },

  deleteProviderSecret(providerId: string) {
    const store = getSecretStore();
    delete store[getSecretStorageKey(providerId)];
    appStore.set(config.appStoreKeys.aiProviderSecrets, store);
    return { success: true };
  },

  getProviderSecretStatus(providerId: string) {
    const key = getSecretStorageKey(providerId);
    const store = getSecretStore();
    const record = store[key];
    let preview = record?.preview || null;
    if (record && !preview && safeStorage.isEncryptionAvailable()) {
      try {
        preview = maskApiKey(
          safeStorage.decryptString(Buffer.from(record.encrypted, "base64")),
        );
        store[key] = { ...record, preview };
        appStore.set(config.appStoreKeys.aiProviderSecrets, store);
      } catch {
        preview = "•••• ••••";
      }
    }

    return {
      configured: Boolean(record),
      encrypted: safeStorage.isEncryptionAvailable(),
      updatedAt: record?.updatedAt || null,
      preview: preview || (record ? "•••• ••••" : null),
    };
  },

  getProviderSecretValue(providerId: string) {
    return {
      success: true,
      apiKey: this.requireApiKey(providerId),
    };
  },
};

export const requireProviderApiKey = (providerId: string): string =>
  providerSecretVault.requireApiKey(providerId);
