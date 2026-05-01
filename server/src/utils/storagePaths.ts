import path from "path";

export const getLegacyUploadsRoot = (): string => {
  const baseDir = process.env.RESOURCES_PATH || process.cwd();
  return path.resolve(path.join(baseDir, "data", "uploads"));
};

export const getDefaultUploadsRoot = (): string => {
  const userDataPath = String(process.env.APP_USER_DATA_PATH || "").trim();
  if (userDataPath) {
    return path.resolve(path.join(userDataPath, "data", "uploads"));
  }
  return getLegacyUploadsRoot();
};

export const getLegacyChatRelayBlobsRoot = (): string => {
  const baseDir = process.env.RESOURCES_PATH || process.cwd();
  return path.resolve(path.join(baseDir, "data", "chat-relay-blobs"));
};

export const getAppStorageRoot = (): string => {
  const configured = String(process.env.APP_STORAGE_ROOT || "").trim();
  return path.resolve(configured || getDefaultUploadsRoot());
};

export const getStorageLayout = () => {
  const root = getAppStorageRoot();
  return {
    root,
    jobTasks: path.join(root, "job-tasks"),
    molds: path.join(root, "molds"),
    products: path.join(root, "products"),
    quotationFiles: path.join(root, "quotation-files"),
    aiAssets: path.join(root, "ai", "assets"),
    chatFiles: path.join(root, "chat", "files"),
    chatRelayBlobs: path.join(root, "chat", "relay-blobs"),
    chatReceived: path.join(root, "chat", "received"),
  };
};
