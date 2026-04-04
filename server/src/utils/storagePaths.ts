import path from "path";

export const getLegacyUploadsRoot = (): string => {
  const baseDir = process.env.RESOURCES_PATH || process.cwd();
  return path.resolve(path.join(baseDir, "data", "uploads"));
};

export const getLegacyChatRelayBlobsRoot = (): string => {
  const baseDir = process.env.RESOURCES_PATH || process.cwd();
  return path.resolve(path.join(baseDir, "data", "chat-relay-blobs"));
};

export const getAppStorageRoot = (): string => {
  const configured = String(process.env.APP_STORAGE_ROOT || "").trim();
  return path.resolve(configured || getLegacyUploadsRoot());
};

export const getStorageLayout = () => {
  const root = getAppStorageRoot();
  return {
    root,
    jobTasks: path.join(root, "job-tasks"),
    molds: path.join(root, "molds"),
    products: path.join(root, "products"),
    quotationFiles: path.join(root, "quotation-files"),
    chatFiles: path.join(root, "chat", "files"),
    chatRelayBlobs: path.join(root, "chat", "relay-blobs"),
    chatReceived: path.join(root, "chat", "received"),
  };
};
