import { createHash, randomUUID } from "node:crypto";
import {
  access,
  cp,
  mkdir,
  readdir,
  rename as renamePath,
  rm,
  stat,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { TLSSocket } from "node:tls";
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
import { appStore } from "../../stores";
import { filesHandler } from "../filesHandler";
import type {
  FileAssistantSessionRestoreResult,
  FileAssistantSessionSnapshot,
  FileAssistantConnectionResult,
  FileAssistantConnectionState,
  FileAssistantConnectionType,
  FileAssistantSite,
  LocalDriveItem,
  LocalEntry,
  PreviewDirectoryEntry,
  RemoteFilePreviewResult,
  RemoteDirectoryPreviewResult,
  RemoteEntry,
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
>;

type ListEntriesResult<T> = {
  currentPath: string;
  entries: T[];
};

type RenameTarget = {
  path: string;
  kind: "file" | "directory";
};

type InternalTransferQueueItem = TransferQueueItem & {
  siteSnapshot?: ConnectionSitePayload;
  parentId?: string;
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

interface ProtocolAdapter {
  readonly protocol: FileAssistantConnectionType;
  connect(site: ConnectionSitePayload): Promise<{ currentPath: string }>;
  disconnect(): Promise<void>;
  pwd(): Promise<string>;
  list(path?: string): Promise<ListEntriesResult<RemoteEntry>>;
  mkdir(remotePath: string): Promise<void>;
  rename(fromPath: string, toPath: string): Promise<void>;
  delete(targets: RenameTarget[]): Promise<void>;
  stat(remotePath: string): Promise<{ size?: number }>;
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
    fileAssistantRecentConnections,
    fileAssistantTransferQueue,
    fileAssistantTrustedHosts,
  },
} = config;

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

const getPreviewCacheRoot = () =>
  path.join(os.tmpdir(), "qiuge-helper", "file-assistant-preview");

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
): Promise<ListEntriesResult<LocalEntry>> => {
  const resolvedPath = path.resolve(targetPath || defaultLocalPath());
  const currentPath = (await pathExists(resolvedPath))
    ? resolvedPath
    : defaultLocalPath();
  const dirEntries = await readdir(currentPath, { withFileTypes: true });
  const entries = await Promise.all(
    dirEntries.map(async (entry) => {
      const entryPath = path.join(currentPath, entry.name);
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
    }),
  );

  return {
    currentPath,
    entries: sortEntries(entries),
  };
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
    try {
      const size = await this.client.size(remotePath);
      return { size };
    } catch {
      return {};
    }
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
    return { size: info?.size };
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

  constructor() {
    this.queue = this.loadQueueSnapshot();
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

      const [localEntries, remoteEntries] = await Promise.all([
        getLocalEntries(localPath),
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
      this.persistSessionSnapshot({
        siteId: site.id,
        localPath: state.localPath,
        remotePath: state.remotePath,
        syncBrowseEnabled: false,
        manualDisconnect: false,
        updatedAt: new Date().toISOString(),
      });

      return {
        ok: true,
        state,
        localEntries: localEntries.entries,
        remoteEntries: remoteEntries.entries,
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

  async listLocal(localPath?: string) {
    return await getLocalEntries(localPath);
  }

  async listLocalDrives() {
    return await getLocalDriveEntries();
  }

  async listRemote(siteId: string, remotePath?: string) {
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
    this.persistRecentConnection(activeConnection.state);
    this.persistSessionSnapshot({
      siteId,
      localPath: activeConnection.state.localPath,
      remotePath: result.currentPath,
      syncBrowseEnabled: this.getSessionSnapshot()?.syncBrowseEnabled || false,
      manualDisconnect: false,
      updatedAt: new Date().toISOString(),
    });
    return result;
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

  async restoreLastSession(
    site: ConnectionSitePayload,
  ): Promise<FileAssistantSessionRestoreResult> {
    const snapshot = this.getSessionSnapshot();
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
  ) {
    const created = await this.createTransferTasks(
      "upload",
      site,
      sourcePaths,
      targetDirectory,
    );
    this.queue.push(...created);
    this.persistQueueSnapshot();
    void this.processQueue();
    return created;
  }

  async enqueueDownload(
    site: ConnectionSitePayload,
    sourcePaths: RenameTarget[],
    targetDirectory: string,
  ) {
    const created = await this.createTransferTasks(
      "download",
      site,
      sourcePaths,
      targetDirectory,
    );
    this.queue.push(...created);
    this.persistQueueSnapshot();
    void this.processQueue();
    return created;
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
          descriptor: descriptor.descriptor,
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
        descriptor: descriptor.descriptor,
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
        return {
          ok: true,
          entries: toPreviewDirectoryEntries(result.entries),
          totalCount: result.entries.length,
          truncated: result.entries.length > REMOTE_DIRECTORY_PREVIEW_LIMIT,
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

  private async createTransferTasks(
    direction: "upload" | "download",
    site: ConnectionSitePayload,
    source: string[] | RenameTarget[],
    targetDirectory: string,
  ): Promise<InternalTransferQueueItem[]> {
    const createdAt = new Date().toISOString();
    const items: InternalTransferQueueItem[] = [];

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
            items.push(
              this.createQueueItem({
                site,
                direction,
                sourcePath: item.sourcePath,
                targetPath: joinRemotePath(
                  joinRemotePath(targetDirectory, path.basename(sourcePath)),
                  toPosixPath(relative),
                ),
                itemType: "file",
                createdAt,
                parentId,
              }),
            );
          }
        } else {
          items.push(
            this.createQueueItem({
              site,
              direction,
              sourcePath,
              targetPath: joinRemotePath(
                targetDirectory,
                path.basename(sourcePath),
              ),
              itemType: "file",
              createdAt,
            }),
          );
        }
      }
      return items;
    }

    const connection = await this.ensureQueueConnection(site);
    for (const sourcePath of source as RenameTarget[]) {
      if (sourcePath.kind === "directory") {
        const parentId = randomUUID();
        items.push(
          this.createQueueItem({
            id: parentId,
            site,
            direction,
            sourcePath: sourcePath.path,
            targetPath: path.join(
              targetDirectory,
              path.posix.basename(sourcePath.path),
            ),
            itemType: "directory",
            createdAt,
          }),
        );
        await this.expandRemoteDirectoryTasks(
          connection.adapter,
          site,
          sourcePath.path,
          path.join(targetDirectory, path.posix.basename(sourcePath.path)),
          parentId,
          items,
          createdAt,
        );
      } else {
        items.push(
          this.createQueueItem({
            site,
            direction,
            sourcePath: sourcePath.path,
            targetPath: path.join(
              targetDirectory,
              path.posix.basename(sourcePath.path),
            ),
            itemType: "file",
            createdAt,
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
  }: {
    id?: string;
    site: ConnectionSitePayload;
    direction: "upload" | "download";
    sourcePath: string;
    targetPath: string;
    itemType: "file" | "directory";
    createdAt: string;
    parentId?: string;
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
    };
  }

  private async expandRemoteDirectoryTasks(
    adapter: ProtocolAdapter,
    site: ConnectionSitePayload,
    remoteDirectory: string,
    localDirectory: string,
    parentId: string,
    items: InternalTransferQueueItem[],
    createdAt: string,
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
        );
      } else if (entry.kind === "file") {
        items.push(
          this.createQueueItem({
            site,
            direction: "download",
            sourcePath: entry.path,
            targetPath: path.join(localDirectory, entry.name),
            itemType: "file",
            createdAt,
            parentId,
          }),
        );
      }
    }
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
          next.status = "completed";
          next.progress = 100;
          next.updatedAt = new Date().toISOString();
          this.persistQueueSnapshot();
          next = this.queue.find((item) => item.status === "pending");
          continue;
        }
        const site = next.siteSnapshot;
        if (!site) {
          next.status = "failed";
          next.error = "Missing site configuration for transfer";
          next.updatedAt = new Date().toISOString();
          this.persistQueueSnapshot();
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
            next = this.queue.find((item) => item.status === "pending");
            continue;
          }

          const connection = await this.ensureQueueConnection(site);
          this.activeQueueTransfer = {
            queueItemId: currentTask.id,
            siteId: currentTask.siteId,
          };
          currentTask.status = "running";
          currentTask.updatedAt = new Date().toISOString();
          this.persistQueueSnapshot();

          if (currentTask.direction === "upload") {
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
          } else {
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
    const completed = children.filter(
      (item) => item.status === "completed",
    ).length;
    const failed = children.filter((item) => item.status === "failed").length;
    parent.progress = Math.round((completed / children.length) * 100);
    parent.updatedAt = new Date().toISOString();
    if (completed === children.length) {
      parent.status = "completed";
      parent.progress = 100;
    } else if (failed > 0) {
      parent.status = "failed";
      parent.error = "Some child transfers failed";
    } else if (children.some((item) => item.status === "running")) {
      parent.status = "running";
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

  private persistSessionSnapshot(snapshot: FileAssistantSessionSnapshot) {
    appStore?.set?.(fileAssistantLastSession, snapshot);
  }

  private getSessionSnapshot() {
    return (
      ((appStore?.get?.(fileAssistantLastSession, null) ||
        null) as FileAssistantSessionSnapshot | null) || null
    );
  }

  private markSessionManuallyDisconnected(siteId: string) {
    const current = this.getSessionSnapshot();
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
