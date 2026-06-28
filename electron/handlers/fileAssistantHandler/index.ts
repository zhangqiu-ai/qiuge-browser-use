import { createHash, randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import { createReadStream, createWriteStream } from "node:fs";
import {
  access,
  cp,
  mkdir,
  readdir,
  rename as renamePath,
  rm,
  stat,
  utimes,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import type { TLSSocket } from "node:tls";
import { app, shell } from "electron";
import {
  Client,
  type FileInfo,
  type ProgressInfo as FtpProgressInfo,
} from "basic-ftp";
import SftpClient, {
  type SftpListItem,
  type SftpFastTransferOptions,
} from "ssh2-sftp-client";
import config from "../../../config";
import {
  DAILY_QUOTA_BUCKETS,
  DEFAULT_DAILY_QUOTA_LIMITS,
  getDailyQuotaWindow,
  getLanTransferQuotaKey,
  type DailyQuotaBucketKey,
  type DailyQuotaSnapshot,
} from "../../../shared/ai/quota";
import { appStore } from "../../stores";
import { filesHandler } from "../filesHandler";
import type {
  FileAssistantSessionRestoreResult,
  FileAssistantSessionSnapshot,
  FileAssistantPathExistsResult,
  FileAssistantConnectionResult,
  FileAssistantConnectionState,
  FileAssistantConnectionType,
  FileAssistantQuotaContext,
  FileAssistantListOptions,
  FileAssistantSmbShareListResult,
  FileAssistantSite,
  FileEntryKind,
  FileSyncChange,
  FileSyncChangeAction,
  FileSyncRunHistoryItem,
  FileSyncRunResult,
  FileSyncRunStatus,
  FileSyncRunTrigger,
  FileSyncScanResult,
  FileSyncTask,
  LocalDriveItem,
  LocalEntry,
  PreviewDirectoryEntry,
  RemoteFilePreviewResult,
  RemoteDirectoryPreviewResult,
  RemoteEntry,
  TransferConflictAction,
  TransferConflictInspectionResult,
  TransferConflictResolution,
  TransferQueueItem,
  TransferQueueStatus,
  TrustedHostRecord,
} from "../../../frontend/types";

type ConnectionSitePayload = Pick<
  FileAssistantSite,
  | "id"
  | "name"
  | "connectionType"
  | "host"
  | "port"
  | "loginType"
  | "username"
  | "password"
  | "remotePath"
  | "localPath"
  | "comment"
  | "connection"
  | "transfer"
  | "options"
  | "ftp"
  | "smb"
>;

type ListEntriesResult<T> = {
  currentPath: string;
  entries: T[];
};

type NativeFileIconMap = Record<string, string>;

const WINDOWS_SHORTCUT_EXTENSION = ".lnk";
const nativeFileExtensionIconCache = new Map<string, string>();
const WINDOWS_SYSTEM_HIDDEN_NAMES = new Set([
  "$recycle.bin",
  "desktop.ini",
  "dumpstack.log.tmp",
  "hiberfil.sys",
  "pagefile.sys",
  "system volume information",
  "swapfile.sys",
  "thumbs.db",
]);

type RenameTarget = {
  path: string;
  kind: "file" | "directory";
};

type InternalTransferQueueItem = TransferQueueItem & {
  siteSnapshot?: ConnectionSitePayload;
  parentId?: string;
  conflictAction?: TransferConflictAction;
};

type BrowseConnection = {
  adapter: ProtocolAdapter;
  state: FileAssistantConnectionState;
  site: ConnectionSitePayload;
};

type QueueConnection = {
  adapter: ProtocolAdapter;
  site: ConnectionSitePayload;
};

type FileAssistantTrustRequest = {
  protocol: FileAssistantConnectionType;
  host: string;
  port: number;
  fingerprint: string;
};

class FileAssistantTrustError extends Error {
  trustRequest: FileAssistantTrustRequest;

  constructor(trustRequest: FileAssistantTrustRequest) {
    super("TRUST_REQUIRED");
    this.name = "FileAssistantTrustError";
    this.trustRequest = trustRequest;
  }
}

type ProgressHandler = (transferredBytes: number, totalBytes?: number) => void;

type RemoteFileStat = {
  size?: number;
  modifiedAt?: string;
};

type RawSftpClient = {
  utimes(
    path: string,
    atime: Date | number,
    mtime: Date | number,
    callback: (error?: Error | null) => void,
  ): void;
};

interface ProtocolAdapter {
  readonly protocol: FileAssistantConnectionType;
  connect(site: ConnectionSitePayload): Promise<{ currentPath: string }>;
  disconnect(): Promise<void>;
  pwd(): Promise<string>;
  list(path?: string): Promise<ListEntriesResult<RemoteEntry>>;
  mkdir(remotePath: string): Promise<void>;
  rename(fromPath: string, toPath: string): Promise<void>;
  delete(targets: RenameTarget[]): Promise<void>;
  stat(remotePath: string): Promise<RemoteFileStat>;
  setModifiedTime(remotePath: string, modifiedAt: string): Promise<void>;
  uploadFile(
    localPath: string,
    remotePath: string,
    onProgress?: ProgressHandler,
  ): Promise<void>;
  downloadFile(
    remotePath: string,
    localPath: string,
    onProgress?: ProgressHandler,
  ): Promise<void>;
}

const {
  appStoreKeys: {
    fileAssistantLastSession,
    fileAssistantQuotaPolicyCache,
    fileAssistantQuotaUsage,
    fileAssistantRecentConnections,
    fileAssistantSyncBaselines,
    fileAssistantSyncHistory,
    fileAssistantSyncTasks,
    fileAssistantTransferQueue,
    fileAssistantTrustedHosts,
  },
} = config;

type StoredQuotaUsage = Record<
  string,
  Partial<Record<DailyQuotaBucketKey, { date: string; used: number }>>
>;

type StoredQuotaPolicyCache = Record<
  string,
  {
    limits: Partial<Record<DailyQuotaBucketKey, number>>;
    updatedAt: string;
  }
>;

type FileSyncFingerprint = {
  kind: FileEntryKind;
  size: number;
  modifiedAt?: string;
};

type FileSyncBaseline = Record<
  string,
  {
    local?: FileSyncFingerprint;
    remote?: FileSyncFingerprint;
  }
>;

type FileSyncEntry = FileSyncFingerprint & {
  name: string;
  path: string;
};

type FileSyncEntryMap = Map<string, FileSyncEntry>;

const SYNC_TIME_TOLERANCE_MS = 60_000;
const SYNC_HISTORY_LIMIT = 120;
const SYNC_SCHEDULER_INTERVAL_MS = 60_000;
const DEFAULT_SYNC_INTERVAL_MINUTES = 60;

const createEmptySyncSummary = (): Record<FileSyncChangeAction, number> => ({
  upload: 0,
  download: 0,
  "delete-local": 0,
  "delete-remote": 0,
  conflict: 0,
  skip: 0,
});

const localQuotaAccountId = (accountId?: string) =>
  (accountId || "local").trim() || "local";

const countTransferFiles = (items: InternalTransferQueueItem[]) =>
  items.filter((item) => item.itemType === "file").length;

const toErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Unknown error";

const toPosixPath = (input: string) =>
  input.replace(/\\/g, "/").replace(/\/+/g, "/");

const joinRemotePath = (basePath: string, name: string) => {
  if (!basePath || basePath === "/") {
    return `/${name}`.replace(/\/+/g, "/");
  }
  return `${basePath.replace(/\/$/, "")}/${name}`.replace(/\/+/g, "/");
};

const sortEntries = <T extends { kind: string; name: string }>(entries: T[]) =>
  [...entries].sort((left, right) => {
    if (left.kind === right.kind) {
      return left.name.localeCompare(right.name, "zh-CN");
    }
    if (left.kind === "directory") return -1;
    if (right.kind === "directory") return 1;
    return left.name.localeCompare(right.name, "zh-CN");
  });

const formatModeSegment = (value: number) =>
  `${value & 4 ? "r" : "-"}${value & 2 ? "w" : "-"}${value & 1 ? "x" : "-"}`;

const formatFsPermissions = (mode: number) =>
  `${formatModeSegment((mode >> 6) & 7)}${formatModeSegment((mode >> 3) & 7)}${formatModeSegment(mode & 7)}`;

const defaultLocalPath = () => os.homedir();

const parseModifiedAt = (modifiedAt: string, targetPath: string) => {
  const parsed = new Date(modifiedAt);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid modified time for ${targetPath}: ${modifiedAt}`);
  }
  return parsed;
};

const normalizeModifiedAt = (modifiedAt?: string | Date | number) => {
  if (!modifiedAt) {
    return undefined;
  }
  const parsed = modifiedAt instanceof Date ? modifiedAt : new Date(modifiedAt);
  if (Number.isNaN(parsed.getTime())) {
    return undefined;
  }
  return parsed.toISOString();
};

const formatFtpModifiedAt = (value: Date) => {
  const pad = (part: number) => part.toString().padStart(2, "0");
  return [
    value.getUTCFullYear().toString().padStart(4, "0"),
    pad(value.getUTCMonth() + 1),
    pad(value.getUTCDate()),
    pad(value.getUTCHours()),
    pad(value.getUTCMinutes()),
    pad(value.getUTCSeconds()),
  ].join("");
};

const getLocalDriveEntries = async (): Promise<LocalDriveItem[]> => {
  if (process.platform !== "win32") {
    return [];
  }

  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
  const results = await Promise.all(
    letters.map(async (letter) => {
      const drivePath = `${letter}:\\`;
      try {
        await access(drivePath);
        const driveStat = await stat(drivePath);
        if (!driveStat.isDirectory()) {
          return null;
        }
        return {
          path: drivePath,
          label: `${letter}:`,
        } satisfies LocalDriveItem;
      } catch {
        return null;
      }
    }),
  );

  return results.filter(Boolean) as LocalDriveItem[];
};

const pathExists = async (targetPath: string) => {
  try {
    await access(targetPath);
    return true;
  } catch {
    return false;
  }
};

const execFileHidden = (command: string, args: string[]) =>
  new Promise<{ stdout: string; stderr: string }>((resolve, reject) => {
    execFile(command, args, { windowsHide: true }, (error, stdout, stderr) => {
      if (error) {
        reject(
          new Error(
            (stderr || error.message || "Command failed").toString().trim(),
          ),
        );
        return;
      }
      resolve({
        stdout: stdout.toString(),
        stderr: stderr.toString(),
      });
    });
  });

const copyFileWithProgress = async (
  sourcePath: string,
  targetPath: string,
  onProgress?: ProgressHandler,
) => {
  await ensureLocalDirectory(path.dirname(targetPath));
  const sourceStats = await stat(sourcePath);
  let transferredBytes = 0;
  await pipeline(
    createReadStream(sourcePath).on("data", (chunk: Buffer | string) => {
      transferredBytes +=
        typeof chunk === "string" ? Buffer.byteLength(chunk) : chunk.length;
      onProgress?.(transferredBytes, sourceStats.size);
    }),
    createWriteStream(targetPath),
  );
  onProgress?.(sourceStats.size, sourceStats.size);
};

const normalizeSmbRemotePath = (input?: string) => {
  const trimmed = (input || "").trim();
  if (!trimmed || trimmed === "." || trimmed === "/") {
    return "/";
  }

  const normalized = toPosixPath(trimmed.replace(/^[a-zA-Z]:/, ""));
  const segments: string[] = [];
  for (const segment of normalized.split("/")) {
    if (!segment || segment === ".") {
      continue;
    }
    if (segment === "..") {
      segments.pop();
      continue;
    }
    segments.push(segment);
  }
  return segments.length > 0 ? `/${segments.join("/")}` : "/";
};

const parseSmbLocation = (value?: string) => {
  const trimmed = (value || "").trim();
  if (!trimmed) {
    return null;
  }

  const withoutScheme = trimmed.replace(/^smb:\/\//i, "");
  const normalized = withoutScheme.replace(/\\/g, "/").replace(/^\/+/, "");
  const segments = normalized.split("/").filter(Boolean);
  if (segments.length < 2) {
    return null;
  }
  const authority = segments[0];
  const hostSource = authority.includes("@")
    ? authority.slice(authority.lastIndexOf("@") + 1)
    : authority;
  return {
    host: hostSource.replace(/:\d+$/, ""),
    shareName: segments[1],
    remotePath: normalizeSmbRemotePath(segments.slice(2).join("/")),
  };
};

type SmbShareErrorCode =
  | "unsupported-platform"
  | "missing-host"
  | "auth-failed"
  | "host-unreachable"
  | "session-conflict"
  | "unknown";

const getSmbAuthMode = (site: ConnectionSitePayload) =>
  site.smb?.authMode ||
  (site.username || site.password || site.smb?.domain ? "account" : "system");

const normalizeSmbHostInput = (value?: string) => {
  const trimmed = (value || "").trim();
  if (!trimmed) {
    return "";
  }
  const parsed = parseSmbLocation(trimmed);
  if (parsed?.host) {
    return parsed.host;
  }
  return trimmed
    .replace(/^smb:\/\//i, "")
    .replace(/\\/g, "/")
    .replace(/^\/+|\/+$/g, "")
    .split("/")[0]
    .replace(/:\d+$/, "")
    .trim();
};

const classifySmbErrorCode = (error: unknown): SmbShareErrorCode => {
  const message = toErrorMessage(error).toLowerCase();
  if (
    message.includes("1219") ||
    message.includes("multiple connections") ||
    message.includes("多重连接")
  ) {
    return "session-conflict";
  }
  if (
    message.includes("access is denied") ||
    message.includes("logon failure") ||
    message.includes("denied") ||
    message.includes("拒绝访问") ||
    message.includes("登录失败")
  ) {
    return "auth-failed";
  }
  if (
    message.includes("network path was not found") ||
    message.includes("53") ||
    message.includes("找不到网络路径") ||
    message.includes("host")
  ) {
    return "host-unreachable";
  }
  return "unknown";
};

const isAdministrativeSmbShare = (name: string) =>
  /^[A-Za-z]\$$/.test(name) || /^(ADMIN|IPC)\$$/i.test(name);

const parseNetViewShares = (output: string) => {
  const lines = output.split(/\r?\n/);
  const dividerIndex = lines.findIndex((line) => /^-+/.test(line.trim()));
  const candidateLines =
    dividerIndex >= 0 ? lines.slice(dividerIndex + 1) : lines;
  return candidateLines
    .map((line) => line.trim())
    .filter(Boolean)
    .filter(
      (line) =>
        !/command completed successfully/i.test(line) &&
        !/命令成功完成/.test(line),
    )
    .map((line) => {
      const [name, , ...commentParts] = line.split(/\s{2,}/);
      return {
        name: (name || "").trim(),
        comment: commentParts.join(" ").trim() || undefined,
      };
    })
    .filter((item) => item.name && !isAdministrativeSmbShare(item.name))
    .sort((left, right) => left.name.localeCompare(right.name, "zh-CN"));
};

const normalizeListOptions = (
  options?: FileAssistantListOptions,
  site?: Pick<FileAssistantSite, "options"> | ConnectionSitePayload,
): Required<FileAssistantListOptions> => ({
  showHiddenFiles: Boolean(
    options?.showHiddenFiles ?? site?.options?.showHiddenFiles ?? false,
  ),
});

const isHiddenEntryName = (name: string) => {
  const trimmed = name.trim();
  if (!trimmed || trimmed === "." || trimmed === "..") {
    return true;
  }

  const normalized = trimmed.toLowerCase();
  return (
    trimmed.startsWith(".") ||
    trimmed.startsWith("~$") ||
    WINDOWS_SYSTEM_HIDDEN_NAMES.has(normalized)
  );
};

const readWindowsAttributes = (targetPath: string) =>
  new Promise<string | null>((resolve) => {
    execFile("attrib", [targetPath], { windowsHide: true }, (error, stdout) => {
      if (error) {
        resolve(null);
        return;
      }
      resolve(stdout);
    });
  });

const isWindowsHiddenOrSystemPath = async (targetPath: string) => {
  if (process.platform !== "win32") {
    return false;
  }

  const stdout = await readWindowsAttributes(targetPath);
  const attributeSegment = stdout?.split(/\r?\n/)[0]?.slice(0, 12) || "";
  return /[HS]/i.test(attributeSegment);
};

const filterRemoteEntriesForVisibility = <T extends RemoteEntry>(
  entries: T[],
  options?: FileAssistantListOptions,
) => {
  if (normalizeListOptions(options).showHiddenFiles) {
    return entries;
  }
  return entries.filter((entry) => !isHiddenEntryName(entry.name));
};

const filterLocalEntriesForVisibility = async <T extends LocalEntry>(
  entries: T[],
  options?: FileAssistantListOptions,
) => {
  if (normalizeListOptions(options).showHiddenFiles) {
    return entries;
  }

  const nameFilteredEntries = entries.filter(
    (entry) => !isHiddenEntryName(entry.name),
  );

  if (process.platform !== "win32") {
    return nameFilteredEntries;
  }

  const visibilityResults = await Promise.all(
    nameFilteredEntries.map(async (entry) =>
      (await isWindowsHiddenOrSystemPath(entry.path)) ? null : entry,
    ),
  );

  return visibilityResults.filter(Boolean) as T[];
};

const getPreviewCacheRoot = () =>
  path.join(os.tmpdir(), "qiuge-browser-use", "file-assistant-preview");

const REMOTE_DIRECTORY_PREVIEW_LIMIT = 200;

const toPreviewDirectoryEntries = (
  entries: RemoteEntry[],
): PreviewDirectoryEntry[] =>
  sortEntries(
    entries.slice(0, REMOTE_DIRECTORY_PREVIEW_LIMIT).map((entry) => ({
      name: entry.name,
      path: entry.path,
      kind: entry.kind === "directory" ? "directory" : "file",
      size: entry.size,
      modifiedAt: entry.modifiedAt,
    })),
  );

const buildPreviewFilePath = (
  siteId: string,
  remotePath: string,
  fileName: string,
) => {
  const hash = createHash("sha1")
    .update(`${siteId}:${remotePath}`)
    .digest("hex")
    .slice(0, 12);
  const ext = path.extname(fileName || remotePath);
  const base = path.basename(fileName || remotePath, ext) || "preview";
  const safeBase = base.replace(/[\\/:*?"<>|]+/g, "_").trim() || "preview";
  return path.join(getPreviewCacheRoot(), siteId, `${safeBase}-${hash}${ext}`);
};

const buildRemotePreviewCacheKey = (
  siteId: string,
  remotePath: string,
  metadata?: { size?: number; modifiedAt?: string },
) =>
  [
    siteId,
    remotePath,
    metadata?.size ?? "size-unknown",
    metadata?.modifiedAt ?? "mtime-unknown",
  ].join(":");

const ensureLocalDirectory = async (targetPath: string) => {
  await mkdir(targetPath, { recursive: true });
};

const setLocalModifiedTime = async (targetPath: string, modifiedAt: string) => {
  const parsed = parseModifiedAt(modifiedAt, targetPath);
  await utimes(targetPath, parsed, parsed);
};

const isPermissionDeniedError = (error: unknown) => {
  if (!(error instanceof Error)) {
    return false;
  }

  return (
    "code" in error &&
    (error.code === "EPERM" ||
      error.code === "EACCES" ||
      error.code === "EBUSY" ||
      error.code === "EISDIR")
  );
};

const isMissingPathError = (error: unknown) => {
  if (!(error instanceof Error)) {
    return false;
  }

  if ("code" in error && error.code === "ENOENT") {
    return true;
  }

  const message = error.message.toLowerCase();
  return (
    message.includes("no such file") ||
    message.includes("not found") ||
    message.includes("does not exist") ||
    message.includes("not exist") ||
    message.includes("enoent")
  );
};

const getLocalPathInfo = async (
  targetPath: string,
): Promise<FileAssistantPathExistsResult> => {
  try {
    const targetStat = await stat(targetPath);
    return {
      exists: true,
      kind: targetStat.isDirectory()
        ? "directory"
        : targetStat.isSymbolicLink()
          ? "symlink"
          : targetStat.isFile()
            ? "file"
            : "unknown",
    };
  } catch (error) {
    if (isMissingPathError(error) || isPermissionDeniedError(error)) {
      return {
        exists: false,
      };
    }
    throw error;
  }
};

const getRemoteParentPath = (targetPath: string) => {
  const normalized = toPosixPath(targetPath || "/") || "/";
  if (normalized === "/") {
    return {
      parentPath: "/",
      name: "",
    };
  }
  return {
    parentPath: path.posix.dirname(normalized) || "/",
    name: path.posix.basename(normalized),
  };
};

const resolveCopyTargetPath = async (sourcePath: string) => {
  const parsed = path.parse(sourcePath);
  let index = 1;
  while (index < 1000) {
    const suffix = index === 1 ? " copy" : ` copy ${index}`;
    const candidatePath = path.join(
      parsed.dir,
      `${parsed.name}${suffix}${parsed.ext}`,
    );
    if (!(await pathExists(candidatePath))) {
      return candidatePath;
    }
    index += 1;
  }
  throw new Error("Unable to create duplicate path");
};

const resolveCopyTargetPathInDirectory = async (
  sourcePath: string,
  targetDirectory: string,
) => {
  const parsed = path.parse(sourcePath);
  const baseCandidate = path.join(
    targetDirectory,
    `${parsed.name}${parsed.ext}`,
  );

  if (!(await pathExists(baseCandidate))) {
    return baseCandidate;
  }

  let index = 1;
  while (index < 1000) {
    const suffix = index === 1 ? " copy" : ` copy ${index}`;
    const candidatePath = path.join(
      targetDirectory,
      `${parsed.name}${suffix}${parsed.ext}`,
    );
    if (!(await pathExists(candidatePath))) {
      return candidatePath;
    }
    index += 1;
  }

  throw new Error("Unable to create duplicate path");
};

const getLocalEntries = async (
  targetPath?: string,
  options?: FileAssistantListOptions,
): Promise<ListEntriesResult<LocalEntry>> => {
  const resolvedPath = path.resolve(targetPath || defaultLocalPath());
  const currentPath = (await pathExists(resolvedPath))
    ? resolvedPath
    : defaultLocalPath();
  const dirEntries = await readdir(currentPath, { withFileTypes: true });
  const entries = (
    await Promise.all(
      dirEntries.map(async (entry) => {
        const entryPath = path.join(currentPath, entry.name);
        try {
          const entryStat = await stat(entryPath);
          return {
            name: entry.name,
            path: entryPath,
            kind: entry.isDirectory()
              ? "directory"
              : entry.isSymbolicLink()
                ? "symlink"
                : entry.isFile()
                  ? "file"
                  : "unknown",
            size: entryStat.isDirectory() ? 0 : entryStat.size,
            modifiedAt: entryStat.mtime.toISOString(),
            permissionsSummary: formatFsPermissions(entryStat.mode),
          } satisfies LocalEntry;
        } catch (error) {
          if (isPermissionDeniedError(error) || isMissingPathError(error)) {
            return null;
          }
          throw error;
        }
      }),
    )
  ).filter(Boolean) as LocalEntry[];

  const visibleEntries = await filterLocalEntriesForVisibility(
    entries,
    options,
  );

  return {
    currentPath,
    entries: sortEntries(visibleEntries),
  };
};

const nativeFileIconCache = new Map<string, string>();

const normalizeFileIconExtension = (extension: string) =>
  extension
    .trim()
    .toLowerCase()
    .replace(/^\.+/, "")
    .replace(/[^a-z0-9]/g, "");

const isWindowsDriveRoot = (filePath: string) => {
  if (process.platform !== "win32") {
    return false;
  }

  const resolvedPath = path.resolve(filePath);
  return (
    path.parse(resolvedPath).root.toLowerCase() === resolvedPath.toLowerCase()
  );
};

const canUseNativeIconPath = async (filePath: string) => {
  try {
    const entryStat = await stat(filePath);
    return !entryStat.isDirectory() || isWindowsDriveRoot(filePath);
  } catch {
    return true;
  }
};

const getShortcutIconCandidates = (filePath: string) => {
  if (
    process.platform !== "win32" ||
    path.extname(filePath).toLowerCase() !== WINDOWS_SHORTCUT_EXTENSION
  ) {
    return null;
  }

  try {
    const shortcut = shell.readShortcutLink(filePath);
    return [shortcut.target, shortcut.icon].filter(
      (candidate): candidate is string => Boolean(candidate),
    );
  } catch (error) {
    console.warn("Failed to resolve Windows shortcut icon:", filePath, error);
    return [];
  }
};

const getNativeFileIcons = async (
  filePaths: string[],
): Promise<NativeFileIconMap> => {
  const uniquePaths = Array.from(
    new Set(filePaths.filter((filePath) => typeof filePath === "string")),
  ).filter((filePath) => filePath.length > 0);

  const iconEntries = await Promise.all(
    uniquePaths.map(async (filePath) => {
      const cachedIcon = nativeFileIconCache.get(filePath);
      if (cachedIcon) {
        return [filePath, cachedIcon] as const;
      }

      const shortcutCandidates = getShortcutIconCandidates(filePath);
      const candidatePaths = shortcutCandidates ?? [filePath];

      for (const candidatePath of candidatePaths) {
        if (!(await canUseNativeIconPath(candidatePath))) {
          continue;
        }

        try {
          const icon = await app.getFileIcon(candidatePath, { size: "small" });
          if (icon.isEmpty()) {
            continue;
          }
          const dataUrl = icon.toDataURL();
          nativeFileIconCache.set(filePath, dataUrl);
          return [filePath, dataUrl] as const;
        } catch (error) {
          console.warn(
            "Failed to load native file icon:",
            candidatePath,
            error,
          );
        }
      }

      return null;
    }),
  );

  return Object.fromEntries(
    iconEntries.filter(Boolean) as Array<readonly [string, string]>,
  );
};

const getNativeFileExtensionIcons = async (
  extensions: string[],
): Promise<NativeFileIconMap> => {
  const normalizedExtensions = Array.from(
    new Set(
      extensions
        .filter((extension) => typeof extension === "string")
        .map(normalizeFileIconExtension),
    ),
  ).filter(Boolean);

  const probeDirectory = path.join(
    os.tmpdir(),
    "qiuge-browser-use-icon-probes",
  );
  await mkdir(probeDirectory, { recursive: true });

  const iconEntries = await Promise.all(
    normalizedExtensions.map(async (extension) => {
      const cachedIcon = nativeFileExtensionIconCache.get(extension);
      if (cachedIcon) {
        return [extension, cachedIcon] as const;
      }

      const probePath = path.join(
        probeDirectory,
        `qiuge-icon-probe.${extension}`,
      );

      try {
        await writeFile(probePath, "");
        const icon = await app.getFileIcon(probePath, { size: "small" });
        if (icon.isEmpty()) {
          return null;
        }
        const dataUrl = icon.toDataURL();
        nativeFileExtensionIconCache.set(extension, dataUrl);
        return [extension, dataUrl] as const;
      } catch (error) {
        console.warn(
          "Failed to load native file extension icon:",
          extension,
          error,
        );
        return null;
      }
    }),
  );

  return Object.fromEntries(
    iconEntries.filter(Boolean) as Array<readonly [string, string]>,
  );
};

const flattenLocalDirectory = async (
  sourceDir: string,
): Promise<Array<{ type: "directory" | "file"; sourcePath: string }>> => {
  const items: Array<{ type: "directory" | "file"; sourcePath: string }> = [];
  const walk = async (dirPath: string) => {
    items.push({ type: "directory", sourcePath: dirPath });
    const children = await readdir(dirPath, { withFileTypes: true });
    for (const child of children) {
      const childPath = path.join(dirPath, child.name);
      if (child.isDirectory()) {
        await walk(childPath);
      } else if (child.isFile()) {
        items.push({ type: "file", sourcePath: childPath });
      }
    }
  };

  await walk(sourceDir);
  return items;
};

const normalizeSyncRelativePath = (value: string) =>
  toPosixPath(value).replace(/^\/+/, "");

const buildRemoteChildPath = (rootPath: string, relativePath: string) =>
  relativePath
    ? joinRemotePath(rootPath || "/", normalizeSyncRelativePath(relativePath))
    : rootPath || "/";

const buildLocalChildPath = (rootPath: string, relativePath: string) =>
  relativePath ? path.join(rootPath, ...relativePath.split("/")) : rootPath;

const toSyncFingerprint = (
  entry: Pick<LocalEntry | RemoteEntry, "kind" | "size" | "modifiedAt">,
): FileSyncFingerprint => ({
  kind: entry.kind,
  size: entry.kind === "directory" ? 0 : entry.size || 0,
  modifiedAt: normalizeModifiedAt(entry.modifiedAt),
});

const getModifiedAtTime = (value?: string) => {
  if (!value) return 0;
  const parsed = new Date(value).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
};

const isSyncFingerprintDifferent = (
  left?: FileSyncFingerprint,
  right?: FileSyncFingerprint,
) => {
  if (!left || !right) {
    return Boolean(left || right);
  }
  if (left.kind !== right.kind) {
    return true;
  }
  if (left.kind === "directory" && right.kind === "directory") {
    return false;
  }
  if (left.size !== right.size) {
    return true;
  }
  return (
    Math.abs(
      getModifiedAtTime(left.modifiedAt) - getModifiedAtTime(right.modifiedAt),
    ) > SYNC_TIME_TOLERANCE_MS
  );
};

const hasSyncSideChanged = (
  current: FileSyncFingerprint | undefined,
  baseline: FileSyncFingerprint | undefined,
) => {
  if (!baseline) {
    return Boolean(current);
  }
  return isSyncFingerprintDifferent(current, baseline);
};

const summarizeSyncChanges = (changes: FileSyncChange[]) => {
  const summary = createEmptySyncSummary();
  changes.forEach((change) => {
    summary[change.action] += 1;
  });
  return summary;
};

const calculateNextSyncRunAt = (
  intervalMinutes: number,
  fromDate = new Date(),
) =>
  new Date(
    fromDate.getTime() +
      Math.max(1, intervalMinutes || DEFAULT_SYNC_INTERVAL_MINUTES) * 60 * 1000,
  ).toISOString();

const createFingerprintId = (
  protocol: FileAssistantConnectionType,
  host: string,
  port: number,
) => `${protocol}:${host}:${port}`;

class FtpProtocolAdapter implements ProtocolAdapter {
  readonly protocol: FileAssistantConnectionType;

  private client = new Client();
  private currentPath = "/";
  constructor(
    protocol: "ftp" | "ftps",
    private trustStore: TrustedHostStore,
  ) {
    this.protocol = protocol;
  }

  async connect(site: ConnectionSitePayload) {
    this.client.close();
    this.client = new Client(site.transfer.connectTimeoutMs || 20000);
    await this.client.access({
      host: site.host,
      port: site.port || (this.protocol === "ftps" ? 21 : 21),
      user:
        site.loginType === "anonymous"
          ? "anonymous"
          : site.username || "anonymous",
      password:
        site.loginType === "anonymous" ? "guest" : site.password || "guest",
      secure: this.protocol === "ftps",
      secureOptions:
        this.protocol === "ftps"
          ? {
              rejectUnauthorized: false,
            }
          : undefined,
    });

    if (this.protocol === "ftps") {
      const socket = this.client.ftp.socket as TLSSocket | undefined;
      const certificate = socket?.getPeerCertificate?.(true);
      const fingerprint =
        typeof certificate?.fingerprint256 === "string"
          ? certificate.fingerprint256
          : "";
      const trustedFingerprint = this.trustStore.findFingerprint(
        this.protocol,
        site.host,
        site.port,
      );

      if (fingerprint) {
        const isAuthorized = socket?.authorized ?? false;
        const hasMatchingTrust =
          !!trustedFingerprint && trustedFingerprint === fingerprint;

        if (!isAuthorized && !hasMatchingTrust) {
          await this.disconnect();
          throw new FileAssistantTrustError({
            protocol: this.protocol,
            host: site.host,
            port: site.port,
            fingerprint,
          });
        }

        if (trustedFingerprint && trustedFingerprint !== fingerprint) {
          await this.disconnect();
          throw new FileAssistantTrustError({
            protocol: this.protocol,
            host: site.host,
            port: site.port,
            fingerprint,
          });
        }
      }
    }

    const requestedPath = site.remotePath?.trim();
    if (requestedPath) {
      await this.client.cd(requestedPath);
    }

    this.currentPath = await this.client.pwd();
    return { currentPath: this.currentPath };
  }

  async disconnect() {
    try {
      this.client.close();
    } catch {
      // ignore close errors
    }
  }

  async pwd() {
    this.currentPath = await this.client.pwd();
    return this.currentPath;
  }

  async list(remotePath?: string): Promise<ListEntriesResult<RemoteEntry>> {
    const nextPath = remotePath?.trim() || (await this.pwd());
    const files: FileInfo[] = await this.client.list(nextPath);
    if (remotePath?.trim()) {
      this.currentPath = nextPath;
    } else {
      this.currentPath = await this.client.pwd();
    }

    return {
      currentPath: this.currentPath,
      entries: sortEntries(files.map((entry) => this.mapFileInfo(entry))),
    };
  }

  async mkdir(remotePath: string) {
    await this.client.ensureDir(remotePath);
    this.currentPath = await this.client.pwd();
  }

  async rename(fromPath: string, toPath: string) {
    await this.client.rename(fromPath, toPath);
  }

  async delete(targets: RenameTarget[]) {
    for (const target of targets) {
      if (target.kind === "directory") {
        await this.client.removeDir(target.path);
      } else {
        await this.client.remove(target.path, true);
      }
    }
  }

  async stat(remotePath: string) {
    const result: RemoteFileStat = {};
    try {
      result.size = await this.client.size(remotePath);
    } catch {
      // ignore missing SIZE support
    }
    try {
      result.modifiedAt = (await this.client.lastMod(remotePath)).toISOString();
    } catch {
      // ignore missing MDTM support
    }
    return result;
  }

  async setModifiedTime(remotePath: string, modifiedAt: string) {
    const ftpClient = this.client as Client & {
      protectWhitespace: (path: string) => Promise<string>;
    };
    const validPath = await ftpClient.protectWhitespace(remotePath);
    const timestamp = formatFtpModifiedAt(
      parseModifiedAt(modifiedAt, remotePath),
    );
    await this.client.send(`MFMT ${timestamp} ${validPath}`);
  }

  async uploadFile(
    localPath: string,
    remotePath: string,
    onProgress?: ProgressHandler,
  ) {
    const localStats = await stat(localPath);
    this.client.trackProgress((info: FtpProgressInfo) => {
      onProgress?.(info.bytesOverall, localStats.size);
    });
    await this.client.uploadFrom(localPath, remotePath);
    this.client.trackProgress();
  }

  async downloadFile(
    remotePath: string,
    localPath: string,
    onProgress?: ProgressHandler,
  ) {
    const remoteStats = await this.stat(remotePath);
    this.client.trackProgress((info: FtpProgressInfo) => {
      onProgress?.(info.bytesOverall, remoteStats.size);
    });
    await ensureLocalDirectory(path.dirname(localPath));
    await this.client.downloadTo(localPath, remotePath);
    this.client.trackProgress();
  }

  private mapFileInfo(entry: FileInfo): RemoteEntry {
    const permissions = entry.permissions
      ? `${formatModeSegment(entry.permissions.user)}${formatModeSegment(entry.permissions.group)}${formatModeSegment(entry.permissions.world)}`
      : undefined;

    return {
      name: entry.name,
      path: joinRemotePath(this.currentPath, entry.name),
      kind: entry.isDirectory
        ? "directory"
        : entry.isSymbolicLink
          ? "symlink"
          : entry.isFile
            ? "file"
            : "unknown",
      size: entry.size || 0,
      modifiedAt: entry.modifiedAt
        ? entry.modifiedAt.toISOString()
        : entry.rawModifiedAt || undefined,
      permissionsSummary: permissions,
      owner: entry.user,
      group: entry.group,
    };
  }
}

class SftpProtocolAdapter implements ProtocolAdapter {
  readonly protocol = "sftp" as const;

  private client: SftpClient | null = null;
  private currentPath = "/";

  constructor(private trustStore: TrustedHostStore) {}

  async connect(site: ConnectionSitePayload) {
    let fingerprint = "";
    const trustedFingerprint = this.trustStore.findFingerprint(
      "sftp",
      site.host,
      site.port,
    );

    this.client = new SftpClient(`file-assistant-${site.id}`);

    try {
      await this.client.connect({
        host: site.host,
        port: site.port || 22,
        username:
          site.loginType === "anonymous"
            ? "anonymous"
            : site.username || "anonymous",
        password:
          site.loginType === "anonymous" ? "guest" : site.password || "guest",
        readyTimeout: site.connection.readyTimeoutMs || 20000,
        keepaliveInterval: Math.max(site.transfer.keepAliveSeconds, 0) * 1000,
        keepaliveCountMax: 3,
        promiseLimit: 1,
        strictVendor: true,
        hostHash: "sha256",
        hostVerifier: (hashedKey) => {
          fingerprint = hashedKey;
          if (!trustedFingerprint) {
            return false;
          }
          return trustedFingerprint === hashedKey;
        },
      });
    } catch (error) {
      if (fingerprint && trustedFingerprint !== fingerprint) {
        await this.disconnect();
        throw new FileAssistantTrustError({
          protocol: "sftp",
          host: site.host,
          port: site.port,
          fingerprint,
        });
      }
      throw error;
    }

    const requestedPath = site.remotePath?.trim();
    this.currentPath = requestedPath
      ? await this.client.realPath(requestedPath)
      : await this.client.cwd();
    return { currentPath: this.currentPath || "/" };
  }

  async disconnect() {
    if (!this.client) {
      return;
    }
    try {
      await this.client.end();
    } catch {
      // ignore close errors
    } finally {
      this.client = null;
    }
  }

  async pwd() {
    this.ensureConnected();
    this.currentPath = ((await this.client?.cwd()) || this.currentPath || "/")
      .toString()
      .trim();
    return this.currentPath || "/";
  }

  async list(remotePath?: string) {
    this.ensureConnected();
    const currentPath =
      remotePath?.trim() ||
      this.currentPath ||
      (await this.client?.cwd()) ||
      "/";
    const list = await this.client?.list(currentPath);
    this.currentPath = currentPath;
    return {
      currentPath,
      entries: sortEntries(
        (list || []).map((entry) => this.mapListItem(entry)),
      ),
    };
  }

  async mkdir(remotePath: string) {
    this.ensureConnected();
    await this.client?.mkdir(remotePath, true);
  }

  async rename(fromPath: string, toPath: string) {
    this.ensureConnected();
    await this.client?.rename(fromPath, toPath);
  }

  async delete(targets: RenameTarget[]) {
    this.ensureConnected();
    for (const target of targets) {
      if (target.kind === "directory") {
        await this.client?.rmdir(target.path, true);
      } else {
        await this.client?.delete(target.path, true);
      }
    }
  }

  async stat(remotePath: string) {
    this.ensureConnected();
    const info = await this.client?.stat(remotePath);
    return {
      size: info?.size,
      modifiedAt: normalizeModifiedAt(info?.modifyTime),
    };
  }

  async setModifiedTime(remotePath: string, modifiedAt: string) {
    this.ensureConnected();
    const sftpClient = this.client as SftpClient & { sftp?: RawSftpClient };
    const rawSftp = sftpClient.sftp;
    if (!rawSftp) {
      throw new Error("SFTP connection is not established");
    }
    const parsed = parseModifiedAt(modifiedAt, remotePath);
    await new Promise<void>((resolve, reject) => {
      rawSftp.utimes(remotePath, parsed, parsed, (error) => {
        if (error) {
          reject(error);
          return;
        }
        resolve();
      });
    });
  }

  async uploadFile(
    localPath: string,
    remotePath: string,
    onProgress?: ProgressHandler,
  ) {
    this.ensureConnected();
    const localStats = await stat(localPath);
    const options: SftpFastTransferOptions = {
      step(totalTransferred) {
        onProgress?.(totalTransferred, localStats.size);
      },
    };
    await this.client?.fastPut(localPath, remotePath, options);
  }

  async downloadFile(
    remotePath: string,
    localPath: string,
    onProgress?: ProgressHandler,
  ) {
    this.ensureConnected();
    const remoteStats = await this.stat(remotePath);
    await ensureLocalDirectory(path.dirname(localPath));
    const options: SftpFastTransferOptions = {
      step(totalTransferred, _chunk, total) {
        onProgress?.(totalTransferred, total || remoteStats.size);
      },
    };
    await this.client?.fastGet(remotePath, localPath, options);
  }

  private mapListItem(entry: SftpListItem): RemoteEntry {
    return {
      name: entry.name,
      path: joinRemotePath(this.currentPath, entry.name),
      kind:
        entry.type === "d"
          ? "directory"
          : entry.type === "l"
            ? "symlink"
            : "file",
      size: entry.size || 0,
      modifiedAt: entry.modifyTime
        ? new Date(entry.modifyTime).toISOString()
        : undefined,
      permissionsSummary: entry.longname?.split(" ")[0] || undefined,
      owner: entry.owner?.toString(),
      group: entry.group?.toString(),
    };
  }

  private ensureConnected() {
    if (!this.client) {
      throw new Error("SFTP connection is not established");
    }
  }
}

class SmbProtocolAdapter implements ProtocolAdapter {
  readonly protocol = "smb" as const;

  private rootPath = "";
  private currentPath = "/";

  async connect(site: ConnectionSitePayload) {
    const { rootPath, currentPath } = await this.resolveRootPath(site);
    this.rootPath = rootPath;

    if (process.platform === "win32") {
      await this.connectWindowsShare(site, rootPath);
    }

    const requestedPath = currentPath;
    const requestedFsPath = this.toFsPath(requestedPath);
    const requestedStats = await stat(requestedFsPath);
    if (!requestedStats.isDirectory()) {
      throw new Error(`SMB remote path is not a directory: ${requestedPath}`);
    }

    this.currentPath = requestedPath;
    return { currentPath: this.currentPath };
  }

  async disconnect() {
    this.rootPath = "";
    this.currentPath = "/";
  }

  async pwd() {
    this.ensureConnected();
    return this.currentPath;
  }

  async list(remotePath?: string): Promise<ListEntriesResult<RemoteEntry>> {
    this.ensureConnected();
    const nextPath = normalizeSmbRemotePath(remotePath || this.currentPath);
    const fsPath = this.toFsPath(nextPath);
    const fsStats = await stat(fsPath);
    if (!fsStats.isDirectory()) {
      throw new Error(`SMB remote path is not a directory: ${nextPath}`);
    }

    const dirEntries = await readdir(fsPath, { withFileTypes: true });
    const entries = (
      await Promise.all(
        dirEntries.map(async (entry) => {
          const entryFsPath = path.join(fsPath, entry.name);
          try {
            const entryStats = await stat(entryFsPath);
            return {
              name: entry.name,
              path: joinRemotePath(nextPath, entry.name),
              kind: entry.isDirectory()
                ? "directory"
                : entry.isSymbolicLink()
                  ? "symlink"
                  : entry.isFile()
                    ? "file"
                    : "unknown",
              size: entryStats.isDirectory() ? 0 : entryStats.size,
              modifiedAt: entryStats.mtime.toISOString(),
              permissionsSummary: formatFsPermissions(entryStats.mode),
            } satisfies RemoteEntry;
          } catch (error) {
            if (isMissingPathError(error) || isPermissionDeniedError(error)) {
              return null;
            }
            throw error;
          }
        }),
      )
    ).filter(Boolean) as RemoteEntry[];

    this.currentPath = nextPath;
    return {
      currentPath: this.currentPath,
      entries: sortEntries(entries),
    };
  }

  async mkdir(remotePath: string) {
    this.ensureConnected();
    await mkdir(this.toFsPath(remotePath), { recursive: true });
  }

  async rename(fromPath: string, toPath: string) {
    this.ensureConnected();
    await renamePath(this.toFsPath(fromPath), this.toFsPath(toPath));
  }

  async delete(targets: RenameTarget[]) {
    this.ensureConnected();
    for (const target of targets) {
      await rm(this.toFsPath(target.path), {
        recursive: target.kind === "directory",
        force: true,
      });
    }
  }

  async stat(remotePath: string) {
    this.ensureConnected();
    const fsStats = await stat(this.toFsPath(remotePath));
    return {
      size: fsStats.isDirectory() ? 0 : fsStats.size,
      modifiedAt: fsStats.mtime.toISOString(),
    };
  }

  async setModifiedTime(remotePath: string, modifiedAt: string) {
    this.ensureConnected();
    const parsed = parseModifiedAt(modifiedAt, remotePath);
    await utimes(this.toFsPath(remotePath), parsed, parsed);
  }

  async uploadFile(
    localPath: string,
    remotePath: string,
    onProgress?: ProgressHandler,
  ) {
    this.ensureConnected();
    await copyFileWithProgress(
      localPath,
      this.toFsPath(remotePath),
      onProgress,
    );
  }

  async downloadFile(
    remotePath: string,
    localPath: string,
    onProgress?: ProgressHandler,
  ) {
    this.ensureConnected();
    await copyFileWithProgress(
      this.toFsPath(remotePath),
      localPath,
      onProgress,
    );
  }

  private async resolveRootPath(site: ConnectionSitePayload) {
    const smb = {
      shareName: site.smb?.shareName || "",
      domain: site.smb?.domain || "",
      mountPath: site.smb?.mountPath || "",
      authMode: getSmbAuthMode(site),
    };
    const mountPath = smb.mountPath.trim();

    if (process.platform !== "win32") {
      if (!mountPath) {
        throw new Error(
          "SMB on macOS/Linux requires a mounted share path in site settings",
        );
      }
      const rootPath = path.resolve(mountPath);
      const rootStats = await stat(rootPath);
      if (!rootStats.isDirectory()) {
        throw new Error(`SMB mount path is not a directory: ${rootPath}`);
      }
      return {
        rootPath,
        currentPath: normalizeSmbRemotePath(site.remotePath || "/"),
      };
    }

    const parsedMountPath = parseSmbLocation(mountPath);
    const parsedHost = parseSmbLocation(site.host);
    const parsedRemotePath = parseSmbLocation(site.remotePath);
    const parsed = parsedMountPath || parsedHost || parsedRemotePath;
    const host = (
      parsed?.host ||
      site.host.replace(/^smb:\/\//i, "").replace(/^[\\/]+|[\\/]+$/g, "")
    ).trim();
    const shareName = (smb.shareName.trim() || parsed?.shareName || "").replace(
      /^[\\/]+|[\\/]+$/g,
      "",
    );

    if (!host || !shareName) {
      throw new Error("SMB on Windows requires both host and share name");
    }

    const remotePath = parsedRemotePath
      ? parsedRemotePath.remotePath
      : site.remotePath || parsed?.remotePath || "/";

    return {
      rootPath: `\\\\${host}\\${shareName}`,
      currentPath: normalizeSmbRemotePath(remotePath),
    };
  }

  private async connectWindowsShare(
    site: ConnectionSitePayload,
    rootPath: string,
  ) {
    if (getSmbAuthMode(site) !== "account") {
      return;
    }

    const userName = site.username.trim();
    const domain = site.smb?.domain?.trim();
    const user = domain && userName ? `${domain}\\${userName}` : userName;
    if (!user) {
      return;
    }

    const password = site.password || "";
    const args = ["use", rootPath, password, `/user:${user}`, "/persistent:no"];

    try {
      await execFileHidden("net", args);
    } catch (error) {
      const rawMessage = toErrorMessage(error);
      const message = password
        ? rawMessage.replace(password, "********")
        : rawMessage;
      throw new Error(`Failed to authenticate SMB share: ${message}`);
    }
  }

  private toFsPath(remotePath: string) {
    this.ensureConnected();
    const segments = normalizeSmbRemotePath(remotePath)
      .split("/")
      .filter(Boolean);
    return path.join(this.rootPath, ...segments);
  }

  private ensureConnected() {
    if (!this.rootPath) {
      throw new Error("SMB connection is not established");
    }
  }
}

class TrustedHostStore {
  getAll(): TrustedHostRecord[] {
    return ((appStore?.get?.(fileAssistantTrustedHosts, []) || []) ??
      []) as TrustedHostRecord[];
  }

  save(records: TrustedHostRecord[]) {
    appStore?.set?.(fileAssistantTrustedHosts, records);
  }

  trust(record: Omit<TrustedHostRecord, "id" | "trustedAt" | "algorithm">) {
    const nextRecord: TrustedHostRecord = {
      ...record,
      id: randomUUID(),
      algorithm: "sha256",
      trustedAt: new Date().toISOString(),
    };
    const records = this.getAll().filter(
      (item) =>
        createFingerprintId(item.protocol, item.host, item.port) !==
        createFingerprintId(record.protocol, record.host, record.port),
    );
    records.push(nextRecord);
    this.save(records);
    return nextRecord;
  }

  findFingerprint(
    protocol: FileAssistantConnectionType,
    host: string,
    port: number,
  ) {
    return this.getAll().find(
      (item) =>
        item.protocol === protocol && item.host === host && item.port === port,
    )?.fingerprint;
  }
}

export class FileAssistantHandler {
  private trustStore = new TrustedHostStore();
  private connections = new Map<string, BrowseConnection>();
  private queueConnections = new Map<string, QueueConnection>();
  private queue: InternalTransferQueueItem[] = [];
  private cancelledQueueIds = new Set<string>();
  private isProcessingQueue = false;
  private remotePreviewCache = new Map<
    string,
    { targetPath: string; touchedAt: string }
  >();
  private activeQueueTransfer: { queueItemId: string; siteId: string } | null =
    null;
  private runningSyncTaskIds = new Set<string>();
  private syncSchedulerTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.queue = this.loadQueueSnapshot();
    this.startSyncScheduler();
  }

  async testConnection(site: ConnectionSitePayload) {
    const adapter = this.createAdapter(site.connectionType);
    try {
      const result = await adapter.connect(site);
      await adapter.disconnect();
      return {
        ok: true,
        message: "Connection successful",
        remotePath: result.currentPath,
      };
    } catch (error) {
      await adapter.disconnect();
      if (error instanceof FileAssistantTrustError) {
        return {
          ok: false,
          message: "Trust confirmation required",
          trustRequest: error.trustRequest,
        };
      }
      return {
        ok: false,
        message: toErrorMessage(error),
      };
    }
  }

  async connect(
    site: ConnectionSitePayload,
  ): Promise<FileAssistantConnectionResult> {
    try {
      const existing = this.connections.get(site.id);
      if (existing) {
        await existing.adapter.disconnect();
        this.connections.delete(site.id);
      }

      const adapter = this.createAdapter(site.connectionType);
      const { currentPath } = await adapter.connect(site);
      const localPath =
        site.localPath && site.localPath.trim()
          ? path.resolve(site.localPath)
          : defaultLocalPath();

      const listOptions = normalizeListOptions(undefined, site);
      const [localEntries, remoteEntries] = await Promise.all([
        getLocalEntries(localPath, listOptions),
        adapter.list(currentPath),
      ]);

      const state: FileAssistantConnectionState = {
        siteId: site.id,
        connected: true,
        protocol: site.connectionType,
        localPath: localEntries.currentPath,
        remotePath: remoteEntries.currentPath,
        connectedAt: new Date().toISOString(),
      };

      this.connections.set(site.id, { adapter, state, site });
      this.persistRecentConnection(state);
      const existingSession = this.readSessionSnapshot();
      this.persistSessionSnapshot({
        siteId: site.id,
        localPath: state.localPath,
        remotePath: state.remotePath,
        syncBrowseEnabled:
          existingSession?.siteId === site.id
            ? existingSession.syncBrowseEnabled
            : false,
        manualDisconnect: false,
        updatedAt: new Date().toISOString(),
      });

      return {
        ok: true,
        state,
        localEntries: localEntries.entries,
        remoteEntries: filterRemoteEntriesForVisibility(
          remoteEntries.entries,
          listOptions,
        ),
      };
    } catch (error) {
      if (error instanceof FileAssistantTrustError) {
        this.persistDisconnectedConnection(site.id);
        return {
          ok: false,
          error: "Trust confirmation required",
          trustRequest: error.trustRequest,
        };
      }

      this.persistDisconnectedConnection(site.id);
      return {
        ok: false,
        error: toErrorMessage(error),
      };
    }
  }

  async disconnect(siteId: string) {
    const connection = this.connections.get(siteId);
    if (connection) {
      await connection.adapter.disconnect();
      connection.state.connected = false;
      this.persistRecentConnection(connection.state);
      this.connections.delete(siteId);
    } else {
      this.persistDisconnectedConnection(siteId);
    }

    await this.releaseQueueConnection(siteId);
    this.markSessionManuallyDisconnected(siteId);

    return {
      ok: true,
    };
  }

  async listLocal(localPath?: string, options?: FileAssistantListOptions) {
    return await getLocalEntries(localPath, normalizeListOptions(options));
  }

  async listLocalDrives() {
    return await getLocalDriveEntries();
  }

  async listSmbShares(
    site: ConnectionSitePayload,
  ): Promise<FileAssistantSmbShareListResult> {
    if (process.platform !== "win32") {
      return {
        ok: false,
        errorCode: "unsupported-platform",
        error: "SMB share browsing is only available on Windows",
      };
    }

    const host =
      normalizeSmbHostInput(site.host) ||
      normalizeSmbHostInput(site.smb?.mountPath) ||
      normalizeSmbHostInput(site.remotePath);
    if (!host) {
      return {
        ok: false,
        errorCode: "missing-host",
        error: "SMB host is required",
      };
    }

    const serverPath = `\\\\${host}`;
    const ipcPath = `${serverPath}\\IPC$`;
    let shouldCleanupIpc = false;

    try {
      if (getSmbAuthMode(site) === "account") {
        const userName = site.username.trim();
        const domain = site.smb?.domain?.trim();
        const user = domain && userName ? `${domain}\\${userName}` : userName;
        if (user) {
          await execFileHidden("net", [
            "use",
            ipcPath,
            site.password || "",
            `/user:${user}`,
            "/persistent:no",
          ]);
          shouldCleanupIpc = true;
        }
      }

      const result = await execFileHidden("net", ["view", serverPath]);
      return {
        ok: true,
        host,
        shares: parseNetViewShares(result.stdout),
      };
    } catch (error) {
      const rawMessage = toErrorMessage(error);
      return {
        ok: false,
        host,
        errorCode: classifySmbErrorCode(error),
        error: site.password
          ? rawMessage.replace(site.password, "********")
          : rawMessage,
      };
    } finally {
      if (shouldCleanupIpc) {
        await execFileHidden("net", ["use", ipcPath, "/delete", "/y"]).catch(
          () => undefined,
        );
      }
    }
  }

  async getNativeFileIcons(filePaths: string[]) {
    return await getNativeFileIcons(filePaths);
  }

  async getNativeFileExtensionIcons(extensions: string[]) {
    return await getNativeFileExtensionIcons(extensions);
  }

  async listRemote(
    siteId: string,
    remotePath?: string,
    options?: FileAssistantListOptions,
  ) {
    const connection = await this.withBrowseConnection(
      siteId,
      async (currentConnection) => {
        const result = await currentConnection.adapter.list(remotePath);
        currentConnection.state.remotePath = result.currentPath;
        currentConnection.site = {
          ...currentConnection.site,
          remotePath: result.currentPath,
        };
        return {
          connection: currentConnection,
          result,
        };
      },
      remotePath,
    );
    const { connection: activeConnection, result } = connection;
    const listOptions = normalizeListOptions(options, activeConnection.site);
    this.persistRecentConnection(activeConnection.state);
    const currentSession = this.readSessionSnapshot();
    this.persistSessionSnapshot({
      siteId,
      localPath: activeConnection.state.localPath,
      remotePath: result.currentPath,
      syncBrowseEnabled:
        currentSession?.siteId === siteId
          ? currentSession.syncBrowseEnabled
          : false,
      manualDisconnect: false,
      updatedAt: new Date().toISOString(),
    });
    return {
      ...result,
      entries: filterRemoteEntriesForVisibility(result.entries, listOptions),
    };
  }

  async getConnectionState(siteId: string) {
    const liveState = this.connections.get(siteId)?.state;
    if (liveState) {
      return liveState;
    }

    const storedState = this.getStoredConnectionState(siteId);
    if (!storedState) {
      return null;
    }

    return {
      ...storedState,
      connected: false,
    };
  }

  async saveSessionSnapshot(snapshot: FileAssistantSessionSnapshot) {
    this.persistSessionSnapshot(snapshot);

    const connection = this.connections.get(snapshot.siteId);
    if (connection) {
      connection.state.localPath = snapshot.localPath;
      connection.state.remotePath = snapshot.remotePath;
      connection.site = {
        ...connection.site,
        localPath: snapshot.localPath,
        remotePath: snapshot.remotePath,
      };
      this.persistRecentConnection(connection.state);
    }

    return { ok: true };
  }

  async getSessionSnapshot(siteId?: string) {
    const snapshot = this.readSessionSnapshot();
    if (!snapshot) {
      return null;
    }

    if (siteId && snapshot.siteId !== siteId) {
      return null;
    }

    return snapshot;
  }

  async restoreLastSession(
    site: ConnectionSitePayload,
  ): Promise<FileAssistantSessionRestoreResult> {
    const snapshot = this.readSessionSnapshot();
    if (!snapshot || snapshot.siteId !== site.id || snapshot.manualDisconnect) {
      return {
        ok: true,
        restored: false,
        session: snapshot || null,
      };
    }

    const result = await this.connect({
      ...site,
      localPath: snapshot.localPath || site.localPath,
      remotePath: snapshot.remotePath || site.remotePath,
    });

    if (!result.ok) {
      return {
        ok: false,
        error: result.error,
        trustRequest: result.trustRequest,
      };
    }

    const restoredSession = {
      ...snapshot,
      localPath: result.state.localPath,
      remotePath: result.state.remotePath,
      manualDisconnect: false,
      updatedAt: new Date().toISOString(),
    };
    this.persistSessionSnapshot(restoredSession);

    return {
      ok: true,
      restored: true,
      state: result.state,
      session: restoredSession,
      localEntries: result.localEntries,
      remoteEntries: result.remoteEntries,
    };
  }

  async clearSessionRestore(siteId: string) {
    this.markSessionManuallyDisconnected(siteId);
    return { ok: true };
  }

  async checkPathExists(
    siteId: string,
    target: "local" | "remote",
    targetPath: string,
  ): Promise<FileAssistantPathExistsResult> {
    if (target === "local") {
      return await getLocalPathInfo(targetPath);
    }

    return await this.withBrowseConnection(
      siteId,
      async (connection) => {
        return await this.getRemotePathInfo(connection.adapter, targetPath);
      },
      getRemoteParentPath(targetPath).parentPath,
    );
  }

  async copyLocalEntriesToDirectory(
    sourcePaths: string[],
    targetDirectory: string,
  ) {
    await ensureLocalDirectory(targetDirectory);

    const copied: Array<{ sourcePath: string; targetPath: string }> = [];
    const failed: Array<{ sourcePath: string; error: string }> = [];

    for (const sourcePath of sourcePaths) {
      try {
        const targetPath = await resolveCopyTargetPathInDirectory(
          sourcePath,
          targetDirectory,
        );
        await cp(sourcePath, targetPath, { recursive: true });
        copied.push({ sourcePath, targetPath });
      } catch (error) {
        failed.push({
          sourcePath,
          error: toErrorMessage(error),
        });
      }
    }

    return {
      ok: true as const,
      copied,
      failed,
    };
  }

  async selectLocalDirectory() {
    const { dialog } = await import("electron");
    const result = await dialog.showOpenDialog({
      properties: ["openDirectory"],
    });
    return result.filePaths[0] || "";
  }

  async mkdir(siteId: string, target: "local" | "remote", targetPath: string) {
    if (target === "local") {
      await ensureLocalDirectory(targetPath);
      return { ok: true };
    }
    const connection = await this.withBrowseConnection(
      siteId,
      async (currentConnection) => {
        await currentConnection.adapter.mkdir(targetPath);
        currentConnection.state.remotePath =
          currentConnection.state.remotePath || targetPath;
        return currentConnection;
      },
      targetPath,
    );
    this.persistRecentConnection(connection.state);
    return { ok: true };
  }

  async createEmptyFile(
    siteId: string,
    target: "local" | "remote",
    targetPath: string,
  ) {
    if (target === "local") {
      await ensureLocalDirectory(path.dirname(targetPath));
      await writeFile(targetPath, "", { flag: "wx" });
      return { ok: true };
    }

    const tempPath = path.join(os.tmpdir(), `qiuge-empty-${randomUUID()}.tmp`);
    await writeFile(tempPath, "");
    try {
      const connection = await this.withBrowseConnection(
        siteId,
        async (currentConnection) => {
          await currentConnection.adapter.uploadFile(tempPath, targetPath);
          return currentConnection;
        },
        path.posix.dirname(targetPath),
      );
      this.persistRecentConnection(connection.state);
      return { ok: true };
    } finally {
      await rm(tempPath, { force: true });
    }
  }

  async rename(
    siteId: string,
    target: "local" | "remote",
    fromPath: string,
    toPath: string,
  ) {
    if (target === "local") {
      await renamePath(fromPath, toPath);
      return { ok: true };
    }
    const connection = await this.withBrowseConnection(
      siteId,
      async (currentConnection) => {
        await currentConnection.adapter.rename(fromPath, toPath);
        return currentConnection;
      },
      path.posix.dirname(fromPath),
    );
    this.persistRecentConnection(connection.state);
    return { ok: true };
  }

  async copy(siteId: string, target: "local" | "remote", sourcePath: string) {
    if (target === "local") {
      const targetPath = await resolveCopyTargetPath(sourcePath);
      await cp(sourcePath, targetPath, { recursive: true });
      return {
        ok: true,
        targetPath,
      };
    }

    void siteId;
    throw new Error("Remote copy is not supported yet");
  }

  async delete(
    siteId: string,
    target: "local" | "remote",
    targets: RenameTarget[],
  ) {
    if (target === "local") {
      for (const item of targets) {
        await rm(item.path, {
          recursive: item.kind === "directory",
          force: true,
        });
      }
      return { ok: true };
    }
    const connection = await this.withBrowseConnection(
      siteId,
      async (currentConnection) => {
        await currentConnection.adapter.delete(targets);
        return currentConnection;
      },
      path.posix.dirname(targets[0]?.path || "/"),
    );
    this.persistRecentConnection(connection.state);
    return { ok: true };
  }

  trustHost(record: Omit<TrustedHostRecord, "id" | "trustedAt" | "algorithm">) {
    return this.trustStore.trust(record);
  }

  getTrustedHosts() {
    return this.trustStore.getAll();
  }

  getQueue() {
    return [...this.queue];
  }

  getTransferQuota(
    accountId?: string,
    limits?: Partial<Record<DailyQuotaBucketKey, number>>,
  ) {
    const quotaAccountId = localQuotaAccountId(accountId);
    if (limits) {
      this.persistQuotaPolicyCache(quotaAccountId, limits);
    }
    return this.buildTransferQuotaSnapshots(quotaAccountId, limits);
  }

  async cancelQueueItem(queueItemId: string) {
    const item = this.queue.find((entry) => entry.id === queueItemId);
    if (!item) {
      return { ok: false, message: "Queue item not found" };
    }
    if (item.status === "pending") {
      item.status = "cancelled";
      item.updatedAt = new Date().toISOString();
      this.persistQueueSnapshot();
      return { ok: true };
    }
    this.cancelledQueueIds.add(queueItemId);
    item.updatedAt = new Date().toISOString();
    this.persistQueueSnapshot();
    if (this.activeQueueTransfer?.queueItemId === queueItemId) {
      await this.releaseQueueConnection(item.siteId);
    }
    return { ok: true };
  }

  async retryQueueItem(queueItemId: string, site?: ConnectionSitePayload) {
    const item = this.queue.find((entry) => entry.id === queueItemId);
    if (!item) {
      return { ok: false, message: "Queue item not found" };
    }
    item.status = "pending";
    item.error = undefined;
    item.progress = 0;
    item.transferredBytes = 0;
    item.updatedAt = new Date().toISOString();
    if (site) {
      item.siteSnapshot = site;
    }
    this.persistQueueSnapshot();
    void this.processQueue();
    return { ok: true };
  }

  async enqueueUpload(
    site: ConnectionSitePayload,
    sourcePaths: string[],
    targetDirectory: string,
    resolution?: TransferConflictResolution,
    quotaContext?: FileAssistantQuotaContext,
  ) {
    const created = await this.createTransferTasks(
      "upload",
      site,
      sourcePaths,
      targetDirectory,
      resolution,
    );
    this.reserveTransferQuota("upload", created, quotaContext);
    this.queue.push(...created);
    this.persistQueueSnapshot();
    void this.processQueue();
    return created;
  }

  async enqueueDownload(
    site: ConnectionSitePayload,
    sourcePaths: RenameTarget[],
    targetDirectory: string,
    resolution?: TransferConflictResolution,
    quotaContext?: FileAssistantQuotaContext,
  ) {
    const created = await this.createTransferTasks(
      "download",
      site,
      sourcePaths,
      targetDirectory,
      resolution,
    );
    this.reserveTransferQuota("download", created, quotaContext);
    this.queue.push(...created);
    this.persistQueueSnapshot();
    void this.processQueue();
    return created;
  }

  async inspectUploadConflicts(
    site: ConnectionSitePayload,
    sourcePaths: string[],
    targetDirectory: string,
  ): Promise<TransferConflictInspectionResult> {
    const tasks = await this.createTransferTasks(
      "upload",
      site,
      sourcePaths,
      targetDirectory,
    );
    const adapter = this.createAdapter(site.connectionType);

    try {
      await adapter.connect(site);
      return {
        ...(await this.inspectConflictsForTasks("upload", tasks, adapter)),
        fileCount: countTransferFiles(tasks),
      };
    } finally {
      await adapter.disconnect();
    }
  }

  async inspectDownloadConflicts(
    site: ConnectionSitePayload,
    sourcePaths: RenameTarget[],
    targetDirectory: string,
  ): Promise<TransferConflictInspectionResult> {
    const adapter = this.createAdapter(site.connectionType);

    try {
      await adapter.connect(site);
      const tasks = await this.createTransferTasks(
        "download",
        site,
        sourcePaths,
        targetDirectory,
        undefined,
        adapter,
      );
      return {
        ...(await this.inspectConflictsForTasks("download", tasks)),
        fileCount: countTransferFiles(tasks),
      };
    } finally {
      await adapter.disconnect();
    }
  }

  async prepareRemotePreview(
    site: ConnectionSitePayload,
    remotePath: string,
    fileName: string,
    metadata?: { size?: number; modifiedAt?: string },
  ): Promise<RemoteFilePreviewResult> {
    const cacheKey = buildRemotePreviewCacheKey(site.id, remotePath, metadata);
    const targetPath = buildPreviewFilePath(site.id, remotePath, fileName);

    try {
      const previousPath = this.remotePreviewCache.get(cacheKey)?.targetPath;
      if (
        previousPath === targetPath &&
        previousPath &&
        (await pathExists(previousPath))
      ) {
        this.remotePreviewCache.set(cacheKey, {
          targetPath,
          touchedAt: new Date().toISOString(),
        });
        const descriptor = await filesHandler.resolvePreviewDescriptor(
          targetPath,
          fileName,
        );
        if (!descriptor.ok) {
          return {
            ok: false,
            message: descriptor.message,
          };
        }
        return {
          ok: true,
          descriptor: {
            ...descriptor.descriptor,
            sourceRevision: {
              ...descriptor.descriptor.sourceRevision,
              size:
                metadata?.size ?? descriptor.descriptor.sourceRevision?.size,
              modifiedAt:
                metadata?.modifiedAt ??
                descriptor.descriptor.sourceRevision?.modifiedAt,
            },
          },
        };
      }

      await ensureLocalDirectory(path.dirname(targetPath));

      const adapter = this.createAdapter(site.connectionType);
      try {
        await adapter.connect(site);
        await adapter.downloadFile(remotePath, targetPath);
      } finally {
        await adapter.disconnect();
      }
      this.remotePreviewCache.set(cacheKey, {
        targetPath,
        touchedAt: new Date().toISOString(),
      });
      await this.evictRemotePreviewCache();
      const descriptor = await filesHandler.resolvePreviewDescriptor(
        targetPath,
        fileName,
      );
      if (!descriptor.ok) {
        return {
          ok: false,
          message: descriptor.message,
        };
      }

      return {
        ok: true,
        descriptor: {
          ...descriptor.descriptor,
          sourceRevision: {
            ...descriptor.descriptor.sourceRevision,
            size: metadata?.size ?? descriptor.descriptor.sourceRevision?.size,
            modifiedAt:
              metadata?.modifiedAt ??
              descriptor.descriptor.sourceRevision?.modifiedAt,
          },
        },
      };
    } catch (error) {
      return {
        ok: false,
        message: toErrorMessage(error),
      };
    }
  }

  async previewRemoteDirectory(
    site: ConnectionSitePayload,
    remotePath: string,
  ): Promise<RemoteDirectoryPreviewResult> {
    try {
      const adapter = this.createAdapter(site.connectionType);
      try {
        await adapter.connect(site);
        const result = await adapter.list(remotePath);
        const entries = filterRemoteEntriesForVisibility(
          result.entries,
          normalizeListOptions(undefined, site),
        );
        return {
          ok: true,
          entries: toPreviewDirectoryEntries(entries),
          totalCount: entries.length,
          truncated: entries.length > REMOTE_DIRECTORY_PREVIEW_LIMIT,
        };
      } finally {
        await adapter.disconnect();
      }
    } catch (error) {
      return {
        ok: false,
        message: toErrorMessage(error),
      };
    }
  }

  async saveRemoteWorkbenchFile(
    site: ConnectionSitePayload,
    workingCopyPath: string,
    remotePath: string,
    expectedRevision?: { size?: number; modifiedAt?: string; sha1?: string },
    force = false,
  ) {
    const adapter = this.createAdapter(site.connectionType);
    try {
      await adapter.connect(site);
      if (!force && expectedRevision?.size !== undefined) {
        try {
          const current = await adapter.stat(remotePath);
          if (
            current.size !== undefined &&
            current.size !== expectedRevision.size
          ) {
            return {
              ok: false as const,
              conflict: true,
              message: "Remote file changed before save",
            };
          }
        } catch {
          // Missing remote file is allowed; upload will recreate it.
        }
      }

      await adapter.uploadFile(workingCopyPath, remotePath);
      return { ok: true as const };
    } catch (error) {
      return {
        ok: false as const,
        message: toErrorMessage(error),
      };
    } finally {
      await adapter.disconnect();
    }
  }

  async cleanupPreviewTemp(tempPath: string) {
    if (!tempPath) {
      return { ok: true };
    }

    await rm(tempPath, { recursive: true, force: true });
    for (const [cacheKey, cachedEntry] of this.remotePreviewCache.entries()) {
      if (cachedEntry.targetPath === tempPath) {
        this.remotePreviewCache.delete(cacheKey);
      }
    }
    return { ok: true };
  }

  listSyncTasks(): FileSyncTask[] {
    return this.readSyncTasks();
  }

  saveSyncTask(
    input: Partial<FileSyncTask> & {
      siteSnapshot: ConnectionSitePayload;
      localPath: string;
      remotePath: string;
    },
  ): FileSyncTask {
    const currentTasks = this.readSyncTasks();
    const now = new Date();
    const previous = input.id
      ? currentTasks.find((task) => task.id === input.id)
      : undefined;
    const intervalMinutes = Math.max(
      1,
      Number(
        input.intervalMinutes ||
          previous?.intervalMinutes ||
          DEFAULT_SYNC_INTERVAL_MINUTES,
      ),
    );
    const enabled = input.enabled ?? previous?.enabled ?? true;
    const localPath = input.localPath.trim();
    const remotePath = input.remotePath.trim() || "/";
    const direction = input.direction || previous?.direction || "bidirectional";
    const schedulePreset =
      input.schedulePreset || previous?.schedulePreset || "60m";
    const syncDeletes = Boolean(
      input.syncDeletes ?? previous?.syncDeletes ?? false,
    );
    const settingsChanged =
      !previous ||
      previous.enabled !== enabled ||
      previous.siteId !== input.siteSnapshot.id ||
      previous.localPath !== localPath ||
      previous.remotePath !== remotePath ||
      previous.direction !== direction ||
      previous.schedulePreset !== schedulePreset ||
      previous.intervalMinutes !== intervalMinutes ||
      previous.syncDeletes !== syncDeletes;
    const nextTask: FileSyncTask = {
      id: input.id || randomUUID(),
      name:
        input.name?.trim() ||
        previous?.name ||
        `${input.siteSnapshot.name || "Sync Task"} ${currentTasks.length + 1}`,
      enabled,
      siteId: input.siteSnapshot.id,
      siteSnapshot: input.siteSnapshot as FileAssistantSite,
      localPath,
      remotePath,
      direction,
      schedulePreset,
      intervalMinutes,
      syncDeletes,
      conflictStrategy:
        input.conflictStrategy || previous?.conflictStrategy || "skip",
      lastScanAt: previous?.lastScanAt,
      lastRunAt: previous?.lastRunAt,
      lastResult: previous?.lastResult,
      nextRunAt: enabled
        ? input.nextRunAt ||
          (settingsChanged
            ? calculateNextSyncRunAt(intervalMinutes, now)
            : previous?.nextRunAt ||
              calculateNextSyncRunAt(intervalMinutes, now))
        : undefined,
      createdAt: previous?.createdAt || now.toISOString(),
      updatedAt: now.toISOString(),
    };

    const nextTasks = previous
      ? currentTasks.map((task) => (task.id === nextTask.id ? nextTask : task))
      : [nextTask, ...currentTasks];
    this.persistSyncTasks(nextTasks);
    return nextTask;
  }

  deleteSyncTask(taskId: string) {
    this.persistSyncTasks(
      this.readSyncTasks().filter((task) => task.id !== taskId),
    );
    const baselines = this.readSyncBaselines();
    delete baselines[taskId];
    this.persistSyncBaselines(baselines);
    return { ok: true };
  }

  getSyncHistory(taskId?: string): FileSyncRunHistoryItem[] {
    const history = this.readSyncHistory();
    return taskId ? history.filter((item) => item.taskId === taskId) : history;
  }

  async scanSyncTask(taskId: string): Promise<FileSyncScanResult> {
    const task = this.getSyncTaskOrThrow(taskId);
    const scan = await this.buildSyncScan(task);
    this.updateSyncTask(task.id, {
      lastScanAt: scan.scannedAt,
    });
    return scan;
  }

  async runSyncTask(
    taskId: string,
    trigger: FileSyncRunTrigger = "manual",
  ): Promise<FileSyncRunResult> {
    const task = this.getSyncTaskOrThrow(taskId);
    if (this.runningSyncTaskIds.has(task.id)) {
      const history = this.createSyncHistoryItem(
        task,
        trigger,
        "skipped",
        createEmptySyncSummary(),
        "Sync task is already running",
      );
      this.persistSyncHistoryItem(history);
      return {
        ok: true,
        history,
        message: history.message,
      };
    }

    this.runningSyncTaskIds.add(task.id);
    const startedAt = new Date().toISOString();
    let scan: FileSyncScanResult | undefined;
    let status: FileSyncRunStatus = "completed";
    let message: string | undefined;
    let queuedTransfers: InternalTransferQueueItem[] = [];

    try {
      scan = await this.buildSyncScan(task);
      const executableChanges = scan.changes.filter(
        (change) => change.action !== "conflict" && change.action !== "skip",
      );
      queuedTransfers = await this.executeSyncChanges(task, executableChanges);
      const blockingCount = scan.changes.filter(
        (change) => change.action === "conflict",
      ).length;
      status = blockingCount > 0 ? "partial" : "completed";
      if (queuedTransfers.length > 0) {
        await this.processQueue();
        const failedTransfers = queuedTransfers.filter((item) =>
          ["failed", "cancelled", "interrupted"].includes(item.status),
        );
        if (failedTransfers.length > 0) {
          status = "partial";
          message = `${failedTransfers.length} transfer item(s) failed`;
        }
      }
      await this.saveSyncBaseline(task);
    } catch (error) {
      status = "failed";
      message = toErrorMessage(error);
    } finally {
      this.runningSyncTaskIds.delete(task.id);
    }

    const summary = scan?.summary || createEmptySyncSummary();
    const history: FileSyncRunHistoryItem = {
      id: randomUUID(),
      taskId: task.id,
      taskName: task.name,
      trigger,
      status,
      startedAt,
      finishedAt: new Date().toISOString(),
      summary,
      message,
    };
    this.persistSyncHistoryItem(history);
    this.updateSyncTask(task.id, {
      lastScanAt: scan?.scannedAt,
      lastRunAt: history.finishedAt,
      lastResult: status,
      nextRunAt: task.enabled
        ? calculateNextSyncRunAt(task.intervalMinutes)
        : undefined,
    });

    return {
      ok: status !== "failed",
      history,
      scan,
      queuedTransfers,
      message,
    };
  }

  private async createTransferTasks(
    direction: "upload" | "download",
    site: ConnectionSitePayload,
    source: string[] | RenameTarget[],
    targetDirectory: string,
    resolution?: TransferConflictResolution,
    remoteAdapter?: ProtocolAdapter,
  ): Promise<InternalTransferQueueItem[]> {
    const createdAt = new Date().toISOString();
    const items: InternalTransferQueueItem[] = [];
    const resolveConflictAction = (targetPath: string) =>
      resolution?.actions?.[targetPath] || resolution?.defaultAction;

    if (direction === "upload") {
      for (const sourcePath of source as string[]) {
        const sourceStat = await stat(sourcePath);
        if (sourceStat.isDirectory()) {
          const parentId = randomUUID();
          items.push(
            this.createQueueItem({
              id: parentId,
              site,
              direction,
              sourcePath,
              targetPath: joinRemotePath(
                targetDirectory,
                path.basename(sourcePath),
              ),
              itemType: "directory",
              createdAt,
            }),
          );
          const flattened = await flattenLocalDirectory(sourcePath);
          for (const item of flattened) {
            if (item.type !== "file") {
              continue;
            }
            const relative = path.relative(sourcePath, item.sourcePath);
            const targetPath = joinRemotePath(
              joinRemotePath(targetDirectory, path.basename(sourcePath)),
              toPosixPath(relative),
            );
            items.push(
              this.createQueueItem({
                site,
                direction,
                sourcePath: item.sourcePath,
                targetPath,
                itemType: "file",
                createdAt,
                parentId,
                conflictAction: resolveConflictAction(targetPath),
              }),
            );
          }
        } else {
          const targetPath = joinRemotePath(
            targetDirectory,
            path.basename(sourcePath),
          );
          items.push(
            this.createQueueItem({
              site,
              direction,
              sourcePath,
              targetPath,
              itemType: "file",
              createdAt,
              conflictAction: resolveConflictAction(targetPath),
            }),
          );
        }
      }
      return items;
    }

    const adapter =
      remoteAdapter || (await this.ensureQueueConnection(site)).adapter;
    for (const sourcePath of source as RenameTarget[]) {
      if (sourcePath.kind === "directory") {
        const parentId = randomUUID();
        const targetPath = path.join(
          targetDirectory,
          path.posix.basename(sourcePath.path),
        );
        items.push(
          this.createQueueItem({
            id: parentId,
            site,
            direction,
            sourcePath: sourcePath.path,
            targetPath,
            itemType: "directory",
            createdAt,
          }),
        );
        await this.expandRemoteDirectoryTasks(
          adapter,
          site,
          sourcePath.path,
          targetPath,
          parentId,
          items,
          createdAt,
          resolveConflictAction,
        );
      } else {
        const targetPath = path.join(
          targetDirectory,
          path.posix.basename(sourcePath.path),
        );
        items.push(
          this.createQueueItem({
            site,
            direction,
            sourcePath: sourcePath.path,
            targetPath,
            itemType: "file",
            createdAt,
            conflictAction: resolveConflictAction(targetPath),
          }),
        );
      }
    }
    return items;
  }

  private createQueueItem({
    id,
    site,
    direction,
    sourcePath,
    targetPath,
    itemType,
    createdAt,
    parentId,
    conflictAction,
  }: {
    id?: string;
    site: ConnectionSitePayload;
    direction: "upload" | "download";
    sourcePath: string;
    targetPath: string;
    itemType: "file" | "directory";
    createdAt: string;
    parentId?: string;
    conflictAction?: TransferConflictAction;
  }): InternalTransferQueueItem {
    return {
      id: id || randomUUID(),
      parentId,
      siteId: site.id,
      protocol: site.connectionType,
      direction,
      sourcePath,
      targetPath,
      itemType,
      status: "pending",
      progress: 0,
      transferredBytes: 0,
      createdAt,
      updatedAt: createdAt,
      siteSnapshot: site,
      conflictAction,
    };
  }

  private readQuotaUsage(): StoredQuotaUsage {
    return (appStore?.get?.(fileAssistantQuotaUsage, {}) ||
      {}) as StoredQuotaUsage;
  }

  private persistQuotaUsage(usage: StoredQuotaUsage) {
    appStore?.set?.(fileAssistantQuotaUsage, usage);
  }

  private readQuotaPolicyCache(): StoredQuotaPolicyCache {
    return (appStore?.get?.(fileAssistantQuotaPolicyCache, {}) ||
      {}) as StoredQuotaPolicyCache;
  }

  private persistQuotaPolicyCache(
    accountId: string,
    limits: Partial<Record<DailyQuotaBucketKey, number>>,
  ) {
    const cache = this.readQuotaPolicyCache();
    cache[accountId] = {
      limits,
      updatedAt: new Date().toISOString(),
    };
    appStore?.set?.(fileAssistantQuotaPolicyCache, cache);
  }

  private getQuotaLimit(
    accountId: string,
    quotaKey: DailyQuotaBucketKey,
    limits?: Partial<Record<DailyQuotaBucketKey, number>>,
  ) {
    const contextLimit = limits?.[quotaKey];
    if (typeof contextLimit === "number" && Number.isFinite(contextLimit)) {
      return Math.max(0, Math.floor(contextLimit));
    }
    const cachedLimit =
      this.readQuotaPolicyCache()[accountId]?.limits?.[quotaKey];
    if (typeof cachedLimit === "number" && Number.isFinite(cachedLimit)) {
      return Math.max(0, Math.floor(cachedLimit));
    }
    return DEFAULT_DAILY_QUOTA_LIMITS[quotaKey];
  }

  private buildTransferQuotaSnapshots(
    accountId: string,
    limits?: Partial<Record<DailyQuotaBucketKey, number>>,
  ): DailyQuotaSnapshot[] {
    const window = getDailyQuotaWindow();
    const usage = this.readQuotaUsage();
    const accountUsage = usage[accountId] || {};
    const cachedLimits = this.readQuotaPolicyCache()[accountId]?.limits || {};
    return DAILY_QUOTA_BUCKETS.filter((bucket) =>
      bucket.key.startsWith("lan_"),
    ).map((bucket) => {
      const entry = accountUsage[bucket.key];
      const used = entry?.date === window.date ? Math.max(0, entry.used) : 0;
      const limit = this.getQuotaLimit(accountId, bucket.key, limits);
      const hasCachedLimit = cachedLimits[bucket.key] !== undefined;
      const hasContextLimit = limits?.[bucket.key] !== undefined;
      return {
        key: bucket.key,
        label: bucket.label,
        limit,
        used,
        remaining: Math.max(0, limit - used),
        date: window.date,
        resetAt: window.resetAt,
        timezone: window.timezone,
        source: hasContextLimit || hasCachedLimit ? "account" : "default",
        defaultLimit: DEFAULT_DAILY_QUOTA_LIMITS[bucket.key],
        overrideLimit: null,
        unit: bucket.unit,
      };
    });
  }

  private reserveTransferQuota(
    direction: "upload" | "download",
    created: InternalTransferQueueItem[],
    quotaContext?: FileAssistantQuotaContext,
  ) {
    const amount = countTransferFiles(created);
    if (amount <= 0) return;

    const quotaKey = getLanTransferQuotaKey(direction);
    const accountId = localQuotaAccountId(quotaContext?.accountId);
    if (quotaContext?.limits) {
      this.persistQuotaPolicyCache(accountId, quotaContext.limits);
    }
    const snapshot = this.buildTransferQuotaSnapshots(
      accountId,
      quotaContext?.limits,
    ).find((item) => item.key === quotaKey);
    if (!snapshot) return;

    const usage = this.readQuotaUsage();
    const accountUsage = usage[accountId] || {};
    const current = accountUsage[quotaKey];
    const used =
      current?.date === snapshot.date ? Math.max(0, current.used) : 0;
    accountUsage[quotaKey] = {
      date: snapshot.date,
      used: used + amount,
    };
    usage[accountId] = accountUsage;
    this.persistQuotaUsage(usage);
  }

  private async expandRemoteDirectoryTasks(
    adapter: ProtocolAdapter,
    site: ConnectionSitePayload,
    remoteDirectory: string,
    localDirectory: string,
    parentId: string,
    items: InternalTransferQueueItem[],
    createdAt: string,
    resolveConflictAction?: (
      targetPath: string,
    ) => TransferConflictAction | undefined,
  ) {
    const list = await adapter.list(remoteDirectory);
    for (const entry of list.entries) {
      if (entry.kind === "directory") {
        await this.expandRemoteDirectoryTasks(
          adapter,
          site,
          entry.path,
          path.join(localDirectory, entry.name),
          parentId,
          items,
          createdAt,
          resolveConflictAction,
        );
      } else if (entry.kind === "file") {
        const targetPath = path.join(localDirectory, entry.name);
        items.push(
          this.createQueueItem({
            site,
            direction: "download",
            sourcePath: entry.path,
            targetPath,
            itemType: "file",
            createdAt,
            parentId,
            conflictAction: resolveConflictAction?.(targetPath),
          }),
        );
      }
    }
  }

  private async inspectConflictsForTasks(
    direction: "upload" | "download",
    tasks: InternalTransferQueueItem[],
    remoteAdapter?: ProtocolAdapter,
  ): Promise<TransferConflictInspectionResult> {
    const conflicts: TransferConflictInspectionResult["conflicts"] = [];

    for (const task of tasks) {
      if (task.itemType !== "file") {
        continue;
      }

      const targetInfo =
        direction === "upload"
          ? await this.getRemotePathInfo(remoteAdapter, task.targetPath)
          : await getLocalPathInfo(task.targetPath);

      if (!targetInfo.exists || targetInfo.kind === "directory") {
        continue;
      }

      conflicts.push({
        direction,
        sourcePath: task.sourcePath,
        targetPath: task.targetPath,
        targetKind: targetInfo.kind || "unknown",
      });
    }

    return { conflicts, fileCount: countTransferFiles(tasks) };
  }

  private async getRemotePathInfo(
    adapter: ProtocolAdapter | undefined,
    targetPath: string,
  ): Promise<FileAssistantPathExistsResult> {
    if (!adapter) {
      return {
        exists: false,
      };
    }

    const { parentPath, name } = getRemoteParentPath(targetPath);
    if (!name) {
      return {
        exists: true,
        kind: "directory",
      };
    }

    const previousPath = await adapter.pwd().catch(() => parentPath);

    try {
      const list = await adapter.list(parentPath);
      const match = list.entries.find((entry) => entry.name === name);
      return match
        ? {
            exists: true,
            kind: match.kind,
          }
        : {
            exists: false,
          };
    } catch (error) {
      if (isMissingPathError(error) || isPermissionDeniedError(error)) {
        return {
          exists: false,
        };
      }
      throw error;
    } finally {
      if (previousPath && previousPath !== parentPath) {
        try {
          await adapter.list(previousPath);
        } catch {
          // ignore restore failures for metadata probes
        }
      }
    }
  }

  private async getRemoteTransferMetadata(
    adapter: ProtocolAdapter,
    targetPath: string,
  ): Promise<RemoteFileStat> {
    const metadata: RemoteFileStat = await adapter
      .stat(targetPath)
      .catch(() => ({}) as RemoteFileStat);
    if (metadata.size !== undefined && metadata.modifiedAt) {
      return metadata;
    }

    const { parentPath, name } = getRemoteParentPath(targetPath);
    if (!name) {
      return metadata;
    }

    const previousPath = await adapter.pwd().catch(() => parentPath);
    try {
      const list = await adapter.list(parentPath);
      const match = list.entries.find((entry) => entry.name === name);
      return {
        size: metadata.size ?? match?.size,
        modifiedAt:
          metadata.modifiedAt ?? normalizeModifiedAt(match?.modifiedAt),
      };
    } finally {
      if (previousPath && previousPath !== parentPath) {
        try {
          await adapter.list(previousPath);
        } catch {
          // ignore restore failures for metadata probes
        }
      }
    }
  }

  private shouldPreserveTimestamps(site?: ConnectionSitePayload) {
    return site?.options?.preserveTimestamps !== false;
  }

  private async getTransferSourceModifiedAt(
    task: InternalTransferQueueItem,
    adapter: ProtocolAdapter,
  ) {
    if (task.direction === "upload") {
      return (await stat(task.sourcePath)).mtime.toISOString();
    }

    const metadata = await this.getRemoteTransferMetadata(
      adapter,
      task.sourcePath,
    );
    if (!metadata.modifiedAt) {
      throw new Error(
        `Unable to read source modified time for remote file: ${task.sourcePath}`,
      );
    }
    return metadata.modifiedAt;
  }

  private async preserveTransferredModifiedTime(
    task: InternalTransferQueueItem,
    adapter: ProtocolAdapter,
    modifiedAt: string,
  ) {
    if (task.direction === "upload") {
      await adapter.setModifiedTime(task.targetPath, modifiedAt);
      return;
    }
    await setLocalModifiedTime(task.targetPath, modifiedAt);
  }

  private async resolveFileConflict(
    task: InternalTransferQueueItem,
    adapter: ProtocolAdapter,
  ): Promise<"overwrite" | "skip" | "none"> {
    const targetInfo =
      task.direction === "upload"
        ? await this.getRemotePathInfo(adapter, task.targetPath)
        : await getLocalPathInfo(task.targetPath);

    if (!targetInfo.exists) {
      return "none";
    }

    if (targetInfo.kind === "directory") {
      throw new Error(
        `Target path already exists and is a directory: ${task.targetPath}`,
      );
    }

    if (task.conflictAction === "skip" || !task.conflictAction) {
      return "skip";
    }

    if (task.direction === "upload") {
      await adapter.delete([
        {
          path: task.targetPath,
          kind: "file",
        },
      ]);
      return "overwrite";
    }

    await rm(task.targetPath, { force: true });
    return "overwrite";
  }

  private async processQueue() {
    if (this.isProcessingQueue) {
      return;
    }
    this.isProcessingQueue = true;
    try {
      let next = this.queue.find((item) => item.status === "pending");
      while (next) {
        if (next.itemType === "directory") {
          const site = next.siteSnapshot;
          if (!site) {
            next.status = "failed";
            next.error = "Missing site configuration for transfer";
            next.updatedAt = new Date().toISOString();
            this.persistQueueSnapshot();
            this.updateParentProgress(next.parentId);
            next = this.queue.find((item) => item.status === "pending");
            continue;
          }

          try {
            const connection = await this.ensureQueueConnection(site);
            next.status = "running";
            next.progress = 0;
            next.updatedAt = new Date().toISOString();
            this.persistQueueSnapshot();

            if (next.direction === "upload") {
              await this.ensureRemoteParentDirectory(
                connection.adapter,
                path.posix.dirname(next.targetPath),
              );
              await connection.adapter.mkdir(next.targetPath);
            } else {
              const targetInfo = await getLocalPathInfo(next.targetPath);
              if (targetInfo.exists && targetInfo.kind !== "directory") {
                throw new Error(
                  `Target path already exists and is not a directory: ${next.targetPath}`,
                );
              }
              await ensureLocalDirectory(next.targetPath);
            }

            const hasChildren = this.queue.some(
              (item) => item.parentId === next?.id,
            );
            next.status = hasChildren ? "running" : "completed";
            next.progress = hasChildren ? 0 : 100;
            next.error = undefined;
            next.updatedAt = new Date().toISOString();
            this.persistQueueSnapshot();
            if (!hasChildren) {
              this.updateParentProgress(next.parentId);
            }
          } catch (error) {
            next.status = "failed";
            next.error = toErrorMessage(error);
            next.updatedAt = new Date().toISOString();
            this.persistQueueSnapshot();
            this.updateParentProgress(next.parentId);
            await this.releaseQueueConnection(next.siteId);
          }
          next = this.queue.find((item) => item.status === "pending");
          continue;
        }
        const site = next.siteSnapshot;
        if (!site) {
          next.status = "failed";
          next.error = "Missing site configuration for transfer";
          next.updatedAt = new Date().toISOString();
          this.persistQueueSnapshot();
          this.updateParentProgress(next.parentId);
          next = this.queue.find((item) => item.status === "pending");
          continue;
        }

        const currentTask = next;

        try {
          if (this.cancelledQueueIds.has(currentTask.id)) {
            this.cancelledQueueIds.delete(currentTask.id);
            currentTask.status = "cancelled";
            currentTask.updatedAt = new Date().toISOString();
            this.persistQueueSnapshot();
            this.updateParentProgress(currentTask.parentId);
            next = this.queue.find((item) => item.status === "pending");
            continue;
          }

          const connection = await this.ensureQueueConnection(site);
          const preserveTimestamps = this.shouldPreserveTimestamps(site);
          this.activeQueueTransfer = {
            queueItemId: currentTask.id,
            siteId: currentTask.siteId,
          };
          currentTask.status = "running";
          currentTask.updatedAt = new Date().toISOString();
          this.persistQueueSnapshot();

          if (currentTask.direction === "upload") {
            const sourceModifiedAt = preserveTimestamps
              ? await this.getTransferSourceModifiedAt(
                  currentTask,
                  connection.adapter,
                )
              : undefined;
            const uploadConflict = await this.resolveFileConflict(
              currentTask,
              connection.adapter,
            );
            if (uploadConflict === "skip") {
              currentTask.status = "skipped";
              currentTask.error = undefined;
              currentTask.updatedAt = new Date().toISOString();
              this.persistQueueSnapshot();
              this.updateParentProgress(currentTask.parentId);
              next = this.queue.find((item) => item.status === "pending");
              continue;
            }
            await this.ensureRemoteParentDirectory(
              connection.adapter,
              path.posix.dirname(currentTask.targetPath),
            );
            await connection.adapter.uploadFile(
              currentTask.sourcePath,
              currentTask.targetPath,
              (transferredBytes, totalBytes) => {
                currentTask.transferredBytes = transferredBytes;
                currentTask.totalBytes = totalBytes;
                currentTask.progress =
                  totalBytes && totalBytes > 0
                    ? Math.min(
                        100,
                        Math.round((transferredBytes / totalBytes) * 100),
                      )
                    : 0;
                currentTask.updatedAt = new Date().toISOString();
                this.persistQueueSnapshot();
              },
            );
            if (sourceModifiedAt) {
              await this.preserveTransferredModifiedTime(
                currentTask,
                connection.adapter,
                sourceModifiedAt,
              );
            }
          } else {
            const sourceModifiedAt = preserveTimestamps
              ? await this.getTransferSourceModifiedAt(
                  currentTask,
                  connection.adapter,
                )
              : undefined;
            const downloadConflict = await this.resolveFileConflict(
              currentTask,
              connection.adapter,
            );
            if (downloadConflict === "skip") {
              currentTask.status = "skipped";
              currentTask.error = undefined;
              currentTask.updatedAt = new Date().toISOString();
              this.persistQueueSnapshot();
              this.updateParentProgress(currentTask.parentId);
              next = this.queue.find((item) => item.status === "pending");
              continue;
            }
            await ensureLocalDirectory(path.dirname(currentTask.targetPath));
            await connection.adapter.downloadFile(
              currentTask.sourcePath,
              currentTask.targetPath,
              (transferredBytes, totalBytes) => {
                currentTask.transferredBytes = transferredBytes;
                currentTask.totalBytes = totalBytes;
                currentTask.progress =
                  totalBytes && totalBytes > 0
                    ? Math.min(
                        100,
                        Math.round((transferredBytes / totalBytes) * 100),
                      )
                    : 0;
                currentTask.updatedAt = new Date().toISOString();
                this.persistQueueSnapshot();
              },
            );
            if (sourceModifiedAt) {
              await this.preserveTransferredModifiedTime(
                currentTask,
                connection.adapter,
                sourceModifiedAt,
              );
            }
          }

          currentTask.status = "completed";
          currentTask.progress = 100;
          currentTask.error = undefined;
          currentTask.updatedAt = new Date().toISOString();
          this.persistQueueSnapshot();
          this.updateParentProgress(currentTask.parentId);
        } catch (error) {
          const wasCancelled = this.cancelledQueueIds.delete(currentTask.id);
          currentTask.status = wasCancelled ? "cancelled" : "failed";
          currentTask.error = wasCancelled ? undefined : toErrorMessage(error);
          currentTask.updatedAt = new Date().toISOString();
          this.persistQueueSnapshot();
          this.updateParentProgress(currentTask.parentId);
          await this.releaseQueueConnection(currentTask.siteId);
        } finally {
          if (this.activeQueueTransfer?.queueItemId === currentTask.id) {
            this.activeQueueTransfer = null;
          }
        }
        next = this.queue.find((item) => item.status === "pending");
      }
    } finally {
      this.activeQueueTransfer = null;
      await this.disconnectAllQueueConnections();
      this.isProcessingQueue = false;
    }
  }

  private updateParentProgress(parentId?: string) {
    if (!parentId) return;
    const parent = this.queue.find((item) => item.id === parentId);
    if (!parent) return;
    const children = this.queue.filter((item) => item.parentId === parentId);
    if (children.length === 0) return;
    const completed = children.filter((item) => item.status === "completed");
    const skipped = children.filter((item) => item.status === "skipped");
    const terminal = children.filter((item) =>
      ["completed", "failed", "cancelled", "interrupted", "skipped"].includes(
        item.status,
      ),
    );
    const failed = children.filter((item) => item.status === "failed").length;
    parent.progress = Math.round((terminal.length / children.length) * 100);
    parent.updatedAt = new Date().toISOString();
    parent.error = undefined;
    if (failed > 0) {
      parent.status = "failed";
      parent.error = "Some child transfers failed";
    } else if (terminal.length === children.length) {
      parent.status =
        completed.length === 0 && skipped.length > 0 ? "skipped" : "completed";
      parent.progress = 100;
    } else if (children.some((item) => item.status === "running")) {
      parent.status = "running";
    } else if (children.some((item) => item.status === "pending")) {
      parent.status = "pending";
    }
    this.persistQueueSnapshot();
  }

  private async ensureRemoteParentDirectory(
    adapter: ProtocolAdapter,
    remoteDirectory: string,
  ) {
    if (!remoteDirectory || remoteDirectory === ".") {
      return;
    }
    await adapter.mkdir(remoteDirectory);
  }

  private async ensureQueueConnection(site: ConnectionSitePayload) {
    const existing = this.queueConnections.get(site.id);
    if (existing) {
      return existing;
    }

    const adapter = this.createAdapter(site.connectionType);
    await adapter.connect(site);

    const connection: QueueConnection = {
      adapter,
      site,
    };
    this.queueConnections.set(site.id, connection);
    return connection;
  }

  private async withBrowseConnection<T>(
    siteId: string,
    execute: (connection: BrowseConnection) => Promise<T>,
    requestedRemotePath?: string,
  ) {
    let connection = this.requireConnection(siteId);

    try {
      return await execute(connection);
    } catch (error) {
      if (error instanceof FileAssistantTrustError) {
        throw error;
      }

      connection = await this.reconnectBrowseConnection(
        siteId,
        requestedRemotePath || connection.state.remotePath,
      );
      return await execute(connection);
    }
  }

  private async reconnectBrowseConnection(
    siteId: string,
    requestedRemotePath?: string,
  ) {
    const existing = this.requireConnection(siteId);

    try {
      await existing.adapter.disconnect();
    } catch {
      // ignore reconnect close errors
    } finally {
      this.connections.delete(siteId);
    }

    const reconnectSite: ConnectionSitePayload = {
      ...existing.site,
      localPath: existing.state.localPath || existing.site.localPath,
      remotePath:
        requestedRemotePath ||
        existing.state.remotePath ||
        existing.site.remotePath,
    };

    const adapter = this.createAdapter(reconnectSite.connectionType);
    const { currentPath } = await adapter.connect(reconnectSite);
    const state: FileAssistantConnectionState = {
      ...existing.state,
      connected: true,
      localPath: reconnectSite.localPath,
      remotePath: currentPath,
      connectedAt: new Date().toISOString(),
    };
    const connection: BrowseConnection = {
      adapter,
      state,
      site: {
        ...reconnectSite,
        remotePath: currentPath,
      },
    };

    this.connections.set(siteId, connection);
    this.persistRecentConnection(state);

    return connection;
  }

  private requireConnection(siteId: string) {
    const connection = this.connections.get(siteId);
    if (!connection) {
      throw new Error("Connection not established");
    }
    return connection;
  }

  private createAdapter(protocol: FileAssistantConnectionType) {
    if (protocol === "sftp") {
      return new SftpProtocolAdapter(this.trustStore);
    }
    if (protocol === "smb") {
      return new SmbProtocolAdapter();
    }
    return new FtpProtocolAdapter(protocol, this.trustStore);
  }

  private loadQueueSnapshot(): InternalTransferQueueItem[] {
    const queue = (appStore?.get?.(fileAssistantTransferQueue, []) || []) as
      | InternalTransferQueueItem[]
      | undefined;
    return (queue || []).map((item) =>
      item.status === "running"
        ? {
            ...item,
            status: "interrupted" satisfies TransferQueueStatus,
            error:
              item.error || "Application was closed while transfer was running",
          }
        : item,
    );
  }

  private persistQueueSnapshot() {
    appStore?.set?.(fileAssistantTransferQueue, this.queue);
  }

  private readSyncTasks(): FileSyncTask[] {
    return (appStore?.get?.(fileAssistantSyncTasks, []) ||
      []) as FileSyncTask[];
  }

  private persistSyncTasks(tasks: FileSyncTask[]) {
    appStore?.set?.(fileAssistantSyncTasks, tasks);
  }

  private readSyncHistory(): FileSyncRunHistoryItem[] {
    return (appStore?.get?.(fileAssistantSyncHistory, []) ||
      []) as FileSyncRunHistoryItem[];
  }

  private persistSyncHistoryItem(item: FileSyncRunHistoryItem) {
    const nextHistory = [item, ...this.readSyncHistory()].slice(
      0,
      SYNC_HISTORY_LIMIT,
    );
    appStore?.set?.(fileAssistantSyncHistory, nextHistory);
  }

  private readSyncBaselines(): Record<string, FileSyncBaseline> {
    return (appStore?.get?.(fileAssistantSyncBaselines, {}) || {}) as Record<
      string,
      FileSyncBaseline
    >;
  }

  private persistSyncBaselines(baselines: Record<string, FileSyncBaseline>) {
    appStore?.set?.(fileAssistantSyncBaselines, baselines);
  }

  private getSyncTaskOrThrow(taskId: string) {
    const task = this.readSyncTasks().find((item) => item.id === taskId);
    if (!task) {
      throw new Error("Sync task not found");
    }
    return task;
  }

  private updateSyncTask(taskId: string, patch: Partial<FileSyncTask>) {
    const tasks = this.readSyncTasks();
    const nextTasks = tasks.map((task) =>
      task.id === taskId
        ? {
            ...task,
            ...patch,
            updatedAt: new Date().toISOString(),
          }
        : task,
    );
    this.persistSyncTasks(nextTasks);
  }

  private async collectLocalSyncEntries(
    rootPath: string,
    site: ConnectionSitePayload,
  ): Promise<FileSyncEntryMap> {
    const entries: FileSyncEntryMap = new Map();
    const root = path.resolve(rootPath);
    const listOptions = normalizeListOptions(undefined, site);

    const walk = async (currentPath: string, relativePrefix = "") => {
      const children = await getLocalEntries(currentPath, listOptions);
      for (const child of children.entries) {
        const relativePath = normalizeSyncRelativePath(
          relativePrefix ? `${relativePrefix}/${child.name}` : child.name,
        );
        entries.set(relativePath, {
          name: child.name,
          path: child.path,
          ...toSyncFingerprint(child),
        });
        if (child.kind === "directory") {
          await walk(child.path, relativePath);
        }
      }
    };

    await access(root);
    await walk(root);
    return entries;
  }

  private async collectRemoteSyncEntries(
    adapter: ProtocolAdapter,
    rootPath: string,
    site: ConnectionSitePayload,
  ): Promise<FileSyncEntryMap> {
    const entries: FileSyncEntryMap = new Map();
    const listOptions = normalizeListOptions(undefined, site);

    const walk = async (currentPath: string, relativePrefix = "") => {
      const list = await adapter.list(currentPath || "/");
      const visibleEntries = filterRemoteEntriesForVisibility(
        list.entries,
        listOptions,
      );
      for (const child of visibleEntries) {
        const relativePath = normalizeSyncRelativePath(
          relativePrefix ? `${relativePrefix}/${child.name}` : child.name,
        );
        entries.set(relativePath, {
          name: child.name,
          path: child.path,
          ...toSyncFingerprint(child),
        });
        if (child.kind === "directory") {
          await walk(child.path, relativePath);
        }
      }
    };

    await walk(rootPath || "/");
    return entries;
  }

  private createSyncChange(
    task: FileSyncTask,
    relativePath: string,
    action: FileSyncChangeAction,
    local?: FileSyncEntry,
    remote?: FileSyncEntry,
    reason?: string,
  ): FileSyncChange {
    const kind = local?.kind || remote?.kind || "unknown";
    return {
      id: `${action}:${relativePath || "/"}`,
      relativePath,
      action,
      kind,
      sourceSide:
        action === "upload" || action === "delete-remote"
          ? "local"
          : action === "download" || action === "delete-local"
            ? "remote"
            : undefined,
      localExists: Boolean(local),
      remoteExists: Boolean(remote),
      localPath:
        local?.path || buildLocalChildPath(task.localPath, relativePath),
      remotePath:
        remote?.path || buildRemoteChildPath(task.remotePath, relativePath),
      localSize: local?.size,
      remoteSize: remote?.size,
      localModifiedAt: local?.modifiedAt,
      remoteModifiedAt: remote?.modifiedAt,
      reason,
    };
  }

  private resolveSyncAction(
    task: FileSyncTask,
    local: FileSyncEntry | undefined,
    remote: FileSyncEntry | undefined,
    baseline: FileSyncBaseline[string] | undefined,
  ): { action: FileSyncChangeAction; reason?: string } | null {
    const localChanged = hasSyncSideChanged(local, baseline?.local);
    const remoteChanged = hasSyncSideChanged(remote, baseline?.remote);
    const differs = isSyncFingerprintDifferent(local, remote);

    if (local && remote && !differs) {
      return null;
    }

    if (task.direction === "local-to-remote") {
      if (local && !remote) return { action: "upload" };
      if (!local && remote) {
        return task.syncDeletes
          ? { action: "delete-remote" }
          : {
              action: "skip",
              reason: "Remote extra item; delete sync disabled",
            };
      }
      if (local && remote) {
        if (!baseline) {
          return {
            action: "conflict",
            reason: "No baseline for existing difference",
          };
        }
        if (localChanged && !remoteChanged) return { action: "upload" };
        return { action: "conflict", reason: "Target changed since last sync" };
      }
      return null;
    }

    if (task.direction === "remote-to-local") {
      if (remote && !local) return { action: "download" };
      if (!remote && local) {
        return task.syncDeletes
          ? { action: "delete-local" }
          : {
              action: "skip",
              reason: "Local extra item; delete sync disabled",
            };
      }
      if (local && remote) {
        if (!baseline) {
          return {
            action: "conflict",
            reason: "No baseline for existing difference",
          };
        }
        if (remoteChanged && !localChanged) return { action: "download" };
        return { action: "conflict", reason: "Target changed since last sync" };
      }
      return null;
    }

    if (local && !remote) {
      if (baseline?.remote && !localChanged && task.syncDeletes) {
        return { action: "delete-local" };
      }
      return { action: "upload" };
    }
    if (remote && !local) {
      if (baseline?.local && !remoteChanged && task.syncDeletes) {
        return { action: "delete-remote" };
      }
      return { action: "download" };
    }
    if (local && remote) {
      if (!baseline) {
        return {
          action: "conflict",
          reason: "No baseline for existing difference",
        };
      }
      if (localChanged && !remoteChanged) return { action: "upload" };
      if (remoteChanged && !localChanged) return { action: "download" };
      return {
        action: "conflict",
        reason: "Both sides changed since last sync",
      };
    }
    return null;
  }

  private async buildSyncScan(task: FileSyncTask): Promise<FileSyncScanResult> {
    const site = task.siteSnapshot as ConnectionSitePayload;
    const adapter = this.createAdapter(site.connectionType);
    let remoteEntries: FileSyncEntryMap = new Map();
    let localEntries: FileSyncEntryMap = new Map();

    try {
      await adapter.connect(site);
      [localEntries, remoteEntries] = await Promise.all([
        this.collectLocalSyncEntries(task.localPath, site),
        this.collectRemoteSyncEntries(adapter, task.remotePath, site),
      ]);
    } finally {
      await adapter.disconnect();
    }

    const baseline = this.readSyncBaselines()[task.id] || {};
    const relativePaths = new Set([
      ...localEntries.keys(),
      ...remoteEntries.keys(),
      ...Object.keys(baseline),
    ]);
    const changes: FileSyncChange[] = [];

    [...relativePaths]
      .sort((left, right) => left.localeCompare(right))
      .forEach((relativePath) => {
        const local = localEntries.get(relativePath);
        const remote = remoteEntries.get(relativePath);
        const action = this.resolveSyncAction(
          task,
          local,
          remote,
          baseline[relativePath],
        );
        if (!action) {
          return;
        }
        changes.push(
          this.createSyncChange(
            task,
            relativePath,
            action.action,
            local,
            remote,
            action.reason,
          ),
        );
      });

    return {
      taskId: task.id,
      scannedAt: new Date().toISOString(),
      localRoot: task.localPath,
      remoteRoot: task.remotePath,
      changes,
      summary: summarizeSyncChanges(changes),
    };
  }

  private async executeSyncChanges(
    task: FileSyncTask,
    changes: FileSyncChange[],
  ): Promise<InternalTransferQueueItem[]> {
    const site = task.siteSnapshot as ConnectionSitePayload;
    const adapter = this.createAdapter(site.connectionType);
    const transferTasks: InternalTransferQueueItem[] = [];
    const createdAt = new Date().toISOString();

    try {
      await adapter.connect(site);
      for (const change of changes) {
        if (change.kind === "directory") {
          if (change.action === "upload") {
            await this.ensureRemoteParentDirectory(
              adapter,
              path.posix.dirname(change.remotePath || "/"),
            );
            await adapter.mkdir(change.remotePath || "/");
          } else if (change.action === "download") {
            await ensureLocalDirectory(change.localPath || task.localPath);
          } else if (change.action === "delete-local" && task.syncDeletes) {
            await rm(change.localPath || "", { recursive: true, force: true });
          } else if (change.action === "delete-remote" && task.syncDeletes) {
            await adapter.delete([
              { path: change.remotePath || "/", kind: "directory" },
            ]);
          }
          continue;
        }

        if (
          change.action === "upload" &&
          change.localPath &&
          change.remotePath
        ) {
          transferTasks.push(
            this.createQueueItem({
              site,
              direction: "upload",
              sourcePath: change.localPath,
              targetPath: change.remotePath,
              itemType: "file",
              createdAt,
              conflictAction: "overwrite",
            }),
          );
        } else if (
          change.action === "download" &&
          change.remotePath &&
          change.localPath
        ) {
          transferTasks.push(
            this.createQueueItem({
              site,
              direction: "download",
              sourcePath: change.remotePath,
              targetPath: change.localPath,
              itemType: "file",
              createdAt,
              conflictAction: "overwrite",
            }),
          );
        } else if (change.action === "delete-local" && task.syncDeletes) {
          await rm(change.localPath || "", { force: true });
        } else if (change.action === "delete-remote" && task.syncDeletes) {
          await adapter.delete([
            { path: change.remotePath || "/", kind: "file" },
          ]);
        }
      }
    } finally {
      await adapter.disconnect();
    }

    if (transferTasks.length > 0) {
      const uploads = transferTasks.filter(
        (task) => task.direction === "upload",
      );
      const downloads = transferTasks.filter(
        (task) => task.direction === "download",
      );
      this.reserveTransferQuota("upload", uploads, undefined);
      this.reserveTransferQuota("download", downloads, undefined);
      this.queue.push(...transferTasks);
      this.persistQueueSnapshot();
    }

    return transferTasks;
  }

  private async saveSyncBaseline(task: FileSyncTask) {
    const site = task.siteSnapshot as ConnectionSitePayload;
    const adapter = this.createAdapter(site.connectionType);
    try {
      await adapter.connect(site);
      const [localEntries, remoteEntries] = await Promise.all([
        this.collectLocalSyncEntries(task.localPath, site),
        this.collectRemoteSyncEntries(adapter, task.remotePath, site),
      ]);
      const relativePaths = new Set([
        ...localEntries.keys(),
        ...remoteEntries.keys(),
      ]);
      const nextBaseline: FileSyncBaseline = {};
      relativePaths.forEach((relativePath) => {
        const local = localEntries.get(relativePath);
        const remote = remoteEntries.get(relativePath);
        nextBaseline[relativePath] = {
          local: local ? toSyncFingerprint(local) : undefined,
          remote: remote ? toSyncFingerprint(remote) : undefined,
        };
      });
      const baselines = this.readSyncBaselines();
      baselines[task.id] = nextBaseline;
      this.persistSyncBaselines(baselines);
    } finally {
      await adapter.disconnect();
    }
  }

  private createSyncHistoryItem(
    task: FileSyncTask,
    trigger: FileSyncRunTrigger,
    status: FileSyncRunStatus,
    summary: Record<FileSyncChangeAction, number>,
    message?: string,
  ): FileSyncRunHistoryItem {
    const now = new Date().toISOString();
    return {
      id: randomUUID(),
      taskId: task.id,
      taskName: task.name,
      trigger,
      status,
      startedAt: now,
      finishedAt: now,
      summary,
      message,
    };
  }

  private startSyncScheduler() {
    if (this.syncSchedulerTimer) {
      return;
    }
    setTimeout(() => {
      void this.runDueSyncTasks("startup");
    }, 1500);
    this.syncSchedulerTimer = setInterval(() => {
      void this.runDueSyncTasks("schedule");
    }, SYNC_SCHEDULER_INTERVAL_MS);
    this.syncSchedulerTimer.unref?.();
  }

  private async runDueSyncTasks(trigger: FileSyncRunTrigger) {
    const now = Date.now();
    const dueTasks = this.readSyncTasks().filter((task) => {
      if (!task.enabled || !task.nextRunAt) {
        return false;
      }
      const nextRunAt = new Date(task.nextRunAt).getTime();
      return !Number.isNaN(nextRunAt) && nextRunAt <= now;
    });

    for (const task of dueTasks) {
      await this.runSyncTask(task.id, trigger);
    }
  }

  private persistSessionSnapshot(snapshot: FileAssistantSessionSnapshot) {
    appStore?.set?.(fileAssistantLastSession, snapshot);
  }

  private readSessionSnapshot() {
    return (
      ((appStore?.get?.(fileAssistantLastSession, null) ||
        null) as FileAssistantSessionSnapshot | null) || null
    );
  }

  private markSessionManuallyDisconnected(siteId: string) {
    const current = this.readSessionSnapshot();
    if (!current || current.siteId !== siteId) {
      return;
    }
    this.persistSessionSnapshot({
      ...current,
      manualDisconnect: true,
      updatedAt: new Date().toISOString(),
    });
  }

  private persistRecentConnection(state: FileAssistantConnectionState) {
    const snapshot = (appStore?.get?.(fileAssistantRecentConnections, {}) ||
      {}) as Record<string, FileAssistantConnectionState>;
    snapshot[state.siteId] = state;
    appStore?.set?.(fileAssistantRecentConnections, snapshot);
  }

  private getStoredConnectionState(siteId: string) {
    return (
      (
        (appStore?.get?.(fileAssistantRecentConnections, {}) || {}) as Record<
          string,
          FileAssistantConnectionState
        >
      )[siteId] || null
    );
  }

  private persistDisconnectedConnection(siteId: string) {
    const currentState =
      this.connections.get(siteId)?.state ||
      this.getStoredConnectionState(siteId);
    if (!currentState) {
      return;
    }

    this.persistRecentConnection({
      ...currentState,
      connected: false,
    });
  }

  private async evictRemotePreviewCache(maxEntries = 24) {
    const sortedEntries = [...this.remotePreviewCache.entries()].sort(
      (left, right) => left[1].touchedAt.localeCompare(right[1].touchedAt),
    );

    while (sortedEntries.length > maxEntries) {
      const next = sortedEntries.shift();
      if (!next) {
        break;
      }
      const [cacheKey, cacheEntry] = next;
      await rm(cacheEntry.targetPath, { recursive: true, force: true });
      this.remotePreviewCache.delete(cacheKey);
    }
  }

  private async releaseQueueConnection(siteId: string) {
    const connection = this.queueConnections.get(siteId);
    if (!connection) {
      return;
    }

    try {
      await connection.adapter.disconnect();
    } finally {
      this.queueConnections.delete(siteId);
    }
  }

  private async disconnectAllQueueConnections() {
    const siteIds = [...this.queueConnections.keys()];
    for (const siteId of siteIds) {
      await this.releaseQueueConnection(siteId);
    }
  }
}

export const fileAssistantHandler = new FileAssistantHandler();
