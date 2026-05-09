import {
  access,
  copyFile,
  mkdir,
  readdir,
  rename,
  rm,
  stat,
} from "fs/promises";
import path from "path";
import { app } from "electron";
import config from "../../config";
import { appStore } from "../stores";

export interface StorageLayout {
  root: string;
  jobTasks: string;
  molds: string;
  products: string;
  quotationFiles: string;
  chatFiles: string;
  chatRelayBlobs: string;
  chatReceived: string;
}

const getConfiguredStorageRoot = (): string =>
  String(
    appStore?.get?.(config.appStoreKeys.sharedStorageRoot, "") || "",
  ).trim();

export const getDefaultStorageRoot = (): string => {
  if (app.isPackaged) {
    return path.resolve(path.join(app.getPath("userData"), "data", "uploads"));
  }

  const baseDir = process.env.RESOURCES_PATH || process.cwd();
  return path.resolve(path.join(baseDir, "data", "uploads"));
};

export const getLegacyStorageRoot = (): string => {
  const baseDir = app.isPackaged
    ? process.env.RESOURCES_PATH || process.resourcesPath || process.cwd()
    : process.env.RESOURCES_PATH || process.cwd();
  return path.resolve(path.join(baseDir, "data", "uploads"));
};

export const getEffectiveStorageRoot = (): string => {
  return path.resolve(getConfiguredStorageRoot() || getDefaultStorageRoot());
};

