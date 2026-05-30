import type {
  DailyQuotaBucketKey,
  DailyQuotaSnapshot,
} from "../../../shared/ai/quota";

export type ToolKey = "file-assistant" | "lan-assistant" | "coming-soon";

export type FileAssistantColumnKey = "name" | "type" | "modifiedAt" | "size";

export type FileAssistantColumnWidths = Record<FileAssistantColumnKey, number>;

export type FileAssistantListOptions = {
  showHiddenFiles?: boolean;
};

export type FileAssistantColumnWidthState = {
  local: FileAssistantColumnWidths;
  remote: FileAssistantColumnWidths;
};

export type FileAssistantConnectionType = "ftp" | "ftps" | "sftp" | "smb";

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

export type FileAssistantSiteSmb = {
  shareName: string;
  domain: string;
  mountPath: string;
  authMode: "system" | "account";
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
  smb: FileAssistantSiteSmb;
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
  siteId?: string;
  createdAt: string;
};

export type LocalDriveItem = {
  path: string;
  label: string;
};

export type FileAssistantSmbShareItem = {
  name: string;
  comment?: string;
};

export type FileAssistantSmbShareListResult =
  | {
      ok: true;
      host: string;
      shares: FileAssistantSmbShareItem[];
    }
  | {
      ok: false;
      host?: string;
      errorCode:
        | "unsupported-platform"
        | "missing-host"
        | "auth-failed"
        | "host-unreachable"
        | "session-conflict"
        | "unknown";
      error: string;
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
  | "skipped"
  | "failed"
  | "cancelled"
  | "interrupted";

export type TransferConflictAction = "overwrite" | "skip";

export type TransferConflictDecision =
  | TransferConflictAction
  | "overwriteAll"
  | "skipAll"
  | "cancel";

export type TransferConflictEntry = {
  direction: TransferQueueDirection;
  sourcePath: string;
  targetPath: string;
  targetKind: FileEntryKind;
};

export type TransferConflictInspectionResult = {
  conflicts: TransferConflictEntry[];
  fileCount: number;
};

export type TransferConflictResolution = {
  defaultAction?: TransferConflictAction;
  actions?: Record<string, TransferConflictAction>;
};

export type FileAssistantQuotaContext = {
  accountId?: string;
  limits?: Partial<Record<DailyQuotaBucketKey, number>>;
};

export type FileAssistantTransferQuotaSnapshot = DailyQuotaSnapshot;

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
      descriptor: FilePreviewDescriptor;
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
  html: string;
  rowCount: number;
  columnCount: number;
  truncated: boolean;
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
      kind: "text";
      text: string;
      language?: string;
      isTruncated: boolean;
    }
  | {
      kind: "json";
      text: string;
      parsed: unknown | null;
      isTruncated: boolean;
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

export type FilePreviewViewerType =
  | "image"
  | "pdf"
  | "text"
  | "code"
  | "json"
  | "spreadsheet"
  | "document"
  | "audio"
  | "video"
  | "directory"
  | "binary"
  | "fallback";

export type FileWorkbenchOpenMode = "view" | "edit";

export type FileWorkbenchEditorType =
  | "image"
  | "media"
  | "markdown"
  | "text"
  | "code"
  | "json"
  | "spreadsheet"
  | "document"
  | "pdf"
  | "directory"
  | "binary"
  | "fallback";

export type FileSourceRevision = {
  size?: number;
  modifiedAt?: string;
  sha1?: string;
};

export type FilePreviewDescriptor = {
  viewerType: FilePreviewViewerType;
  displayName: string;
  localPath?: string;
  previewUrl?: string;
  mimeType?: string;
  fileSize?: number;
  extension?: string;
  isTruncated?: boolean;
  supportsSystemOpen: boolean;
  fallbackReason?: string;
  openMode?: FileWorkbenchOpenMode;
  editorType?: FileWorkbenchEditorType;
  canEdit?: boolean;
  canSave?: boolean;
  canSaveAs?: boolean;
  sourceRevision?: FileSourceRevision;
  workingCopyPath?: string;
};

export type FilePreviewDescriptorResult =
  | {
      ok: true;
      descriptor: FilePreviewDescriptor;
    }
  | {
      ok: false;
      message: string;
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

export type FileWorkbenchEditableContent = {
  text: string;
  language?: string;
  encoding: "utf8" | "utf16le" | "utf16be" | "unknown";
  isTruncated: boolean;
  sourceRevision?: FileSourceRevision;
};

export type FileWorkbenchContentResult =
  | {
      ok: true;
      content: FileWorkbenchEditableContent;
    }
  | {
      ok: false;
      message: string;
    };

export type FileWorkbenchSaveResult =
  | {
      ok: true;
      path: string;
      descriptor?: FilePreviewDescriptor;
      sourceRevision?: FileSourceRevision;
    }
  | {
      ok: false;
      message: string;
      conflict?: boolean;
    };

export type FileWorkbenchMediaExportInput = {
  sourcePath: string;
  targetPath?: string;
  startSeconds?: number;
  endSeconds?: number;
  mute?: boolean;
  rotate?: 0 | 90 | 180 | 270;
};

export type FileWorkbenchSession = {
  sourceType: "local" | "remote" | "favorite";
  entryKind: FileEntryKind;
  descriptor: FilePreviewDescriptor;
  originalPath: string;
  dirty: boolean;
  saving: boolean;
  saveError?: string;
  restoreDraftAvailable?: boolean;
};

export type FileAssistantSessionSnapshot = {
  siteId: string;
  localPath: string;
  remotePath: string;
  syncBrowseEnabled: boolean;
  manualDisconnect: boolean;
  updatedAt: string;
};

export type FileAssistantPathExistsResult = {
  exists: boolean;
  kind?: FileEntryKind;
};

export type FileAssistantSessionRestoreResult =
  | {
      ok: true;
      restored: true;
      state: FileAssistantConnectionState;
      session: FileAssistantSessionSnapshot;
      localEntries: LocalEntry[];
      remoteEntries: RemoteEntry[];
    }
  | {
      ok: true;
      restored: false;
      session: FileAssistantSessionSnapshot | null;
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
