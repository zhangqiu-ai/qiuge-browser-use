export type ToolKey = "file-assistant" | "lan-assistant" | "coming-soon";

export type FileAssistantColumnKey = "name" | "modifiedAt" | "size";

export type FileAssistantColumnWidths = Record<FileAssistantColumnKey, number>;

export type FileAssistantColumnWidthState = {
  local: FileAssistantColumnWidths;
  remote: FileAssistantColumnWidths;
};

export type FileAssistantConnectionType = "ftp" | "ftps" | "sftp";

export type FileAssistantLoginType = "normal" | "anonymous" | "ask-password";

export type FileAssistantTransferPolicy = {
  passiveMode: boolean;
  concurrentTransfers: number;
  keepAliveSeconds: number;
  connectTimeoutMs: number;
  useCompression: boolean;
};

export type FileAssistantSiteOptions = {
  encoding: string;
  showHiddenFiles: boolean;
  preserveTimestamps: boolean;
  useExplicitFtps: boolean;
};

export type FileAssistantSiteConnection = {
  retryCount: number;
  readyTimeoutMs: number;
  secure: boolean;
};

export type FileAssistantSiteFtp = {
  initialDirectory: string;
  transferMode: "auto" | "binary" | "ascii";
};

export type FileAssistantBookmark = {
  id: string;
  name: string;
  remotePath: string;
  localPath: string;
  createdAt: string;
};

export type FileAssistantStats = {
  createdAt: string;
  updatedAt: string;
  lastConnectedAt?: string;
  connectCount: number;
  lastError?: string;
};

export type FileAssistantSite = {
  id: string;
  groupId: string;
  name: string;
  connectionType: FileAssistantConnectionType;
  host: string;
  port: number;
  loginType: FileAssistantLoginType;
  username: string;
  password: string;
  remotePath: string;
  localPath: string;
  proxyMode: "global" | "direct";
  timezone: string;
  comment: string;
  options: FileAssistantSiteOptions;
  connection: FileAssistantSiteConnection;
  transfer: FileAssistantTransferPolicy;
  ftp: FileAssistantSiteFtp;
  bookmarks: FileAssistantBookmark[];
  stats: FileAssistantStats;
};

export type FileAssistantGroup = {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
};

export type FileEntryKind = "file" | "directory" | "symlink" | "unknown";

export type LocalEntry = {
  name: string;
  path: string;
  kind: FileEntryKind;
  size: number;
  modifiedAt: string;
  permissionsSummary: string;
};

export type RemoteEntry = {
  name: string;
  path: string;
  kind: FileEntryKind;
  size: number;
  modifiedAt?: string;
  permissionsSummary?: string;
  owner?: string;
  group?: string;
};

export type LocalFavoriteItem = {
  id: string;
  name: string;
  sourcePath: string;
  kind: FileEntryKind;
  alias?: string;
  isPinned?: boolean;
  createdAt: string;
  lastUsedAt?: string;
};

export type LocalFavoriteCollection = {
  items: LocalFavoriteItem[];
};

export type LocalPathShortcutItem = {
  id: string;
  path: string;
  label: string;
  createdAt: string;
};

export type LocalDriveItem = {
  path: string;
  label: string;
};

export type TrustedHostRecord = {
  id: string;
  protocol: FileAssistantConnectionType;
  host: string;
  port: number;
  fingerprint: string;
  algorithm: "sha256";
  trustedAt: string;
};

export type TransferQueueDirection = "upload" | "download";

export type TransferQueueStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "cancelled"
  | "interrupted";

export type TransferQueueItem = {
  id: string;
  parentId?: string;
  siteId: string;
  protocol: FileAssistantConnectionType;
  direction: TransferQueueDirection;
  sourcePath: string;
  targetPath: string;
  itemType: "file" | "directory";
  status: TransferQueueStatus;
  progress: number;
  transferredBytes: number;
  totalBytes?: number;
  error?: string;
  createdAt: string;
  updatedAt: string;
};

export type FileAssistantConnectionState = {
  siteId: string;
  connected: boolean;
  protocol: FileAssistantConnectionType;
  localPath: string;
  remotePath: string;
  connectedAt?: string;
};

export type FileAssistantConnectionResult =
  | {
      ok: true;
      state: FileAssistantConnectionState;
      localEntries: LocalEntry[];
      remoteEntries: RemoteEntry[];
    }
  | {
      ok: false;
      error: string;
      trustRequest?: {
        protocol: FileAssistantConnectionType;
        host: string;
        port: number;
        fingerprint: string;
      };
    };

export type CopyLocalEntriesResult = {
  ok: true;
  copied: Array<{
    sourcePath: string;
    targetPath: string;
  }>;
  failed: Array<{
    sourcePath: string;
    error: string;
  }>;
};

export type LocalFilePreviewResult =
  | {
      ok: true;
      mode: "native";
    }
  | {
      ok: false;
      mode: "unsupported";
      message?: string;
    }
  | {
      ok: false;
      mode: "error";
      message: string;
    };

export type RemoteFilePreviewResult =
  | {
      ok: true;
      localPath: string;
      mimeType?: string;
      previewUrl?: string;
    }
  | {
      ok: false;
      message: string;
    };

export type PreviewDirectoryEntry = {
  name: string;
  path: string;
  kind: "file" | "directory";
  size: number;
  modifiedAt?: string;
};

export type PreviewSpreadsheetSheet = {
  name: string;
  rows: string[][];
  rowCount: number;
  columnCount: number;
  truncatedRows: boolean;
  truncatedColumns: boolean;
};

export type PreviewBinaryData = {
  summary: string;
  detectedLabel?: string;
  extractedText?: string;
  hexPreview: string;
};

export type FilePreviewPayload =
  | {
      kind: "media";
      mimeType: string;
      dataUrl: string;
    }
  | {
      kind: "text";
      text: string;
      language?: string;
    }
  | {
      kind: "spreadsheet";
      sheets: PreviewSpreadsheetSheet[];
    }
  | {
      kind: "document";
      html: string;
      warnings?: string[];
    }
  | {
      kind: "directory";
      entries: PreviewDirectoryEntry[];
      totalCount: number;
      truncated: boolean;
    }
  | {
      kind: "binary";
      data: PreviewBinaryData;
    };

export type FilePreviewPayloadResult =
  | {
      ok: true;
      payload: FilePreviewPayload;
    }
  | {
      ok: false;
      message: string;
    };

export type RemoteDirectoryPreviewResult =
  | {
      ok: true;
      entries: PreviewDirectoryEntry[];
      totalCount: number;
      truncated: boolean;
    }
  | {
      ok: false;
      message: string;
    };