export const buildStorageLayout = (rootDir: string): StorageLayout => {
  const root = path.resolve(rootDir);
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

export const ensureStorageLayout = async (
  rootDir: string,
): Promise<StorageLayout> => {
  const layout = buildStorageLayout(rootDir);
  await Promise.all(
    Object.values(layout).map(async (dirPath) => {
      await mkdir(dirPath, { recursive: true });
    }),
  );
  return layout;
};

const moveFileWithFallback = async (
  sourcePath: string,
  targetPath: string,
): Promise<void> => {
  await mkdir(path.dirname(targetPath), { recursive: true });
  try {
    await rename(sourcePath, targetPath);
  } catch (error: any) {
    if (error?.code !== "EXDEV") throw error;
    await copyFile(sourcePath, targetPath);
    await rm(sourcePath, { force: true });
  }
};

const mergeDirectory = async (
  sourceDir: string,
  targetDir: string,
): Promise<void> => {
  if (sourceDir === targetDir) return;

  let sourceStats;
  try {
    sourceStats = await stat(sourceDir);
  } catch {
    return;
  }

  if (!sourceStats.isDirectory()) return;

  await mkdir(targetDir, { recursive: true });
  const entries = await readdir(sourceDir, { withFileTypes: true });

  for (const entry of entries) {
    const sourcePath = path.join(sourceDir, entry.name);
    const targetPath = path.join(targetDir, entry.name);
    if (entry.isDirectory()) {
      await mergeDirectory(sourcePath, targetPath);
      continue;
    }
    if (entry.isFile()) {
      await moveFileWithFallback(sourcePath, targetPath);
    }
  }

  await rm(sourceDir, { recursive: true, force: true });
};

const getMigrationMappings = (
  currentRoot: string,
  targetLayout: StorageLayout,
): Array<{ source: string; target: string }> => {
  const currentLayout = buildStorageLayout(currentRoot);
  const legacyRoot = getLegacyStorageRoot();
  const legacyUserDataRoot = path.resolve(
    path.join(app.getPath("userData"), "data", "uploads"),
  );
  const legacyChatRoot = path.resolve(
    path.join(app.getPath("userData"), "chat-received"),
  );

  const mappings: Array<{ source: string; target: string }> = [
    { source: currentLayout.jobTasks, target: targetLayout.jobTasks },
    { source: currentLayout.molds, target: targetLayout.molds },
    { source: currentLayout.products, target: targetLayout.products },
    {
      source: currentLayout.quotationFiles,
      target: targetLayout.quotationFiles,
    },
    { source: currentLayout.chatFiles, target: targetLayout.chatFiles },
    {
      source: currentLayout.chatRelayBlobs,
      target: targetLayout.chatRelayBlobs,
    },
    {
      source: currentLayout.chatReceived,
      target: targetLayout.chatReceived,
    },
    {
      source: path.join(legacyRoot, "job-tasks"),
      target: targetLayout.jobTasks,
    },
    { source: path.join(legacyRoot, "molds"), target: targetLayout.molds },
    {
      source: path.join(legacyRoot, "products"),
      target: targetLayout.products,
    },
    {
      source: path.join(legacyRoot, "quotation-files"),
      target: targetLayout.quotationFiles,
    },
    {
      source: path.join(legacyRoot, "chat-files"),
      target: targetLayout.chatFiles,
    },
    {
      source: path.join(legacyRoot, "chat", "files"),
      target: targetLayout.chatFiles,
    },
    {
      source: path.join(legacyRoot, "..", "chat-relay-blobs"),
      target: targetLayout.chatRelayBlobs,
    },
    {
      source: path.join(legacyRoot, "chat", "relay-blobs"),
      target: targetLayout.chatRelayBlobs,
    },
    {
      source: path.join(legacyRoot, "chat", "received"),
      target: targetLayout.chatReceived,
    },
    {
      source: path.join(legacyUserDataRoot, "job-tasks"),
      target: targetLayout.jobTasks,
    },
    {
      source: path.join(legacyUserDataRoot, "molds"),
      target: targetLayout.molds,
    },
    {
      source: path.join(legacyUserDataRoot, "products"),
      target: targetLayout.products,
    },
    {
      source: path.join(legacyUserDataRoot, "quotation-files"),
      target: targetLayout.quotationFiles,
    },
    {
      source: path.join(legacyUserDataRoot, "chat-files"),
      target: targetLayout.chatFiles,
    },
    {
      source: path.join(legacyUserDataRoot, "chat", "files"),
      target: targetLayout.chatFiles,
    },
    {
      source: path.join(legacyUserDataRoot, "chat", "relay-blobs"),
      target: targetLayout.chatRelayBlobs,
    },
    {
      source: path.join(legacyUserDataRoot, "chat", "received"),
      target: targetLayout.chatReceived,
    },
    { source: legacyChatRoot, target: targetLayout.chatReceived },
  ];

  return mappings;
};

const migrateIntoLayout = async (
  currentRoot: string,
  targetLayout: StorageLayout,
): Promise<void> => {
  const mappings = getMigrationMappings(currentRoot, targetLayout);
  const seen = new Set<string>();

  for (const mapping of mappings) {
    const source = path.resolve(mapping.source);
    const target = path.resolve(mapping.target);
    const key = `${source}=>${target}`;
    if (seen.has(key) || source === target) continue;
    seen.add(key);
    await mergeDirectory(source, target);
  }
};

export const validateStorageRoot = async (
  targetRoot: string,
): Promise<void> => {
  if (!targetRoot || !targetRoot.trim()) {
    throw new Error("存储根目录不能为空");
  }

  if (!path.isAbsolute(targetRoot)) {
    throw new Error("存储根目录必须是绝对路径");
  }

  const resolved = path.resolve(targetRoot);
  const currentRoot = getEffectiveStorageRoot();
  const userDataDir = path.resolve(app.getPath("userData"));

  if (resolved.startsWith(`${currentRoot}${path.sep}`)) {
    throw new Error("目标目录不能位于当前存储根目录内部");
  }

  if (resolved === app.getAppPath() || resolved.startsWith(app.getAppPath())) {
    throw new Error("目标目录不能位于应用程序目录内部");
  }

  if (
    resolved === userDataDir ||
    resolved.startsWith(path.join(userDataDir, "Cache")) ||
    resolved.startsWith(path.join(userDataDir, "Code Cache")) ||
    resolved.startsWith(path.join(userDataDir, "GPUCache")) ||
    resolved.startsWith(path.join(userDataDir, "Temp"))
  ) {
    throw new Error("目标目录不能使用应用缓存或临时目录");
  }

  await mkdir(resolved, { recursive: true });
  await access(resolved);
  await ensureStorageLayout(resolved);
};

export const applyStorageRootMigration = async (
  targetRoot: string,
): Promise<StorageLayout> => {
  const resolvedTarget = path.resolve(targetRoot);
  const currentRoot = getEffectiveStorageRoot();
  await validateStorageRoot(resolvedTarget);
  const nextLayout = await ensureStorageLayout(resolvedTarget);

  if (resolvedTarget === currentRoot) {
    return nextLayout;
  }

  await migrateIntoLayout(currentRoot, nextLayout);

  return nextLayout;
};

export const initializeStorageRoot = async () => {
  const configuredRoot = getConfiguredStorageRoot();
  const effectiveRoot = getEffectiveStorageRoot();
  const layout = await ensureStorageLayout(effectiveRoot);

  // 默认存储根目录从安装目录迁到 userData 后，启动时自动吸收旧版本遗留文件。
  await migrateIntoLayout(effectiveRoot, layout);

  return {
    configuredRoot,
    effectiveRoot,
    isUsingDefault: !configuredRoot,
    layout,
  };
};

export const getStorageRootConfigSnapshot = async () => {
  const configuredRoot = getConfiguredStorageRoot();
  const effectiveRoot = getEffectiveStorageRoot();
  const layout = await ensureStorageLayout(effectiveRoot);
  return {
    configuredRoot,
    effectiveRoot,
    isUsingDefault: !configuredRoot,
    layout,
  };
};
