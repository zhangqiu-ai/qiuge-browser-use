import {
  Suspense,
  useCallback,
  useEffect,
  lazy,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { Button, Empty, Modal, message } from "antd";
import type { ModalFuncProps } from "antd";
import {
  ApartmentOutlined,
  ArrowLeftOutlined,
  ArrowRightOutlined,
  ArrowUpOutlined,
  CaretDownOutlined,
  CaretUpOutlined,
  CheckCircleFilled,
  ClockCircleFilled,
  CloudDownloadOutlined,
  CloudUploadOutlined,
  CloseOutlined,
  CodeOutlined,
  CopyOutlined,
  DatabaseOutlined,
  DeleteOutlined,
  DesktopOutlined,
  EditOutlined,
  ExclamationCircleFilled,
  FileExcelFilled,
  FileFilled,
  FileImageFilled,
  FileMarkdownFilled,
  FilePdfFilled,
  FilePptFilled,
  FileTextFilled,
  FileUnknownFilled,
  FileWordFilled,
  FileZipFilled,
  FolderFilled,
  FolderOpenOutlined,
  FullscreenExitOutlined,
  FullscreenOutlined,
  KeyOutlined,
  LinkOutlined,
  LoadingOutlined,
  PlusOutlined,
  PushpinFilled,
  SaveOutlined,
  ScissorOutlined,
  SearchOutlined,
  SettingOutlined,
  SyncOutlined,
} from "@ant-design/icons";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { cloudAuthApi, type CloudQuotaSnapshot } from "../../api";
import { rendererIpc } from "../../ipc";
import { fileAssistantIpc } from "../../ipc/fileAssistantIpc";
import { useAuthStore, useToolsStore } from "../../stores";
import { renderSearchHighlightedText } from "../../utils/searchHighlight";
import { UiButton, UiInput, UiModal } from "../../components/ui";
import type { DailyQuotaBucketKey } from "../../../shared/ai/quota";
import { matchSearchValues } from "../../../shared/search";
import type {
  CopyLocalEntriesResult,
  FileAssistantSessionRestoreResult,
  FileAssistantSessionSnapshot,
  FileAssistantPathExistsResult,
  FilePreviewPayload,
  FilePreviewDescriptor,
  FilePreviewDescriptorResult,
  FilePreviewPayloadResult,
  FileWorkbenchContentResult,
  FileWorkbenchMediaExportInput,
  FileWorkbenchSaveResult,
  FileAssistantColumnKey,
  FileAssistantConnectionResult,
  FileAssistantGroup,
  FileAssistantQuotaContext,
  FileAssistantColumnWidths,
  FileAssistantSmbShareItem,
  FileAssistantTransferQuotaSnapshot,
  FileAssistantSite,
  FileEntryKind,
  FileSyncDirection,
  FileSyncRunHistoryItem,
  FileSyncScanResult,
  FileSyncSchedulePreset,
  FileSyncTask,
  LocalDriveItem,
  LocalEntry,
  LocalFavoriteItem,
  LocalPathShortcutItem,
  PreviewDirectoryEntry,
  RemoteDirectoryPreviewResult,
  RemoteFilePreviewResult,
  RemoteEntry,
  TransferConflictAction,
  TransferConflictDecision,
  TransferConflictEntry,
  TransferConflictResolution,
  TransferQueueItem,
  TransferQueueStatus,
  ToolKey,
} from "../../types";
import { shouldHandleQuickPreviewSpace } from "./quickPreview";

const CodePreview = lazy(async () => {
  const module = await import("./preview/CodePreview");
  return { default: module.CodePreview };
});

const DocxPreview = lazy(async () => {
  const module = await import("./preview/DocxPreview");
  return { default: module.DocxPreview };
});

const JsonPreview = lazy(async () => {
  const module = await import("./preview/JsonPreview");
  return { default: module.JsonPreview };
});

const PdfPreview = lazy(async () => {
  const module = await import("./preview/PdfPreview");
  return { default: module.PdfPreview };
});

const TextWorkbenchEditor = lazy(async () => {
  const module = await import("./workbench/TextWorkbenchEditor");
  return { default: module.TextWorkbenchEditor };
});

const ImageWorkbenchEditor = lazy(async () => {
  const module = await import("./workbench/ImageWorkbenchEditor");
  return { default: module.ImageWorkbenchEditor };
});

const MediaWorkbenchEditor = lazy(async () => {
  const module = await import("./workbench/MediaWorkbenchEditor");
  return { default: module.MediaWorkbenchEditor };
});

const CONFIG_TABS = [
  { key: "general", labelKey: "tools.fileAssistant.configTabs.general" },
  { key: "options", labelKey: "tools.fileAssistant.configTabs.options" },
  { key: "connection", labelKey: "tools.fileAssistant.configTabs.connection" },
  { key: "transfer", labelKey: "tools.fileAssistant.configTabs.transfer" },
  { key: "ftp", labelKey: "tools.fileAssistant.configTabs.ftp" },
  { key: "bookmarks", labelKey: "tools.fileAssistant.configTabs.bookmarks" },
  { key: "stats", labelKey: "tools.fileAssistant.configTabs.stats" },
] as const;

const DEFAULT_CONNECTION_PORTS: Record<
  FileAssistantSite["connectionType"],
  number
> = {
  ftp: 21,
  ftps: 21,
  sftp: 22,
  smb: 445,
};

const getSiteSmbSettings = (site: FileAssistantSite) => ({
  shareName: site.smb?.shareName || "",
  domain: site.smb?.domain || "",
  mountPath: site.smb?.mountPath || "",
  authMode:
    site.smb?.authMode ||
    (site.username || site.password || site.smb?.domain ? "account" : "system"),
});

type ParsedSmbAddress = {
  host?: string;
  port?: number;
  shareName?: string;
  remotePath?: string;
  username?: string;
  password?: string;
  domain?: string;
  mountPath?: string;
};

const normalizeSmbRemotePathInput = (value?: string) => {
  const normalized = (value || "").replace(/\\/g, "/").replace(/\/+/g, "/");
  const segments = normalized.split("/").filter(Boolean);
  return segments.length > 0 ? `/${segments.join("/")}` : "/";
};

const stripSmbHostPort = (value: string) => {
  const trimmed = value.trim();
  const match = trimmed.match(/^(.+):(\d{1,5})$/);
  if (!match) {
    return { host: trimmed };
  }
  return {
    host: match[1],
    port: Number(match[2]),
  };
};

const parseSmbAddressInput = (value: string): ParsedSmbAddress => {
  const trimmed = value.trim();
  if (!trimmed) {
    return {};
  }

  if (/^smb:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      const segments = decodeURIComponent(url.pathname)
        .split("/")
        .filter(Boolean);
      const username = decodeURIComponent(url.username || "");
      const domainSplit = username.match(/^([^\\]+)\\(.+)$/);
      return {
        host: url.hostname,
        port: url.port ? Number(url.port) : undefined,
        shareName: segments[0],
        remotePath: normalizeSmbRemotePathInput(segments.slice(1).join("/")),
        username: domainSplit ? domainSplit[2] : username,
        password: decodeURIComponent(url.password || ""),
        domain: domainSplit ? domainSplit[1] : undefined,
      };
    } catch {
      return {};
    }
  }

  const slashNormalized = trimmed.replace(/\\/g, "/");
  if (slashNormalized.startsWith("//")) {
    const segments = slashNormalized
      .replace(/^\/+/, "")
      .split("/")
      .filter(Boolean);
    const host = stripSmbHostPort(segments[0] || "");
    return {
      ...host,
      shareName: segments[1],
      remotePath: normalizeSmbRemotePathInput(segments.slice(2).join("/")),
    };
  }

  if (/^\/|^[A-Za-z]:[\\/]/.test(trimmed)) {
    return {
      mountPath: trimmed,
    };
  }

  const segments = slashNormalized.split("/").filter(Boolean);
  const host = stripSmbHostPort(segments[0] || trimmed);
  return {
    ...host,
    shareName: segments[1],
    remotePath: normalizeSmbRemotePathInput(segments.slice(2).join("/")),
  };
};

const buildSmbSiteName = (host?: string, shareName?: string) => {
  const normalizedHost = (host || "").trim();
  const normalizedShare = (shareName || "").trim();
  if (normalizedHost && normalizedShare) {
    return `${normalizedHost} / ${normalizedShare}`;
  }
  return normalizedHost || normalizedShare;
};

const DEFAULT_NEW_SITE_NAME_ZH = String.fromCharCode(
  26032,
  24314,
  31449,
  28857,
);

const isAutoGeneratedSmbSiteName = (site: FileAssistantSite) => {
  const smb = getSiteSmbSettings(site);
  const generated = buildSmbSiteName(site.host, smb.shareName);
  return (
    !site.name.trim() ||
    site.name === DEFAULT_NEW_SITE_NAME_ZH ||
    site.name === "New Site" ||
    Boolean(generated && site.name === generated)
  );
};

const getSmbAddressValue = (site: FileAssistantSite) => {
  const smb = getSiteSmbSettings(site);
  if (smb.mountPath && !site.host && !smb.shareName) {
    return smb.mountPath;
  }
  if (site.host && smb.shareName) {
    const remotePath =
      site.remotePath && site.remotePath !== "/"
        ? site.remotePath.replace(/\//g, "\\").replace(/^\\+/, "\\")
        : "";
    return `\\\\${site.host}\\${smb.shareName}${remotePath}`;
  }
  return site.host || smb.mountPath;
};

const getSmbFriendlyErrorKey = (messageText: string) => {
  const normalized = messageText.toLowerCase();
  if (
    normalized.includes("1219") ||
    normalized.includes("multiple connections")
  ) {
    return "tools.fileAssistant.messages.smbSessionConflict";
  }
  if (
    normalized.includes("access is denied") ||
    normalized.includes("logon failure") ||
    normalized.includes("denied")
  ) {
    return "tools.fileAssistant.messages.smbAuthRequired";
  }
  if (
    normalized.includes("requires both host and share") ||
    normalized.includes("share name")
  ) {
    return "tools.fileAssistant.messages.smbShareMissing";
  }
  if (
    normalized.includes("network path was not found") ||
    normalized.includes("host")
  ) {
    return "tools.fileAssistant.messages.smbHostUnreachable";
  }
  return "";
};

const canConnectFileAssistantSite = (site?: FileAssistantSite | null) => {
  if (!site) {
    return false;
  }
  if (site.connectionType !== "smb") {
    return Boolean(site.host.trim());
  }
  const smb = getSiteSmbSettings(site);
  return Boolean(
    (site.host.trim() && smb.shareName.trim()) || smb.mountPath.trim(),
  );
};

const getFileAssistantSiteEndpoint = (site: FileAssistantSite) => {
  if (site.connectionType !== "smb") {
    return site.host;
  }
  const smb = getSiteSmbSettings(site);
  if (site.host && smb.shareName) {
    return `//${site.host}/${smb.shareName}`;
  }
  return smb.mountPath || site.host;
};

const FILE_TABLE_COLUMNS: FileAssistantColumnKey[] = [
  "name",
  "type",
  "modifiedAt",
  "size",
];

const FILE_TABLE_COLUMN_LABEL_KEYS: Record<FileAssistantColumnKey, string> = {
  name: "tools.fileAssistant.table.name",
  type: "tools.fileAssistant.table.type",
  modifiedAt: "tools.fileAssistant.table.modifiedAt",
  size: "tools.fileAssistant.table.size",
};

const FILE_TABLE_COLUMN_LIMITS: Record<
  FileAssistantColumnKey,
  { min: number; max: number }
> = {
  name: { min: 160, max: 720 },
  type: { min: 56, max: 96 },
  modifiedAt: { min: 132, max: 220 },
  size: { min: 76, max: 120 },
};

const FILE_TABLE_COLUMN_SHRINK_PRIORITY: FileAssistantColumnKey[] = [
  "type",
  "modifiedAt",
  "name",
  "size",
];

const FILE_TABLE_COLUMN_GROW_PRIORITY: FileAssistantColumnKey[] = [
  "name",
  "modifiedAt",
  "size",
  "type",
];

const getFileTableWidthTotal = (widths: FileAssistantColumnWidths) =>
  FILE_TABLE_COLUMNS.reduce((total, column) => total + widths[column], 0);

const clampFileTableColumnWidth = (
  column: FileAssistantColumnKey,
  width: number,
) => {
  const limits = FILE_TABLE_COLUMN_LIMITS[column];
  return Math.min(limits.max, Math.max(limits.min, width));
};

const getAdaptiveFileTableColumnWidths = (
  preferredWidths: FileAssistantColumnWidths,
  availableWidth: number,
): FileAssistantColumnWidths => {
  const widths = FILE_TABLE_COLUMNS.reduce(
    (nextWidths, column) => ({
      ...nextWidths,
      [column]: clampFileTableColumnWidth(column, preferredWidths[column]),
    }),
    {} as FileAssistantColumnWidths,
  );

  if (!Number.isFinite(availableWidth) || availableWidth <= 0) {
    return widths;
  }

  const minTotal = FILE_TABLE_COLUMNS.reduce(
    (total, column) => total + FILE_TABLE_COLUMN_LIMITS[column].min,
    0,
  );
  const targetWidth = Math.max(minTotal, Math.floor(availableWidth));
  let delta = getFileTableWidthTotal(widths) - targetWidth;

  if (delta > 0) {
    for (const column of FILE_TABLE_COLUMN_SHRINK_PRIORITY) {
      const shrinkBy = Math.min(
        delta,
        widths[column] - FILE_TABLE_COLUMN_LIMITS[column].min,
      );
      widths[column] -= shrinkBy;
      delta -= shrinkBy;
      if (delta <= 0) break;
    }
    return widths;
  }

  delta = targetWidth - getFileTableWidthTotal(widths);
  for (const column of FILE_TABLE_COLUMN_GROW_PRIORITY) {
    const growBy = Math.min(
      delta,
      FILE_TABLE_COLUMN_LIMITS[column].max - widths[column],
    );
    widths[column] += growBy;
    delta -= growBy;
    if (delta <= 0) break;
  }

  return widths;
};

const LOCAL_PANEL_AUTO_REFRESH_INTERVAL_MS = 4000;
const REMOTE_PANEL_AUTO_REFRESH_INTERVAL_MS = 9000;
const SHORTCUT_MODIFIERS = ["CTRL", "ALT", "SHIFT", "META"];
const SHORTCUT_MAIN_KEYS = [
  ...Array.from({ length: 26 }, (_, index) => String.fromCharCode(65 + index)),
  ...Array.from({ length: 12 }, (_, index) => `F${index + 1}`),
  "SPACE",
  "TAB",
  "ESC",
  "ENTER",
  "BACKSPACE",
  "DELETE",
  "INSERT",
  "HOME",
  "END",
  "PAGEUP",
  "PAGEDOWN",
  "UP",
  "DOWN",
  "LEFT",
  "RIGHT",
];

type PanelLoadOptions = {
  suppressError?: boolean;
};

const formatShortcut = (event: KeyboardEvent): string => {
  const keys: string[] = [];
  if (event.ctrlKey) keys.push("CTRL");
  if (event.altKey) keys.push("ALT");
  if (event.shiftKey) keys.push("SHIFT");
  if (event.metaKey) keys.push("META");

  let key = event.code.replace("Key", "").replace("Digit", "");
  if (key === "Space") key = "SPACE";
  if (key.length === 1) key = key.toUpperCase();
  if (!SHORTCUT_MODIFIERS.includes(key) && key) {
    keys.push(key);
  }
  return keys.join("+");
};

const validateShortcut = (shortcut: string): boolean => {
  if (!shortcut.trim()) return true;
  const parts = shortcut.split("+").map((part) => part.trim().toUpperCase());
  const hasModifier = parts.some((part) => SHORTCUT_MODIFIERS.includes(part));
  const hasMain = parts.some((part) => SHORTCUT_MAIN_KEYS.includes(part));
  return hasModifier && hasMain && parts.length >= 2;
};

const isEditableKeyboardTarget = (target: EventTarget | null) => {
  const element = target as HTMLElement | null;
  const tagName = element?.tagName?.toLowerCase();
  return (
    tagName === "input" ||
    tagName === "textarea" ||
    tagName === "select" ||
    tagName === "button" ||
    Boolean(element?.isContentEditable)
  );
};

const formatBytes = (value?: number) => {
  if (typeof value !== "number" || Number.isNaN(value)) {
    return "0 B";
  }
  if (value <= 0) return "0 B";
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  if (value < 1024 * 1024 * 1024) {
    return `${(value / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${(value / (1024 * 1024 * 1024)).toFixed(1)} GB`;
};

const formatDateTime = (value?: string) => {
  if (!value) return "--";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
};

const formatTimeOnly = (value?: string) => {
  if (!value) return "--";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleTimeString("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
};

const pathSeparator = () =>
  typeof navigator !== "undefined" &&
  navigator.userAgent.toLowerCase().includes("windows")
    ? "\\"
    : "/";

const joinLocalPath = (basePath: string, nextName: string) => {
  const separator = pathSeparator();
  if (!basePath) return nextName;
  return `${basePath}${basePath.endsWith(separator) ? "" : separator}${nextName}`;
};

const joinRemotePath = (basePath: string, nextName: string) => {
  if (!basePath || basePath === "/") {
    return `/${nextName}`.replace(/\/+/g, "/");
  }
  return `${basePath.replace(/\/$/, "")}/${nextName}`.replace(/\/+/g, "/");
};

const getParentPath = (value: string, target: "local" | "remote") => {
  if (!value) return value;
  if (target === "remote") {
    if (value === "/") return "/";
    const sanitized = value.replace(/\/+$/, "");
    const next = sanitized.replace(/\/[^/]+$/, "");
    return next || "/";
  }

  if (/^[A-Za-z]:\\?$/.test(value)) {
    return value.endsWith("\\") ? value : `${value}\\`;
  }

  const sanitized = value.replace(/[\\/]+$/, "");
  const next = sanitized.replace(/[\\/][^\\/]+$/, "");
  return next || value;
};

const getEntrySizeLabel = (
  entry: Pick<LocalEntry, "kind" | "size"> | Pick<RemoteEntry, "kind" | "size">,
) => (entry.kind === "directory" ? "—" : formatBytes(entry.size));

const getFileExtensionLabel = (name: string) => {
  const trimmed = name.trim();
  const extensionStart = trimmed.lastIndexOf(".");
  if (extensionStart <= 0 || extensionStart === trimmed.length - 1) {
    return "";
  }
  return trimmed.slice(extensionStart).toLowerCase();
};

const getEntryTypeLabel = (
  entry:
    | Pick<LocalEntry, "kind" | "name">
    | Pick<RemoteEntry, "kind" | "name">
    | Pick<PreviewDirectoryEntry, "kind" | "name">,
  t: (key: string) => string,
) => {
  if (entry.kind === "directory") {
    return t("tools.fileAssistant.entry.directory");
  }

  const extension = getFileExtensionLabel(entry.name);
  if (extension) {
    return extension;
  }

  if (entry.kind === "symlink") {
    return t("tools.fileAssistant.entry.symlink");
  }

  if (entry.kind === "unknown") {
    return t("tools.fileAssistant.entry.unknown");
  }

  return t("tools.fileAssistant.entry.file");
};

const getSyncChangeTypeLabel = (
  change: Pick<FileSyncScanResult["changes"][number], "kind">,
  t: (key: string) => string,
) => {
  if (change.kind === "directory") {
    return t("tools.fileAssistant.entry.directory");
  }
  if (change.kind === "symlink") {
    return t("tools.fileAssistant.entry.symlink");
  }
  if (change.kind === "unknown") {
    return t("tools.fileAssistant.entry.unknown");
  }
  return t("tools.fileAssistant.entry.file");
};

const areFileEntriesEqual = (
  left: ReadonlyArray<LocalEntry | RemoteEntry>,
  right: ReadonlyArray<LocalEntry | RemoteEntry>,
) =>
  left.length === right.length &&
  left.every((entry, index) => {
    const nextEntry = right[index];
    return (
      entry.path === nextEntry.path &&
      entry.name === nextEntry.name &&
      entry.kind === nextEntry.kind &&
      entry.size === nextEntry.size &&
      (entry.modifiedAt || "") === (nextEntry.modifiedAt || "") &&
      (entry.permissionsSummary || "") === (nextEntry.permissionsSummary || "")
    );
  });

const reconcileFileEntrySelection = <T extends LocalEntry | RemoteEntry>(
  selectedEntries: T[],
  nextEntries: T[],
) => {
  if (!selectedEntries.length) {
    return selectedEntries;
  }

  const nextEntryByPath = new Map(
    nextEntries.map((entry) => [entry.path, entry] as const),
  );
  const nextSelectedEntries = selectedEntries.flatMap((entry) => {
    const nextEntry = nextEntryByPath.get(entry.path);
    return nextEntry ? [nextEntry] : [];
  });

  return areFileEntriesEqual(selectedEntries, nextSelectedEntries)
    ? selectedEntries
    : nextSelectedEntries;
};

type FilePanelKey = "local" | "remote";
type FilePanelSortDirection = "asc" | "desc";
type FileSyncDiffState = "older" | "newer" | "equal" | "none";
type SyncOperation = "scan" | "run";
type SyncPreviewScrollPane = "local" | "action" | "remote";
type SyncChangeExecutionStatus = TransferQueueStatus | "applying";
type SyncChangeExecutionState = {
  status: SyncChangeExecutionStatus;
  progress?: number;
  error?: string;
};
type FilePanelSortState = {
  column: FileAssistantColumnKey;
  direction: FilePanelSortDirection;
};
type FileSyncDiffMaps = {
  local: Map<string, FileSyncDiffState>;
  remote: Map<string, FileSyncDiffState>;
  hasComparableEntries: boolean;
};
type TransferAnimationSummary = {
  direction: TransferQueueItem["direction"];
  phase: "preparing" | "running";
  rootItemId?: string;
  count: number;
  progress: number;
  transferredBytes: number;
  totalBytes?: number;
};
type PendingTransferFeedback = {
  id: string;
  direction: TransferQueueItem["direction"];
  count: number;
  createdAt: string;
};
type SyncChangeLike = FileSyncScanResult["changes"][number];

const FILE_SYNC_DIFF_TOLERANCE_MS = 60 * 1000;

const isExecutableSyncChange = (change: SyncChangeLike) =>
  change.action !== "conflict" && change.action !== "skip";

const isTransferBackedSyncChange = (change: SyncChangeLike) =>
  (change.action === "upload" || change.action === "download") &&
  change.kind !== "directory";

const findQueueItemForSyncChange = (
  change: SyncChangeLike,
  queueItems: TransferQueueItem[],
) => {
  if (!isTransferBackedSyncChange(change)) {
    return undefined;
  }
  return queueItems.find((item) => {
    if (change.action === "upload") {
      return (
        item.direction === "upload" &&
        item.sourcePath === change.localPath &&
        item.targetPath === change.remotePath
      );
    }
    return (
      item.direction === "download" &&
      item.sourcePath === change.remotePath &&
      item.targetPath === change.localPath
    );
  });
};

const createTransferFeedbackId = () =>
  typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `transfer-feedback-${Date.now()}-${Math.random().toString(16).slice(2)}`;

const parseEntryModifiedAt = (value?: string) => {
  if (!value) {
    return null;
  }
  const timestamp = Date.parse(value);
  return Number.isNaN(timestamp) ? null : timestamp;
};

const clampTransferProgress = (value: number) =>
  Math.min(100, Math.max(0, Math.round(value)));

const getFileDiffCellClassName = (diffState?: FileSyncDiffState) => {
  if (diffState === "older") {
    return "tools-proto-table__cell-text--diff-older";
  }
  if (diffState === "newer") {
    return "tools-proto-table__cell-text--diff-newer";
  }
  return "";
};

const getEntrySortValue = (
  entry: LocalEntry | RemoteEntry,
  column: FileAssistantColumnKey,
) => {
  if (column === "modifiedAt") {
    const modifiedAt = entry.modifiedAt ? Date.parse(entry.modifiedAt) : 0;
    return Number.isNaN(modifiedAt) ? 0 : modifiedAt;
  }

  if (column === "size") {
    return entry.kind === "directory" ? -1 : entry.size || 0;
  }

  if (column === "type") {
    return entry.kind === "directory"
      ? "directory"
      : getFileExtensionLabel(entry.name) || entry.kind;
  }

  return entry.name;
};

const compareFileEntries = (
  left: LocalEntry | RemoteEntry,
  right: LocalEntry | RemoteEntry,
  sortState: FilePanelSortState,
) => {
  const leftValue = getEntrySortValue(left, sortState.column);
  const rightValue = getEntrySortValue(right, sortState.column);
  const direction = sortState.direction === "asc" ? 1 : -1;
  let result = 0;

  if (typeof leftValue === "number" && typeof rightValue === "number") {
    result = leftValue - rightValue;
  } else {
    result = String(leftValue).localeCompare(String(rightValue), "zh-CN", {
      numeric: true,
      sensitivity: "base",
    });
  }

  if (result === 0 && sortState.column !== "name") {
    result = left.name.localeCompare(right.name, "zh-CN", {
      numeric: true,
      sensitivity: "base",
    });
  }

  return result * direction;
};

const sortFileEntries = <T extends LocalEntry | RemoteEntry>(
  entries: T[],
  sortState: FilePanelSortState,
) =>
  [...entries].sort((left, right) =>
    compareFileEntries(left, right, sortState),
  );

const buildFileSyncDiffMaps = (
  localEntries: LocalEntry[],
  remoteEntries: RemoteEntry[],
): FileSyncDiffMaps => {
  const local = new Map<string, FileSyncDiffState>();
  const remote = new Map<string, FileSyncDiffState>();
  const remoteFileByName = new Map(
    remoteEntries
      .filter((entry) => entry.kind === "file")
      .map((entry) => [entry.name, entry] as const),
  );
  let hasComparableEntries = false;

  localEntries.forEach((localEntry) => {
    if (localEntry.kind !== "file") {
      return;
    }

    const remoteEntry = remoteFileByName.get(localEntry.name);
    if (!remoteEntry) {
      return;
    }

    const localModifiedAt = parseEntryModifiedAt(localEntry.modifiedAt);
    const remoteModifiedAt = parseEntryModifiedAt(remoteEntry.modifiedAt);
    if (localModifiedAt === null || remoteModifiedAt === null) {
      return;
    }

    hasComparableEntries = true;
    const diff = localModifiedAt - remoteModifiedAt;
    if (Math.abs(diff) <= FILE_SYNC_DIFF_TOLERANCE_MS) {
      local.set(localEntry.path, "equal");
      remote.set(remoteEntry.path, "equal");
      return;
    }

    if (diff < 0) {
      local.set(localEntry.path, "older");
      remote.set(remoteEntry.path, "newer");
      return;
    }

    local.set(localEntry.path, "newer");
    remote.set(remoteEntry.path, "older");
  });

  return { local, remote, hasComparableEntries };
};

const getTransferRootItem = (
  item: TransferQueueItem,
  itemById: Map<string, TransferQueueItem>,
) => {
  let rootItem = item;
  const visitedIds = new Set<string>();

  while (rootItem.parentId && !visitedIds.has(rootItem.id)) {
    visitedIds.add(rootItem.id);
    const parentItem = itemById.get(rootItem.parentId);
    if (!parentItem) {
      break;
    }
    rootItem = parentItem;
  }

  return rootItem;
};

const countCompletedTransferFilesForRoot = (
  rootItem: TransferQueueItem,
  queueItems: TransferQueueItem[],
  itemById: Map<string, TransferQueueItem>,
) => {
  if (rootItem.itemType === "file") {
    return rootItem.status === "completed" ? 1 : 0;
  }

  return queueItems.filter((item) => {
    if (item.itemType !== "file" || item.status !== "completed") {
      return false;
    }
    return getTransferRootItem(item, itemById).id === rootItem.id;
  }).length;
};

const buildTransferAnimationSummary = (
  queueItems: TransferQueueItem[],
  pendingFeedback?: PendingTransferFeedback | null,
): TransferAnimationSummary | null => {
  const itemById = new Map(queueItems.map((item) => [item.id, item] as const));
  const runningItems = queueItems.filter((item) => item.status === "running");
  const pendingItems = queueItems.filter((item) => item.status === "pending");
  const activeItems = runningItems.length ? runningItems : pendingItems;

  if (!activeItems.length) {
    if (!pendingFeedback) {
      return null;
    }
    return {
      direction: pendingFeedback.direction,
      phase: "preparing",
      count: pendingFeedback.count,
      progress: 0,
      transferredBytes: 0,
    };
  }

  const rootById = new Map<string, TransferQueueItem>();
  activeItems.forEach((item) => {
    const rootItem = getTransferRootItem(item, itemById);
    rootById.set(rootItem.id, rootItem);
  });

  const runningRoots = Array.from(rootById.values()).sort((left, right) =>
    (right.updatedAt || right.createdAt).localeCompare(
      left.updatedAt || left.createdAt,
    ),
  );
  const activeRoot = runningRoots[0];
  if (!activeRoot) {
    return null;
  }

  const activeRoots = runningRoots.filter(
    (item) => item.direction === activeRoot.direction,
  );
  const activeRootIds = new Set(activeRoots.map((item) => item.id));
  const progressFiles = queueItems.filter((item) => {
    if (item.direction !== activeRoot.direction || item.itemType !== "file") {
      return false;
    }
    const rootItem = getTransferRootItem(item, itemById);
    return activeRootIds.has(rootItem.id) && item.totalBytes;
  });
  const progressItems = progressFiles.length ? progressFiles : activeRoots;
  const transferredBytes = progressItems.reduce(
    (total, item) => total + Math.max(0, item.transferredBytes || 0),
    0,
  );
  const totalBytes = progressItems.reduce(
    (total, item) => total + Math.max(0, item.totalBytes || 0),
    0,
  );
  const progress =
    totalBytes > 0
      ? clampTransferProgress((transferredBytes / totalBytes) * 100)
      : clampTransferProgress(
          activeRoots.reduce((total, item) => total + (item.progress || 0), 0) /
            Math.max(1, activeRoots.length),
        );

  return {
    direction: activeRoot.direction,
    phase: runningItems.length ? "running" : "preparing",
    rootItemId: activeRoot.id,
    count: Math.max(1, activeRoots.length),
    progress,
    transferredBytes,
    totalBytes: totalBytes > 0 ? totalBytes : undefined,
  };
};

type ActivePaneKey = "local" | "remote" | "favorite";
type PreviewMode = "native-quick-look" | "modal";
type PreviewContentKind = FilePreviewDescriptor["viewerType"];

type ToolsPreviewSession = {
  sourceType: ActivePaneKey;
  previewMode: PreviewMode;
  descriptor: FilePreviewDescriptor;
  entryKind:
    | LocalEntry["kind"]
    | LocalFavoriteItem["kind"]
    | RemoteEntry["kind"];
  originalPath: string;
  previewSite?: FileAssistantSite;
};

const getPreviewKindLabelKey = (contentKind: PreviewContentKind) => {
  if (contentKind === "directory") {
    return "tools.fileAssistant.preview.kind.directory";
  }

  if (contentKind === "image") {
    return "tools.fileAssistant.preview.kind.image";
  }

  if (contentKind === "pdf") {
    return "tools.fileAssistant.preview.kind.pdf";
  }

  if (contentKind === "text") {
    return "tools.fileAssistant.preview.kind.text";
  }

  if (contentKind === "code") {
    return "tools.fileAssistant.preview.kind.code";
  }

  if (contentKind === "json") {
    return "tools.fileAssistant.preview.kind.json";
  }

  if (contentKind === "spreadsheet") {
    return "tools.fileAssistant.preview.kind.spreadsheet";
  }

  if (contentKind === "document") {
    return "tools.fileAssistant.preview.kind.document";
  }

  if (contentKind === "audio") {
    return "tools.fileAssistant.preview.kind.audio";
  }

  if (contentKind === "video") {
    return "tools.fileAssistant.preview.kind.video";
  }

  if (contentKind === "fallback") {
    return "tools.fileAssistant.preview.kind.fallback";
  }

  return "tools.fileAssistant.preview.kind.binary";
};

const getFileExtension = (name: string) => {
  const matched = name.toLowerCase().match(/\.([a-z0-9]+)$/);
  return matched?.[1] || "";
};

const getFileIconExtension = (name: string) => {
  const extension = getFileExtension(name);
  if (extension !== "lnk") {
    return extension;
  }

  return getFileExtension(name.replace(/\.lnk$/i, "")) || extension;
};

const getPathLeafName = (value: string) =>
  value.split(/[\\/]/).filter(Boolean).pop() || value;

const getCurrentDateNameOptions = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return [`${year}${month}${day}`, `${year}-${month}-${day}`];
};

const isWindowsPath = (value: string) => /^[A-Za-z]:[\\/]?/.test(value);

const normalizeLocalNavigationPath = (value: string) => {
  if (!value) return "";
  const normalized = value.replace(/\//g, "\\");
  if (/^[A-Za-z]:\\?$/.test(normalized)) {
    return `${normalized.slice(0, 2)}\\`;
  }
  return normalized.replace(/\\+$/, "");
};

const normalizeRemoteNavigationPath = (value: string) => {
  if (!value || value === "/") return "/";
  return value.replace(/\/+$/, "") || "/";
};

const getPathRelativeSegments = (
  basePath: string,
  targetPath: string,
  target: "local" | "remote",
) => {
  const normalize =
    target === "local"
      ? normalizeLocalNavigationPath
      : normalizeRemoteNavigationPath;
  const normalizedBase = normalize(basePath);
  const normalizedTarget = normalize(targetPath);

  if (!normalizedBase || !normalizedTarget) {
    return null;
  }

  if (normalizedBase === normalizedTarget) {
    return [];
  }

  const separator = target === "local" ? "\\" : "/";
  const baseWithSeparator = normalizedBase.endsWith(separator)
    ? normalizedBase
    : `${normalizedBase}${separator}`;

  if (!normalizedTarget.startsWith(baseWithSeparator)) {
    return null;
  }

  return normalizedTarget
    .slice(baseWithSeparator.length)
    .split(/[\\/]+/)
    .filter(Boolean);
};

const joinPathSegments = (
  basePath: string,
  segments: string[],
  target: "local" | "remote",
) =>
  segments.reduce(
    (currentPath, segment) =>
      target === "local"
        ? joinLocalPath(currentPath, segment)
        : joinRemotePath(currentPath, segment),
    basePath,
  );

const getShortcutLabelFromPath = (value: string) => {
  if (!value) return "--";
  if (isWindowsPath(value)) {
    const normalized = value.replace(/\//g, "\\");
    if (/^[A-Za-z]:\\?$/.test(normalized)) {
      return normalized.slice(0, 2);
    }
  }

  const leafName = getPathLeafName(value);
  return leafName || value;
};

const isSupportedTool = (value: string | null): value is ToolKey =>
  value === "file-assistant" ||
  value === "lan-assistant" ||
  value === "sync-assistant";

const resolveToolFromSearchParam = (value: string | null): ToolKey =>
  isSupportedTool(value) ? value : "file-assistant";

const lanQuotaKeys: DailyQuotaBucketKey[] = ["lan_upload", "lan_download"];

const quotaLimitMapFromSnapshots = (
  quotas: Array<CloudQuotaSnapshot | FileAssistantTransferQuotaSnapshot>,
): FileAssistantQuotaContext["limits"] =>
  Object.fromEntries(
    quotas
      .filter((quota) => lanQuotaKeys.includes(quota.key))
      .map((quota) => [quota.key, quota.limit]),
  ) as FileAssistantQuotaContext["limits"];

const findLanQuota = (
  quotas: FileAssistantTransferQuotaSnapshot[],
  key: DailyQuotaBucketKey,
) => quotas.find((quota) => quota.key === key);

const makeCompletedLanQuotaEventId = (
  key: DailyQuotaBucketKey,
  transferId: string,
) => `${key}-completed-${transferId}`;

const normalizeSearchTokens = (keyword: string) =>
  keyword.trim().toLowerCase().split(/\s+/).filter(Boolean);

const matchesSearch = (
  tokens: string[],
  ...values: Array<string | undefined>
) => {
  if (tokens.length === 0) return true;
  return matchSearchValues(
    values.map((value) => ({ value: value || "" })),
    tokens.join(" "),
  ).matched;
};

const renderHighlightedText = (
  value: string,
  tokens: string[],
  className = "app-search-highlight",
) => {
  return renderSearchHighlightedText(value, tokens.join(" "), { className });
};

const getLocalPathSegments = (value: string) => {
  if (!value) return [];

  if (/^[A-Za-z]:\\?/.test(value)) {
    const drive = value.slice(0, 2);
    const normalized = value.replace(/\\/g, "/");
    const parts = normalized.slice(2).split("/").filter(Boolean);
    let currentPath = `${drive}\\`;
    return [
      {
        key: drive,
        label: `${drive}\\`,
        path: currentPath,
      },
      ...parts.map((part) => {
        currentPath = `${currentPath}${currentPath.endsWith("\\") ? "" : "\\"}${part}`;
        return {
          key: currentPath,
          label: part,
          path: currentPath,
        };
      }),
    ];
  }

  const parts = value.split("/").filter(Boolean);
  let currentPath = "/";

  if (parts.length === 0) {
    return [{ key: "/", label: "/", path: "/" }];
  }

  return [
    { key: "/", label: "/", path: "/" },
    ...parts.map((part) => {
      currentPath = currentPath === "/" ? `/${part}` : `${currentPath}/${part}`;
      return {
        key: currentPath,
        label: part,
        path: currentPath,
      };
    }),
  ];
};

const getRemotePathSegments = (value: string) => {
  if (!value) return [];

  const parts = value.split("/").filter(Boolean);
  let currentPath = "/";

  if (parts.length === 0) {
    return [{ key: "/", label: "/", path: "/" }];
  }

  return [
    { key: "/", label: "/", path: "/" },
    ...parts.map((part) => {
      currentPath = currentPath === "/" ? `/${part}` : `${currentPath}/${part}`;
      return {
        key: currentPath,
        label: part,
        path: currentPath,
      };
    }),
  ];
};

const getQueueItemName = (queueItem: TransferQueueItem) => {
  const sourceParts = queueItem.sourcePath.split(/[\\/]/).filter(Boolean);
  const targetParts = queueItem.targetPath.split(/[\\/]/).filter(Boolean);
  return (
    sourceParts[sourceParts.length - 1] || targetParts[targetParts.length - 1]
  );
};

const getQueueTaskLabel = (
  t: (key: string, options?: Record<string, unknown>) => string,
  queueItem: TransferQueueItem,
) => {
  const itemName = getQueueItemName(queueItem);
  if (queueItem.direction === "upload") {
    return t("tools.fileAssistant.queue.uploadTask", { name: itemName });
  }
  return t("tools.fileAssistant.queue.downloadTask", { name: itemName });
};

const focusPromptInput = (
  element: HTMLInputElement | null,
  initialValue: string,
) => {
  if (!element) {
    return;
  }

  const focusInput = () => {
    if (!element.isConnected) {
      return;
    }
    element.focus();
    if (initialValue) {
      element.select();
    }
  };

  window.setTimeout(focusInput, 0);
  window.setTimeout(focusInput, 50);
};

const promptForText = ({
  title,
  placeholder,
  initialValue = "",
  okText,
  cancelText,
  onSubmit,
}: {
  title: string;
  placeholder: string;
  initialValue?: string;
  okText: string;
  cancelText: string;
  onSubmit: (value: string) => Promise<void> | void;
}) => {
  let nextValue = initialValue;
  const config: ModalFuncProps = {
    title,
    okText,
    cancelText,
    content: (
      <input
        autoFocus
        ref={(element) => focusPromptInput(element, initialValue)}
        defaultValue={initialValue}
        placeholder={placeholder}
        className="tools-proto-modal__prompt"
        onChange={(event) => {
          nextValue = event.target.value;
        }}
      />
    ),
    onOk: async () => {
      if (!nextValue.trim()) {
        message.warning(placeholder);
        throw new Error("EMPTY_VALUE");
      }
      await onSubmit(nextValue.trim());
    },
  };

  Modal.confirm(config);
};

const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="tools-proto-form__field">
    <span className="tools-proto-form__label">{label}</span>
    {children}
  </label>
);

type EntryIconEntry = Pick<
  LocalEntry | RemoteEntry,
  "name" | "path" | "kind" | "size"
> & {
  nativeIcon?: string;
};

const EntryIcon = ({ entry }: { entry: EntryIconEntry }) => {
  if (entry.nativeIcon) {
    return (
      <img
        src={entry.nativeIcon}
        alt=""
        className="tools-proto-entry-icon tools-proto-entry-icon--native"
      />
    );
  }

  if (entry.kind === "directory") {
    return (
      <FolderFilled className="tools-proto-entry-icon tools-proto-entry-icon--folder" />
    );
  }

  const extension = getFileIconExtension(entry.name);
  if (["png", "jpg", "jpeg", "webp", "gif", "svg"].includes(extension)) {
    return (
      <FileImageFilled className="tools-proto-entry-icon tools-proto-entry-icon--image" />
    );
  }
  if (
    ["ts", "tsx", "js", "jsx", "json", "css", "scss", "html"].includes(
      extension,
    )
  ) {
    return (
      <CodeOutlined className="tools-proto-entry-icon tools-proto-entry-icon--code" />
    );
  }
  if (extension === "pdf") {
    return (
      <FilePdfFilled className="tools-proto-entry-icon tools-proto-entry-icon--pdf" />
    );
  }
  if (["doc", "docx", "docm"].includes(extension)) {
    return (
      <FileWordFilled className="tools-proto-entry-icon tools-proto-entry-icon--word" />
    );
  }
  if (["xls", "xlsx", "xlsm", "csv"].includes(extension)) {
    return (
      <FileExcelFilled className="tools-proto-entry-icon tools-proto-entry-icon--excel" />
    );
  }
  if (["ppt", "pptx", "pptm"].includes(extension)) {
    return (
      <FilePptFilled className="tools-proto-entry-icon tools-proto-entry-icon--ppt" />
    );
  }
  if (["zip", "rar", "7z", "tar", "gz"].includes(extension)) {
    return (
      <FileZipFilled className="tools-proto-entry-icon tools-proto-entry-icon--archive" />
    );
  }
  if (extension === "md") {
    return (
      <FileMarkdownFilled className="tools-proto-entry-icon tools-proto-entry-icon--markdown" />
    );
  }
  if (["txt", "log", "rtf"].includes(extension)) {
    return (
      <FileTextFilled className="tools-proto-entry-icon tools-proto-entry-icon--doc" />
    );
  }
  if (entry.kind === "unknown") {
    return (
      <FileUnknownFilled className="tools-proto-entry-icon tools-proto-entry-icon--file" />
    );
  }
  return (
    <FileFilled className="tools-proto-entry-icon tools-proto-entry-icon--file" />
  );
};

const QueueStatusIcon = ({
  status,
}: {
  status: TransferQueueItem["status"];
}) => {
  if (status === "running") {
    return (
      <SyncOutlined
        spin
        className="tools-proto-queue__status-icon tools-proto-queue__status-icon--running"
      />
    );
  }
  if (status === "completed") {
    return (
      <CheckCircleFilled className="tools-proto-queue__status-icon tools-proto-queue__status-icon--completed" />
    );
  }
  if (status === "skipped") {
    return (
      <ClockCircleFilled className="tools-proto-queue__status-icon tools-proto-queue__status-icon--pending" />
    );
  }
  if (status === "failed" || status === "interrupted") {
    return (
      <ExclamationCircleFilled className="tools-proto-queue__status-icon tools-proto-queue__status-icon--failed" />
    );
  }
  return (
    <ClockCircleFilled className="tools-proto-queue__status-icon tools-proto-queue__status-icon--pending" />
  );
};

type ContextMenuState = {
  x: number;
  y: number;
  pane: "local" | "remote" | "favorite";
  entry?: LocalEntry | RemoteEntry | LocalFavoriteItem;
};

type InlineRenameTarget =
  | {
      scope: "file-panel";
      pane: FilePanelKey;
      path: string;
      originalName: string;
      kind: FileEntryKind;
    }
  | {
      scope: "favorite";
      favoriteId: string;
      originalName: string;
    }
  | {
      scope: "preview-directory";
      path: string;
      originalName: string;
      kind: FileEntryKind;
    };

type FilePanelSelectionEvent = {
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
};

type PathInputContextMenuState = {
  x: number;
  y: number;
  target: "local" | "remote";
  selectionStart: number;
  selectionEnd: number;
};

type FileClipboardState = {
  source: "local" | "remote";
  entries: Array<Pick<LocalEntry | RemoteEntry, "path" | "kind" | "name">>;
};

type DragSelectionState = {
  target: "local" | "remote";
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
};

const INTERNAL_TRANSFER_ENTRY_MIME = "application/x-qiuge-transfer-entry";
const FAVORITE_REORDER_MIME = "application/x-qiuge-favorite-reorder";

type InternalTransferDragPayload = {
  source: "local" | "remote";
  entries: Array<{
    name: string;
    path: string;
    kind: LocalEntry["kind"] | RemoteEntry["kind"];
  }>;
};

type InternalPointerDragState = InternalTransferDragPayload & {
  x: number;
  y: number;
};

type InternalPointerDragCandidate = {
  payload: InternalTransferDragPayload;
  startX: number;
  startY: number;
  hasStarted: boolean;
};

type SyncBrowsePromptAction = "create" | "parent" | "disable";

type SyncBrowsePromptState = {
  source: "local" | "remote";
  sourcePath: string;
  counterpart: {
    target: "local" | "remote";
    path: string;
  };
};

type TransferConflictPromptState = {
  conflict: TransferConflictEntry;
  remainingCount: number;
};

type RemoteDeletePromptState = {
  entries: Array<Pick<RemoteEntry, "path" | "kind">>;
};

type SyncTaskDraft = {
  id?: string;
  name: string;
  enabled: boolean;
  siteId: string;
  localPath: string;
  remotePath: string;
  direction: FileSyncDirection;
  schedulePreset: FileSyncSchedulePreset;
  intervalMinutes: number;
  syncDeletes: boolean;
};

const SYNC_SCHEDULE_PRESETS: Array<{
  key: FileSyncSchedulePreset;
  minutes: number;
  labelKey: string;
}> = [
  {
    key: "15m",
    minutes: 15,
    labelKey: "tools.fileAssistant.sync.schedule.15m",
  },
  {
    key: "30m",
    minutes: 30,
    labelKey: "tools.fileAssistant.sync.schedule.30m",
  },
  {
    key: "60m",
    minutes: 60,
    labelKey: "tools.fileAssistant.sync.schedule.60m",
  },
  {
    key: "180m",
    minutes: 180,
    labelKey: "tools.fileAssistant.sync.schedule.180m",
  },
  {
    key: "360m",
    minutes: 360,
    labelKey: "tools.fileAssistant.sync.schedule.360m",
  },
  {
    key: "custom",
    minutes: 60,
    labelKey: "tools.fileAssistant.sync.schedule.custom",
  },
];

const getSyncPresetMinutes = (preset: FileSyncSchedulePreset) =>
  SYNC_SCHEDULE_PRESETS.find((item) => item.key === preset)?.minutes || 60;

const SYNC_DIRECTIONS: FileSyncDirection[] = [
  "bidirectional",
  "local-to-remote",
  "remote-to-local",
];

const formatSyncTimestamp = (
  value: string | undefined,
  t: (key: string) => string,
) =>
  value ? formatDateTime(value) : t("tools.fileAssistant.sync.metadata.never");

const createSyncDraftFromSite = (
  site?: FileAssistantSite | null,
): SyncTaskDraft => ({
  name: site?.name || "",
  enabled: true,
  siteId: site?.id || "",
  localPath: site?.localPath || "",
  remotePath: site?.remotePath || "/",
  direction: "bidirectional",
  schedulePreset: "60m",
  intervalMinutes: 60,
  syncDeletes: false,
});

const createSyncDraftFromTask = (task: FileSyncTask): SyncTaskDraft => ({
  id: task.id,
  name: task.name,
  enabled: task.enabled,
  siteId: task.siteId,
  localPath: task.localPath,
  remotePath: task.remotePath,
  direction: task.direction,
  schedulePreset: task.schedulePreset,
  intervalMinutes: task.intervalMinutes,
  syncDeletes: task.syncDeletes,
});

const getInlineRenameSelectionEnd = (name: string, kind?: FileEntryKind) => {
  if (!kind || kind === "directory") {
    return name.length;
  }

  const lastDotIndex = name.lastIndexOf(".");
  if (lastDotIndex <= 0 || lastDotIndex === name.length - 1) {
    return name.length;
  }

  return lastDotIndex;
};

const parseInternalTransferPayload = (
  payload: string,
): InternalTransferDragPayload | null => {
  if (!payload) {
    return null;
  }

  try {
    return JSON.parse(payload) as InternalTransferDragPayload;
  } catch (error) {
    console.error("Failed to parse transfer payload:", error);
    return null;
  }
};

const createInternalTransferDragPayload = (
  source: FilePanelKey,
  entries: InternalTransferDragPayload["entries"],
): InternalTransferDragPayload => ({
  source,
  entries: entries.map((entry) => ({
    name: entry.name,
    path: entry.path,
    kind: entry.kind,
  })),
});

const getDatasetFilePanelKey = (
  value: string | undefined,
): FilePanelKey | null => {
  if (value === "local" || value === "remote") {
    return value;
  }
  return null;
};

const getDroppedLocalEntries = (dataTransfer: DataTransfer) => {
  let skippedCount = 0;
  const readFilePath = (file: File & { path?: string }) =>
    window.fileSystem?.getPathForFile(file) || file.path || "";
  const createEntry = (
    file: File & { path?: string },
    entry?: { isDirectory: boolean; isFile: boolean } | null,
  ) => {
    const filePath = readFilePath(file);
    if (!filePath) {
      skippedCount += 1;
      return null;
    }

    return {
      name: file.name || getPathLeafName(filePath),
      path: filePath,
      kind: entry?.isDirectory
        ? "directory"
        : entry?.isFile
          ? "file"
          : "unknown",
    } satisfies Pick<LocalEntry, "name" | "path" | "kind">;
  };

  const items = Array.from(dataTransfer.items || []);
  const entries = items.length
    ? items
        .map((item) => {
          if (item.kind !== "file") {
            return null;
          }
          const entry = (
            item as DataTransferItem & {
              webkitGetAsEntry?: () => {
                isDirectory: boolean;
                isFile: boolean;
              } | null;
            }
          ).webkitGetAsEntry?.();
          const file = item.getAsFile() as (File & { path?: string }) | null;

          return file ? createEntry(file, entry) : null;
        })
        .filter(Boolean)
    : Array.from(dataTransfer.files || [])
        .map((file) => createEntry(file as File & { path?: string }))
        .filter(Boolean);

  return {
    entries: entries as Array<Pick<LocalEntry, "name" | "path" | "kind">>,
    skippedCount,
  };
};

const dataTransferHasType = (dataTransfer: DataTransfer, mimeType: string) =>
  Array.from(dataTransfer.types || []).includes(mimeType);

export const Tools = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const cloudToken = useAuthStore((state) => state.cloudToken);
  const userInfo = useAuthStore((state) => state.userInfo);
  const cloudAccountId = userInfo?.account_id || userInfo?.id || "local";
  const queuePollerRef = useRef<number | null>(null);
  const previousQueueStateRef = useRef<
    Record<string, { status: TransferQueueItem["status"]; progress: number }>
  >({});
  const syncBrowsePromptResolverRef = useRef<
    ((action: SyncBrowsePromptAction) => void) | null
  >(null);
  const transferConflictPromptResolverRef = useRef<
    ((decision: TransferConflictDecision) => void) | null
  >(null);
  const isTransferRefreshRunningRef = useRef(false);
  const localPathRef = useRef("");
  const remotePathRef = useRef("");
  const localPathInputRef = useRef<HTMLInputElement | null>(null);
  const remotePathInputRef = useRef<HTMLInputElement | null>(null);
  const inlineRenameInputRef = useRef<HTMLInputElement | null>(null);
  const inlineRenameSubmittingRef = useRef(false);
  const fileClipboardRef = useRef<FileClipboardState | null>(null);
  const nativeIconMapRef = useRef<Record<string, string>>({});
  const nativeExtensionIconMapRef = useRef<Record<string, string>>({});
  const pendingNativeIconPathsRef = useRef<Set<string>>(new Set());
  const pendingNativeIconExtensionsRef = useRef<Set<string>>(new Set());
  const {
    activeTool,
    groups,
    sites,
    fileAssistantFavorites,
    localPathShortcuts,
    remotePathShortcuts,
    fileAssistantPaneRatio,
    lanAssistantPaneRatio,
    lanAssistantSyncBrowseEnabled,
    lanAssistantSyncBrowseShortcut,
    fileAssistantColumnWidths,
    activeSiteId,
    searchKeyword,
    sortMode,
    configTab,
    setActiveTool,
    setActiveSiteId,
    setSearchKeyword,
    setConfigTab,
    setFileAssistantPaneRatio,
    setLanAssistantPaneRatio,
    setLanAssistantSyncBrowseEnabled,
    setLanAssistantSyncBrowseShortcut,
    setFileAssistantColumnWidth,
    addFileAssistantFavorite,
    updateFileAssistantFavorite,
    reorderFileAssistantFavorite,
    deleteFileAssistantFavorite,
    addLocalPathShortcut,
    deleteLocalPathShortcut,
    addRemotePathShortcut,
    deleteRemotePathShortcut,
    ensureSeedData,
    addSite,
    updateSite,
    updateSiteField,
    deleteSite,
    addBookmark,
    updateBookmark,
    deleteBookmark,
    markSiteConnected,
    markSiteError,
  } = useToolsStore();

  const [isLoadingPanels, setIsLoadingPanels] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isSiteManagerOpen, setIsSiteManagerOpen] = useState(false);
  const [siteManagerSection, setSiteManagerSection] = useState<
    "assistant" | "sites"
  >("sites");
  const [siteEditorMode, setSiteEditorMode] = useState<"simple" | "advanced">(
    "simple",
  );
  const [syncBrowseShortcutError, setSyncBrowseShortcutError] = useState<
    string | null
  >(null);
  const [smbShareBrowser, setSmbShareBrowser] = useState<{
    siteId: string;
    loading: boolean;
    shares: FileAssistantSmbShareItem[];
    error?: string;
  } | null>(null);
  const [expandedPane, setExpandedPane] = useState<
    "local" | "remote" | "favorite" | null
  >(null);
  const [activePane, setActivePane] = useState<ActivePaneKey>("local");
  const [hoveredPathTarget, setHoveredPathTarget] = useState<
    "local" | "remote" | null
  >(null);
  const [editingPathTarget, setEditingPathTarget] = useState<
    "local" | "remote" | null
  >(null);
  const [localPathInput, setLocalPathInput] = useState("");
  const [remotePathInput, setRemotePathInput] = useState("");
  const [inlineRenameTarget, setInlineRenameTarget] =
    useState<InlineRenameTarget | null>(null);
  const [inlineRenameValue, setInlineRenameValue] = useState("");
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [pathInputContextMenu, setPathInputContextMenu] =
    useState<PathInputContextMenuState | null>(null);
  const [connectionState, setConnectionState] = useState<{
    connected: boolean;
    localPath: string;
    remotePath: string;
  } | null>(null);
  const [localEntries, setLocalEntries] = useState<LocalEntry[]>([]);
  const [remoteEntries, setRemoteEntries] = useState<RemoteEntry[]>([]);
  const [nativeIconMap, setNativeIconMap] = useState<Record<string, string>>(
    {},
  );
  const [nativeExtensionIconMap, setNativeExtensionIconMap] = useState<
    Record<string, string>
  >({});
  const [filePanelSort, setFilePanelSort] = useState<
    Record<FilePanelKey, FilePanelSortState>
  >({
    local: { column: "name", direction: "asc" },
    remote: { column: "name", direction: "asc" },
  });
  const [filePanelBodyWidths, setFilePanelBodyWidths] = useState<
    Record<FilePanelKey, number>
  >({
    local: 0,
    remote: 0,
  });
  const [resizingFileColumn, setResizingFileColumn] = useState<{
    target: FilePanelKey;
    column: FileAssistantColumnKey;
  } | null>(null);
  const [selectedLocalEntries, setSelectedLocalEntries] = useState<
    LocalEntry[]
  >([]);
  const [selectedRemoteEntries, setSelectedRemoteEntries] = useState<
    RemoteEntry[]
  >([]);
  const selectionAnchorPathsRef = useRef<Record<FilePanelKey, string | null>>({
    local: null,
    remote: null,
  });
  const [selectedFavoriteId, setSelectedFavoriteId] = useState<string | null>(
    null,
  );
  const [dragSelection, setDragSelection] = useState<DragSelectionState | null>(
    null,
  );
  const [queueItems, setQueueItems] = useState<TransferQueueItem[]>([]);
  const [pendingTransferFeedback, setPendingTransferFeedback] =
    useState<PendingTransferFeedback | null>(null);
  const [lanQuota, setLanQuota] = useState<
    FileAssistantTransferQuotaSnapshot[]
  >([]);
  const [lanQuotaLimits, setLanQuotaLimits] =
    useState<FileAssistantQuotaContext["limits"]>();
  const lanQuotaLimitsRef = useRef<FileAssistantQuotaContext["limits"]>();
  const [localBackStack, setLocalBackStack] = useState<string[]>([]);
  const [localForwardStack, setLocalForwardStack] = useState<string[]>([]);
  const [remoteBackStack, setRemoteBackStack] = useState<string[]>([]);
  const [remoteForwardStack, setRemoteForwardStack] = useState<string[]>([]);
  const [favoriteAvailability, setFavoriteAvailability] = useState<
    Record<string, boolean>
  >({});
  const [isFavoriteDropActive, setIsFavoriteDropActive] = useState(false);
  const [isLocalFavoriteDropActive, setIsLocalFavoriteDropActive] =
    useState(false);
  const [isRemoteTransferDropActive, setIsRemoteTransferDropActive] =
    useState(false);
  const [isDraggingFavoritesResizer, setIsDraggingFavoritesResizer] =
    useState(false);
  const [isDraggingLanResizer, setIsDraggingLanResizer] = useState(false);
  const [draggingFavoriteId, setDraggingFavoriteId] = useState<string | null>(
    null,
  );
  const [parentDropDragSource, setParentDropDragSource] =
    useState<FilePanelKey | null>(null);
  const [internalTransferDragPayload, setInternalTransferDragPayload] =
    useState<InternalTransferDragPayload | null>(null);
  const [internalPointerDrag, setInternalPointerDrag] =
    useState<InternalPointerDragState | null>(null);
  const [activeParentDropTarget, setActiveParentDropTarget] =
    useState<FilePanelKey | null>(null);
  const [favoriteDropTargetId, setFavoriteDropTargetId] = useState<
    string | null
  >(null);
  const [activeScrollAreas, setActiveScrollAreas] = useState<
    Partial<Record<"local" | "remote" | "favorite" | "queue", boolean>>
  >({});
  const [previewSession, setPreviewSession] =
    useState<ToolsPreviewSession | null>(null);
  const [syncBrowsePrompt, setSyncBrowsePrompt] =
    useState<SyncBrowsePromptState | null>(null);
  const [transferConflictPrompt, setTransferConflictPrompt] =
    useState<TransferConflictPromptState | null>(null);
  const [remoteDeletePrompt, setRemoteDeletePrompt] =
    useState<RemoteDeletePromptState | null>(null);
  const [remoteDeleteConfirmationText, setRemoteDeleteConfirmationText] =
    useState("");
  const [isRemoteDeleteSubmitting, setIsRemoteDeleteSubmitting] =
    useState(false);
  const [syncTasks, setSyncTasks] = useState<FileSyncTask[]>([]);
  const [selectedSyncTaskId, setSelectedSyncTaskId] = useState<string | null>(
    null,
  );
  const [syncDraft, setSyncDraft] = useState<SyncTaskDraft>(() =>
    createSyncDraftFromSite(null),
  );
  const [syncScanResult, setSyncScanResult] =
    useState<FileSyncScanResult | null>(null);
  const [syncChangeExecutionState, setSyncChangeExecutionState] = useState<
    Record<string, SyncChangeExecutionState>
  >({});
  const [syncHistory, setSyncHistory] = useState<FileSyncRunHistoryItem[]>([]);
  const [isSyncLoading, setIsSyncLoading] = useState(false);
  const [syncOperation, setSyncOperation] = useState<SyncOperation | null>(
    null,
  );
  const [isSyncTaskDraftOpen, setIsSyncTaskDraftOpen] = useState(false);
  const [isSyncTaskManagerOpen, setIsSyncTaskManagerOpen] = useState(false);
  const [isSyncHistoryCollapsed, setIsSyncHistoryCollapsed] = useState(true);
  const [isSyncDeleteConfirmOpen, setIsSyncDeleteConfirmOpen] = useState(false);
  const [syncDeleteConfirmationText, setSyncDeleteConfirmationText] =
    useState("");
  const [syncTaskDeleteTarget, setSyncTaskDeleteTarget] =
    useState<FileSyncTask | null>(null);
  const [previewPayload, setPreviewPayload] =
    useState<FilePreviewPayload | null>(null);
  const [isPreviewPayloadLoading, setIsPreviewPayloadLoading] = useState(false);
  const [previewPayloadError, setPreviewPayloadError] = useState("");
  const [activePreviewSheetIndex, setActivePreviewSheetIndex] = useState(0);
  const [workbenchText, setWorkbenchText] = useState("");
  const [workbenchLanguage, setWorkbenchLanguage] = useState<
    string | undefined
  >(undefined);
  const [isWorkbenchDirty, setIsWorkbenchDirty] = useState(false);
  const [isWorkbenchSaving, setIsWorkbenchSaving] = useState(false);
  const [workbenchSaveError, setWorkbenchSaveError] = useState("");
  const [isWorkbenchMetaOpen, setIsWorkbenchMetaOpen] = useState(true);
  const [isWorkbenchClosePromptOpen, setIsWorkbenchClosePromptOpen] =
    useState(false);
  const [previewHistoryBack, setPreviewHistoryBack] = useState<
    ToolsPreviewSession[]
  >([]);
  const [previewHistoryForward, setPreviewHistoryForward] = useState<
    ToolsPreviewSession[]
  >([]);
  const [selectedPreviewDirectoryPath, setSelectedPreviewDirectoryPath] =
    useState<string | null>(null);
  const [localDrives, setLocalDrives] = useState<LocalDriveItem[]>([]);
  const [isLocalDrivesLoading, setIsLocalDrivesLoading] = useState(false);
  const [openPathMenuTarget, setOpenPathMenuTarget] = useState<
    "local" | "remote" | null
  >(null);
  const [isSiteSwitcherOpen, setIsSiteSwitcherOpen] = useState(false);
  const pendingFavoriteRevealRef = useRef<string | null>(null);
  const pendingRemoteRevealRef = useRef<string | null>(null);
  const previewSessionRef = useRef<ToolsPreviewSession | null>(null);
  const isWorkbenchDirtyRef = useRef(false);
  const localPathMenuCloseTimerRef = useRef<number | null>(null);
  const quickLocateBufferRef = useRef("");
  const quickLocateTimerRef = useRef<number | null>(null);
  const localEntryRowRefsRef = useRef<
    Record<string, HTMLTableRowElement | null>
  >({});
  const remoteEntryRowRefsRef = useRef<
    Record<string, HTMLTableRowElement | null>
  >({});
  const localPanelBodyRef = useRef<HTMLDivElement | null>(null);
  const remotePanelBodyRef = useRef<HTMLDivElement | null>(null);
  const internalTransferDragPayloadRef =
    useRef<InternalTransferDragPayload | null>(null);
  const internalPointerDragCandidateRef =
    useRef<InternalPointerDragCandidate | null>(null);
  const isDragSelectingRef = useRef(false);
  const syncBrowseGuardRef = useRef(false);
  const syncPreviewScrollRefs = useRef<
    Record<SyncPreviewScrollPane, HTMLDivElement | null>
  >({
    local: null,
    action: null,
    remote: null,
  });
  const isSyncingPreviewScrollRef = useRef(false);
  const scrollActivityTimeoutsRef = useRef<
    Partial<Record<"local" | "remote" | "favorite" | "queue", number>>
  >({});
  const isDraggingFavoritesResizerRef = useRef(false);
  const isDraggingLanResizerRef = useRef(false);
  const isLocalAutoRefreshRunningRef = useRef(false);
  const isRemoteAutoRefreshRunningRef = useRef(false);
  const favoritesWorkspaceRef = useRef<HTMLDivElement | null>(null);
  const lanWorkspaceRef = useRef<HTMLDivElement | null>(null);
  const toolsPageRef = useRef<HTMLDivElement | null>(null);
  const isWindowsPlatform = useMemo(
    () =>
      typeof navigator !== "undefined" &&
      navigator.userAgent.toLowerCase().includes("windows"),
    [],
  );
  const isSyncBrowseEnabled = lanAssistantSyncBrowseEnabled;

  useEffect(() => {
    lanQuotaLimitsRef.current = lanQuotaLimits;
  }, [lanQuotaLimits]);

  useEffect(() => {
    setSyncBrowseShortcutError(null);
  }, [lanAssistantSyncBrowseShortcut]);

  useEffect(() => {
    ensureSeedData();
  }, [ensureSeedData]);

  useEffect(() => {
    return () => {
      syncBrowsePromptResolverRef.current?.("disable");
      transferConflictPromptResolverRef.current?.("cancel");
    };
  }, []);

  useEffect(() => {
    const toolFromUrl = resolveToolFromSearchParam(searchParams.get("tool"));
    const normalizedActiveTool = isSupportedTool(activeTool)
      ? activeTool
      : "file-assistant";

    if (normalizedActiveTool !== activeTool) {
      setActiveTool(normalizedActiveTool);
      return;
    }

    if (toolFromUrl !== normalizedActiveTool) {
      if (searchParams.get("tool")) {
        setActiveTool(toolFromUrl);
      } else {
        setSearchParams({ tool: normalizedActiveTool }, { replace: true });
      }
      return;
    }

    if (searchParams.get("tool") !== toolFromUrl) {
      setSearchParams({ tool: toolFromUrl }, { replace: true });
    }
  }, [activeTool, searchParams, setActiveTool, setSearchParams]);

  const activeSite = useMemo(
    () => sites.find((site) => site.id === activeSiteId) || null,
    [activeSiteId, sites],
  );
  const fileAssistantListOptions = useMemo(
    () => ({
      showHiddenFiles:
        activeTool === "lan-assistant"
          ? (activeSite?.options.showHiddenFiles ?? false)
          : false,
    }),
    [activeSite?.options.showHiddenFiles, activeTool],
  );

  const selectedFavorite = useMemo(
    () =>
      fileAssistantFavorites.find((item) => item.id === selectedFavoriteId) ||
      null,
    [fileAssistantFavorites, selectedFavoriteId],
  );
  const selectedSyncTask = useMemo(
    () => syncTasks.find((task) => task.id === selectedSyncTaskId) || null,
    [selectedSyncTaskId, syncTasks],
  );

  const settleSyncBrowsePrompt = useCallback(
    (action: SyncBrowsePromptAction) => {
      syncBrowsePromptResolverRef.current?.(action);
      syncBrowsePromptResolverRef.current = null;
      setSyncBrowsePrompt(null);
    },
    [],
  );

  const requestSyncBrowseResolution = useCallback(
    (request: SyncBrowsePromptState) =>
      new Promise<SyncBrowsePromptAction>((resolve) => {
        syncBrowsePromptResolverRef.current = resolve;
        setSyncBrowsePrompt(request);
      }),
    [],
  );

  const settleTransferConflictPrompt = useCallback(
    (decision: TransferConflictDecision) => {
      transferConflictPromptResolverRef.current?.(decision);
      transferConflictPromptResolverRef.current = null;
      setTransferConflictPrompt(null);
    },
    [],
  );

  const requestTransferConflictDecision = useCallback(
    (conflict: TransferConflictEntry, remainingCount: number) =>
      new Promise<TransferConflictDecision>((resolve) => {
        transferConflictPromptResolverRef.current = resolve;
        setTransferConflictPrompt({
          conflict,
          remainingCount,
        });
      }),
    [],
  );

  const loadSyncWorkspace = useCallback(async () => {
    setIsSyncLoading(true);
    try {
      const [tasks, history] = await Promise.all([
        fileAssistantIpc.listSyncTasks(),
        fileAssistantIpc.getSyncHistory(),
      ]);
      setSyncTasks(tasks);
      setSyncHistory(history);
      const nextSelectedId =
        selectedSyncTaskId &&
        tasks.some((task) => task.id === selectedSyncTaskId)
          ? selectedSyncTaskId
          : tasks[0]?.id || null;
      setSelectedSyncTaskId(nextSelectedId);
      if (nextSelectedId) {
        const nextTask = tasks.find((task) => task.id === nextSelectedId);
        if (nextTask) {
          setSyncDraft(createSyncDraftFromTask(nextTask));
          setIsSyncTaskDraftOpen(false);
        }
      } else {
        setSyncScanResult(null);
        setSyncChangeExecutionState({});
        setIsSyncTaskDraftOpen(false);
      }
    } finally {
      setIsSyncLoading(false);
    }
  }, [selectedSyncTaskId]);

  const refreshSyncRuntimeState = useCallback(async () => {
    const [tasks, history] = await Promise.all([
      fileAssistantIpc.listSyncTasks(),
      fileAssistantIpc.getSyncHistory(),
    ]);
    setSyncTasks(tasks);
    setSyncHistory(history);
    setSelectedSyncTaskId((current) =>
      current && tasks.some((task) => task.id === current)
        ? current
        : tasks[0]?.id || null,
    );
  }, []);

  useEffect(() => {
    if (activeTool === "sync-assistant") {
      void loadSyncWorkspace();
    }
  }, [activeTool, loadSyncWorkspace]);

  useEffect(() => {
    if (activeTool !== "sync-assistant") {
      return;
    }
    const timer = window.setInterval(() => {
      void refreshSyncRuntimeState();
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [activeTool, refreshSyncRuntimeState]);

  const handleNewSyncTask = useCallback(() => {
    const site = activeSite || sites[0] || null;
    setSelectedSyncTaskId(null);
    setIsSyncTaskDraftOpen(true);
    setIsSyncTaskManagerOpen(false);
    setSyncScanResult(null);
    setSyncChangeExecutionState({});
    setSyncDraft(createSyncDraftFromSite(site));
  }, [activeSite, sites]);

  const saveSyncDraft = useCallback(
    async (options?: { silent?: boolean }) => {
      const site = sites.find((item) => item.id === syncDraft.siteId);
      if (!site) {
        message.warning(t("tools.fileAssistant.sync.messages.selectSite"));
        return null;
      }
      if (!syncDraft.localPath.trim() || !syncDraft.remotePath.trim()) {
        message.warning(t("tools.fileAssistant.sync.messages.pathsRequired"));
        return null;
      }
      const savedTask = await fileAssistantIpc.saveSyncTask({
        ...syncDraft,
        name:
          syncDraft.name.trim() ||
          t("tools.fileAssistant.sync.defaultTaskName", { site: site.name }),
        siteSnapshot: site,
        localPath: syncDraft.localPath.trim(),
        remotePath: syncDraft.remotePath.trim(),
      });
      setSelectedSyncTaskId(savedTask.id);
      setIsSyncTaskDraftOpen(false);
      setIsSyncTaskManagerOpen(false);
      setSyncDraft(createSyncDraftFromTask(savedTask));
      setSyncChangeExecutionState({});
      await loadSyncWorkspace();
      if (!options?.silent) {
        message.success(t("tools.fileAssistant.sync.messages.saved"));
      }
      return savedTask;
    },
    [loadSyncWorkspace, sites, syncDraft, t],
  );

  const handleScanSyncTask = useCallback(async () => {
    const task = selectedSyncTask || (await saveSyncDraft({ silent: true }));
    if (!task) return;
    setSyncOperation("scan");
    try {
      const scan = await fileAssistantIpc.scanSyncTask(task.id);
      setSyncScanResult(scan);
      setSyncChangeExecutionState({});
      await loadSyncWorkspace();
      message.success(t("tools.fileAssistant.sync.messages.scanCompleted"));
    } catch (error) {
      message.error(
        t("tools.fileAssistant.sync.messages.scanFailed", {
          message: error instanceof Error ? error.message : "Unknown error",
        }),
      );
    } finally {
      setSyncOperation(null);
    }
  }, [loadSyncWorkspace, saveSyncDraft, selectedSyncTask, t]);

  const handleDeleteSyncTask = useCallback(async () => {
    if (!syncTaskDeleteTarget) {
      return;
    }
    try {
      await fileAssistantIpc.deleteSyncTask(syncTaskDeleteTarget.id);
      setSyncTaskDeleteTarget(null);
      setSyncScanResult(null);
      setSyncChangeExecutionState({});
      setSyncDraft(createSyncDraftFromSite(activeSite || sites[0] || null));
      await loadSyncWorkspace();
      message.success(t("tools.fileAssistant.sync.messages.deleted"));
    } catch (error) {
      message.error(
        t("tools.fileAssistant.sync.messages.deleteFailed", {
          message: error instanceof Error ? error.message : "Unknown error",
        }),
      );
    }
  }, [activeSite, loadSyncWorkspace, sites, syncTaskDeleteTarget, t]);

  const handleSyncPreviewScroll = useCallback(
    (source: SyncPreviewScrollPane, scrollTop: number) => {
      if (isSyncingPreviewScrollRef.current) {
        return;
      }

      isSyncingPreviewScrollRef.current = true;
      (Object.keys(syncPreviewScrollRefs.current) as SyncPreviewScrollPane[])
        .filter((pane) => pane !== source)
        .forEach((pane) => {
          const target = syncPreviewScrollRefs.current[pane];
          if (target && target.scrollTop !== scrollTop) {
            target.scrollTop = scrollTop;
          }
        });

      window.requestAnimationFrame(() => {
        isSyncingPreviewScrollRef.current = false;
      });
    },
    [],
  );

  useEffect(() => {
    previewSessionRef.current = previewSession;
  }, [previewSession]);

  useEffect(() => {
    if (!inlineRenameTarget) {
      return;
    }

    window.requestAnimationFrame(() => {
      const input = inlineRenameInputRef.current;
      if (!input) {
        return;
      }
      const selectionEnd =
        inlineRenameTarget.scope === "favorite"
          ? inlineRenameTarget.originalName.length
          : getInlineRenameSelectionEnd(
              inlineRenameTarget.originalName,
              inlineRenameTarget.kind,
            );
      input.focus();
      input.setSelectionRange(0, selectionEnd);
    });
  }, [inlineRenameTarget]);

  useEffect(() => {
    if (activeTool !== "lan-assistant" && syncBrowsePrompt !== null) {
      settleSyncBrowsePrompt("disable");
    }
  }, [activeTool, settleSyncBrowsePrompt, syncBrowsePrompt]);

  useEffect(() => {
    isWorkbenchDirtyRef.current = isWorkbenchDirty;
  }, [isWorkbenchDirty]);

  useEffect(() => {
    localPathRef.current = connectionState?.localPath || "";
    remotePathRef.current = connectionState?.remotePath || "";
    setLocalPathInput(connectionState?.localPath || "");
    setRemotePathInput(
      connectionState?.remotePath || activeSite?.remotePath || "",
    );
  }, [activeSite?.remotePath, connectionState]);

  useEffect(() => {
    if (!connectionState?.remotePath) {
      setRemotePathInput(activeSite?.remotePath || "");
    }
  }, [activeSite?.remotePath, connectionState?.remotePath]);

  useEffect(() => {
    if (!activeSite || !connectionState?.connected) {
      return;
    }

    const snapshot: FileAssistantSessionSnapshot = {
      siteId: activeSite.id,
      localPath: connectionState.localPath || activeSite.localPath,
      remotePath: connectionState.remotePath || activeSite.remotePath,
      syncBrowseEnabled: isSyncBrowseEnabled,
      manualDisconnect: false,
      updatedAt: new Date().toISOString(),
    };

    void fileAssistantIpc.saveSessionSnapshot(snapshot).catch((error) => {
      console.error(
        "Failed to persist file assistant session snapshot:",
        error,
      );
    });
  }, [
    activeSite,
    connectionState?.connected,
    connectionState?.localPath,
    connectionState?.remotePath,
    isSyncBrowseEnabled,
  ]);

  const visibleGroups = useMemo(() => {
    const searchTokens = normalizeSearchTokens(searchKeyword);
    return groups
      .map((group) => {
        const groupSites = sites
          .filter((site) => site.groupId === group.id)
          .filter((site) => {
            return matchesSearch(
              searchTokens,
              site.name,
              site.host,
              getFileAssistantSiteEndpoint(site),
              site.smb?.shareName,
              site.smb?.mountPath,
            );
          })
          .sort((left, right) => {
            if (sortMode === "recent") {
              const leftValue =
                left.stats.lastConnectedAt || left.stats.updatedAt;
              const rightValue =
                right.stats.lastConnectedAt || right.stats.updatedAt;
              return rightValue.localeCompare(leftValue);
            }
            return left.name.localeCompare(right.name, "zh-CN");
          });

        if (
          !matchesSearch(searchTokens, group.name) &&
          groupSites.length === 0
        ) {
          return null;
        }

        return {
          ...group,
          sites: groupSites,
        };
      })
      .filter(Boolean) as Array<
      FileAssistantGroup & { sites: FileAssistantSite[] }
    >;
  }, [groups, searchKeyword, sites, sortMode]);

  const visibleSites = useMemo(
    () =>
      visibleGroups.flatMap((group) =>
        group.sites.map((site) => ({
          ...site,
          groupName: group.name,
        })),
      ),
    [visibleGroups],
  );

  const recentSites = useMemo(
    () =>
      [...sites]
        .sort((left, right) => {
          const leftValue = left.stats.lastConnectedAt || left.stats.updatedAt;
          const rightValue =
            right.stats.lastConnectedAt || right.stats.updatedAt;
          return rightValue.localeCompare(leftValue);
        })
        .slice(0, 4),
    [sites],
  );

  const searchTokens = useMemo(
    () => normalizeSearchTokens(searchKeyword),
    [searchKeyword],
  );

  const filteredLocalEntries = useMemo(
    () =>
      sortFileEntries(
        localEntries.filter((entry) =>
          matchesSearch(searchTokens, entry.name, entry.path),
        ),
        filePanelSort.local,
      ),
    [filePanelSort.local, localEntries, searchTokens],
  );

  const filteredRemoteEntries = useMemo(
    () =>
      sortFileEntries(
        remoteEntries.filter((entry) =>
          matchesSearch(searchTokens, entry.name, entry.path),
        ),
        filePanelSort.remote,
      ),
    [filePanelSort.remote, remoteEntries, searchTokens],
  );

  const sortedQueueItems = useMemo(
    () =>
      [...queueItems].sort((left, right) =>
        (right.updatedAt || right.createdAt).localeCompare(
          left.updatedAt || left.createdAt,
        ),
      ),
    [queueItems],
  );

  const lanFileDiffMaps = useMemo(
    () =>
      activeTool === "lan-assistant" && connectionState?.connected
        ? buildFileSyncDiffMaps(localEntries, remoteEntries)
        : {
            local: new Map<string, FileSyncDiffState>(),
            remote: new Map<string, FileSyncDiffState>(),
            hasComparableEntries: false,
          },
    [activeTool, connectionState?.connected, localEntries, remoteEntries],
  );

  const transferAnimationSummary = useMemo(
    () =>
      activeTool === "lan-assistant"
        ? buildTransferAnimationSummary(queueItems, pendingTransferFeedback)
        : null,
    [activeTool, pendingTransferFeedback, queueItems],
  );
  const visibleTransferAnimationSummary = transferConflictPrompt
    ? null
    : transferAnimationSummary;
  const lanQuotaBadges = useMemo(
    () =>
      lanQuotaKeys
        .map((key) => findLanQuota(lanQuota, key))
        .filter(Boolean) as FileAssistantTransferQuotaSnapshot[],
    [lanQuota],
  );
  const lanQuotaSummary = useMemo(() => {
    const upload = lanQuotaBadges.find((quota) => quota.key === "lan_upload");
    const download = lanQuotaBadges.find(
      (quota) => quota.key === "lan_download",
    );

    if (!upload && !download) {
      return null;
    }

    const details = [upload, download]
      .filter(Boolean)
      .map((quota) => {
        const label =
          quota?.key === "lan_upload"
            ? t("tools.fileAssistant.quota.upload")
            : t("tools.fileAssistant.quota.download");

        return `${label} ${quota?.remaining ?? 0}/${quota?.limit ?? 0}`;
      })
      .join(" · ");

    return {
      details,
      isEmpty:
        Boolean(upload && upload.remaining <= 0) ||
        Boolean(download && download.remaining <= 0),
    };
  }, [lanQuotaBadges, t]);
  const remoteDeleteConfirmKeyword = t(
    "tools.fileAssistant.messages.confirmRemoteDeleteKeyword",
  );
  const canConfirmRemoteDelete =
    remoteDeleteConfirmationText.trim() === remoteDeleteConfirmKeyword;

  const filteredFavorites = useMemo(
    () =>
      fileAssistantFavorites.filter((item) =>
        matchesSearch(searchTokens, item.alias, item.name, item.sourcePath),
      ),
    [fileAssistantFavorites, searchTokens],
  );

  const favoriteSections = useMemo(() => {
    const pinned = filteredFavorites.filter((item) => item.isPinned);
    const unpinned = filteredFavorites.filter((item) => !item.isPinned);
    const folders = unpinned.filter((item) => item.kind === "directory");
    const files = unpinned.filter((item) => item.kind !== "directory");

    return {
      pinned,
      folders,
      files,
    };
  }, [filteredFavorites]);

  useEffect(() => {
    nativeIconMapRef.current = nativeIconMap;
  }, [nativeIconMap]);

  useEffect(() => {
    nativeExtensionIconMapRef.current = nativeExtensionIconMap;
  }, [nativeExtensionIconMap]);

  const requestNativeIcons = useCallback((paths: string[]) => {
    const pendingPaths = pendingNativeIconPathsRef.current;
    const requestedPaths = Array.from(new Set(paths)).filter((filePath) => {
      if (!filePath) {
        return false;
      }
      if (nativeIconMapRef.current[filePath]) {
        return false;
      }
      return !pendingPaths.has(filePath);
    });

    if (requestedPaths.length === 0) {
      return;
    }

    requestedPaths.forEach((filePath) => pendingPaths.add(filePath));

    void fileAssistantIpc
      .getNativeFileIcons(requestedPaths)
      .then((icons) => {
        const entries = Object.entries(icons).filter(([, icon]) =>
          Boolean(icon),
        );
        if (entries.length === 0) {
          return;
        }

        setNativeIconMap((current) => {
          const next = { ...current };
          entries.forEach(([filePath, icon]) => {
            next[filePath] = icon;
          });
          nativeIconMapRef.current = next;
          return next;
        });
      })
      .catch((error) => {
        console.error("Failed to load native file icons:", error);
      })
      .finally(() => {
        requestedPaths.forEach((filePath) => pendingPaths.delete(filePath));
      });
  }, []);

  const requestNativeExtensionIcons = useCallback((extensions: string[]) => {
    const pendingExtensions = pendingNativeIconExtensionsRef.current;
    const requestedExtensions = Array.from(new Set(extensions))
      .map((extension) => extension.toLowerCase())
      .filter((extension) => {
        if (!extension) {
          return false;
        }
        if (nativeExtensionIconMapRef.current[extension]) {
          return false;
        }
        return !pendingExtensions.has(extension);
      });

    if (requestedExtensions.length === 0) {
      return;
    }

    requestedExtensions.forEach((extension) =>
      pendingExtensions.add(extension),
    );

    void fileAssistantIpc
      .getNativeFileExtensionIcons(requestedExtensions)
      .then((icons) => {
        const entries = Object.entries(icons).filter(([, icon]) =>
          Boolean(icon),
        );
        if (entries.length === 0) {
          return;
        }

        setNativeExtensionIconMap((current) => {
          const next = { ...current };
          entries.forEach(([extension, icon]) => {
            next[extension] = icon;
          });
          nativeExtensionIconMapRef.current = next;
          return next;
        });
      })
      .catch((error) => {
        console.error("Failed to load native file extension icons:", error);
      })
      .finally(() => {
        requestedExtensions.forEach((extension) =>
          pendingExtensions.delete(extension),
        );
      });
  }, []);

  useEffect(() => {
    const localIconPaths = localEntries
      .filter((entry) => entry.kind !== "directory")
      .map((entry) => entry.path);
    const favoriteIconPaths = fileAssistantFavorites
      .filter((favorite) => favorite.kind !== "directory")
      .map((favorite) => favorite.sourcePath);
    const localDriveIconPaths = localDrives.map((drive) => drive.path);
    const previewIconPaths =
      previewSession?.sourceType !== "remote" &&
      previewPayload?.kind === "directory"
        ? previewPayload.entries
            .filter((entry) => entry.kind !== "directory")
            .map((entry) => entry.path)
        : [];

    requestNativeIcons([
      ...localIconPaths,
      ...favoriteIconPaths,
      ...localDriveIconPaths,
      ...previewIconPaths,
    ]);
  }, [
    fileAssistantFavorites,
    localEntries,
    localDrives,
    previewPayload,
    previewSession?.sourceType,
    requestNativeIcons,
  ]);

  const nativeLocalIconByExtension = useMemo(() => {
    const next: Record<string, string> = {};
    const addIcon = (name: string, filePath: string) => {
      const extension = getFileIconExtension(name);
      const icon = nativeIconMap[filePath];
      if (extension && icon) {
        next[extension] = icon;
      }
    };

    localEntries
      .filter((entry) => entry.kind !== "directory")
      .forEach((entry) => addIcon(entry.name, entry.path));
    fileAssistantFavorites
      .filter((favorite) => favorite.kind !== "directory")
      .forEach((favorite) => addIcon(favorite.name, favorite.sourcePath));

    if (
      previewSession?.sourceType !== "remote" &&
      previewPayload?.kind === "directory"
    ) {
      previewPayload.entries
        .filter((entry) => entry.kind !== "directory")
        .forEach((entry) => addIcon(entry.name, entry.path));
    }

    return next;
  }, [
    fileAssistantFavorites,
    localEntries,
    nativeIconMap,
    previewPayload,
    previewSession?.sourceType,
  ]);

  const nativeIconByExtension = useMemo(
    () => ({
      ...nativeExtensionIconMap,
      ...nativeLocalIconByExtension,
    }),
    [nativeExtensionIconMap, nativeLocalIconByExtension],
  );

  useEffect(() => {
    const remoteIconExtensions = remoteEntries
      .filter((entry) => entry.kind !== "directory")
      .map((entry) => getFileIconExtension(entry.name));
    const previewRemoteExtensions =
      previewSession?.sourceType === "remote" &&
      previewPayload?.kind === "directory"
        ? previewPayload.entries
            .filter((entry) => entry.kind !== "directory")
            .map((entry) => getFileIconExtension(entry.name))
        : [];

    requestNativeExtensionIcons([
      ...remoteIconExtensions,
      ...previewRemoteExtensions,
    ]);
  }, [
    previewPayload,
    previewSession?.sourceType,
    remoteEntries,
    requestNativeExtensionIcons,
  ]);

  const focusToolsPage = useCallback(() => {
    window.requestAnimationFrame(() => {
      toolsPageRef.current?.focus();
    });
  }, []);

  const handleOpenSiteManager = useCallback(
    (siteId?: string | null) => {
      if (siteId) {
        setActiveSiteId(siteId);
      }
      setSiteManagerSection("sites");
      setConfigTab("general");
      setSiteEditorMode("simple");
      setIsSiteManagerOpen(true);
      focusToolsPage();
    },
    [focusToolsPage, setActiveSiteId, setConfigTab],
  );

  const handleCreateSite = useCallback(
    (groupId?: string) => {
      const siteId = addSite(groupId || activeSite?.groupId);
      setActiveSiteId(siteId);
      setSiteManagerSection("sites");
      setConfigTab("general");
      setSiteEditorMode("simple");
      setIsSiteManagerOpen(true);
      focusToolsPage();
      return siteId;
    },
    [
      activeSite?.groupId,
      addSite,
      focusToolsPage,
      setActiveSiteId,
      setConfigTab,
    ],
  );

  const handleConnectionTypeChange = useCallback(
    (
      site: FileAssistantSite,
      connectionType: FileAssistantSite["connectionType"],
    ) => {
      const currentDefaultPort = DEFAULT_CONNECTION_PORTS[site.connectionType];
      const nextDefaultPort = DEFAULT_CONNECTION_PORTS[connectionType];
      updateSite(site.id, {
        connectionType,
        port:
          !site.port || site.port === currentDefaultPort
            ? nextDefaultPort
            : site.port,
        smb: getSiteSmbSettings(site),
      });
    },
    [updateSite],
  );

  const updateSiteSmbField = useCallback(
    <K extends keyof FileAssistantSite["smb"]>(
      site: FileAssistantSite,
      field: K,
      value: FileAssistantSite["smb"][K],
    ) => {
      updateSite(site.id, {
        smb: {
          ...getSiteSmbSettings(site),
          [field]: value,
        },
      });
    },
    [updateSite],
  );

  const handleSmbAddressChange = useCallback(
    (site: FileAssistantSite, value: string) => {
      const parsed = parseSmbAddressInput(value);
      const smb = getSiteSmbSettings(site);
      const nextSmb = {
        ...smb,
        shareName: parsed.mountPath ? "" : parsed.shareName || "",
        mountPath: parsed.mountPath || "",
        domain: parsed.domain ?? smb.domain,
        authMode:
          parsed.username || parsed.password || parsed.domain
            ? ("account" as const)
            : smb.authMode,
      };
      const nextHost = parsed.mountPath ? "" : parsed.host || value.trim();
      const nextName = buildSmbSiteName(nextHost, nextSmb.shareName);
      updateSite(site.id, {
        host: nextHost,
        port: parsed.port || site.port || DEFAULT_CONNECTION_PORTS.smb,
        remotePath: parsed.mountPath
          ? site.remotePath || "/"
          : parsed.remotePath || "/",
        username: parsed.username || site.username,
        password: parsed.password || site.password,
        name:
          nextName && isAutoGeneratedSmbSiteName(site) ? nextName : site.name,
        smb: nextSmb,
      });
      setSmbShareBrowser((current) =>
        current?.siteId === site.id ? null : current,
      );
    },
    [updateSite],
  );

  const handleSmbAuthModeChange = useCallback(
    (
      site: FileAssistantSite,
      authMode: FileAssistantSite["smb"]["authMode"],
    ) => {
      updateSite(site.id, {
        smb: {
          ...getSiteSmbSettings(site),
          authMode,
        },
      });
    },
    [updateSite],
  );

  const handleSelectSmbShare = useCallback(
    (site: FileAssistantSite, share: FileAssistantSmbShareItem) => {
      const nextName = buildSmbSiteName(site.host, share.name);
      updateSite(site.id, {
        remotePath: "/",
        name:
          nextName && isAutoGeneratedSmbSiteName(site) ? nextName : site.name,
        smb: {
          ...getSiteSmbSettings(site),
          shareName: share.name,
          mountPath: "",
        },
      });
    },
    [updateSite],
  );

  const handleBrowseSmbShares = useCallback(
    async (site: FileAssistantSite) => {
      if (!site.host.trim()) {
        message.warning(t("tools.fileAssistant.messages.smbHostRequired"));
        return;
      }
      setSmbShareBrowser({
        siteId: site.id,
        loading: true,
        shares: [],
      });
      const result = await fileAssistantIpc.listSmbShares(site);
      if (!result.ok) {
        const errorKey =
          result.errorCode === "auth-failed"
            ? "tools.fileAssistant.messages.smbAuthRequired"
            : result.errorCode === "host-unreachable"
              ? "tools.fileAssistant.messages.smbHostUnreachable"
              : result.errorCode === "session-conflict"
                ? "tools.fileAssistant.messages.smbSessionConflict"
                : result.errorCode === "unsupported-platform"
                  ? "tools.fileAssistant.messages.smbBrowseWindowsOnly"
                  : "tools.fileAssistant.messages.smbBrowseFailed";
        const error = t(errorKey, { message: result.error });
        setSmbShareBrowser({
          siteId: site.id,
          loading: false,
          shares: [],
          error,
        });
        message.error(error);
        return;
      }
      setSmbShareBrowser({
        siteId: site.id,
        loading: false,
        shares: result.shares,
      });
      if (result.shares.length === 0) {
        message.info(t("tools.fileAssistant.messages.smbNoShares"));
      }
    },
    [t],
  );

  const handleChooseSmbMountPath = useCallback(
    async (site: FileAssistantSite) => {
      const selectedPath = await fileAssistantIpc.selectLocalDirectory();
      if (!selectedPath) {
        return;
      }
      updateSite(site.id, {
        host: "",
        smb: {
          ...getSiteSmbSettings(site),
          mountPath: selectedPath,
          shareName: "",
        },
      });
    },
    [updateSite],
  );

  const loadLocalDrives = useCallback(async () => {
    if (!isWindowsPlatform) {
      setLocalDrives([]);
      return;
    }

    setIsLocalDrivesLoading(true);
    try {
      const drives = await fileAssistantIpc.listLocalDrives();
      setLocalDrives(drives);
    } catch (error) {
      console.error("Failed to load local drives:", error);
      setLocalDrives([]);
    } finally {
      setIsLocalDrivesLoading(false);
    }
  }, [isWindowsPlatform]);

  const cancelLocalPathMenuClose = useCallback(() => {
    if (localPathMenuCloseTimerRef.current !== null) {
      window.clearTimeout(localPathMenuCloseTimerRef.current);
      localPathMenuCloseTimerRef.current = null;
    }
  }, []);

  const schedulePathMenuClose = useCallback(() => {
    cancelLocalPathMenuClose();
    localPathMenuCloseTimerRef.current = window.setTimeout(() => {
      setOpenPathMenuTarget(null);
      localPathMenuCloseTimerRef.current = null;
    }, 120);
  }, [cancelLocalPathMenuClose]);

  const openPathMenu = useCallback(
    (target: "local" | "remote") => {
      cancelLocalPathMenuClose();
      setOpenPathMenuTarget(target);
      if (target === "local") {
        void loadLocalDrives();
      }
    },
    [cancelLocalPathMenuClose, loadLocalDrives],
  );

  const clampFavoritePaneRatio = useCallback(
    (ratio: number) => Math.min(0.58, Math.max(0.2, ratio)),
    [],
  );

  const clampLanPaneRatio = useCallback(
    (ratio: number) => Math.min(0.7, Math.max(0.22, ratio)),
    [],
  );

  const handleFavoritesResizeStart = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      event.preventDefault();
      isDraggingFavoritesResizerRef.current = true;
      setIsDraggingFavoritesResizer(true);

      const handleMouseMove = (moveEvent: globalThis.MouseEvent) => {
        const container = favoritesWorkspaceRef.current;
        if (!container) {
          return;
        }

        const bounds = container.getBoundingClientRect();
        const nextRatio = clampFavoritePaneRatio(
          (bounds.right - moveEvent.clientX) / bounds.width,
        );
        setFileAssistantPaneRatio(nextRatio);
      };

      const handleMouseUp = () => {
        isDraggingFavoritesResizerRef.current = false;
        setIsDraggingFavoritesResizer(false);
        window.removeEventListener("mousemove", handleMouseMove);
        window.removeEventListener("mouseup", handleMouseUp);
      };

      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
    },
    [clampFavoritePaneRatio, setFileAssistantPaneRatio],
  );

  const handleLanResizeStart = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      event.preventDefault();
      isDraggingLanResizerRef.current = true;
      setIsDraggingLanResizer(true);

      const handleMouseMove = (moveEvent: globalThis.MouseEvent) => {
        const container = lanWorkspaceRef.current;
        if (!container) {
          return;
        }

        const bounds = container.getBoundingClientRect();
        const nextRatio = clampLanPaneRatio(
          (bounds.right - moveEvent.clientX) / bounds.width,
        );
        setLanAssistantPaneRatio(nextRatio);
      };

      const handleMouseUp = () => {
        isDraggingLanResizerRef.current = false;
        setIsDraggingLanResizer(false);
        window.removeEventListener("mousemove", handleMouseMove);
        window.removeEventListener("mouseup", handleMouseUp);
      };

      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
    },
    [clampLanPaneRatio, setLanAssistantPaneRatio],
  );

  const handleLanResizeReset = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      event.preventDefault();
      event.stopPropagation();
      setLanAssistantPaneRatio(0.5);
    },
    [setLanAssistantPaneRatio],
  );

  const favoriteWorkspaceStyle = useMemo(
    () =>
      ({
        gridTemplateColumns: `minmax(0, ${(1 - fileAssistantPaneRatio) * 100}fr) 10px minmax(220px, ${fileAssistantPaneRatio * 100}fr)`,
      }) as CSSProperties,
    [fileAssistantPaneRatio],
  );

  const lanWorkspaceStyle = useMemo(
    () =>
      ({
        gridTemplateColumns: `minmax(0, ${(1 - lanAssistantPaneRatio) * 100}fr) 10px minmax(260px, ${lanAssistantPaneRatio * 100}fr)`,
      }) as CSSProperties,
    [lanAssistantPaneRatio],
  );

  useEffect(() => {
    let cancelled = false;

    const syncAvailability = async () => {
      const nextEntries = await Promise.all(
        fileAssistantFavorites.map(async (item) => ({
          id: item.id,
          exists: await rendererIpc.fileExists(item.sourcePath),
        })),
      );

      if (cancelled) {
        return;
      }

      setFavoriteAvailability(
        nextEntries.reduce<Record<string, boolean>>((result, entry) => {
          result[entry.id] = entry.exists;
          return result;
        }, {}),
      );
    };

    void syncAvailability();

    return () => {
      cancelled = true;
    };
  }, [fileAssistantFavorites]);

  useEffect(() => {
    if (
      selectedFavoriteId &&
      !fileAssistantFavorites.some((item) => item.id === selectedFavoriteId)
    ) {
      setSelectedFavoriteId(null);
    }
  }, [fileAssistantFavorites, selectedFavoriteId]);

  useEffect(() => {
    if (previewPayload?.kind !== "directory") {
      if (selectedPreviewDirectoryPath !== null) {
        setSelectedPreviewDirectoryPath(null);
      }
      return;
    }

    const hasSelectedEntry = previewPayload.entries.some(
      (entry) => entry.path === selectedPreviewDirectoryPath,
    );
    if (!hasSelectedEntry) {
      setSelectedPreviewDirectoryPath(previewPayload.entries[0]?.path || null);
    }
  }, [previewPayload, selectedPreviewDirectoryPath]);

  useEffect(() => {
    const currentPreview = previewSession;
    if (!currentPreview || currentPreview.previewMode !== "modal") {
      setPreviewPayload(null);
      setPreviewPayloadError("");
      setIsPreviewPayloadLoading(false);
      setActivePreviewSheetIndex(0);
      setWorkbenchText("");
      setWorkbenchLanguage(undefined);
      setIsWorkbenchDirty(false);
      setWorkbenchSaveError("");
      return;
    }

    let cancelled = false;
    setPreviewPayload(null);
    setPreviewPayloadError("");
    setIsPreviewPayloadLoading(true);
    setActivePreviewSheetIndex(0);
    setWorkbenchText("");
    setWorkbenchLanguage(undefined);
    setIsWorkbenchDirty(false);
    setWorkbenchSaveError("");

    const loadPreviewPayload = async () => {
      try {
        if (
          currentPreview.sourceType === "remote" &&
          currentPreview.entryKind === "directory"
        ) {
          if (!currentPreview.previewSite) {
            throw new Error(
              t("tools.fileAssistant.preview.messages.missingRemoteSite"),
            );
          }

          const result = (await rendererIpc.previewRemoteDirectory(
            currentPreview.previewSite,
            currentPreview.originalPath,
          )) as RemoteDirectoryPreviewResult;

          if (!result.ok) {
            throw new Error(result.message);
          }

          if (!cancelled) {
            setPreviewPayload({
              kind: "directory",
              entries: result.entries,
              totalCount: result.totalCount,
              truncated: result.truncated,
            });
          }
          return;
        }

        const editorType = currentPreview.descriptor.editorType;
        if (
          currentPreview.descriptor.canEdit &&
          currentPreview.descriptor.localPath &&
          (editorType === "text" ||
            editorType === "code" ||
            editorType === "json" ||
            editorType === "markdown")
        ) {
          const result = (await rendererIpc.loadEditableContent(
            currentPreview.descriptor.localPath,
          )) as FileWorkbenchContentResult;

          if (!result.ok) {
            throw new Error(result.message);
          }

          if (!cancelled) {
            setWorkbenchText(result.content.text);
            setWorkbenchLanguage(result.content.language);
            setPreviewPayload(null);
          }
          return;
        }

        if (
          ["image", "audio", "video", "pdf", "document", "fallback"].includes(
            currentPreview.descriptor.viewerType,
          )
        ) {
          if (!cancelled) {
            setPreviewPayload(null);
          }
          return;
        }

        if (!currentPreview.descriptor.localPath) {
          throw new Error(
            t("tools.fileAssistant.preview.messages.missingLocalFile"),
          );
        }

        const result = (await rendererIpc.loadPreviewPayload(
          currentPreview.descriptor.localPath,
        )) as FilePreviewPayloadResult;

        if (!result.ok) {
          throw new Error(result.message);
        }

        if (!cancelled) {
          setPreviewPayload(result.payload);
        }
      } catch (error) {
        if (!cancelled) {
          console.error("Failed to load preview payload:", error);
          setPreviewPayloadError(
            error instanceof Error
              ? error.message
              : t("tools.fileAssistant.preview.messages.loadFailed"),
          );
        }
      } finally {
        if (!cancelled) {
          setIsPreviewPayloadLoading(false);
        }
      }
    };

    void loadPreviewPayload();

    return () => {
      cancelled = true;
    };
  }, [previewSession, t]);

  useEffect(
    () => () => {
      Object.values(scrollActivityTimeoutsRef.current).forEach((timeoutId) => {
        if (timeoutId) {
          window.clearTimeout(timeoutId);
        }
      });
      if (localPathMenuCloseTimerRef.current !== null) {
        window.clearTimeout(localPathMenuCloseTimerRef.current);
      }
      if (quickLocateTimerRef.current !== null) {
        window.clearTimeout(quickLocateTimerRef.current);
      }
    },
    [],
  );

  useEffect(() => {
    if (isWindowsPlatform) {
      void loadLocalDrives();
    }
  }, [isWindowsPlatform, loadLocalDrives]);

  useEffect(() => {
    const updatePanelWidth = (
      target: FilePanelKey,
      node: HTMLDivElement | null,
    ) => {
      if (!node) return;
      const nextWidth = Math.floor(node.clientWidth);
      setFilePanelBodyWidths((current) =>
        current[target] === nextWidth
          ? current
          : { ...current, [target]: nextWidth },
      );
    };

    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver((entries) => {
            setFilePanelBodyWidths((current) => {
              let next = current;

              for (const entry of entries) {
                const target = (entry.target as HTMLElement).dataset
                  .filePanelTarget as FilePanelKey | undefined;
                if (!target) continue;

                const nextWidth = Math.floor(entry.contentRect.width);
                if (current[target] === nextWidth) continue;

                if (next === current) {
                  next = { ...current };
                }
                next[target] = nextWidth;
              }

              return next;
            });
          });

    const panels: Array<[FilePanelKey, HTMLDivElement | null]> = [
      ["local", localPanelBodyRef.current],
      ["remote", remotePanelBodyRef.current],
    ];

    panels.forEach(([target, node]) => {
      if (!node) return;
      node.dataset.filePanelTarget = target;
      updatePanelWidth(target, node);
      if (observer) {
        observer.observe(node);
      }
    });

    return () => observer?.disconnect();
  }, [activeTool]);

  const handleColumnResizeStart = useCallback(
    (
      target: "local" | "remote",
      column: FileAssistantColumnKey,
      event: MouseEvent<HTMLSpanElement>,
      currentWidth: number,
    ) => {
      event.preventDefault();
      event.stopPropagation();
      setResizingFileColumn({ target, column });

      const startX = event.clientX;
      const startWidth = currentWidth;

      const handleMouseMove = (moveEvent: globalThis.MouseEvent) => {
        const nextWidth = clampFileTableColumnWidth(
          column,
          startWidth + (moveEvent.clientX - startX),
        );
        setFileAssistantColumnWidth(target, column, nextWidth);
      };

      const handleMouseUp = () => {
        setResizingFileColumn(null);
        window.removeEventListener("mousemove", handleMouseMove);
        window.removeEventListener("mouseup", handleMouseUp);
      };

      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
    },
    [setFileAssistantColumnWidth],
  );

  const handleFilePanelSort = useCallback(
    (target: FilePanelKey, column: FileAssistantColumnKey) => {
      setFilePanelSort((current) => {
        const currentSort = current[target];
        const nextDirection: FilePanelSortDirection =
          currentSort.column === column && currentSort.direction === "asc"
            ? "desc"
            : "asc";

        return {
          ...current,
          [target]: {
            column,
            direction: nextDirection,
          },
        };
      });
    },
    [],
  );

  const markScrollActivity = useCallback(
    (key: "local" | "remote" | "favorite" | "queue") => {
      setActiveScrollAreas((current) =>
        current[key] ? current : { ...current, [key]: true },
      );

      const currentTimeout = scrollActivityTimeoutsRef.current[key];
      if (currentTimeout) {
        window.clearTimeout(currentTimeout);
      }

      scrollActivityTimeoutsRef.current[key] = window.setTimeout(() => {
        setActiveScrollAreas((current) => ({ ...current, [key]: false }));
        scrollActivityTimeoutsRef.current[key] = undefined;
      }, 720);
    },
    [],
  );

  const loadQueue = useCallback(async () => {
    try {
      const queue = (await fileAssistantIpc.getQueue()) as TransferQueueItem[];
      setQueueItems(queue);
    } catch (error) {
      console.error("Failed to load file assistant queue:", error);
    }
  }, []);

  const loadLocalLanQuota = useCallback(
    async (limits = lanQuotaLimitsRef.current) => {
      try {
        const snapshots = await fileAssistantIpc.getTransferQuota(
          cloudAccountId,
          limits,
        );
        setLanQuota(snapshots);
        return snapshots;
      } catch (error) {
        console.warn("Failed to load LAN transfer quota:", error);
        return [];
      }
    },
    [cloudAccountId],
  );

  const refreshLanQuota = useCallback(async () => {
    let limits = lanQuotaLimitsRef.current;
    if (cloudToken) {
      try {
        const response = await cloudAuthApi.quota(cloudToken);
        limits = quotaLimitMapFromSnapshots(response.quotas);
        setLanQuotaLimits(limits);
      } catch (error) {
        console.warn("Failed to sync LAN quota from cloud:", error);
      }
    }

    return loadLocalLanQuota(limits);
  }, [cloudToken, loadLocalLanQuota]);

  const reportCompletedLanQuotaUsage = useCallback(
    async (
      quotaKey: DailyQuotaBucketKey,
      amount: number,
      sourceEventId: string,
    ) => {
      if (!cloudToken || amount <= 0) return;

      try {
        await cloudAuthApi.reserveQuota(cloudToken, {
          quotaKey,
          amount,
          sourceEventId,
        });
      } catch (error) {
        console.warn("Failed to silently sync completed LAN quota:", error);
      } finally {
        void loadLocalLanQuota();
      }
    },
    [cloudToken, loadLocalLanQuota],
  );

  const buildLanQuotaContext = useCallback(
    (): FileAssistantQuotaContext => ({
      accountId: cloudAccountId,
      limits: lanQuotaLimitsRef.current,
    }),
    [cloudAccountId],
  );

  const startTransferFeedback = useCallback(
    (direction: TransferQueueItem["direction"], count: number) => {
      const feedback: PendingTransferFeedback = {
        id: createTransferFeedbackId(),
        direction,
        count: Math.max(1, count),
        createdAt: new Date().toISOString(),
      };
      setPendingTransferFeedback(feedback);
      return feedback.id;
    },
    [],
  );

  const updateTransferFeedbackCount = useCallback(
    (feedbackId: string, count: number) => {
      setPendingTransferFeedback((current) =>
        current?.id === feedbackId
          ? { ...current, count: Math.max(1, count) }
          : current,
      );
    },
    [],
  );

  const clearTransferFeedback = useCallback((feedbackId: string) => {
    setPendingTransferFeedback((current) =>
      current?.id === feedbackId ? null : current,
    );
  }, []);

  useEffect(() => {
    if (activeTool !== "lan-assistant") return;
    void refreshLanQuota();
  }, [activeTool, refreshLanQuota]);

  const closePreviewSession = useCallback(async () => {
    previewSessionRef.current = null;
    setPreviewSession(null);
    setPreviewHistoryBack([]);
    setPreviewHistoryForward([]);
    setSelectedPreviewDirectoryPath(null);
    setPreviewPayload(null);
    setPreviewPayloadError("");
    setIsPreviewPayloadLoading(false);
    setActivePreviewSheetIndex(0);
    setWorkbenchText("");
    setWorkbenchLanguage(undefined);
    setIsWorkbenchDirty(false);
    setIsWorkbenchSaving(false);
    setWorkbenchSaveError("");
    setIsWorkbenchClosePromptOpen(false);

    try {
      await rendererIpc.closeFilePreview();
    } catch (error) {
      console.error("Failed to close preview:", error);
    }

    focusToolsPage();
  }, [focusToolsPage]);

  const requestClosePreviewSession = useCallback(() => {
    if (isWorkbenchDirtyRef.current) {
      setIsWorkbenchClosePromptOpen(true);
      return;
    }
    void closePreviewSession();
  }, [closePreviewSession]);

  const openResolvedPreview = useCallback(
    async ({
      sourceType,
      entryKind,
      descriptor,
      originalPath,
      previewSite,
    }: {
      sourceType: ActivePaneKey;
      entryKind:
        | LocalEntry["kind"]
        | LocalFavoriteItem["kind"]
        | RemoteEntry["kind"];
      descriptor: FilePreviewDescriptor;
      originalPath: string;
      previewSite?: FileAssistantSite;
    }) => {
      if (previewSessionRef.current && isWorkbenchDirtyRef.current) {
        setIsWorkbenchClosePromptOpen(true);
        return;
      }
      await closePreviewSession();
      setPreviewHistoryBack([]);
      setPreviewHistoryForward([]);
      setSelectedPreviewDirectoryPath(null);

      setPreviewSession({
        sourceType,
        previewMode: "modal",
        descriptor,
        entryKind,
        originalPath,
        previewSite,
      });
    },
    [closePreviewSession],
  );

  useEffect(() => {
    return () => {
      void closePreviewSession();
    };
  }, [activeTool, closePreviewSession]);

  const loadLocal = useCallback(
    async (targetPath?: string, options?: PanelLoadOptions) => {
      try {
        const result = (await fileAssistantIpc.listLocal(
          targetPath,
          fileAssistantListOptions,
        )) as {
          currentPath: string;
          entries: LocalEntry[];
        };
        localPathRef.current = result.currentPath;
        setLocalPathInput(result.currentPath);
        setLocalEntries((currentEntries) =>
          areFileEntriesEqual(currentEntries, result.entries)
            ? currentEntries
            : result.entries,
        );
        setSelectedLocalEntries((currentEntries) =>
          reconcileFileEntrySelection(currentEntries, result.entries),
        );
        setConnectionState((current) => {
          const nextState = {
            connected: current?.connected || false,
            localPath: result.currentPath,
            remotePath: current?.remotePath || activeSite?.remotePath || "/",
          };
          return current &&
            current.connected === nextState.connected &&
            current.localPath === nextState.localPath &&
            current.remotePath === nextState.remotePath
            ? current
            : nextState;
        });
        return result.currentPath;
      } catch (error) {
        if (options?.suppressError) {
          return localPathRef.current;
        }
        throw error;
      }
    },
    [activeSite?.remotePath, fileAssistantListOptions],
  );

  const loadRemote = useCallback(
    async (targetPath?: string, options?: PanelLoadOptions) => {
      if (!activeSite) return null;
      try {
        const result = (await fileAssistantIpc.listRemote(
          activeSite.id,
          targetPath,
          fileAssistantListOptions,
        )) as {
          currentPath: string;
          entries: RemoteEntry[];
        };
        remotePathRef.current = result.currentPath;
        setRemotePathInput(result.currentPath);
        setRemoteEntries((currentEntries) =>
          areFileEntriesEqual(currentEntries, result.entries)
            ? currentEntries
            : result.entries,
        );
        setSelectedRemoteEntries((currentEntries) =>
          reconcileFileEntrySelection(currentEntries, result.entries),
        );
        setConnectionState((current) => {
          const nextState = {
            connected: current?.connected || false,
            localPath: current?.localPath || activeSite.localPath || "",
            remotePath: result.currentPath,
          };
          return current &&
            current.connected === nextState.connected &&
            current.localPath === nextState.localPath &&
            current.remotePath === nextState.remotePath
            ? current
            : nextState;
        });
        return result.currentPath;
      } catch (error) {
        if (options?.suppressError) {
          return null;
        }
        throw error;
      }
    },
    [activeSite, fileAssistantListOptions],
  );

  const handleRunSyncTask = useCallback(async () => {
    const task = selectedSyncTask || (await saveSyncDraft({ silent: true }));
    if (!task) return;
    setSyncOperation("run");
    try {
      const previewScan = await fileAssistantIpc.scanSyncTask(task.id);
      const executableChanges = previewScan.changes.filter(
        isExecutableSyncChange,
      );
      setSyncScanResult(previewScan);
      setSyncChangeExecutionState(
        Object.fromEntries(
          executableChanges.map((change) => [
            change.id,
            {
              status: isTransferBackedSyncChange(change)
                ? "pending"
                : "applying",
            },
          ]),
        ),
      );

      const result = await fileAssistantIpc.runSyncTask(task.id, "manual");
      if (result.scan) {
        setSyncScanResult(result.scan);
        setSyncChangeExecutionState((current) => {
          const next = { ...current };
          result.scan?.changes
            .filter(isExecutableSyncChange)
            .forEach((change) => {
              const queueItem = findQueueItemForSyncChange(
                change,
                result.queuedTransfers || [],
              );
              next[change.id] = queueItem
                ? {
                    status: queueItem.status,
                    progress: queueItem.progress,
                    error: queueItem.error,
                  }
                : { status: result.ok ? "completed" : "failed" };
            });
          return next;
        });
      }
      await Promise.allSettled([
        loadQueue(),
        loadLocal(localPathRef.current || undefined, { suppressError: true }),
        loadRemote(remotePathRef.current || activeSite?.remotePath, {
          suppressError: true,
        }),
      ]);
      const refreshedScan = await fileAssistantIpc.scanSyncTask(task.id);
      setSyncScanResult(refreshedScan);
      setSyncChangeExecutionState({});
      await loadSyncWorkspace();
      if (result.ok) {
        message.success(
          result.queuedTransfers?.length
            ? t("tools.fileAssistant.sync.messages.runQueued")
            : t("tools.fileAssistant.sync.messages.runCompleted"),
        );
      } else {
        message.error(
          result.message || t("tools.fileAssistant.sync.messages.runFailed"),
        );
      }
    } catch (error) {
      message.error(
        t("tools.fileAssistant.sync.messages.runFailedWithMessage", {
          message: error instanceof Error ? error.message : "Unknown error",
        }),
      );
    } finally {
      setSyncOperation(null);
    }
  }, [
    activeSite?.remotePath,
    loadLocal,
    loadQueue,
    loadRemote,
    loadSyncWorkspace,
    saveSyncDraft,
    selectedSyncTask,
    t,
  ]);

  useEffect(() => {
    void loadLocal(localPathRef.current || undefined, { suppressError: true });
    if (activeSite && connectionState?.connected) {
      void loadRemote(remotePathRef.current || undefined, {
        suppressError: true,
      });
    }
  }, [
    activeSite,
    connectionState?.connected,
    fileAssistantListOptions.showHiddenFiles,
    loadLocal,
    loadRemote,
  ]);

  const resetNavigationStacks = useCallback(() => {
    setLocalBackStack([]);
    setLocalForwardStack([]);
    setRemoteBackStack([]);
    setRemoteForwardStack([]);
  }, []);

  const refreshPanels = useCallback(async () => {
    setIsLoadingPanels(true);
    try {
      if (!activeSite) {
        setLanAssistantSyncBrowseEnabled(false);
        await loadLocal(localPathRef.current || undefined);
        setRemoteEntries([]);
        selectionAnchorPathsRef.current.remote = null;
        setConnectionState((current) => ({
          connected: false,
          localPath: current?.localPath || localPathRef.current,
          remotePath: "/",
        }));
        await loadQueue();
        return;
      }

      const sessionSnapshot = (await fileAssistantIpc.getSessionSnapshot(
        activeSite.id,
      )) as FileAssistantSessionSnapshot | null;
      setLanAssistantSyncBrowseEnabled(
        Boolean(sessionSnapshot?.syncBrowseEnabled),
      );

      const storedConnection = (await fileAssistantIpc.getConnectionState(
        activeSite.id,
      )) as {
        connected: boolean;
        localPath: string;
        remotePath: string;
      } | null;

      const nextLocalPath =
        storedConnection?.localPath ||
        activeSite.localPath ||
        localPathRef.current ||
        undefined;

      await loadLocal(nextLocalPath);

      if (storedConnection?.connected) {
        setConnectionState(storedConnection);
        await loadRemote(storedConnection.remotePath);
      } else {
        const restoreResult = (await fileAssistantIpc.restoreLastSession(
          activeSite,
        )) as FileAssistantSessionRestoreResult;

        if (restoreResult.ok && restoreResult.restored) {
          localPathRef.current = restoreResult.state.localPath;
          remotePathRef.current = restoreResult.state.remotePath;
          setLocalPathInput(restoreResult.state.localPath);
          setRemotePathInput(restoreResult.state.remotePath);
          setConnectionState(restoreResult.state);
          setLocalEntries(restoreResult.localEntries);
          setRemoteEntries(restoreResult.remoteEntries);
          setLanAssistantSyncBrowseEnabled(
            restoreResult.session.syncBrowseEnabled,
          );
        } else {
          setConnectionState({
            connected: false,
            localPath: nextLocalPath || localPathRef.current,
            remotePath: activeSite.remotePath || "/",
          });
          setRemoteEntries([]);
        }
      }

      await loadQueue();
    } catch (error) {
      console.error("Failed to refresh file assistant panels:", error);
    } finally {
      setIsLoadingPanels(false);
    }
  }, [
    activeSite,
    loadLocal,
    loadQueue,
    loadRemote,
    setLanAssistantSyncBrowseEnabled,
  ]);

  useEffect(() => {
    resetNavigationStacks();
    selectionAnchorPathsRef.current = { local: null, remote: null };
    setSelectedLocalEntries([]);
    setSelectedRemoteEntries([]);
    void refreshPanels();
  }, [activeSiteId, refreshPanels, resetNavigationStacks]);

  useEffect(() => {
    if (!activeSite) {
      void loadLocal(localPathRef.current || undefined);
    }
  }, [activeSite, loadLocal]);

  const refreshLocalPanelSilently = useCallback(async () => {
    if (isLocalAutoRefreshRunningRef.current) {
      return;
    }

    isLocalAutoRefreshRunningRef.current = true;
    try {
      await loadLocal(localPathRef.current || undefined, {
        suppressError: true,
      });
    } finally {
      isLocalAutoRefreshRunningRef.current = false;
    }
  }, [loadLocal]);

  const refreshRemotePanelSilently = useCallback(async () => {
    if (
      isRemoteAutoRefreshRunningRef.current ||
      activeTool !== "lan-assistant" ||
      !activeSite ||
      !connectionState?.connected
    ) {
      return;
    }

    isRemoteAutoRefreshRunningRef.current = true;
    try {
      await loadRemote(remotePathRef.current || activeSite.remotePath, {
        suppressError: true,
      });
    } finally {
      isRemoteAutoRefreshRunningRef.current = false;
    }
  }, [activeSite, activeTool, connectionState?.connected, loadRemote]);

  useEffect(() => {
    if (
      activeTool !== "file-assistant" &&
      activeTool !== "lan-assistant" &&
      activeTool !== "sync-assistant"
    ) {
      return undefined;
    }

    const intervalId = window.setInterval(() => {
      void refreshLocalPanelSilently();
    }, LOCAL_PANEL_AUTO_REFRESH_INTERVAL_MS);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [activeTool, refreshLocalPanelSilently]);

  useEffect(() => {
    if (
      activeTool !== "lan-assistant" ||
      !activeSite ||
      !connectionState?.connected
    ) {
      return undefined;
    }

    const intervalId = window.setInterval(() => {
      void refreshRemotePanelSilently();
    }, REMOTE_PANEL_AUTO_REFRESH_INTERVAL_MS);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [
    activeSite,
    activeTool,
    connectionState?.connected,
    refreshRemotePanelSilently,
  ]);

  useEffect(() => {
    const refreshVisiblePanels = () => {
      if (
        typeof document !== "undefined" &&
        document.visibilityState !== "visible"
      ) {
        return;
      }

      void refreshLocalPanelSilently();
      void refreshRemotePanelSilently();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        refreshVisiblePanels();
      }
    };

    window.addEventListener("focus", refreshVisiblePanels);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("focus", refreshVisiblePanels);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [refreshLocalPanelSilently, refreshRemotePanelSilently]);

  useEffect(() => {
    const pendingPath = pendingFavoriteRevealRef.current;
    if (!pendingPath) {
      return;
    }

    const matchedEntry = localEntries.find(
      (entry) => entry.path === pendingPath,
    );
    if (!matchedEntry) {
      return;
    }

    selectionAnchorPathsRef.current.local = matchedEntry.path;
    setSelectedLocalEntries([matchedEntry]);
    setActivePane("local");
    pendingFavoriteRevealRef.current = null;
  }, [localEntries]);

  useEffect(() => {
    const pendingPath = pendingRemoteRevealRef.current;
    if (!pendingPath) {
      return;
    }

    const matchedEntry = remoteEntries.find(
      (entry) => entry.path === pendingPath,
    );
    if (!matchedEntry) {
      return;
    }

    selectionAnchorPathsRef.current.remote = matchedEntry.path;
    setSelectedRemoteEntries([matchedEntry]);
    setActivePane("remote");
    pendingRemoteRevealRef.current = null;
  }, [remoteEntries]);

  useEffect(() => {
    void loadQueue();
    queuePollerRef.current = window.setInterval(() => {
      void loadQueue();
    }, 1200);

    return () => {
      if (queuePollerRef.current !== null) {
        window.clearInterval(queuePollerRef.current);
      }
    };
  }, [loadQueue]);

  useEffect(() => {
    const previousState = previousQueueStateRef.current;
    const itemById = new Map(queueItems.map((item) => [item.id, item]));
    const nextState = Object.fromEntries(
      queueItems.map((item) => [
        item.id,
        {
          status: item.status,
          progress: item.progress,
        },
      ]),
    );

    const completedRootItems = queueItems.filter((item) => {
      const previous = previousState[item.id];
      const hasChildren = queueItems.some(
        (child) => child.parentId === item.id,
      );
      const shouldWatchRoot =
        !item.parentId && (item.itemType === "file" || hasChildren);
      if (!shouldWatchRoot || item.status !== "completed") {
        return false;
      }
      if (hasChildren) {
        return (
          previous?.status !== "completed" ||
          previous?.progress !== item.progress
        );
      }
      return previous?.status !== "completed";
    });

    previousQueueStateRef.current = nextState;

    completedRootItems
      .filter((item) => {
        const previous = previousState[item.id];
        return previous?.status && previous.status !== "completed";
      })
      .forEach((item) => {
        const quotaKey: DailyQuotaBucketKey =
          item.direction === "upload" ? "lan_upload" : "lan_download";
        const amount = countCompletedTransferFilesForRoot(
          item,
          queueItems,
          itemById,
        );
        void reportCompletedLanQuotaUsage(
          quotaKey,
          amount,
          makeCompletedLanQuotaEventId(quotaKey, item.id),
        );
      });

    if (!completedRootItems.length || isTransferRefreshRunningRef.current) {
      return;
    }

    const activeSiteIdForRefresh = activeSite?.id;
    const shouldRefreshLocal = completedRootItems.some(
      (item) =>
        item.direction === "download" &&
        (!activeSiteIdForRefresh || item.siteId === activeSiteIdForRefresh),
    );
    const shouldRefreshRemote = completedRootItems.some(
      (item) =>
        item.direction === "upload" &&
        activeSiteIdForRefresh &&
        item.siteId === activeSiteIdForRefresh,
    );

    if (!shouldRefreshLocal && !shouldRefreshRemote) {
      return;
    }

    isTransferRefreshRunningRef.current = true;
    void (async () => {
      try {
        await Promise.allSettled([
          shouldRefreshLocal
            ? loadLocal(localPathRef.current || undefined)
            : Promise.resolve(null),
          shouldRefreshRemote && activeSite && connectionState?.connected
            ? loadRemote(remotePathRef.current || activeSite.remotePath)
            : Promise.resolve(null),
        ]);
      } finally {
        isTransferRefreshRunningRef.current = false;
      }
    })();
  }, [
    activeSite,
    connectionState?.connected,
    loadLocal,
    loadRemote,
    queueItems,
    reportCompletedLanQuotaUsage,
  ]);

  const handleTrustRequest = useCallback(
    async (
      trustRequest: NonNullable<
        Extract<FileAssistantConnectionResult, { ok: false }>["trustRequest"]
      >,
      retry: () => Promise<void>,
    ) => {
      Modal.confirm({
        title: t("tools.fileAssistant.trust.title"),
        content: (
          <div className="space-y-2">
            <p className="m-0 text-[13px] text-[var(--text-secondary)]">
              {t("tools.fileAssistant.trust.description", {
                host: `${trustRequest.host}:${trustRequest.port}`,
              })}
            </p>
            <code className="block rounded-xl bg-[var(--surface-2)] px-3 py-2 text-[12px] text-[var(--text-primary)]">
              {trustRequest.fingerprint}
            </code>
          </div>
        ),
        onOk: async () => {
          await fileAssistantIpc.trustHost({
            protocol: trustRequest.protocol,
            host: trustRequest.host,
            port: trustRequest.port,
            fingerprint: trustRequest.fingerprint,
          });
          await retry();
        },
      });
    },
    [t],
  );

  const connectToSite = useCallback(
    async (site: FileAssistantSite) => {
      if (!canConnectFileAssistantSite(site)) {
        message.warning(t("tools.fileAssistant.messages.selectSiteFirst"));
        handleOpenSiteManager(site.id);
        return;
      }

      setActiveSiteId(site.id);
      setIsConnecting(true);
      try {
        const result = (await fileAssistantIpc.connect(
          site,
        )) as FileAssistantConnectionResult;
        if (!result.ok) {
          markSiteError(site.id, result.error);
          if (result.trustRequest) {
            await handleTrustRequest(result.trustRequest, () =>
              connectToSite(site),
            );
            return;
          }
          const smbErrorKey =
            site.connectionType === "smb"
              ? getSmbFriendlyErrorKey(result.error)
              : "";
          message.error(
            smbErrorKey
              ? t(smbErrorKey, { message: result.error })
              : t("tools.fileAssistant.messages.connectFailed", {
                  message: result.error,
                }),
          );
          return;
        }

        markSiteConnected(site.id);
        updateSite(site.id, {
          localPath: result.state.localPath,
          remotePath: result.state.remotePath,
        });
        localPathRef.current = result.state.localPath;
        remotePathRef.current = result.state.remotePath;
        setLocalPathInput(result.state.localPath);
        setRemotePathInput(result.state.remotePath);
        setConnectionState({
          connected: true,
          localPath: result.state.localPath,
          remotePath: result.state.remotePath,
        });
        const sessionSnapshot = (await fileAssistantIpc.getSessionSnapshot(
          site.id,
        )) as FileAssistantSessionSnapshot | null;
        setLanAssistantSyncBrowseEnabled(
          Boolean(sessionSnapshot?.syncBrowseEnabled),
        );
        setLocalEntries(result.localEntries);
        setRemoteEntries(result.remoteEntries);
        setLocalBackStack([]);
        setLocalForwardStack([]);
        setRemoteBackStack([]);
        setRemoteForwardStack([]);
        message.success(t("tools.fileAssistant.messages.connected"));
      } catch (error) {
        console.error("Failed to connect file assistant site:", error);
        const messageText =
          error instanceof Error ? error.message : "Unknown error";
        const smbErrorKey =
          site.connectionType === "smb"
            ? getSmbFriendlyErrorKey(messageText)
            : "";
        message.error(
          smbErrorKey
            ? t(smbErrorKey, { message: messageText })
            : t("tools.fileAssistant.messages.connectFailed", {
                message: messageText,
              }),
        );
      } finally {
        setIsConnecting(false);
      }
    },
    [
      handleOpenSiteManager,
      handleTrustRequest,
      markSiteConnected,
      markSiteError,
      setActiveSiteId,
      setLanAssistantSyncBrowseEnabled,
      t,
      updateSite,
    ],
  );

  const handleConnect = useCallback(async () => {
    if (!activeSite) {
      message.warning(t("tools.fileAssistant.messages.selectSiteFirst"));
      return;
    }
    await connectToSite(activeSite);
  }, [activeSite, connectToSite, t]);

  const handleQuickConnectSite = useCallback(
    async (site: FileAssistantSite) => {
      if (!canConnectFileAssistantSite(site)) {
        handleOpenSiteManager(site.id);
        return;
      }
      await connectToSite(site);
    },
    [connectToSite, handleOpenSiteManager],
  );

  const handleRemoteQuickConnectEntry = useCallback(() => {
    if (canConnectFileAssistantSite(activeSite)) {
      void handleConnect();
      return;
    }
    if (activeSite) {
      handleOpenSiteManager(activeSite.id);
      return;
    }
    handleCreateSite();
  }, [activeSite, handleConnect, handleCreateSite, handleOpenSiteManager]);

  const handleDisconnect = async () => {
    if (!activeSite) return;
    await fileAssistantIpc.clearSessionRestore(activeSite.id);
    await fileAssistantIpc.disconnect(activeSite.id);
    setConnectionState((current) =>
      current
        ? {
            ...current,
            connected: false,
          }
        : null,
    );
    setLanAssistantSyncBrowseEnabled(false);
    setRemoteEntries([]);
    selectionAnchorPathsRef.current.remote = null;
    setSelectedRemoteEntries([]);
    message.success(t("tools.fileAssistant.messages.disconnected"));
  };

  const getSyncRoots = useCallback(() => {
    if (!activeSite) {
      return null;
    }

    return {
      localRoot:
        activeSite.localPath ||
        connectionState?.localPath ||
        localPathRef.current,
      remoteRoot:
        activeSite.remotePath ||
        connectionState?.remotePath ||
        remotePathRef.current ||
        "/",
    };
  }, [activeSite, connectionState?.localPath, connectionState?.remotePath]);

  const resolveSyncedCounterpartPath = useCallback(
    (source: "local" | "remote", targetPath: string) => {
      const roots = getSyncRoots();
      if (!roots) {
        return null;
      }

      if (source === "local") {
        const relativeSegments = getPathRelativeSegments(
          roots.localRoot,
          targetPath,
          "local",
        );
        if (!relativeSegments) {
          return null;
        }
        return {
          target: "remote" as const,
          path: joinPathSegments(roots.remoteRoot, relativeSegments, "remote"),
        };
      }

      const relativeSegments = getPathRelativeSegments(
        roots.remoteRoot,
        targetPath,
        "remote",
      );
      if (!relativeSegments) {
        return null;
      }
      return {
        target: "local" as const,
        path: joinPathSegments(roots.localRoot, relativeSegments, "local"),
      };
    },
    [getSyncRoots],
  );

  const loadSynchronizedPair = useCallback(
    async (source: "local" | "remote", sourcePath: string) => {
      const counterpart = resolveSyncedCounterpartPath(source, sourcePath);
      if (!counterpart) {
        return;
      }

      if (source === "local") {
        await loadLocal(sourcePath);
        await loadRemote(counterpart.path);
        return;
      }

      const nextRemotePath = await loadRemote(sourcePath);
      if (nextRemotePath) {
        await loadLocal(counterpart.path);
      }
    },
    [loadLocal, loadRemote, resolveSyncedCounterpartPath],
  );

  const findNearestSyncedParentPath = useCallback(
    async (source: "local" | "remote", sourcePath: string) => {
      if (!activeSite) {
        return null;
      }

      const roots = getSyncRoots();
      if (!roots) {
        return null;
      }

      const sourceRoot =
        source === "local" ? roots.localRoot : roots.remoteRoot;
      const relativeSegments = getPathRelativeSegments(
        sourceRoot,
        sourcePath,
        source,
      );

      if (!relativeSegments) {
        return null;
      }

      for (let depth = relativeSegments.length - 1; depth >= 0; depth -= 1) {
        const candidateSourcePath = joinPathSegments(
          sourceRoot,
          relativeSegments.slice(0, depth),
          source,
        );
        const counterpart = resolveSyncedCounterpartPath(
          source,
          candidateSourcePath,
        );
        if (!counterpart) {
          continue;
        }

        const targetInfo = (await fileAssistantIpc.checkPathExists(
          activeSite.id,
          counterpart.target,
          counterpart.path,
        )) as FileAssistantPathExistsResult;
        if (targetInfo.exists) {
          return candidateSourcePath;
        }
      }

      return sourceRoot;
    },
    [activeSite, getSyncRoots, resolveSyncedCounterpartPath],
  );

  const syncCounterpartDirectory = useCallback(
    async (source: "local" | "remote", targetPath: string) => {
      if (
        activeTool !== "lan-assistant" ||
        !isSyncBrowseEnabled ||
        syncBrowseGuardRef.current ||
        !activeSite ||
        !connectionState?.connected
      ) {
        return;
      }

      const counterpart = resolveSyncedCounterpartPath(source, targetPath);
      if (!counterpart) {
        Modal.confirm({
          title: t("tools.fileAssistant.syncBrowse.pathMismatchTitle"),
          content: t("tools.fileAssistant.syncBrowse.pathMismatchDescription"),
          okText: t("tools.fileAssistant.syncBrowse.closeSync"),
          cancelText: t("common.actions.cancel"),
          onOk: () => setLanAssistantSyncBrowseEnabled(false),
        });
        return;
      }

      syncBrowseGuardRef.current = true;
      try {
        const targetInfo = (await fileAssistantIpc.checkPathExists(
          activeSite.id,
          counterpart.target,
          counterpart.path,
        )) as FileAssistantPathExistsResult;

        if (!targetInfo.exists) {
          const resolution = await requestSyncBrowseResolution({
            source,
            sourcePath: targetPath,
            counterpart,
          });

          if (resolution === "create") {
            await fileAssistantIpc.mkdir(
              activeSite.id,
              counterpart.target,
              counterpart.path,
            );
            await loadSynchronizedPair(source, targetPath);
            return;
          }

          if (resolution === "parent") {
            const fallbackPath = await findNearestSyncedParentPath(
              source,
              targetPath,
            );
            if (fallbackPath) {
              await loadSynchronizedPair(source, fallbackPath);
            }
            return;
          }

          setLanAssistantSyncBrowseEnabled(false);
          return;
        }

        if (counterpart.target === "remote") {
          await loadRemote(counterpart.path);
        } else {
          await loadLocal(counterpart.path);
        }
      } catch (error) {
        console.error("Failed to sync browse counterpart:", error);
        message.error(
          t("tools.fileAssistant.messages.navigateFailed", {
            message: error instanceof Error ? error.message : "Unknown error",
          }),
        );
      } finally {
        syncBrowseGuardRef.current = false;
      }
    },
    [
      activeSite,
      connectionState?.connected,
      findNearestSyncedParentPath,
      isSyncBrowseEnabled,
      loadLocal,
      loadRemote,
      loadSynchronizedPair,
      requestSyncBrowseResolution,
      resolveSyncedCounterpartPath,
      setLanAssistantSyncBrowseEnabled,
      t,
      activeTool,
    ],
  );

  const handleChooseLocalDirectory = useCallback(async () => {
    const selectedPath = await fileAssistantIpc.selectLocalDirectory();
    if (!selectedPath) return;
    if (activeSite) {
      updateSite(activeSite.id, { localPath: selectedPath });
    }
    resetNavigationStacks();
    await loadLocal(selectedPath);
  }, [activeSite, loadLocal, resetNavigationStacks, updateSite]);

  const handleChooseLocalDirectoryFromMenu = useCallback(async () => {
    setOpenPathMenuTarget(null);
    await handleChooseLocalDirectory();
  }, [handleChooseLocalDirectory]);

  const handleUseCurrentRemoteDirectory = () => {
    if (!activeSite) {
      message.warning(t("tools.fileAssistant.messages.selectSiteFirst"));
      return;
    }

    const nextPath = remotePathRef.current || connectionState?.remotePath || "";
    if (!connectionState?.connected || !nextPath) {
      message.warning(t("tools.fileAssistant.statusHint.notConnected"));
      return;
    }

    updateSite(activeSite.id, { remotePath: nextPath });
    setRemotePathInput(nextPath);
    message.success(t("tools.fileAssistant.messages.saved"));
  };

  const handleBrowseRemotePathFromSiteManager = async () => {
    if (!activeSite) {
      message.warning(t("tools.fileAssistant.messages.selectSiteFirst"));
      return;
    }

    if (!connectionState?.connected) {
      await handleConnect();
    }

    const nextPath =
      remotePathRef.current ||
      connectionState?.remotePath ||
      activeSite.remotePath;
    if (nextPath) {
      updateSite(activeSite.id, { remotePath: nextPath });
      setRemotePathInput(nextPath);
    }
    setIsSiteManagerOpen(false);
    setActiveTool("lan-assistant");
    setActivePane("remote");
    focusToolsPage();
  };

  useEffect(() => {
    const handleWindowClick = () => {
      setContextMenu(null);
      setPathInputContextMenu(null);
      setOpenPathMenuTarget(null);
      setIsSiteSwitcherOpen(false);
    };
    const handleWindowKeydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setContextMenu(null);
        setPathInputContextMenu(null);
        setOpenPathMenuTarget(null);
        if (
          !isEditableKeyboardTarget(event.target) &&
          previewSessionRef.current
        ) {
          event.preventDefault();
          requestClosePreviewSession();
        }
      }
    };

    window.addEventListener("click", handleWindowClick);
    window.addEventListener("keydown", handleWindowKeydown);

    return () => {
      window.removeEventListener("click", handleWindowClick);
      window.removeEventListener("keydown", handleWindowKeydown);
    };
  }, [requestClosePreviewSession]);

  const navigateLocalDirectory = useCallback(
    async (targetPath: string) => {
      const currentPath = localPathRef.current;
      if (
        currentPath &&
        normalizeLocalNavigationPath(currentPath) !==
          normalizeLocalNavigationPath(targetPath)
      ) {
        setLocalBackStack((previous) => [...previous, currentPath]);
        setLocalForwardStack([]);
      }
      const nextPath = await loadLocal(targetPath);
      await syncCounterpartDirectory("local", nextPath);
    },
    [loadLocal, syncCounterpartDirectory],
  );

  const navigateRemoteDirectory = useCallback(
    async (targetPath: string) => {
      if (!activeSite || !connectionState?.connected) return;
      const currentPath = remotePathRef.current;
      if (
        currentPath &&
        normalizeRemoteNavigationPath(currentPath) !==
          normalizeRemoteNavigationPath(targetPath)
      ) {
        setRemoteBackStack((previous) => [...previous, currentPath]);
        setRemoteForwardStack([]);
      }
      const nextPath = await loadRemote(targetPath);
      if (nextPath) {
        await syncCounterpartDirectory("remote", nextPath);
      }
    },
    [
      activeSite,
      connectionState?.connected,
      loadRemote,
      syncCounterpartDirectory,
    ],
  );

  const handleLocalBack = async () => {
    const targetPath = localBackStack[localBackStack.length - 1];
    const currentPath = localPathRef.current;
    if (!targetPath) return;
    setLocalBackStack((previous) => previous.slice(0, -1));
    if (currentPath) {
      setLocalForwardStack((previous) => [currentPath, ...previous]);
    }
    const nextPath = await loadLocal(targetPath);
    await syncCounterpartDirectory("local", nextPath);
  };

  const handleLocalForward = async () => {
    const [targetPath, ...rest] = localForwardStack;
    const currentPath = localPathRef.current;
    if (!targetPath) return;
    setLocalForwardStack(rest);
    if (currentPath) {
      setLocalBackStack((previous) => [...previous, currentPath]);
    }
    const nextPath = await loadLocal(targetPath);
    await syncCounterpartDirectory("local", nextPath);
  };

  const handleRemoteBack = async () => {
    const targetPath = remoteBackStack[remoteBackStack.length - 1];
    const currentPath = remotePathRef.current;
    if (!targetPath) return;
    setRemoteBackStack((previous) => previous.slice(0, -1));
    if (currentPath) {
      setRemoteForwardStack((previous) => [currentPath, ...previous]);
    }
    const nextPath = await loadRemote(targetPath);
    if (nextPath) {
      await syncCounterpartDirectory("remote", nextPath);
    }
  };

  const handleRemoteForward = async () => {
    const [targetPath, ...rest] = remoteForwardStack;
    const currentPath = remotePathRef.current;
    if (!targetPath) return;
    setRemoteForwardStack(rest);
    if (currentPath) {
      setRemoteBackStack((previous) => [...previous, currentPath]);
    }
    const nextPath = await loadRemote(targetPath);
    if (nextPath) {
      await syncCounterpartDirectory("remote", nextPath);
    }
  };

  const handleLocalUp = async () => {
    const currentPath = localPathRef.current;
    if (!currentPath) return;
    const nextPath = getParentPath(currentPath, "local");
    if (!nextPath || nextPath === currentPath) return;
    await navigateLocalDirectory(nextPath);
  };

  const handleRemoteUp = async () => {
    const currentPath = remotePathRef.current;
    if (!currentPath) return;
    const nextPath = getParentPath(currentPath, "remote");
    if (!nextPath || nextPath === currentPath) return;
    await navigateRemoteDirectory(nextPath);
  };

  const handleSelectEntries = <T extends LocalEntry | RemoteEntry>(
    target: FilePanelKey,
    visibleEntries: T[],
    currentSelection: T[],
    setter: (entries: T[]) => void,
    entry: T,
    event?: FilePanelSelectionEvent,
  ) => {
    const isToggleSelect = Boolean(event?.ctrlKey || event?.metaKey);
    const isRangeSelect = Boolean(event?.shiftKey);

    if (isRangeSelect) {
      let anchorPath = selectionAnchorPathsRef.current[target];
      if (
        !anchorPath ||
        !visibleEntries.some((item) => item.path === anchorPath)
      ) {
        anchorPath =
          currentSelection[currentSelection.length - 1]?.path || entry.path;
      }

      const anchorIndex = visibleEntries.findIndex(
        (item) => item.path === anchorPath,
      );
      const entryIndex = visibleEntries.findIndex(
        (item) => item.path === entry.path,
      );

      if (anchorIndex === -1 || entryIndex === -1) {
        selectionAnchorPathsRef.current[target] = entry.path;
        setter([entry]);
        return;
      }

      const start = Math.min(anchorIndex, entryIndex);
      const end = Math.max(anchorIndex, entryIndex);
      const rangeEntries = visibleEntries.slice(start, end + 1);
      if (isToggleSelect) {
        const selectedByPath = new Map(
          currentSelection.map((item) => [item.path, item]),
        );
        for (const rangeEntry of rangeEntries) {
          selectedByPath.set(rangeEntry.path, rangeEntry);
        }
        const visiblePaths = new Set(visibleEntries.map((item) => item.path));
        setter(
          Array.from(selectedByPath.values()).filter((item) =>
            visiblePaths.has(item.path),
          ),
        );
      } else {
        setter(rangeEntries);
      }
      return;
    }

    selectionAnchorPathsRef.current[target] = entry.path;
    if (!isToggleSelect) {
      setter([entry]);
      return;
    }
    const exists = currentSelection.some((item) => item.path === entry.path);
    setter(
      exists
        ? currentSelection.filter((item) => item.path !== entry.path)
        : [...currentSelection, entry],
    );
  };

  const preserveContextSelection = useCallback(
    <T extends LocalEntry | RemoteEntry>(
      target: FilePanelKey,
      currentSelection: T[],
      setter: (entries: T[]) => void,
      entry: T,
    ) => {
      const exists = currentSelection.some((item) => item.path === entry.path);
      if (!exists) {
        selectionAnchorPathsRef.current[target] = entry.path;
        setter([entry]);
      }
    },
    [],
  );

  const updateDragSelection = useCallback(
    (target: "local" | "remote", rect: DOMRect) => {
      const entries =
        target === "local" ? filteredLocalEntries : filteredRemoteEntries;
      const rowRefs =
        target === "local"
          ? localEntryRowRefsRef.current
          : remoteEntryRowRefsRef.current;
      const selected = entries.filter((entry) => {
        const row = rowRefs[entry.path];
        if (!row) return false;
        const rowRect = row.getBoundingClientRect();
        return !(
          rowRect.right < rect.left ||
          rowRect.left > rect.right ||
          rowRect.bottom < rect.top ||
          rowRect.top > rect.bottom
        );
      });

      if (target === "local") {
        setSelectedLocalEntries(selected as LocalEntry[]);
      } else {
        setSelectedRemoteEntries(selected as RemoteEntry[]);
      }
      selectionAnchorPathsRef.current[target] = selected[0]?.path || null;
    },
    [filteredLocalEntries, filteredRemoteEntries],
  );

  const beginDragSelection = useCallback(
    (target: "local" | "remote", event: MouseEvent<HTMLDivElement>) => {
      if (event.button !== 0) return;
      const element = event.target as HTMLElement | null;
      if (
        element?.closest(
          'button,input,textarea,select,a,[data-file-entry-row="true"],.tools-proto-context-menu',
        )
      ) {
        return;
      }

      event.preventDefault();
      const startX = event.clientX;
      const startY = event.clientY;
      isDragSelectingRef.current = false;
      setActivePane(target);
      setDragSelection({
        target,
        startX,
        startY,
        currentX: startX,
        currentY: startY,
      });

      const handleMouseMove = (moveEvent: globalThis.MouseEvent) => {
        if (
          Math.abs(moveEvent.clientX - startX) > 4 ||
          Math.abs(moveEvent.clientY - startY) > 4
        ) {
          isDragSelectingRef.current = true;
        }
        const left = Math.min(startX, moveEvent.clientX);
        const top = Math.min(startY, moveEvent.clientY);
        const right = Math.max(startX, moveEvent.clientX);
        const bottom = Math.max(startY, moveEvent.clientY);
        setDragSelection({
          target,
          startX,
          startY,
          currentX: moveEvent.clientX,
          currentY: moveEvent.clientY,
        });
        updateDragSelection(
          target,
          new DOMRect(left, top, right - left, bottom - top),
        );
      };

      const handleMouseUp = () => {
        setDragSelection(null);
        window.setTimeout(() => {
          isDragSelectingRef.current = false;
        }, 0);
        window.removeEventListener("mousemove", handleMouseMove);
        window.removeEventListener("mouseup", handleMouseUp);
      };

      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
    },
    [updateDragSelection],
  );

  const startInlineRename = useCallback(
    (target: InlineRenameTarget, initialValue: string) => {
      setContextMenu(null);
      setInlineRenameTarget(target);
      setInlineRenameValue(initialValue);
    },
    [],
  );

  const cancelInlineRename = useCallback(() => {
    inlineRenameSubmittingRef.current = false;
    setInlineRenameTarget(null);
    setInlineRenameValue("");
  }, []);

  const submitInlineRename = useCallback(async () => {
    const target = inlineRenameTarget;
    if (!target || inlineRenameSubmittingRef.current) {
      return;
    }

    const nextName = inlineRenameValue.trim();
    if (!nextName) {
      message.warning(t("tools.fileAssistant.messages.enterNewName"));
      inlineRenameInputRef.current?.focus();
      return;
    }

    if (nextName === target.originalName) {
      cancelInlineRename();
      return;
    }

    inlineRenameSubmittingRef.current = true;
    try {
      if (target.scope === "favorite") {
        updateFileAssistantFavorite(target.favoriteId, {
          alias: nextName,
        });
        cancelInlineRename();
        return;
      }

      const renameTarget =
        target.scope === "file-panel"
          ? target.pane
          : previewSessionRef.current?.sourceType === "remote"
            ? "remote"
            : "local";
      if (renameTarget === "remote" && !activeSite) {
        cancelInlineRename();
        return;
      }

      const parentPath = getParentPath(target.path, renameTarget);
      const nextPath =
        renameTarget === "local"
          ? joinLocalPath(parentPath, nextName)
          : joinRemotePath(parentPath, nextName);

      await fileAssistantIpc.rename(
        activeSite?.id || "",
        renameTarget,
        target.path,
        nextPath,
      );

      if (renameTarget === "local") {
        await loadLocal(localPathRef.current || undefined);
      } else {
        await loadRemote(remotePathRef.current || undefined);
      }

      if (target.scope === "preview-directory") {
        setSelectedPreviewDirectoryPath(nextPath);
        setPreviewSession((current) => (current ? { ...current } : current));
      }

      cancelInlineRename();
    } catch (error) {
      inlineRenameSubmittingRef.current = false;
      message.error(
        error instanceof Error
          ? error.message
          : t("tools.fileAssistant.messages.renameFailed"),
      );
      inlineRenameInputRef.current?.focus();
    }
  }, [
    activeSite,
    cancelInlineRename,
    inlineRenameTarget,
    inlineRenameValue,
    loadLocal,
    loadRemote,
    t,
    updateFileAssistantFavorite,
  ]);

  const handleRename = useCallback(
    (target: "local" | "remote") => {
      if (!activeSite && target === "remote") return;
      const selected =
        target === "local" ? selectedLocalEntries[0] : selectedRemoteEntries[0];
      if (!selected) {
        message.warning(t("tools.fileAssistant.messages.selectEntryFirst"));
        return;
      }

      startInlineRename(
        {
          scope: "file-panel",
          pane: target,
          path: selected.path,
          originalName: selected.name,
          kind: selected.kind,
        },
        selected.name,
      );
    },
    [
      activeSite,
      selectedLocalEntries,
      selectedRemoteEntries,
      startInlineRename,
      t,
    ],
  );

  const renderInlineRenameInput = useCallback(
    () => (
      <input
        ref={inlineRenameInputRef}
        className="tools-proto-inline-rename"
        value={inlineRenameValue}
        disabled={inlineRenameSubmittingRef.current}
        onChange={(event) => setInlineRenameValue(event.target.value)}
        onClick={(event) => event.stopPropagation()}
        onMouseDown={(event) => event.stopPropagation()}
        onDoubleClick={(event) => event.stopPropagation()}
        onDragStart={(event) => {
          event.preventDefault();
          event.stopPropagation();
        }}
        onBlur={() => void submitInlineRename()}
        onKeyDown={(event: ReactKeyboardEvent<HTMLInputElement>) => {
          if (event.key === "Enter") {
            event.preventDefault();
            void submitInlineRename();
          }
          if (event.key === "Escape") {
            event.preventDefault();
            cancelInlineRename();
          }
        }}
      />
    ),
    [
      cancelInlineRename,
      inlineRenameValue,
      setInlineRenameValue,
      submitInlineRename,
    ],
  );

  const handleDelete = useCallback(
    (target: "local" | "remote") => {
      if (!activeSite && target === "remote") return;
      const selected =
        target === "local" ? selectedLocalEntries : selectedRemoteEntries;
      if (!selected.length) {
        message.warning(t("tools.fileAssistant.messages.selectEntryFirst"));
        return;
      }
      if (target === "remote") {
        setRemoteDeleteConfirmationText("");
        setRemoteDeletePrompt({
          entries: selected.map((entry) => ({
            path: entry.path,
            kind: entry.kind,
          })),
        });
        return;
      }
      Modal.confirm({
        title: t("tools.fileAssistant.actions.delete"),
        content: t("tools.fileAssistant.messages.confirmDelete", {
          count: selected.length,
        }),
        okText: t("common.actions.delete"),
        okButtonProps: { danger: false },
        cancelText: t("common.actions.cancel"),
        onOk: async () => {
          await fileAssistantIpc.delete(
            activeSite?.id || "",
            target,
            selected.map((entry) => ({
              path: entry.path,
              kind: entry.kind === "directory" ? "directory" : "file",
            })),
          );
          if (target === "local") {
            await loadLocal(localPathRef.current || undefined);
            selectionAnchorPathsRef.current.local = null;
            setSelectedLocalEntries([]);
          } else {
            await loadRemote(remotePathRef.current || undefined);
            selectionAnchorPathsRef.current.remote = null;
            setSelectedRemoteEntries([]);
          }
        },
      });
    },
    [
      activeSite,
      loadLocal,
      loadRemote,
      selectedLocalEntries,
      selectedRemoteEntries,
      t,
    ],
  );

  const closeRemoteDeletePrompt = useCallback(() => {
    if (isRemoteDeleteSubmitting) return;
    setRemoteDeletePrompt(null);
    setRemoteDeleteConfirmationText("");
  }, [isRemoteDeleteSubmitting]);

  const confirmRemoteDelete = useCallback(async () => {
    if (!activeSite || !remoteDeletePrompt || !canConfirmRemoteDelete) {
      return;
    }

    setIsRemoteDeleteSubmitting(true);
    try {
      await fileAssistantIpc.delete(
        activeSite.id,
        "remote",
        remoteDeletePrompt.entries.map((entry) => ({
          path: entry.path,
          kind: entry.kind === "directory" ? "directory" : "file",
        })),
      );
      await loadRemote(remotePathRef.current || undefined);
      selectionAnchorPathsRef.current.remote = null;
      setSelectedRemoteEntries([]);
      setRemoteDeletePrompt(null);
      setRemoteDeleteConfirmationText("");
    } catch (error) {
      message.error(
        error instanceof Error
          ? error.message
          : t("tools.fileAssistant.messages.deleteFailed"),
      );
    } finally {
      setIsRemoteDeleteSubmitting(false);
    }
  }, [activeSite, canConfirmRemoteDelete, loadRemote, remoteDeletePrompt, t]);

  const resolveTransferConflictResolution = useCallback(
    async (conflicts: TransferConflictEntry[]) => {
      if (!conflicts.length) {
        return undefined;
      }

      const actions: Record<string, TransferConflictAction> = {};
      let defaultAction: TransferConflictResolution["defaultAction"];

      for (let index = 0; index < conflicts.length; index += 1) {
        const conflict = conflicts[index];

        if (defaultAction) {
          actions[conflict.targetPath] = defaultAction;
          continue;
        }

        const decision = await requestTransferConflictDecision(
          conflict,
          conflicts.length - index - 1,
        );

        if (decision === "cancel") {
          return null;
        }

        if (decision === "overwriteAll") {
          defaultAction = "overwrite";
          actions[conflict.targetPath] = "overwrite";
          continue;
        }

        if (decision === "skipAll") {
          defaultAction = "skip";
          actions[conflict.targetPath] = "skip";
          continue;
        }

        actions[conflict.targetPath] = decision;
      }

      return {
        defaultAction,
        actions,
      } satisfies TransferConflictResolution;
    },
    [requestTransferConflictDecision],
  );

  const enqueueDownloadEntries = useCallback(
    async (
      entries: Array<Pick<RemoteEntry, "path" | "kind">>,
      options?: {
        silentSuccess?: boolean;
        targetDirectory?: string;
      },
    ) => {
      if (!activeSite) {
        message.warning(t("tools.fileAssistant.messages.selectSiteFirst"));
        return false;
      }
      if (!connectionState?.connected) {
        message.warning(t("tools.fileAssistant.empty.connectFirst"));
        return false;
      }
      if (!entries.length) {
        message.warning(t("tools.fileAssistant.messages.selectEntryFirst"));
        return false;
      }

      const normalizedEntries: Array<{
        path: string;
        kind: "file" | "directory";
      }> = entries.map((entry) => ({
        path: entry.path,
        kind: entry.kind === "directory" ? "directory" : "file",
      }));
      const targetDirectory =
        options?.targetDirectory ||
        localPathRef.current ||
        activeSite.localPath;
      let feedbackId = startTransferFeedback(
        "download",
        normalizedEntries.length,
      );
      try {
        const inspection = await fileAssistantIpc.inspectDownloadConflicts(
          activeSite,
          normalizedEntries,
          targetDirectory,
        );
        updateTransferFeedbackCount(feedbackId, inspection.fileCount);
        let resolution: TransferConflictResolution | undefined;
        if (inspection.conflicts.length > 0) {
          clearTransferFeedback(feedbackId);
          const conflictResolution = await resolveTransferConflictResolution(
            inspection.conflicts,
          );
          if (conflictResolution === null) {
            return false;
          }
          resolution = conflictResolution;
          feedbackId = startTransferFeedback("download", inspection.fileCount);
        }

        await fileAssistantIpc.enqueueDownloadWithResolution(
          activeSite,
          normalizedEntries,
          targetDirectory,
          resolution || undefined,
          buildLanQuotaContext(),
        );
        await loadQueue();
        clearTransferFeedback(feedbackId);
      } catch (error) {
        clearTransferFeedback(feedbackId);
        message.error(
          error instanceof Error
            ? error.message
            : t("tools.fileAssistant.messages.queueFailed"),
        );
        return false;
      }
      void loadLocalLanQuota();
      if (!options?.silentSuccess) {
        message.success(t("tools.fileAssistant.messages.queueCreated"));
      }
      return true;
    },
    [
      activeSite,
      buildLanQuotaContext,
      clearTransferFeedback,
      connectionState?.connected,
      loadLocalLanQuota,
      loadQueue,
      resolveTransferConflictResolution,
      startTransferFeedback,
      t,
      updateTransferFeedbackCount,
    ],
  );

  const enqueueUploadEntries = useCallback(
    async (
      entries: Array<Pick<LocalEntry, "path" | "kind">>,
      options?: {
        silentSuccess?: boolean;
        targetDirectory?: string;
      },
    ) => {
      if (!activeSite) {
        message.warning(t("tools.fileAssistant.messages.selectSiteFirst"));
        return false;
      }
      if (!connectionState?.connected) {
        message.warning(t("tools.fileAssistant.empty.connectFirst"));
        return false;
      }
      if (!entries.length) {
        message.warning(t("tools.fileAssistant.messages.selectEntryFirst"));
        return false;
      }

      const sourcePaths = entries.map((entry) => entry.path);
      const targetDirectory =
        options?.targetDirectory ||
        remotePathRef.current ||
        activeSite.remotePath;
      let feedbackId = startTransferFeedback("upload", sourcePaths.length);
      try {
        const inspection = await fileAssistantIpc.inspectUploadConflicts(
          activeSite,
          sourcePaths,
          targetDirectory,
        );
        updateTransferFeedbackCount(feedbackId, inspection.fileCount);
        let resolution: TransferConflictResolution | undefined;
        if (inspection.conflicts.length > 0) {
          clearTransferFeedback(feedbackId);
          const conflictResolution = await resolveTransferConflictResolution(
            inspection.conflicts,
          );
          if (conflictResolution === null) {
            return false;
          }
          resolution = conflictResolution;
          feedbackId = startTransferFeedback("upload", inspection.fileCount);
        }

        await fileAssistantIpc.enqueueUploadWithResolution(
          activeSite,
          sourcePaths,
          targetDirectory,
          resolution || undefined,
          buildLanQuotaContext(),
        );
        await loadQueue();
        clearTransferFeedback(feedbackId);
      } catch (error) {
        clearTransferFeedback(feedbackId);
        message.error(
          error instanceof Error
            ? error.message
            : t("tools.fileAssistant.messages.queueFailed"),
        );
        return false;
      }
      void loadLocalLanQuota();
      if (!options?.silentSuccess) {
        message.success(t("tools.fileAssistant.messages.queueCreated"));
      }
      return true;
    },
    [
      activeSite,
      buildLanQuotaContext,
      clearTransferFeedback,
      connectionState?.connected,
      loadLocalLanQuota,
      loadQueue,
      resolveTransferConflictResolution,
      startTransferFeedback,
      t,
      updateTransferFeedbackCount,
    ],
  );

  const handleEnqueueDownload = async (entries = selectedRemoteEntries) => {
    await enqueueDownloadEntries(entries);
  };

  const handleEnqueueUpload = async (entries = selectedLocalEntries) => {
    await enqueueUploadEntries(entries);
  };

  const handlePasteClipboardEntries = useCallback(async () => {
    const clipboard = fileClipboardRef.current;
    if (!clipboard) {
      message.info(t("tools.fileAssistant.messages.nothingToPaste"));
      return;
    }

    if (activePane === "favorite") {
      return;
    }

    if (clipboard.source === "local" && activePane === "local") {
      const targetDirectory =
        localPathRef.current || activeSite?.localPath || "";
      if (!targetDirectory) {
        return;
      }

      const result = (await fileAssistantIpc.copyLocalEntriesToDirectory(
        clipboard.entries.map((entry) => entry.path),
        targetDirectory,
      )) as CopyLocalEntriesResult;

      await loadLocal(targetDirectory);

      if (result.copied.length > 0) {
        message.success(
          t("tools.fileAssistant.messages.entriesPasted", {
            count: result.copied.length,
          }),
        );
      } else {
        message.error(t("tools.fileAssistant.messages.pasteFailed"));
      }
      return;
    }

    if (clipboard.source === "local" && activePane === "remote") {
      await enqueueUploadEntries(clipboard.entries, { silentSuccess: false });
      return;
    }

    if (clipboard.source === "remote" && activePane === "local") {
      await enqueueDownloadEntries(clipboard.entries, { silentSuccess: false });
      return;
    }

    message.info(t("tools.fileAssistant.messages.remotePasteUnsupported"));
  }, [
    activePane,
    activeSite?.localPath,
    enqueueDownloadEntries,
    enqueueUploadEntries,
    loadLocal,
    t,
  ]);

  const handleCreateDirectory = useCallback(
    (target: "local" | "remote") => {
      if (target === "remote" && !activeSite) {
        message.warning(t("tools.fileAssistant.messages.selectSiteFirst"));
        return;
      }

      if (target === "remote" && !connectionState?.connected) {
        message.warning(t("tools.fileAssistant.empty.connectFirst"));
        return;
      }

      promptForText({
        title:
          target === "local"
            ? t("tools.fileAssistant.actions.newLocalDirectory")
            : t("tools.fileAssistant.actions.newRemoteDirectory"),
        placeholder: t("tools.fileAssistant.messages.enterDirectoryName"),
        okText: t("common.actions.create"),
        cancelText: t("common.actions.cancel"),
        onSubmit: async (value) => {
          const basePath =
            target === "local"
              ? localPathRef.current || activeSite?.localPath || ""
              : remotePathRef.current || activeSite?.remotePath || "/";
          const nextPath =
            target === "local"
              ? joinLocalPath(basePath, value)
              : joinRemotePath(basePath, value);

          await fileAssistantIpc.mkdir(activeSite?.id || "", target, nextPath);

          if (target === "local") {
            await loadLocal(localPathRef.current || undefined);
          } else {
            await loadRemote(remotePathRef.current || undefined);
          }

          message.success(t("tools.fileAssistant.messages.directoryCreated"));
        },
      });
    },
    [activeSite, connectionState?.connected, loadLocal, loadRemote, t],
  );

  const createDirectoryWithName = useCallback(
    async (target: "local" | "remote", name: string) => {
      if (target === "remote" && !activeSite) {
        message.warning(t("tools.fileAssistant.messages.selectSiteFirst"));
        return;
      }
      if (target === "remote" && !connectionState?.connected) {
        message.warning(t("tools.fileAssistant.empty.connectFirst"));
        return;
      }

      const basePath =
        target === "local"
          ? localPathRef.current || activeSite?.localPath || ""
          : remotePathRef.current || activeSite?.remotePath || "/";
      const nextPath =
        target === "local"
          ? joinLocalPath(basePath, name)
          : joinRemotePath(basePath, name);

      await fileAssistantIpc.mkdir(activeSite?.id || "", target, nextPath);
      if (target === "local") {
        await loadLocal(localPathRef.current || undefined);
      } else {
        await loadRemote(remotePathRef.current || undefined);
      }
      message.success(t("tools.fileAssistant.messages.directoryCreated"));
    },
    [activeSite, connectionState?.connected, loadLocal, loadRemote, t],
  );

  const handleCreateFile = useCallback(
    (target: "local" | "remote") => {
      if (target === "remote" && !activeSite) {
        message.warning(t("tools.fileAssistant.messages.selectSiteFirst"));
        return;
      }
      if (target === "remote" && !connectionState?.connected) {
        message.warning(t("tools.fileAssistant.empty.connectFirst"));
        return;
      }

      promptForText({
        title:
          target === "local"
            ? t("tools.fileAssistant.actions.newLocalFile")
            : t("tools.fileAssistant.actions.newRemoteFile"),
        placeholder: t("tools.fileAssistant.messages.enterFileName"),
        initialValue: "new-file.txt",
        okText: t("common.actions.create"),
        cancelText: t("common.actions.cancel"),
        onSubmit: async (value) => {
          const basePath =
            target === "local"
              ? localPathRef.current || activeSite?.localPath || ""
              : remotePathRef.current || activeSite?.remotePath || "/";
          const nextPath =
            target === "local"
              ? joinLocalPath(basePath, value)
              : joinRemotePath(basePath, value);

          await fileAssistantIpc.createEmptyFile(
            activeSite?.id || "",
            target,
            nextPath,
          );
          if (target === "local") {
            await loadLocal(localPathRef.current || undefined);
          } else {
            await loadRemote(remotePathRef.current || undefined);
          }
          message.success(t("tools.fileAssistant.messages.fileCreated"));
        },
      });
    },
    [activeSite, connectionState?.connected, loadLocal, loadRemote, t],
  );

  const moveEntriesToDirectory = useCallback(
    async (
      target: "local" | "remote",
      entries: Array<Pick<LocalEntry | RemoteEntry, "name" | "path" | "kind">>,
      directoryPath: string,
    ) => {
      if (target === "remote" && (!activeSite || !connectionState?.connected)) {
        message.warning(t("tools.fileAssistant.empty.connectFirst"));
        return;
      }

      const runnable = async () => {
        for (const entry of entries) {
          if (entry.path === directoryPath) {
            continue;
          }
          const nextPath =
            target === "local"
              ? joinLocalPath(directoryPath, entry.name)
              : joinRemotePath(directoryPath, entry.name);
          if (entry.path === nextPath) {
            continue;
          }
          await fileAssistantIpc.rename(
            activeSite?.id || "",
            target,
            entry.path,
            nextPath,
          );
        }
        if (target === "local") {
          await loadLocal(localPathRef.current || undefined);
          selectionAnchorPathsRef.current.local = null;
          setSelectedLocalEntries([]);
        } else {
          await loadRemote(remotePathRef.current || undefined);
          selectionAnchorPathsRef.current.remote = null;
          setSelectedRemoteEntries([]);
        }
        message.success(t("tools.fileAssistant.messages.moveCompleted"));
      };

      if (target === "remote") {
        Modal.confirm({
          title: t("tools.fileAssistant.messages.confirmRemoteMoveTitle"),
          content: t("tools.fileAssistant.messages.confirmRemoteMove", {
            count: entries.length,
          }),
          okText: t("tools.fileAssistant.actions.move"),
          okButtonProps: { danger: true },
          cancelText: t("common.actions.cancel"),
          onOk: runnable,
        });
        return;
      }

      await runnable();
    },
    [activeSite, connectionState?.connected, loadLocal, loadRemote, t],
  );

  const handleRetryQueueItem = async (queueItemId: string) => {
    await fileAssistantIpc.retryQueueItem(queueItemId, activeSite || undefined);
    await loadQueue();
  };

  const handleOpenCurrentLocalDirectory = async () => {
    const targetPath = localPathRef.current || activeSite?.localPath;
    if (!targetPath) {
      message.warning(t("tools.fileAssistant.messages.selectEntryFirst"));
      return;
    }
    const opened = await rendererIpc.openFile(targetPath);
    if (!opened) {
      message.error(t("tools.fileAssistant.messages.openLocalFailed"));
    }
  };

  const handleSystemOpenLocalEntry = useCallback(
    async (entry: LocalEntry) => {
      if (entry.kind === "directory") {
        await navigateLocalDirectory(entry.path);
        return;
      }

      const opened = await rendererIpc.openFile(entry.path);
      if (!opened) {
        message.error(t("tools.fileAssistant.messages.openLocalFailed"));
      }
    },
    [navigateLocalDirectory, t],
  );

  const handleSystemOpenRemoteEntry = useCallback(
    async (entry: RemoteEntry) => {
      if (entry.kind === "directory") {
        await navigateRemoteDirectory(entry.path);
        return;
      }

      if (!connectionState?.connected) {
        message.warning(t("tools.fileAssistant.empty.connectFirst"));
        return;
      }

      if (!activeSite) {
        return;
      }

      const result = (await rendererIpc.prepareRemotePreview(
        activeSite,
        entry.path,
        entry.name,
        {
          size: entry.size,
          modifiedAt: entry.modifiedAt,
        },
      )) as RemoteFilePreviewResult;

      if (!result.ok) {
        message.error(
          t("tools.fileAssistant.messages.remotePreviewFailed", {
            message: result.message,
          }),
        );
        return;
      }

      if (!result.descriptor.localPath) {
        message.error(t("tools.fileAssistant.messages.openLocalFailed"));
        return;
      }

      const opened = await rendererIpc.openFile(result.descriptor.localPath);
      if (!opened) {
        message.error(t("tools.fileAssistant.messages.openLocalFailed"));
      }
    },
    [activeSite, connectionState?.connected, navigateRemoteDirectory, t],
  );

  const handleRevealLocalEntry = async () => {
    const targetEntry = selectedLocalEntries[0];
    if (targetEntry) {
      const revealed = await rendererIpc.openFileDirectory(targetEntry.path);
      if (!revealed) {
        message.error(t("tools.fileAssistant.messages.revealLocalFailed"));
      }
      return;
    }

    await handleOpenCurrentLocalDirectory();
  };

  const handleDuplicateLocalEntry = async (entry: LocalEntry) => {
    try {
      await fileAssistantIpc.copy(activeSite?.id || "", "local", entry.path);
      await loadLocal(localPathRef.current || undefined);
      message.success(t("tools.fileAssistant.messages.localCopyCreated"));
    } catch (error) {
      message.error(
        t("tools.fileAssistant.messages.localCopyFailed", {
          message: error instanceof Error ? error.message : "Unknown error",
        }),
      );
    }
  };

  const handleCopyPath = async (entry: LocalEntry | RemoteEntry) => {
    try {
      await navigator.clipboard.writeText(entry.path);
      message.success(t("tools.fileAssistant.messages.pathCopied"));
    } catch {
      message.error(t("tools.fileAssistant.messages.pathCopyFailed"));
    }
  };

  const handleAddFavorite = useCallback(
    (entry: Pick<LocalEntry, "name" | "path" | "kind">) => {
      addFileAssistantFavorite({
        name: entry.name,
        sourcePath: entry.path,
        kind: entry.kind,
      });
    },
    [addFileAssistantFavorite],
  );

  const handleAddLocalShortcut = useCallback(
    (targetPath: string) => {
      const currentPath = targetPath.trim();
      if (!currentPath) {
        return;
      }

      const added = addLocalPathShortcut({
        path: currentPath,
        label: getShortcutLabelFromPath(currentPath),
      });

      if (added) {
        message.success(
          t("tools.fileAssistant.localPathMenu.messages.shortcutAdded"),
        );
        return;
      }

      message.info(
        t("tools.fileAssistant.localPathMenu.messages.shortcutExists"),
      );
    },
    [addLocalPathShortcut, t],
  );

  const handleAddCurrentLocalShortcut = useCallback(() => {
    const currentPath =
      localPathRef.current || connectionState?.localPath || "";
    if (!currentPath) {
      return;
    }
    handleAddLocalShortcut(currentPath);
  }, [connectionState?.localPath, handleAddLocalShortcut]);

  const handleOpenLocalShortcut = useCallback(
    async (targetPath: string) => {
      setOpenPathMenuTarget(null);
      try {
        await navigateLocalDirectory(targetPath);
      } catch (error) {
        message.error(
          t("tools.fileAssistant.messages.navigateFailed", {
            message: error instanceof Error ? error.message : "Unknown error",
          }),
        );
      }
    },
    [navigateLocalDirectory, t],
  );

  const handleRemoveLocalShortcut = useCallback(
    (shortcut: LocalPathShortcutItem) => {
      deleteLocalPathShortcut(shortcut.id);
      message.success(
        t("tools.fileAssistant.localPathMenu.messages.shortcutRemoved"),
      );
    },
    [deleteLocalPathShortcut, t],
  );

  const handleAddRemoteShortcut = useCallback(
    (targetPath: string) => {
      if (!activeSite) {
        return;
      }
      const currentPath = targetPath.trim();
      if (!currentPath) {
        return;
      }

      const added = addRemotePathShortcut({
        path: currentPath,
        label: getShortcutLabelFromPath(currentPath),
        siteId: activeSite.id,
      });

      if (added) {
        message.success(
          t("tools.fileAssistant.localPathMenu.messages.shortcutAdded"),
        );
        return;
      }

      message.info(
        t("tools.fileAssistant.localPathMenu.messages.shortcutExists"),
      );
    },
    [activeSite, addRemotePathShortcut, t],
  );

  const handleAddCurrentRemoteShortcut = useCallback(() => {
    const currentPath = remotePathRef.current || activeSite?.remotePath || "";
    if (!currentPath) {
      return;
    }
    handleAddRemoteShortcut(currentPath);
  }, [activeSite?.remotePath, handleAddRemoteShortcut]);

  const handleOpenRemoteShortcut = useCallback(
    async (targetPath: string) => {
      setOpenPathMenuTarget(null);
      if (!activeSite || !connectionState?.connected) {
        message.warning(t("tools.fileAssistant.empty.connectFirst"));
        return;
      }

      try {
        await navigateRemoteDirectory(targetPath);
      } catch (error) {
        message.error(
          t("tools.fileAssistant.messages.navigateFailed", {
            message: error instanceof Error ? error.message : "Unknown error",
          }),
        );
      }
    },
    [activeSite, connectionState?.connected, navigateRemoteDirectory, t],
  );

  const handleRemoveRemoteShortcut = useCallback(
    (shortcut: LocalPathShortcutItem) => {
      deleteRemotePathShortcut(shortcut.id);
      message.success(
        t("tools.fileAssistant.localPathMenu.messages.shortcutRemoved"),
      );
    },
    [deleteRemotePathShortcut, t],
  );

  const handleRevealRemoteEntry = useCallback(
    async (entry: RemoteEntry) => {
      if (!activeSite || !connectionState?.connected) {
        message.warning(t("tools.fileAssistant.empty.connectFirst"));
        return;
      }

      const targetDirectory = getParentPath(entry.path, "remote");
      pendingRemoteRevealRef.current = entry.path;
      await navigateRemoteDirectory(targetDirectory || activeSite.remotePath);
    },
    [activeSite, connectionState?.connected, navigateRemoteDirectory, t],
  );

  const handleFavoriteDrop = useCallback(
    async (event: DragEvent<HTMLElement>) => {
      event.preventDefault();
      setIsFavoriteDropActive(false);

      const internalPayload = event.dataTransfer.getData(
        "application/x-qiuge-local-entry",
      );

      if (internalPayload) {
        try {
          const entries = JSON.parse(internalPayload) as Array<{
            name: string;
            path: string;
            kind: LocalEntry["kind"];
          }>;
          entries.forEach((entry) => handleAddFavorite(entry));
          if (entries.length > 0) {
            message.success(
              t("tools.fileAssistant.favorites.messages.added", {
                count: entries.length,
              }),
            );
          }
          return;
        } catch (error) {
          console.error(
            "Failed to parse internal favorite drop payload:",
            error,
          );
        }
      }

      const { entries: externalEntries, skippedCount } = getDroppedLocalEntries(
        event.dataTransfer,
      );

      externalEntries.forEach((entry) => handleAddFavorite(entry));
      if (externalEntries.length > 0) {
        message.success(
          t("tools.fileAssistant.favorites.messages.added", {
            count: externalEntries.length,
          }),
        );
      }
      if (skippedCount > 0) {
        message.warning(
          t("tools.fileAssistant.messages.droppedPathUnavailable", {
            count: skippedCount,
          }),
        );
      }
    },
    [handleAddFavorite, t],
  );

  const handlePinnedFavoriteDrop = useCallback(
    async (event: DragEvent<HTMLElement>) => {
      event.preventDefault();
      event.stopPropagation();
      setFavoriteDropTargetId(null);
      setIsFavoriteDropActive(false);

      const sourceFavoriteId = event.dataTransfer.getData(
        FAVORITE_REORDER_MIME,
      );
      if (sourceFavoriteId) {
        updateFileAssistantFavorite(sourceFavoriteId, { isPinned: true });
        return;
      }

      const internalPayload = event.dataTransfer.getData(
        "application/x-qiuge-local-entry",
      );

      if (internalPayload) {
        try {
          const entries = JSON.parse(internalPayload) as Array<{
            name: string;
            path: string;
            kind: LocalEntry["kind"];
          }>;
          entries.forEach((entry) =>
            addFileAssistantFavorite({
              name: entry.name,
              sourcePath: entry.path,
              kind: entry.kind,
              isPinned: true,
            }),
          );
          if (entries.length > 0) {
            message.success(
              t("tools.fileAssistant.favorites.messages.added", {
                count: entries.length,
              }),
            );
          }
          return;
        } catch (error) {
          console.error("Failed to parse pinned favorite drop payload:", error);
        }
      }

      const { entries: externalEntries, skippedCount } = getDroppedLocalEntries(
        event.dataTransfer,
      );
      externalEntries.forEach((entry) =>
        addFileAssistantFavorite({
          name: entry.name,
          sourcePath: entry.path,
          kind: entry.kind,
          isPinned: true,
        }),
      );
      if (externalEntries.length > 0) {
        message.success(
          t("tools.fileAssistant.favorites.messages.added", {
            count: externalEntries.length,
          }),
        );
      }
      if (skippedCount > 0) {
        message.warning(
          t("tools.fileAssistant.messages.droppedPathUnavailable", {
            count: skippedCount,
          }),
        );
      }
    },
    [addFileAssistantFavorite, t, updateFileAssistantFavorite],
  );

  const handleFavoriteReorder = useCallback(
    (sourceFavoriteId: string, targetFavoriteId: string) => {
      if (
        !sourceFavoriteId ||
        !targetFavoriteId ||
        sourceFavoriteId === targetFavoriteId
      ) {
        return;
      }

      reorderFileAssistantFavorite(sourceFavoriteId, targetFavoriteId);
    },
    [reorderFileAssistantFavorite],
  );

  const handleFavoriteOpen = useCallback(
    async (favorite: LocalFavoriteItem) => {
      const exists = await rendererIpc.fileExists(favorite.sourcePath);
      if (!exists) {
        message.error(t("tools.fileAssistant.favorites.messages.missing"));
        return;
      }

      updateFileAssistantFavorite(favorite.id, {
        lastUsedAt: new Date().toISOString(),
      });

      const result = (await rendererIpc.resolvePreviewDescriptor(
        favorite.sourcePath,
        favorite.alias || favorite.name,
      )) as FilePreviewDescriptorResult;
      if (!result.ok) {
        message.error(result.message);
        return;
      }

      await openResolvedPreview({
        sourceType: "favorite",
        entryKind: favorite.kind,
        descriptor: result.descriptor,
        originalPath: favorite.sourcePath,
      });
    },
    [openResolvedPreview, t, updateFileAssistantFavorite],
  );

  const handleSystemOpenFavorite = useCallback(
    async (favorite: LocalFavoriteItem) => {
      updateFileAssistantFavorite(favorite.id, {
        lastUsedAt: new Date().toISOString(),
      });

      const exists = await rendererIpc.fileExists(favorite.sourcePath);
      if (!exists) {
        message.error(t("tools.fileAssistant.favorites.messages.missing"));
        return;
      }

      if (favorite.kind === "directory") {
        await navigateLocalDirectory(favorite.sourcePath);
        return;
      }

      const opened = await rendererIpc.openFile(favorite.sourcePath);
      if (!opened) {
        message.error(t("tools.fileAssistant.messages.openLocalFailed"));
      }
    },
    [navigateLocalDirectory, t, updateFileAssistantFavorite],
  );

  const handleFavoriteReveal = useCallback(
    async (favorite: LocalFavoriteItem) => {
      updateFileAssistantFavorite(favorite.id, {
        lastUsedAt: new Date().toISOString(),
      });

      const exists = await rendererIpc.fileExists(favorite.sourcePath);
      if (!exists) {
        message.error(t("tools.fileAssistant.favorites.messages.missing"));
        return;
      }

      if (favorite.kind === "directory") {
        pendingFavoriteRevealRef.current = null;
        await navigateLocalDirectory(favorite.sourcePath);
        return;
      }

      const parentPath = getParentPath(favorite.sourcePath, "local");
      pendingFavoriteRevealRef.current = favorite.sourcePath;
      await navigateLocalDirectory(parentPath);
    },
    [navigateLocalDirectory, t, updateFileAssistantFavorite],
  );

  const handleQuickPreviewLocalEntry = useCallback(
    async (entry: LocalEntry) => {
      const result = (await rendererIpc.resolvePreviewDescriptor(
        entry.path,
        entry.name,
      )) as FilePreviewDescriptorResult;
      if (!result.ok) {
        message.error(result.message);
        return;
      }

      await openResolvedPreview({
        sourceType: "local",
        entryKind: entry.kind,
        descriptor: result.descriptor,
        originalPath: entry.path,
      });
    },
    [openResolvedPreview],
  );

  const handleQuickPreviewFavorite = useCallback(
    async (favorite: LocalFavoriteItem) => {
      const exists = await rendererIpc.fileExists(favorite.sourcePath);
      if (!exists) {
        message.error(t("tools.fileAssistant.favorites.messages.missing"));
        return;
      }

      updateFileAssistantFavorite(favorite.id, {
        lastUsedAt: new Date().toISOString(),
      });

      const result = (await rendererIpc.resolvePreviewDescriptor(
        favorite.sourcePath,
        favorite.alias || favorite.name,
      )) as FilePreviewDescriptorResult;
      if (!result.ok) {
        message.error(result.message);
        return;
      }

      await openResolvedPreview({
        sourceType: "favorite",
        entryKind: favorite.kind,
        descriptor: result.descriptor,
        originalPath: favorite.sourcePath,
      });
    },
    [openResolvedPreview, t, updateFileAssistantFavorite],
  );

  const handleQuickPreviewRemoteEntry = useCallback(
    async (entry: RemoteEntry) => {
      if (!activeSite || !connectionState?.connected) {
        message.warning(t("tools.fileAssistant.statusHint.notConnected"));
        return;
      }

      if (entry.kind === "directory") {
        if (previewSessionRef.current && isWorkbenchDirtyRef.current) {
          setIsWorkbenchClosePromptOpen(true);
          return;
        }
        await closePreviewSession();
        setPreviewSession({
          sourceType: "remote",
          previewMode: "modal",
          descriptor: {
            viewerType: "directory",
            displayName: entry.name,
            fileSize: 0,
            supportsSystemOpen: false,
          },
          entryKind: entry.kind,
          originalPath: entry.path,
          previewSite: activeSite,
        });
        return;
      }

      const result = (await rendererIpc.prepareRemotePreview(
        activeSite,
        entry.path,
        entry.name,
        {
          size: entry.size,
          modifiedAt: entry.modifiedAt,
        },
      )) as RemoteFilePreviewResult;

      if (!result.ok) {
        message.error(
          t("tools.fileAssistant.messages.remotePreviewFailed", {
            message: result.message,
          }),
        );
        return;
      }

      await openResolvedPreview({
        sourceType: "remote",
        entryKind: entry.kind,
        descriptor: result.descriptor,
        originalPath: entry.path,
        previewSite: activeSite,
      });
    },
    [
      activeSite,
      closePreviewSession,
      connectionState?.connected,
      openResolvedPreview,
      t,
    ],
  );

  const openPreviewSessionWithHistory = useCallback(
    async (
      nextSession: ToolsPreviewSession,
      options?: {
        fromHistory?: boolean;
        resetHistory?: boolean;
      },
    ) => {
      if (previewSessionRef.current && isWorkbenchDirtyRef.current) {
        setIsWorkbenchClosePromptOpen(true);
        return false;
      }

      const currentPreview = previewSessionRef.current;
      if (options?.resetHistory) {
        setPreviewHistoryBack([]);
        setPreviewHistoryForward([]);
      } else if (!options?.fromHistory && currentPreview) {
        setPreviewHistoryBack((current) => [...current, currentPreview]);
        setPreviewHistoryForward([]);
      }

      setSelectedPreviewDirectoryPath(null);
      setPreviewSession(nextSession);
      return true;
    },
    [],
  );

  const buildLocalPreviewSession = useCallback(
    async (
      sourceType: ActivePaneKey,
      targetPath: string,
      displayName: string,
      entryKind: LocalEntry["kind"] | LocalFavoriteItem["kind"],
    ) => {
      const result = (await rendererIpc.resolvePreviewDescriptor(
        targetPath,
        displayName,
      )) as FilePreviewDescriptorResult;
      if (!result.ok) {
        message.error(result.message);
        return null;
      }

      return {
        sourceType,
        previewMode: "modal" as const,
        descriptor: result.descriptor,
        entryKind,
        originalPath: targetPath,
      } satisfies ToolsPreviewSession;
    },
    [],
  );

  const buildRemotePreviewSession = useCallback(
    async (entry: PreviewDirectoryEntry | RemoteEntry) => {
      if (!activeSite || !connectionState?.connected) {
        message.warning(t("tools.fileAssistant.empty.connectFirst"));
        return null;
      }

      if (entry.kind === "directory") {
        return {
          sourceType: "remote" as const,
          previewMode: "modal" as const,
          descriptor: {
            viewerType: "directory",
            displayName: entry.name,
            fileSize: 0,
            supportsSystemOpen: false,
          },
          entryKind: entry.kind,
          originalPath: entry.path,
          previewSite: activeSite,
        } satisfies ToolsPreviewSession;
      }

      const result = (await rendererIpc.prepareRemotePreview(
        activeSite,
        entry.path,
        entry.name,
        {
          size: entry.size,
          modifiedAt: entry.modifiedAt,
        },
      )) as RemoteFilePreviewResult;

      if (!result.ok) {
        message.error(
          t("tools.fileAssistant.messages.remotePreviewFailed", {
            message: result.message,
          }),
        );
        return null;
      }

      return {
        sourceType: "remote" as const,
        previewMode: "modal" as const,
        descriptor: result.descriptor,
        entryKind: entry.kind,
        originalPath: entry.path,
        previewSite: activeSite,
      } satisfies ToolsPreviewSession;
    },
    [activeSite, connectionState?.connected, t],
  );

  const selectedPreviewDirectoryEntry = useMemo(() => {
    if (previewPayload?.kind !== "directory" || !selectedPreviewDirectoryPath) {
      return null;
    }
    return (
      previewPayload.entries.find(
        (entry) => entry.path === selectedPreviewDirectoryPath,
      ) || null
    );
  }, [previewPayload, selectedPreviewDirectoryPath]);

  const handlePreviewNavigateEntry = useCallback(
    async (entry: PreviewDirectoryEntry) => {
      const currentPreview = previewSessionRef.current;
      if (!currentPreview) {
        return;
      }

      const sourceType =
        currentPreview.sourceType === "remote" ? "remote" : "local";
      const nextSession =
        sourceType === "remote"
          ? await buildRemotePreviewSession(entry)
          : await buildLocalPreviewSession(
              sourceType,
              entry.path,
              entry.name,
              entry.kind,
            );
      if (!nextSession) {
        return;
      }

      await openPreviewSessionWithHistory(nextSession);
    },
    [
      buildLocalPreviewSession,
      buildRemotePreviewSession,
      openPreviewSessionWithHistory,
    ],
  );

  const handlePreviewHistoryBack = useCallback(async () => {
    const currentPreview = previewSessionRef.current;
    setPreviewHistoryBack((current) => {
      if (!current.length || !currentPreview) {
        return current;
      }
      const next = [...current];
      const previousSession = next.pop() || null;
      if (previousSession) {
        setPreviewHistoryForward((forward) => [currentPreview, ...forward]);
        setSelectedPreviewDirectoryPath(null);
        setPreviewSession(previousSession);
      }
      return next;
    });
  }, []);

  const handlePreviewHistoryForward = useCallback(async () => {
    const currentPreview = previewSessionRef.current;
    setPreviewHistoryForward((current) => {
      if (!current.length || !currentPreview) {
        return current;
      }
      const [nextSession, ...remaining] = current;
      if (nextSession) {
        setPreviewHistoryBack((back) => [...back, currentPreview]);
        setSelectedPreviewDirectoryPath(null);
        setPreviewSession(nextSession);
      }
      return remaining;
    });
  }, []);

  const handlePreviewNavigateUp = useCallback(async () => {
    const currentPreview = previewSessionRef.current;
    if (!currentPreview) {
      return;
    }

    const targetType =
      currentPreview.sourceType === "remote" ? "remote" : "local";
    const parentPath = getParentPath(currentPreview.originalPath, targetType);
    if (!parentPath || parentPath === currentPreview.originalPath) {
      return;
    }

    const parentName = getPathLeafName(parentPath) || parentPath;
    const nextSession =
      targetType === "remote"
        ? await buildRemotePreviewSession({
            name: parentName,
            path: parentPath,
            kind: "directory",
            size: 0,
          })
        : await buildLocalPreviewSession(
            "local",
            parentPath,
            parentName,
            "directory",
          );

    if (!nextSession) {
      return;
    }

    await openPreviewSessionWithHistory(nextSession);
  }, [
    buildLocalPreviewSession,
    buildRemotePreviewSession,
    openPreviewSessionWithHistory,
  ]);

  const handleRenamePreviewDirectoryEntry = useCallback(() => {
    const currentPreview = previewSessionRef.current;
    const selectedEntry = selectedPreviewDirectoryEntry;
    if (!currentPreview || !selectedEntry) {
      message.warning(t("tools.fileAssistant.messages.selectEntryFirst"));
      return;
    }

    startInlineRename(
      {
        scope: "preview-directory",
        path: selectedEntry.path,
        originalName: selectedEntry.name,
        kind: selectedEntry.kind,
      },
      selectedEntry.name,
    );
  }, [selectedPreviewDirectoryEntry, startInlineRename, t]);

  const handleCopyFavoritesToCurrentDirectory = useCallback(
    async (favorites: LocalFavoriteItem[]) => {
      const targetDirectory = localPathRef.current;
      if (!targetDirectory) {
        message.warning(t("tools.fileAssistant.messages.selectEntryFirst"));
        return;
      }

      const result = (await fileAssistantIpc.copyLocalEntriesToDirectory(
        favorites.map((item) => item.sourcePath),
        targetDirectory,
      )) as CopyLocalEntriesResult;

      await loadLocal(targetDirectory);

      const copiedCount = result.copied.length;
      const failedCount = result.failed.length;

      if (copiedCount > 0 && failedCount === 0) {
        message.success(
          t("tools.fileAssistant.favorites.messages.copiedToCurrent", {
            count: copiedCount,
          }),
        );
        return;
      }

      if (copiedCount > 0) {
        message.warning(
          t("tools.fileAssistant.favorites.messages.partiallyCopied", {
            copied: copiedCount,
            failed: failedCount,
          }),
        );
        return;
      }

      message.error(t("tools.fileAssistant.favorites.messages.copyFailed"));
    },
    [loadLocal, t],
  );

  const cacheInternalTransferDragPayload = useCallback(
    (payload: InternalTransferDragPayload) => {
      internalTransferDragPayloadRef.current = payload;
      setInternalTransferDragPayload(payload);
      setParentDropDragSource(payload.source);
    },
    [],
  );

  const writeInternalTransferDragData = useCallback(
    (dataTransfer: DataTransfer, payload: InternalTransferDragPayload) => {
      const serializedPayload = JSON.stringify(payload);

      dataTransfer.effectAllowed = "copyMove";
      dataTransfer.setData(INTERNAL_TRANSFER_ENTRY_MIME, serializedPayload);
      dataTransfer.setData(
        "text/plain",
        payload.entries.map((entry) => entry.path).join("\n"),
      );
      cacheInternalTransferDragPayload(payload);
    },
    [cacheInternalTransferDragPayload],
  );

  const readInternalTransferDragPayload = useCallback(
    (dataTransfer: DataTransfer) =>
      parseInternalTransferPayload(
        dataTransfer.getData(INTERNAL_TRANSFER_ENTRY_MIME),
      ) || internalTransferDragPayloadRef.current,
    [],
  );

  const hasInternalTransferDragPayload = useCallback(
    (dataTransfer: DataTransfer) =>
      Boolean(internalTransferDragPayloadRef.current) ||
      dataTransferHasType(dataTransfer, INTERNAL_TRANSFER_ENTRY_MIME),
    [],
  );

  const getInternalTransferDragSource = useCallback(
    (dataTransfer: DataTransfer) =>
      internalTransferDragPayloadRef.current?.source ||
      (dataTransferHasType(dataTransfer, INTERNAL_TRANSFER_ENTRY_MIME)
        ? parentDropDragSource
        : null),
    [parentDropDragSource],
  );

  const clearInternalTransferDrag = useCallback(() => {
    internalPointerDragCandidateRef.current = null;
    internalTransferDragPayloadRef.current = null;
    setInternalTransferDragPayload(null);
    setInternalPointerDrag(null);
    setParentDropDragSource(null);
    setActiveParentDropTarget(null);
    setIsFavoriteDropActive(false);
  }, []);

  const handleLocalRowDragStart = useCallback(
    (entry: LocalEntry, event: DragEvent<HTMLTableRowElement>) => {
      const draggingEntries = selectedLocalEntries.some(
        (item) => item.path === entry.path,
      )
        ? selectedLocalEntries
        : [entry];
      const payload = createInternalTransferDragPayload(
        "local",
        draggingEntries,
      );

      event.dataTransfer.setData(
        "application/x-qiuge-local-entry",
        JSON.stringify(payload.entries),
      );
      writeInternalTransferDragData(event.dataTransfer, payload);
    },
    [selectedLocalEntries, writeInternalTransferDragData],
  );

  const handleRemoteRowDragStart = useCallback(
    (entry: RemoteEntry, event: DragEvent<HTMLTableRowElement>) => {
      const draggingEntries = selectedRemoteEntries.some(
        (item) => item.path === entry.path,
      )
        ? selectedRemoteEntries
        : [entry];
      const payload = createInternalTransferDragPayload(
        "remote",
        draggingEntries,
      );

      writeInternalTransferDragData(event.dataTransfer, payload);
    },
    [selectedRemoteEntries, writeInternalTransferDragData],
  );

  const handleFilePanelDragEnd = useCallback(() => {
    clearInternalTransferDrag();
  }, [clearInternalTransferDrag]);

  const handleLocalPanelDrop = useCallback(
    async (event: DragEvent<HTMLElement>) => {
      event.preventDefault();
      setIsLocalFavoriteDropActive(false);

      const transferPayload = readInternalTransferDragPayload(
        event.dataTransfer,
      );

      if (transferPayload?.source === "remote") {
        await enqueueDownloadEntries(transferPayload.entries);
        clearInternalTransferDrag();
        return;
      }

      const favoritePayload = event.dataTransfer.getData(
        "application/x-qiuge-favorite-entry",
      );
      if (!favoritePayload) {
        return;
      }

      try {
        const sourcePaths = JSON.parse(favoritePayload) as string[];
        const favorites = fileAssistantFavorites.filter((item) =>
          sourcePaths.includes(item.sourcePath),
        );
        await handleCopyFavoritesToCurrentDirectory(favorites);
      } catch (error) {
        console.error("Failed to parse favorite drop payload:", error);
      }
    },
    [
      enqueueDownloadEntries,
      fileAssistantFavorites,
      clearInternalTransferDrag,
      handleCopyFavoritesToCurrentDirectory,
      readInternalTransferDragPayload,
    ],
  );

  const handleRemotePanelDrop = useCallback(
    async (event: DragEvent<HTMLElement>) => {
      event.preventDefault();
      setIsRemoteTransferDropActive(false);

      const transferPayload = readInternalTransferDragPayload(
        event.dataTransfer,
      );
      if (transferPayload?.source === "local") {
        await enqueueUploadEntries(transferPayload.entries);
        clearInternalTransferDrag();
        return;
      }

      const favoritePayload = event.dataTransfer.getData(
        "application/x-qiuge-favorite-entry",
      );
      if (favoritePayload) {
        try {
          const sourcePaths = JSON.parse(favoritePayload) as string[];
          const favorites = fileAssistantFavorites.filter((item) =>
            sourcePaths.includes(item.sourcePath),
          );
          await enqueueUploadEntries(
            favorites.map((item) => ({
              path: item.sourcePath,
              kind: item.kind,
            })),
          );
          return;
        } catch (error) {
          console.error("Failed to parse favorite drop payload:", error);
        }
      }

      const { entries: externalEntries, skippedCount } = getDroppedLocalEntries(
        event.dataTransfer,
      );
      if (externalEntries.length > 0) {
        await enqueueUploadEntries(externalEntries);
      }
      if (skippedCount > 0) {
        message.warning(
          t("tools.fileAssistant.messages.droppedPathUnavailable", {
            count: skippedCount,
          }),
        );
      }
    },
    [
      clearInternalTransferDrag,
      enqueueUploadEntries,
      fileAssistantFavorites,
      readInternalTransferDragPayload,
      t,
    ],
  );

  const handlePanelContextMenu = useCallback(
    (pane: "local" | "remote", event: MouseEvent<HTMLDivElement>) => {
      if ((event.target as HTMLElement | null)?.closest("tr,button,input")) {
        return;
      }
      event.preventDefault();
      setActivePane(pane);
      if (pane === "local") {
        setSelectedLocalEntries([]);
      } else {
        setSelectedRemoteEntries([]);
      }
      setContextMenu({
        x: event.clientX,
        y: event.clientY,
        pane,
      });
    },
    [],
  );

  const handleDirectoryRowDrop = useCallback(
    async (
      target: "local" | "remote",
      directoryEntry: LocalEntry | RemoteEntry,
      event: DragEvent<HTMLTableRowElement>,
    ) => {
      if (directoryEntry.kind !== "directory") {
        return;
      }
      event.preventDefault();
      event.stopPropagation();

      const transferPayload = readInternalTransferDragPayload(
        event.dataTransfer,
      );
      if (!transferPayload) {
        return;
      }

      if (transferPayload.source === target) {
        await moveEntriesToDirectory(
          target,
          transferPayload.entries,
          directoryEntry.path,
        );
        clearInternalTransferDrag();
        return;
      }

      if (target === "local" && transferPayload.source === "remote") {
        await enqueueDownloadEntries(transferPayload.entries, {
          silentSuccess: true,
          targetDirectory: directoryEntry.path,
        });
        clearInternalTransferDrag();
      } else if (target === "remote" && transferPayload.source === "local") {
        await enqueueUploadEntries(transferPayload.entries, {
          silentSuccess: true,
          targetDirectory: directoryEntry.path,
        });
        clearInternalTransferDrag();
      }
    },
    [
      clearInternalTransferDrag,
      enqueueDownloadEntries,
      enqueueUploadEntries,
      moveEntriesToDirectory,
      readInternalTransferDragPayload,
    ],
  );

  const handleParentDirectoryDrop = useCallback(
    async (
      target: FilePanelKey,
      parentPath: string,
      event: DragEvent<HTMLDivElement>,
    ) => {
      const transferPayload = readInternalTransferDragPayload(
        event.dataTransfer,
      );

      if (!transferPayload || transferPayload.source !== target) {
        return;
      }

      await moveEntriesToDirectory(target, transferPayload.entries, parentPath);
      clearInternalTransferDrag();
    },
    [
      clearInternalTransferDrag,
      moveEntriesToDirectory,
      readInternalTransferDragPayload,
    ],
  );

  const dropInternalPointerTransferAtPoint = useCallback(
    async (
      payload: InternalTransferDragPayload,
      clientX: number,
      clientY: number,
    ) => {
      const element = document.elementFromPoint(
        clientX,
        clientY,
      ) as HTMLElement | null;
      if (!element) {
        return;
      }

      const favoriteDropElement = element.closest<HTMLElement>(
        "[data-file-favorite-drop-target]",
      );
      if (favoriteDropElement) {
        if (payload.source === "local") {
          const shouldPin =
            favoriteDropElement.dataset.fileFavoriteDropTarget === "pinned";
          payload.entries.forEach((entry) =>
            addFileAssistantFavorite({
              name: entry.name,
              sourcePath: entry.path,
              kind: entry.kind as LocalEntry["kind"],
              isPinned: shouldPin,
            }),
          );
          if (payload.entries.length > 0) {
            message.success(
              t("tools.fileAssistant.favorites.messages.added", {
                count: payload.entries.length,
              }),
            );
          }
        }
        return;
      }

      const parentDropElement = element.closest<HTMLElement>(
        "[data-file-parent-drop-target]",
      );
      const parentDropTarget = getDatasetFilePanelKey(
        parentDropElement?.dataset.fileParentDropTarget,
      );
      if (parentDropTarget && parentDropTarget === payload.source) {
        const currentPath =
          parentDropTarget === "local"
            ? connectionState?.localPath
            : connectionState?.remotePath;
        const parentPath = currentPath
          ? getParentPath(currentPath, parentDropTarget)
          : "";
        if (parentPath && parentPath !== currentPath) {
          await moveEntriesToDirectory(
            parentDropTarget,
            payload.entries,
            parentPath,
          );
        }
        return;
      }

      const directoryRow = element.closest<HTMLElement>(
        '[data-file-entry-row="true"][data-file-entry-kind="directory"]',
      );
      const rowTarget = getDatasetFilePanelKey(
        directoryRow?.dataset.filePanelTarget,
      );
      const targetDirectory = directoryRow?.dataset.fileEntryPath;
      if (rowTarget && targetDirectory) {
        if (payload.source === rowTarget) {
          await moveEntriesToDirectory(
            rowTarget,
            payload.entries,
            targetDirectory,
          );
          return;
        }

        if (rowTarget === "local" && payload.source === "remote") {
          await enqueueDownloadEntries(payload.entries, {
            silentSuccess: true,
            targetDirectory,
          });
          return;
        }

        if (rowTarget === "remote" && payload.source === "local") {
          await enqueueUploadEntries(payload.entries, {
            silentSuccess: true,
            targetDirectory,
          });
          return;
        }
      }

      const panelElement = element.closest<HTMLElement>(
        "[data-file-panel-target]",
      );
      const panelTarget = getDatasetFilePanelKey(
        panelElement?.dataset.filePanelTarget,
      );
      if (panelTarget === "local" && payload.source === "remote") {
        await enqueueDownloadEntries(payload.entries);
      } else if (panelTarget === "remote" && payload.source === "local") {
        await enqueueUploadEntries(payload.entries);
      }
    },
    [
      connectionState?.localPath,
      connectionState?.remotePath,
      addFileAssistantFavorite,
      enqueueDownloadEntries,
      enqueueUploadEntries,
      moveEntriesToDirectory,
      t,
    ],
  );

  const handleFileRowMouseDown = useCallback(
    (
      target: FilePanelKey,
      entry: LocalEntry | RemoteEntry,
      event: MouseEvent<HTMLTableRowElement>,
    ) => {
      if (event.button !== 0) {
        return;
      }
      event.preventDefault();

      const selectedEntries =
        target === "local" ? selectedLocalEntries : selectedRemoteEntries;
      const draggingEntries = selectedEntries.some(
        (item) => item.path === entry.path,
      )
        ? selectedEntries
        : [entry];
      const payload = createInternalTransferDragPayload(
        target,
        draggingEntries,
      );

      const updateActiveParentDropTarget = (
        clientX: number,
        clientY: number,
      ) => {
        const hoverElement = document.elementFromPoint(
          clientX,
          clientY,
        ) as HTMLElement | null;
        const parentDropElement = hoverElement?.closest<HTMLElement>(
          "[data-file-parent-drop-target]",
        );
        const parentDropTarget = getDatasetFilePanelKey(
          parentDropElement?.dataset.fileParentDropTarget,
        );
        setActiveParentDropTarget(
          parentDropTarget === payload.source ? parentDropTarget : null,
        );
        const favoriteDropElement = hoverElement?.closest<HTMLElement>(
          "[data-file-favorite-drop-target]",
        );
        setIsFavoriteDropActive(
          Boolean(favoriteDropElement && payload.source === "local"),
        );
      };

      const handleMouseMove = (moveEvent: globalThis.MouseEvent) => {
        const candidate = internalPointerDragCandidateRef.current;
        if (!candidate || candidate.payload !== payload) {
          return;
        }

        if (!candidate.hasStarted) {
          const hasMoved =
            Math.abs(moveEvent.clientX - candidate.startX) > 4 ||
            Math.abs(moveEvent.clientY - candidate.startY) > 4;
          if (!hasMoved) {
            return;
          }

          candidate.hasStarted = true;
          isDragSelectingRef.current = true;
          cacheInternalTransferDragPayload(payload);
        }

        moveEvent.preventDefault();
        setInternalPointerDrag({
          ...payload,
          x: moveEvent.clientX,
          y: moveEvent.clientY,
        });
        updateActiveParentDropTarget(moveEvent.clientX, moveEvent.clientY);
      };

      const handleMouseUp = (upEvent: globalThis.MouseEvent) => {
        const candidate = internalPointerDragCandidateRef.current;
        internalPointerDragCandidateRef.current = null;
        window.removeEventListener("mousemove", handleMouseMove);
        window.removeEventListener("mouseup", handleMouseUp);

        if (!candidate?.hasStarted) {
          return;
        }

        upEvent.preventDefault();
        void (async () => {
          try {
            await dropInternalPointerTransferAtPoint(
              payload,
              upEvent.clientX,
              upEvent.clientY,
            );
          } finally {
            clearInternalTransferDrag();
            window.setTimeout(() => {
              isDragSelectingRef.current = false;
            }, 0);
          }
        })();
      };

      internalPointerDragCandidateRef.current = {
        payload,
        startX: event.clientX,
        startY: event.clientY,
        hasStarted: false,
      };
      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
    },
    [
      cacheInternalTransferDragPayload,
      clearInternalTransferDrag,
      dropInternalPointerTransferAtPoint,
      selectedLocalEntries,
      selectedRemoteEntries,
    ],
  );

  const handleRenameFavorite = useCallback(
    (favorite: LocalFavoriteItem) => {
      startInlineRename(
        {
          scope: "favorite",
          favoriteId: favorite.id,
          originalName: favorite.alias || favorite.name,
        },
        favorite.alias || favorite.name,
      );
    },
    [startInlineRename],
  );

  const handleToggleFavoritePin = useCallback(
    (favorite: LocalFavoriteItem) => {
      updateFileAssistantFavorite(favorite.id, {
        isPinned: !favorite.isPinned,
      });
    },
    [updateFileAssistantFavorite],
  );

  const handleSubmitPath = async (target: "local" | "remote") => {
    if (target === "local") {
      const nextPath = localPathInput.trim();
      if (!nextPath) return;
      await navigateLocalDirectory(nextPath);
      return;
    }

    const nextPath = remotePathInput.trim();
    if (!nextPath || !activeSite) return;

    if (!connectionState?.connected) {
      updateSite(activeSite.id, { remotePath: nextPath });
      message.success(t("tools.fileAssistant.messages.saved"));
      return;
    }

    try {
      await navigateRemoteDirectory(nextPath);
    } catch (error) {
      message.error(
        t("tools.fileAssistant.messages.navigateFailed", {
          message: error instanceof Error ? error.message : "Unknown error",
        }),
      );
    }
  };

  const handlePathInputContextMenu = useCallback(
    (target: "local" | "remote", event: MouseEvent<HTMLInputElement>) => {
      const selectionStart = event.currentTarget.selectionStart ?? 0;
      const selectionEnd = event.currentTarget.selectionEnd ?? 0;
      if (selectionStart === selectionEnd) {
        setPathInputContextMenu(null);
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      setContextMenu(null);
      setPathInputContextMenu({
        x: event.clientX,
        y: event.clientY,
        target,
        selectionStart,
        selectionEnd,
      });
    },
    [],
  );

  const handleCopySelectedPathText = useCallback(async () => {
    if (!pathInputContextMenu) {
      return;
    }

    const input =
      pathInputContextMenu.target === "local"
        ? localPathInputRef.current
        : remotePathInputRef.current;
    if (!input) {
      return;
    }

    const selectedText = input.value.slice(
      pathInputContextMenu.selectionStart,
      pathInputContextMenu.selectionEnd,
    );
    if (!selectedText) {
      return;
    }

    try {
      await navigator.clipboard.writeText(selectedText);
      message.success(t("tools.fileAssistant.messages.pathSelectionCopied"));
    } catch {
      message.error(t("tools.fileAssistant.messages.pathCopyFailed"));
    } finally {
      setPathInputContextMenu(null);
    }
  }, [pathInputContextMenu, t]);

  const handleDeleteSelectedPathText = useCallback(() => {
    if (!pathInputContextMenu) {
      return;
    }

    const input =
      pathInputContextMenu.target === "local"
        ? localPathInputRef.current
        : remotePathInputRef.current;
    if (!input) {
      return;
    }

    const nextValue =
      input.value.slice(0, pathInputContextMenu.selectionStart) +
      input.value.slice(pathInputContextMenu.selectionEnd);

    if (pathInputContextMenu.target === "local") {
      setLocalPathInput(nextValue);
    } else {
      setRemotePathInput(nextValue);
    }

    setPathInputContextMenu(null);
    window.requestAnimationFrame(() => {
      input.focus();
      const cursor = pathInputContextMenu.selectionStart;
      input.setSelectionRange(cursor, cursor);
    });
  }, [pathInputContextMenu]);

  useEffect(() => {
    const handleGlobalEnter = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tagName = target?.tagName?.toLowerCase();
      if (
        event.key !== "Enter" ||
        contextMenu !== null ||
        isSiteManagerOpen ||
        tagName === "input" ||
        tagName === "textarea" ||
        tagName === "select" ||
        tagName === "button" ||
        target?.isContentEditable
      ) {
        return;
      }

      if (activePane === "local" && selectedLocalEntries[0]) {
        event.preventDefault();
        void handleSystemOpenLocalEntry(selectedLocalEntries[0]);
        return;
      }

      if (activePane === "remote" && selectedRemoteEntries[0]) {
        event.preventDefault();
        void handleSystemOpenRemoteEntry(selectedRemoteEntries[0]);
        return;
      }

      if (activePane === "favorite" && selectedFavorite) {
        event.preventDefault();
        void handleSystemOpenFavorite(selectedFavorite);
      }
    };

    window.addEventListener("keydown", handleGlobalEnter);
    return () => {
      window.removeEventListener("keydown", handleGlobalEnter);
    };
  }, [
    activePane,
    contextMenu,
    handleSystemOpenFavorite,
    handleSystemOpenLocalEntry,
    handleSystemOpenRemoteEntry,
    isSiteManagerOpen,
    selectedFavorite,
    selectedLocalEntries,
    selectedRemoteEntries,
  ]);

  useEffect(() => {
    const handleFileObjectActionKeydown = (event: KeyboardEvent) => {
      if (
        isEditableKeyboardTarget(event.target) ||
        contextMenu !== null ||
        pathInputContextMenu !== null ||
        isSiteManagerOpen ||
        editingPathTarget !== null ||
        openPathMenuTarget !== null ||
        previewSessionRef.current !== null ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.shiftKey
      ) {
        return;
      }

      if (event.key !== "F2" && event.key !== "Delete") {
        return;
      }

      if (activePane === "local" && selectedLocalEntries.length > 0) {
        event.preventDefault();
        if (event.key === "F2") {
          handleRename("local");
        } else {
          handleDelete("local");
        }
        return;
      }

      if (activePane === "remote" && selectedRemoteEntries.length > 0) {
        event.preventDefault();
        if (event.key === "F2") {
          handleRename("remote");
        } else {
          handleDelete("remote");
        }
        return;
      }

      if (activePane === "favorite" && selectedFavorite) {
        event.preventDefault();
        if (event.key === "F2") {
          handleRenameFavorite(selectedFavorite);
        } else {
          deleteFileAssistantFavorite(selectedFavorite.id);
          setSelectedFavoriteId(null);
        }
      }
    };

    window.addEventListener("keydown", handleFileObjectActionKeydown);
    return () => {
      window.removeEventListener("keydown", handleFileObjectActionKeydown);
    };
  }, [
    activePane,
    contextMenu,
    deleteFileAssistantFavorite,
    editingPathTarget,
    handleDelete,
    handleRename,
    handleRenameFavorite,
    isSiteManagerOpen,
    openPathMenuTarget,
    pathInputContextMenu,
    selectedFavorite,
    selectedLocalEntries,
    selectedRemoteEntries,
  ]);

  useEffect(() => {
    const handleGlobalBackspace = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tagName = target?.tagName?.toLowerCase();
      if (
        event.key !== "Backspace" ||
        contextMenu !== null ||
        isSiteManagerOpen ||
        editingPathTarget !== null ||
        openPathMenuTarget !== null ||
        previewSessionRef.current !== null ||
        tagName === "input" ||
        tagName === "textarea" ||
        tagName === "select" ||
        tagName === "button" ||
        target?.isContentEditable
      ) {
        return;
      }

      if (activePane === "local") {
        event.preventDefault();
        void navigateLocalDirectory(
          getParentPath(localPathRef.current, "local"),
        );
        return;
      }

      if (activePane === "remote" && connectionState?.connected) {
        event.preventDefault();
        void navigateRemoteDirectory(
          getParentPath(remotePathRef.current, "remote"),
        );
      }
    };

    window.addEventListener("keydown", handleGlobalBackspace);
    return () => {
      window.removeEventListener("keydown", handleGlobalBackspace);
    };
  }, [
    activePane,
    connectionState?.connected,
    contextMenu,
    editingPathTarget,
    openPathMenuTarget,
    isSiteManagerOpen,
    navigateLocalDirectory,
    navigateRemoteDirectory,
  ]);

  useEffect(() => {
    const handleQuickLocate = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tagName = target?.tagName?.toLowerCase();
      if (
        event.key.length !== 1 ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.key === " " ||
        contextMenu !== null ||
        isSiteManagerOpen ||
        editingPathTarget !== null ||
        openPathMenuTarget !== null ||
        previewSessionRef.current !== null ||
        tagName === "input" ||
        tagName === "textarea" ||
        tagName === "select" ||
        tagName === "button" ||
        target?.isContentEditable
      ) {
        return;
      }

      const entries =
        activePane === "local"
          ? filteredLocalEntries
          : activePane === "remote"
            ? filteredRemoteEntries
            : [];
      if (entries.length === 0) {
        return;
      }

      if (quickLocateTimerRef.current !== null) {
        window.clearTimeout(quickLocateTimerRef.current);
      }

      quickLocateBufferRef.current =
        `${quickLocateBufferRef.current}${event.key}`.toLowerCase();
      quickLocateTimerRef.current = window.setTimeout(() => {
        quickLocateBufferRef.current = "";
        quickLocateTimerRef.current = null;
      }, 900);

      const keyword = quickLocateBufferRef.current;
      const matchedEntry =
        entries.find((entry) => entry.name.toLowerCase().startsWith(keyword)) ||
        entries.find((entry) => entry.name.toLowerCase().includes(keyword));

      if (!matchedEntry) {
        return;
      }

      event.preventDefault();
      if (activePane === "local") {
        selectionAnchorPathsRef.current.local = matchedEntry.path;
        setSelectedLocalEntries([matchedEntry as LocalEntry]);
        localEntryRowRefsRef.current[matchedEntry.path]?.scrollIntoView({
          block: "center",
          behavior: "smooth",
        });
        return;
      }

      selectionAnchorPathsRef.current.remote = matchedEntry.path;
      setSelectedRemoteEntries([matchedEntry as RemoteEntry]);
      remoteEntryRowRefsRef.current[matchedEntry.path]?.scrollIntoView({
        block: "center",
        behavior: "smooth",
      });
    };

    window.addEventListener("keydown", handleQuickLocate);
    return () => {
      window.removeEventListener("keydown", handleQuickLocate);
    };
  }, [
    activePane,
    contextMenu,
    editingPathTarget,
    filteredLocalEntries,
    filteredRemoteEntries,
    openPathMenuTarget,
    isSiteManagerOpen,
  ]);

  useEffect(() => {
    const handleQuickPreviewKeydown = (event: KeyboardEvent) => {
      const isBlockedTarget = isEditableKeyboardTarget(event.target);

      if (isBlockedTarget || contextMenu !== null || isSiteManagerOpen) {
        return;
      }

      const currentPreview = previewSessionRef.current;
      const shouldHandleSpace = shouldHandleQuickPreviewSpace({
        key: event.key,
        code: event.code,
        isBlockedTarget,
        hasContextMenu: contextMenu !== null,
        isSiteManagerOpen,
        isEditingPath: editingPathTarget !== null,
        previewMode: currentPreview?.previewMode,
      });

      if (!shouldHandleSpace) {
        if (
          (event.key === " " || event.code === "Space") &&
          currentPreview?.previewMode === "modal"
        ) {
          event.preventDefault();
        }
        return;
      }

      if (activePane === "local" && selectedLocalEntries[0]) {
        event.preventDefault();
        void handleQuickPreviewLocalEntry(selectedLocalEntries[0]);
        return;
      }

      if (activePane === "remote" && selectedRemoteEntries[0]) {
        event.preventDefault();
        void handleQuickPreviewRemoteEntry(selectedRemoteEntries[0]);
        return;
      }

      if (activePane === "favorite" && selectedFavorite) {
        event.preventDefault();
        void handleQuickPreviewFavorite(selectedFavorite);
      }
    };

    window.addEventListener("keydown", handleQuickPreviewKeydown);
    return () => {
      window.removeEventListener("keydown", handleQuickPreviewKeydown);
    };
  }, [
    activePane,
    contextMenu,
    editingPathTarget,
    handleQuickPreviewFavorite,
    handleQuickPreviewLocalEntry,
    handleQuickPreviewRemoteEntry,
    isSiteManagerOpen,
    selectedFavorite,
    selectedLocalEntries,
    selectedRemoteEntries,
  ]);

  useEffect(() => {
    const handleCopyPasteKeydown = (event: KeyboardEvent) => {
      if (
        isEditableKeyboardTarget(event.target) ||
        contextMenu !== null ||
        pathInputContextMenu !== null ||
        isSiteManagerOpen ||
        editingPathTarget !== null ||
        previewSessionRef.current !== null
      ) {
        return;
      }

      const isCopy = (event.ctrlKey || event.metaKey) && event.key === "c";
      const isPaste = (event.ctrlKey || event.metaKey) && event.key === "v";

      if (!isCopy && !isPaste) {
        return;
      }

      if (isCopy) {
        const entries =
          activePane === "local"
            ? selectedLocalEntries
            : activePane === "remote"
              ? selectedRemoteEntries
              : [];
        if (!entries.length) {
          return;
        }

        event.preventDefault();
        const source = activePane === "remote" ? "remote" : "local";
        fileClipboardRef.current = {
          source,
          entries: entries.map((entry) => ({
            name: entry.name,
            path: entry.path,
            kind: entry.kind,
          })),
        };
        message.success(
          t("tools.fileAssistant.messages.entriesCopied", {
            count: entries.length,
          }),
        );
        return;
      }

      event.preventDefault();
      void handlePasteClipboardEntries();
    };

    window.addEventListener("keydown", handleCopyPasteKeydown);
    return () => {
      window.removeEventListener("keydown", handleCopyPasteKeydown);
    };
  }, [
    activePane,
    contextMenu,
    editingPathTarget,
    handlePasteClipboardEntries,
    isSiteManagerOpen,
    pathInputContextMenu,
    selectedLocalEntries,
    selectedRemoteEntries,
    t,
  ]);

  useEffect(() => {
    const shortcut = lanAssistantSyncBrowseShortcut.trim().toUpperCase();
    if (!shortcut || activeTool !== "lan-assistant") {
      return;
    }

    const handleSyncBrowseShortcut = (event: KeyboardEvent) => {
      if (
        isEditableKeyboardTarget(event.target) ||
        contextMenu !== null ||
        pathInputContextMenu !== null
      ) {
        return;
      }

      if (formatShortcut(event) !== shortcut) {
        return;
      }

      event.preventDefault();
      setLanAssistantSyncBrowseEnabled(!isSyncBrowseEnabled);
      message.success(
        t(
          !isSyncBrowseEnabled
            ? "tools.fileAssistant.messages.syncBrowseEnabled"
            : "tools.fileAssistant.messages.syncBrowseDisabled",
        ),
      );
    };

    window.addEventListener("keydown", handleSyncBrowseShortcut);
    return () => {
      window.removeEventListener("keydown", handleSyncBrowseShortcut);
    };
  }, [
    activeTool,
    contextMenu,
    isSyncBrowseEnabled,
    lanAssistantSyncBrowseShortcut,
    pathInputContextMenu,
    setLanAssistantSyncBrowseEnabled,
    t,
  ]);

  const handleSyncBrowseShortcutKeydown = useCallback(
    (event: ReactKeyboardEvent<HTMLInputElement>) => {
      event.preventDefault();
      event.stopPropagation();

      if (event.key === "Backspace" || event.key === "Delete") {
        setLanAssistantSyncBrowseShortcut("");
        setSyncBrowseShortcutError(null);
        return;
      }

      const shortcut = formatShortcut(event.nativeEvent);
      if (!shortcut || !validateShortcut(shortcut)) {
        setSyncBrowseShortcutError(
          t("tools.fileAssistant.settings.shortcutInvalid"),
        );
        return;
      }

      setLanAssistantSyncBrowseShortcut(shortcut);
      setSyncBrowseShortcutError(null);
      message.success(t("tools.fileAssistant.settings.shortcutSaved"));
    },
    [setLanAssistantSyncBrowseShortcut, t],
  );

  const handleClearSyncBrowseShortcut = useCallback(() => {
    setLanAssistantSyncBrowseShortcut("");
    setSyncBrowseShortcutError(null);
  }, [setLanAssistantSyncBrowseShortcut]);

  const handleDeleteSelectedSite = () => {
    if (activeSite) {
      void fileAssistantIpc.clearSessionRestore(activeSite.id);
      deleteSite(activeSite.id);
      return;
    }
    message.warning(t("tools.fileAssistant.messages.selectSiteFirst"));
  };

  const togglePane = (pane: "local" | "remote") => {
    setExpandedPane((current) => (current === pane ? null : pane));
  };

  const renderSimpleSmbFields = (site: FileAssistantSite) => {
    const smb = getSiteSmbSettings(site);
    const browser =
      smbShareBrowser?.siteId === site.id ? smbShareBrowser : null;

    if (!isWindowsPlatform) {
      return (
        <>
          <Field label={t("tools.fileAssistant.fields.smbMountPath")}>
            <div className="tools-proto-form__composite">
              <input
                value={smb.mountPath}
                placeholder={t("tools.fileAssistant.placeholders.smbMountPath")}
                className="tools-proto-form__control tools-proto-form__control--composite"
                onChange={(event) =>
                  updateSiteSmbField(site, "mountPath", event.target.value)
                }
              />
              <button
                type="button"
                className="tools-proto-form__addon"
                title={t("tools.fileAssistant.actions.chooseLocal")}
                onClick={() => void handleChooseSmbMountPath(site)}
              >
                <DesktopOutlined />
              </button>
            </div>
          </Field>
          <div className="tools-proto-smb-platform-note">
            {t("tools.fileAssistant.messages.smbMacMountHint")}
          </div>
        </>
      );
    }

    return (
      <>
        <Field label={t("tools.fileAssistant.fields.smbAddress")}>
          <div className="tools-proto-form__composite">
            <input
              value={getSmbAddressValue(site)}
              placeholder={t("tools.fileAssistant.placeholders.smbAddress")}
              className="tools-proto-form__control tools-proto-form__control--composite"
              onChange={(event) =>
                handleSmbAddressChange(site, event.target.value)
              }
            />
            <button
              type="button"
              className="tools-proto-form__addon"
              title={t("tools.fileAssistant.actions.browseSmbShares")}
              disabled={browser?.loading || !site.host.trim()}
              onClick={() => void handleBrowseSmbShares(site)}
            >
              {browser?.loading ? <LoadingOutlined /> : <ApartmentOutlined />}
            </button>
          </div>
        </Field>

        {browser ? (
          <div className="tools-proto-smb-share-list">
            {browser.loading ? (
              <span>{t("common.status.inProgress")}</span>
            ) : browser.error ? (
              <span className="is-error">{browser.error}</span>
            ) : browser.shares.length > 0 ? (
              browser.shares.map((share) => (
                <button
                  key={share.name}
                  type="button"
                  className={
                    share.name === smb.shareName ? "is-active" : undefined
                  }
                  title={share.comment}
                  onClick={() => handleSelectSmbShare(site, share)}
                >
                  <FolderFilled />
                  <span>{share.name}</span>
                </button>
              ))
            ) : (
              <span>{t("tools.fileAssistant.messages.smbNoShares")}</span>
            )}
          </div>
        ) : null}

        <div className="tools-proto-smb-auth">
          <button
            type="button"
            className={smb.authMode === "system" ? "is-active" : undefined}
            onClick={() => handleSmbAuthModeChange(site, "system")}
          >
            {t("tools.fileAssistant.smbAuthMode.system")}
          </button>
          <button
            type="button"
            className={smb.authMode === "account" ? "is-active" : undefined}
            onClick={() => handleSmbAuthModeChange(site, "account")}
          >
            {t("tools.fileAssistant.smbAuthMode.account")}
          </button>
        </div>

        {smb.authMode === "account" ? (
          <div className="tools-proto-form__row tools-proto-form__row--2">
            <Field label={t("tools.fileAssistant.fields.username")}>
              <input
                value={site.username}
                className="tools-proto-form__control"
                onChange={(event) =>
                  updateSiteField(site.id, "username", event.target.value)
                }
              />
            </Field>
            <Field label={t("tools.fileAssistant.fields.password")}>
              <input
                type="password"
                value={site.password}
                className="tools-proto-form__control"
                onChange={(event) =>
                  updateSiteField(site.id, "password", event.target.value)
                }
              />
            </Field>
          </div>
        ) : null}
      </>
    );
  };

  const renderSmbFields = (site: FileAssistantSite) => {
    if (site.connectionType !== "smb") {
      return null;
    }

    const smb = getSiteSmbSettings(site);
    return (
      <>
        <Field label={t("tools.fileAssistant.fields.smbAuthMode")}>
          <select
            value={smb.authMode}
            className="tools-proto-form__control"
            onChange={(event) =>
              handleSmbAuthModeChange(
                site,
                event.target.value as FileAssistantSite["smb"]["authMode"],
              )
            }
          >
            <option value="system">
              {t("tools.fileAssistant.smbAuthMode.system")}
            </option>
            <option value="account">
              {t("tools.fileAssistant.smbAuthMode.account")}
            </option>
          </select>
        </Field>
        <div className="tools-proto-form__row tools-proto-form__row--2">
          <Field label={t("tools.fileAssistant.fields.smbShareName")}>
            <input
              value={smb.shareName}
              placeholder={t("tools.fileAssistant.placeholders.smbShareName")}
              className="tools-proto-form__control"
              onChange={(event) =>
                updateSiteSmbField(site, "shareName", event.target.value)
              }
            />
          </Field>
          <Field label={t("tools.fileAssistant.fields.smbDomain")}>
            <input
              value={smb.domain}
              placeholder={t("tools.fileAssistant.placeholders.smbDomain")}
              className="tools-proto-form__control"
              onChange={(event) =>
                updateSiteSmbField(site, "domain", event.target.value)
              }
            />
          </Field>
        </div>
        <Field label={t("tools.fileAssistant.fields.smbMountPath")}>
          <input
            value={smb.mountPath}
            placeholder={t("tools.fileAssistant.placeholders.smbMountPath")}
            className="tools-proto-form__control"
            onChange={(event) =>
              updateSiteSmbField(site, "mountPath", event.target.value)
            }
          />
        </Field>
      </>
    );
  };

  const renderLanAssistantSettings = () => (
    <div className="tools-proto-settings">
      <section className="tools-proto-settings__section">
        <div className="tools-proto-settings__section-header">
          <div>
            <h4>{t("tools.fileAssistant.settings.lanTitle")}</h4>
          </div>
        </div>

        <div className="tools-proto-settings__card tools-proto-settings__card--shortcut">
          <div className="tools-proto-settings__item tools-proto-settings__item--shortcut">
            <div className="tools-proto-settings__copy">
              <strong>{t("tools.fileAssistant.settings.syncShortcut")}</strong>
              <span>{t("tools.fileAssistant.settings.syncShortcutHint")}</span>
            </div>
            <div className="tools-proto-settings__shortcut-stage">
              <label
                className={`tools-proto-settings__shortcut-shell ${
                  syncBrowseShortcutError ? "is-error" : ""
                }`}
              >
                <KeyOutlined className="tools-proto-settings__shortcut-icon" />
                <input
                  value={lanAssistantSyncBrowseShortcut}
                  readOnly
                  placeholder={t(
                    "tools.fileAssistant.settings.shortcutPlaceholder",
                  )}
                  className="tools-proto-settings__shortcut-input"
                  onKeyDown={handleSyncBrowseShortcutKeydown}
                />
              </label>
              <div className="tools-proto-settings__shortcut-meta">
                <span>
                  {t("tools.fileAssistant.settings.shortcutCaptureHint")}
                </span>
                <button
                  type="button"
                  className="tools-proto-secondary-button"
                  onClick={handleClearSyncBrowseShortcut}
                >
                  {t("tools.fileAssistant.settings.clearShortcut")}
                </button>
              </div>
            </div>
          </div>
          {syncBrowseShortcutError ? (
            <p className="tools-proto-settings__error">
              {syncBrowseShortcutError}
            </p>
          ) : null}
        </div>
      </section>

      <section className="tools-proto-settings__section">
        <div className="tools-proto-settings__section-header">
          <div>
            <h4>{t("tools.fileAssistant.queue.title")}</h4>
          </div>
        </div>

        <section className="tools-proto-queue tools-proto-queue--settings">
          <header className="tools-proto-queue__header">
            <span className="tools-proto-queue__title">
              <ClockCircleFilled />
              <span>{t("tools.fileAssistant.queue.title")}</span>
              <em>{sortedQueueItems.length}</em>
            </span>
          </header>

          <div
            className={`tools-proto-queue__body tools-proto-scrollable ${
              activeScrollAreas.queue ? "is-scroll-active" : ""
            }`}
            onScroll={() => markScrollActivity("queue")}
          >
            <table className="tools-proto-queue__table">
              <thead>
                <tr>
                  <th>{t("tools.fileAssistant.queue.status")}</th>
                  <th>{t("tools.fileAssistant.queue.operationTime")}</th>
                  <th>{t("tools.fileAssistant.queue.taskName")}</th>
                  <th>{t("tools.fileAssistant.queue.transferSize")}</th>
                  <th>{t("tools.fileAssistant.queue.currentStatus")}</th>
                </tr>
              </thead>
              <tbody>
                {sortedQueueItems.length === 0 ? (
                  <tr>
                    <td className="tools-proto-queue__empty" colSpan={5}>
                      {t("common.empty.noData")}
                    </td>
                  </tr>
                ) : (
                  sortedQueueItems.map((queueItem) => (
                    <tr key={queueItem.id}>
                      <td className="tools-proto-queue__status">
                        <QueueStatusIcon status={queueItem.status} />
                      </td>
                      <td>
                        {formatTimeOnly(
                          queueItem.updatedAt || queueItem.createdAt,
                        )}
                      </td>
                      <td>{getQueueTaskLabel(t, queueItem)}</td>
                      <td>
                        {formatBytes(
                          queueItem.totalBytes || queueItem.transferredBytes,
                        )}
                      </td>
                      <td>
                        <div className="tools-proto-queue__current">
                          <span
                            className={`tools-proto-queue__current-text tools-proto-queue__current-text--${queueItem.status}`}
                          >
                            {queueItem.status === "running"
                              ? `${t("tools.fileAssistant.queue.statuses.running")} (${queueItem.progress}%)`
                              : queueItem.error ||
                                t(
                                  `tools.fileAssistant.queue.statuses.${queueItem.status}`,
                                )}
                          </span>
                          {(queueItem.status === "failed" ||
                            queueItem.status === "interrupted") && (
                            <button
                              type="button"
                              className="tools-proto-text-button"
                              onClick={() =>
                                void handleRetryQueueItem(queueItem.id)
                              }
                            >
                              {t("common.actions.retry")}
                            </button>
                          )}
                          {(queueItem.status === "pending" ||
                            queueItem.status === "running") && (
                            <button
                              type="button"
                              className="tools-proto-text-button tools-proto-text-button--danger"
                              onClick={async () => {
                                await fileAssistantIpc.cancelQueueItem(
                                  queueItem.id,
                                );
                                await loadQueue();
                              }}
                            >
                              {t("common.actions.cancel")}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </section>
    </div>
  );

  const renderSettingsContent = () => {
    if (siteManagerSection === "assistant") {
      return renderLanAssistantSettings();
    }

    if (!activeSite) {
      return (
        <div className="tools-proto-modal__empty">
          <div className="tools-proto-modal__empty-stack">
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={t("tools.fileAssistant.empty.selectSite")}
            />
            <button
              type="button"
              className="tools-proto-primary-button"
              onClick={() => handleCreateSite()}
            >
              <PlusOutlined />
              <span>{t("tools.fileAssistant.siteManager.footer.newSite")}</span>
            </button>
          </div>
        </div>
      );
    }

    if (configTab === "general" && siteEditorMode === "simple") {
      return (
        <div className="tools-proto-settings">
          <section className="tools-proto-settings__section">
            <div className="tools-proto-settings__card">
              <div className="tools-proto-form__grid">
                <div className="tools-proto-form__row tools-proto-form__row--2">
                  <Field label={t("tools.fileAssistant.fields.siteName")}>
                    <input
                      value={activeSite.name}
                      className="tools-proto-form__control"
                      onChange={(event) =>
                        updateSiteField(
                          activeSite.id,
                          "name",
                          event.target.value,
                        )
                      }
                    />
                  </Field>
                  <Field label={t("tools.fileAssistant.fields.connectionType")}>
                    <select
                      value={activeSite.connectionType}
                      className="tools-proto-form__control"
                      onChange={(event) =>
                        handleConnectionTypeChange(
                          activeSite,
                          event.target
                            .value as FileAssistantSite["connectionType"],
                        )
                      }
                    >
                      <option value="ftp">FTP</option>
                      <option value="ftps">FTPS</option>
                      <option value="sftp">SFTP</option>
                      <option value="smb">SMB</option>
                    </select>
                  </Field>
                </div>

                {activeSite.connectionType === "smb" ? (
                  renderSimpleSmbFields(activeSite)
                ) : (
                  <>
                    <div className="tools-proto-form__row tools-proto-form__row--host">
                      <Field label={t("tools.fileAssistant.fields.host")}>
                        <input
                          value={activeSite.host}
                          className="tools-proto-form__control"
                          onChange={(event) =>
                            updateSiteField(
                              activeSite.id,
                              "host",
                              event.target.value,
                            )
                          }
                        />
                      </Field>
                      <Field label={t("tools.fileAssistant.fields.port")}>
                        <input
                          value={activeSite.port}
                          className="tools-proto-form__control tools-proto-form__control--center"
                          onChange={(event) =>
                            updateSiteField(
                              activeSite.id,
                              "port",
                              Number(event.target.value || 0) || 0,
                            )
                          }
                        />
                      </Field>
                    </div>

                    <div className="tools-proto-form__row tools-proto-form__row--2">
                      <Field label={t("tools.fileAssistant.fields.username")}>
                        <input
                          value={activeSite.username}
                          className="tools-proto-form__control"
                          onChange={(event) =>
                            updateSiteField(
                              activeSite.id,
                              "username",
                              event.target.value,
                            )
                          }
                        />
                      </Field>
                      <Field label={t("tools.fileAssistant.fields.password")}>
                        <input
                          type="password"
                          value={activeSite.password}
                          className="tools-proto-form__control"
                          onChange={(event) =>
                            updateSiteField(
                              activeSite.id,
                              "password",
                              event.target.value,
                            )
                          }
                        />
                      </Field>
                    </div>

                    <Field label={t("tools.fileAssistant.fields.remotePath")}>
                      <div className="tools-proto-form__composite tools-proto-form__composite--double">
                        <input
                          value={activeSite.remotePath}
                          placeholder={t(
                            "tools.fileAssistant.placeholders.remotePath",
                          )}
                          className="tools-proto-form__control tools-proto-form__control--composite"
                          onChange={(event) =>
                            updateSiteField(
                              activeSite.id,
                              "remotePath",
                              event.target.value,
                            )
                          }
                        />
                        <button
                          type="button"
                          className="tools-proto-form__addon"
                          title={t(
                            "tools.fileAssistant.actions.useCurrentRemote",
                          )}
                          onClick={handleUseCurrentRemoteDirectory}
                        >
                          <FolderOpenOutlined />
                        </button>
                        <button
                          type="button"
                          className="tools-proto-form__addon"
                          title={t("tools.fileAssistant.actions.browseRemote")}
                          onClick={() =>
                            void handleBrowseRemotePathFromSiteManager()
                          }
                        >
                          <ApartmentOutlined />
                        </button>
                      </div>
                    </Field>
                  </>
                )}

                <Field label={t("tools.fileAssistant.fields.localPath")}>
                  <div className="tools-proto-form__composite">
                    <input
                      value={activeSite.localPath}
                      placeholder={t(
                        "tools.fileAssistant.placeholders.localPath",
                      )}
                      className="tools-proto-form__control tools-proto-form__control--composite"
                      onChange={(event) =>
                        updateSiteField(
                          activeSite.id,
                          "localPath",
                          event.target.value,
                        )
                      }
                    />
                    <button
                      type="button"
                      className="tools-proto-form__addon"
                      title={t("tools.fileAssistant.actions.chooseLocal")}
                      onClick={() => void handleChooseLocalDirectory()}
                    >
                      <DesktopOutlined />
                    </button>
                  </div>
                </Field>
              </div>
            </div>
          </section>
        </div>
      );
    }

    if (configTab === "general") {
      return (
        <div className="tools-proto-form__grid">
          <div className="tools-proto-form__row tools-proto-form__row--2">
            <Field label={t("tools.fileAssistant.fields.siteName")}>
              <input
                value={activeSite.name}
                className="tools-proto-form__control"
                onChange={(event) =>
                  updateSiteField(activeSite.id, "name", event.target.value)
                }
              />
            </Field>
            <Field label={t("tools.fileAssistant.fields.connectionType")}>
              <select
                value={activeSite.connectionType}
                className="tools-proto-form__control"
                onChange={(event) =>
                  handleConnectionTypeChange(
                    activeSite,
                    event.target.value as FileAssistantSite["connectionType"],
                  )
                }
              >
                <option value="ftp">FTP</option>
                <option value="ftps">FTPS</option>
                <option value="sftp">SFTP</option>
                <option value="smb">SMB</option>
              </select>
            </Field>
          </div>

          <div className="tools-proto-form__row tools-proto-form__row--host">
            <Field label={t("tools.fileAssistant.fields.host")}>
              <input
                value={activeSite.host}
                className="tools-proto-form__control"
                onChange={(event) =>
                  updateSiteField(activeSite.id, "host", event.target.value)
                }
              />
            </Field>
            <Field label={t("tools.fileAssistant.fields.port")}>
              <input
                value={activeSite.port}
                className="tools-proto-form__control tools-proto-form__control--center"
                onChange={(event) =>
                  updateSiteField(
                    activeSite.id,
                    "port",
                    Number(event.target.value || 0) || 0,
                  )
                }
              />
            </Field>
          </div>

          {renderSmbFields(activeSite)}

          <div className="tools-proto-form__row tools-proto-form__row--3">
            <Field label={t("tools.fileAssistant.fields.loginType")}>
              <select
                value={activeSite.loginType}
                className="tools-proto-form__control"
                onChange={(event) =>
                  updateSiteField(
                    activeSite.id,
                    "loginType",
                    event.target.value as FileAssistantSite["loginType"],
                  )
                }
              >
                <option value="normal">
                  {t("tools.fileAssistant.loginType.normal")}
                </option>
                <option value="anonymous">
                  {t("tools.fileAssistant.loginType.anonymous")}
                </option>
                <option value="ask-password">
                  {t("tools.fileAssistant.loginType.askPassword")}
                </option>
              </select>
            </Field>
            <Field label={t("tools.fileAssistant.fields.username")}>
              <input
                value={activeSite.username}
                className="tools-proto-form__control"
                onChange={(event) =>
                  updateSiteField(activeSite.id, "username", event.target.value)
                }
              />
            </Field>
            <Field label={t("tools.fileAssistant.fields.password")}>
              <input
                type="password"
                value={activeSite.password}
                className="tools-proto-form__control"
                onChange={(event) =>
                  updateSiteField(activeSite.id, "password", event.target.value)
                }
              />
            </Field>
          </div>

          <Field label={t("tools.fileAssistant.fields.remotePath")}>
            <div className="tools-proto-form__composite tools-proto-form__composite--double">
              <input
                value={activeSite.remotePath}
                placeholder={t("tools.fileAssistant.placeholders.remotePath")}
                className="tools-proto-form__control tools-proto-form__control--composite"
                onChange={(event) =>
                  updateSiteField(
                    activeSite.id,
                    "remotePath",
                    event.target.value,
                  )
                }
              />
              <button
                type="button"
                className="tools-proto-form__addon"
                title={t("tools.fileAssistant.actions.useCurrentRemote")}
                onClick={handleUseCurrentRemoteDirectory}
              >
                <FolderOpenOutlined />
              </button>
              <button
                type="button"
                className="tools-proto-form__addon"
                title={t("tools.fileAssistant.actions.browseRemote")}
                onClick={() => void handleBrowseRemotePathFromSiteManager()}
              >
                <ApartmentOutlined />
              </button>
            </div>
          </Field>

          <Field label={t("tools.fileAssistant.fields.localPath")}>
            <div className="tools-proto-form__composite">
              <input
                value={activeSite.localPath}
                placeholder={t("tools.fileAssistant.placeholders.localPath")}
                className="tools-proto-form__control tools-proto-form__control--composite"
                onChange={(event) =>
                  updateSiteField(
                    activeSite.id,
                    "localPath",
                    event.target.value,
                  )
                }
              />
              <button
                type="button"
                className="tools-proto-form__addon"
                title={t("tools.fileAssistant.actions.chooseLocal")}
                onClick={() => void handleChooseLocalDirectory()}
              >
                <DesktopOutlined />
              </button>
            </div>
          </Field>

          <div className="tools-proto-form__row tools-proto-form__row--2">
            <Field label={t("tools.fileAssistant.fields.proxyMode")}>
              <select
                value={activeSite.proxyMode}
                className="tools-proto-form__control"
                onChange={(event) =>
                  updateSiteField(
                    activeSite.id,
                    "proxyMode",
                    event.target.value as FileAssistantSite["proxyMode"],
                  )
                }
              >
                <option value="global">
                  {t("tools.fileAssistant.proxyMode.global")}
                </option>
                <option value="direct">
                  {t("tools.fileAssistant.proxyMode.direct")}
                </option>
              </select>
            </Field>
            <Field label={t("tools.fileAssistant.fields.timezone")}>
              <input
                value={activeSite.timezone}
                className="tools-proto-form__control"
                onChange={(event) =>
                  updateSiteField(activeSite.id, "timezone", event.target.value)
                }
              />
            </Field>
          </div>

          <Field label={t("tools.fileAssistant.fields.comment")}>
            <textarea
              value={activeSite.comment}
              className="tools-proto-form__control tools-proto-form__textarea"
              onChange={(event) =>
                updateSiteField(activeSite.id, "comment", event.target.value)
              }
            />
          </Field>
        </div>
      );
    }

    if (configTab === "options") {
      return (
        <div className="tools-proto-form__grid">
          <Field label={t("tools.fileAssistant.fields.encoding")}>
            <input
              value={activeSite.options.encoding}
              className="tools-proto-form__control"
              onChange={(event) =>
                updateSite(activeSite.id, {
                  options: {
                    ...activeSite.options,
                    encoding: event.target.value,
                  },
                })
              }
            />
          </Field>
          <div className="tools-proto-toggle-grid">
            <button
              type="button"
              className={`tools-proto-toggle ${activeSite.options.showHiddenFiles ? "is-active" : ""}`}
              onClick={() =>
                updateSite(activeSite.id, {
                  options: {
                    ...activeSite.options,
                    showHiddenFiles: !activeSite.options.showHiddenFiles,
                  },
                })
              }
            >
              {activeSite.options.showHiddenFiles
                ? t("tools.fileAssistant.actions.hideHiddenFiles")
                : t("tools.fileAssistant.actions.showHiddenFiles")}
            </button>
            <button
              type="button"
              className={`tools-proto-toggle ${activeSite.options.preserveTimestamps ? "is-active" : ""}`}
              onClick={() =>
                updateSite(activeSite.id, {
                  options: {
                    ...activeSite.options,
                    preserveTimestamps: !activeSite.options.preserveTimestamps,
                  },
                })
              }
            >
              {activeSite.options.preserveTimestamps
                ? t("tools.fileAssistant.actions.disableTimestampPreserve")
                : t("tools.fileAssistant.actions.enableTimestampPreserve")}
            </button>
          </div>
        </div>
      );
    }

    if (configTab === "connection") {
      return (
        <div className="tools-proto-form__grid">
          <Field label={t("tools.fileAssistant.fields.retryCount")}>
            <input
              value={activeSite.connection.retryCount}
              className="tools-proto-form__control"
              onChange={(event) =>
                updateSite(activeSite.id, {
                  connection: {
                    ...activeSite.connection,
                    retryCount: Number(event.target.value || 0) || 0,
                  },
                })
              }
            />
          </Field>
          <Field label={t("tools.fileAssistant.fields.readyTimeoutMs")}>
            <input
              value={activeSite.connection.readyTimeoutMs}
              className="tools-proto-form__control"
              onChange={(event) =>
                updateSite(activeSite.id, {
                  connection: {
                    ...activeSite.connection,
                    readyTimeoutMs: Number(event.target.value || 0) || 0,
                  },
                })
              }
            />
          </Field>
        </div>
      );
    }

    if (configTab === "transfer") {
      return (
        <div className="tools-proto-form__grid">
          <div className="tools-proto-form__row tools-proto-form__row--2">
            <Field label={t("tools.fileAssistant.fields.concurrentTransfers")}>
              <input
                value={activeSite.transfer.concurrentTransfers}
                className="tools-proto-form__control"
                onChange={(event) =>
                  updateSite(activeSite.id, {
                    transfer: {
                      ...activeSite.transfer,
                      concurrentTransfers: Number(event.target.value || 1) || 1,
                    },
                  })
                }
              />
            </Field>
            <Field label={t("tools.fileAssistant.fields.keepAliveSeconds")}>
              <input
                value={activeSite.transfer.keepAliveSeconds}
                className="tools-proto-form__control"
                onChange={(event) =>
                  updateSite(activeSite.id, {
                    transfer: {
                      ...activeSite.transfer,
                      keepAliveSeconds: Number(event.target.value || 0) || 0,
                    },
                  })
                }
              />
            </Field>
          </div>
          <Field label={t("tools.fileAssistant.fields.connectTimeoutMs")}>
            <input
              value={activeSite.transfer.connectTimeoutMs}
              className="tools-proto-form__control"
              onChange={(event) =>
                updateSite(activeSite.id, {
                  transfer: {
                    ...activeSite.transfer,
                    connectTimeoutMs: Number(event.target.value || 0) || 0,
                  },
                })
              }
            />
          </Field>
        </div>
      );
    }

    if (configTab === "ftp") {
      return (
        <div className="tools-proto-form__grid">
          <Field label={t("tools.fileAssistant.fields.initialDirectory")}>
            <input
              value={activeSite.ftp.initialDirectory}
              className="tools-proto-form__control"
              onChange={(event) =>
                updateSite(activeSite.id, {
                  ftp: {
                    ...activeSite.ftp,
                    initialDirectory: event.target.value,
                  },
                })
              }
            />
          </Field>
          <Field label={t("tools.fileAssistant.fields.transferMode")}>
            <select
              value={activeSite.ftp.transferMode}
              className="tools-proto-form__control"
              onChange={(event) =>
                updateSite(activeSite.id, {
                  ftp: {
                    ...activeSite.ftp,
                    transferMode: event.target
                      .value as FileAssistantSite["ftp"]["transferMode"],
                  },
                })
              }
            >
              <option value="auto">AUTO</option>
              <option value="binary">Binary</option>
              <option value="ascii">ASCII</option>
            </select>
          </Field>
        </div>
      );
    }

    if (configTab === "bookmarks") {
      return (
        <div className="tools-proto-bookmarks">
          <button
            type="button"
            className="tools-proto-secondary-button tools-proto-secondary-button--full"
            onClick={() => {
              addBookmark(activeSite.id, {
                name: t("tools.fileAssistant.bookmarks.defaultName", {
                  count: activeSite.bookmarks.length + 1,
                }),
                remotePath: remotePathRef.current || activeSite.remotePath,
                localPath: localPathRef.current || activeSite.localPath,
              });
            }}
          >
            <PlusOutlined />
            <span>{t("tools.fileAssistant.actions.addBookmark")}</span>
          </button>

          {activeSite.bookmarks.length === 0 ? (
            <div className="tools-proto-modal__empty">
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={t("tools.fileAssistant.empty.bookmarks")}
              />
            </div>
          ) : (
            <div className="tools-proto-bookmarks__list">
              {activeSite.bookmarks.map((bookmark) => (
                <div key={bookmark.id} className="tools-proto-bookmark">
                  <input
                    value={bookmark.name}
                    className="tools-proto-form__control"
                    onChange={(event) =>
                      updateBookmark(activeSite.id, bookmark.id, {
                        name: event.target.value,
                      })
                    }
                  />
                  <input
                    value={bookmark.remotePath}
                    className="tools-proto-form__control"
                    onChange={(event) =>
                      updateBookmark(activeSite.id, bookmark.id, {
                        remotePath: event.target.value,
                      })
                    }
                  />
                  <input
                    value={bookmark.localPath}
                    className="tools-proto-form__control"
                    onChange={(event) =>
                      updateBookmark(activeSite.id, bookmark.id, {
                        localPath: event.target.value,
                      })
                    }
                  />
                  <button
                    type="button"
                    className="tools-proto-text-button tools-proto-text-button--danger"
                    onClick={() => deleteBookmark(activeSite.id, bookmark.id)}
                  >
                    {t("common.actions.delete")}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    return (
      <div className="tools-proto-stats">
        <div className="tools-proto-stat">
          <span>{t("tools.fileAssistant.stats.createdAt")}</span>
          <strong>{formatDateTime(activeSite.stats.createdAt)}</strong>
        </div>
        <div className="tools-proto-stat">
          <span>{t("tools.fileAssistant.stats.updatedAt")}</span>
          <strong>{formatDateTime(activeSite.stats.updatedAt)}</strong>
        </div>
        <div className="tools-proto-stat">
          <span>{t("tools.fileAssistant.stats.lastConnectedAt")}</span>
          <strong>{formatDateTime(activeSite.stats.lastConnectedAt)}</strong>
        </div>
        <div className="tools-proto-stat">
          <span>{t("tools.fileAssistant.stats.connectCount")}</span>
          <strong>{activeSite.stats.connectCount}</strong>
        </div>
      </div>
    );
  };

  const renderPathMenu = (target: "local" | "remote") => {
    const isLocal = target === "local";
    const shortcuts = isLocal
      ? localPathShortcuts
      : remotePathShortcuts.filter(
          (shortcut) => shortcut.siteId === (activeSite?.id || ""),
        );
    const defaultRemoteShortcut =
      !isLocal && activeSite?.remotePath
        ? {
            id: `remote-default-${activeSite.id}`,
            path: activeSite.remotePath,
            label: getShortcutLabelFromPath(activeSite.remotePath),
            createdAt: activeSite.stats.updatedAt,
            siteId: activeSite.id,
            isDefault: true,
          }
        : null;
    const visibleShortcuts = (() => {
      if (!defaultRemoteShortcut) {
        return shortcuts.map((shortcut) => ({ ...shortcut, isDefault: false }));
      }

      const hasDuplicate = shortcuts.some(
        (shortcut) =>
          shortcut.path.trim().toLowerCase() ===
          defaultRemoteShortcut.path.trim().toLowerCase(),
      );
      return [
        { ...defaultRemoteShortcut, label: defaultRemoteShortcut.path },
        ...(!hasDuplicate
          ? shortcuts.map((shortcut) => ({ ...shortcut, isDefault: false }))
          : shortcuts
              .filter(
                (shortcut) =>
                  shortcut.path.trim().toLowerCase() !==
                  defaultRemoteShortcut.path.trim().toLowerCase(),
              )
              .map((shortcut) => ({ ...shortcut, isDefault: false }))),
      ];
    })();

    if (openPathMenuTarget !== target) {
      return null;
    }

    return (
      <div
        className="tools-proto-local-path-menu"
        onClick={(event) => event.stopPropagation()}
        onMouseDown={(event) => event.stopPropagation()}
        onMouseEnter={cancelLocalPathMenuClose}
        onMouseLeave={schedulePathMenuClose}
      >
        <button
          type="button"
          className="tools-proto-local-path-menu__action"
          onMouseDown={(event) => {
            event.preventDefault();
            event.stopPropagation();
          }}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            if (isLocal) {
              handleAddCurrentLocalShortcut();
            } else {
              handleAddCurrentRemoteShortcut();
            }
          }}
        >
          <PushpinFilled />
          <span>{t("tools.fileAssistant.localPathMenu.pinCurrent")}</span>
        </button>

        {isLocal ? (
          <button
            type="button"
            className="tools-proto-local-path-menu__action"
            onMouseDown={(event) => {
              event.preventDefault();
              event.stopPropagation();
            }}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              void handleChooseLocalDirectoryFromMenu();
            }}
          >
            <FolderOpenOutlined />
            <span>
              {t("tools.fileAssistant.localPathMenu.chooseDirectory")}
            </span>
          </button>
        ) : null}

        {isLocal && isWindowsPlatform ? (
          <>
            <div className="tools-proto-local-path-menu__section-title">
              {t("tools.fileAssistant.localPathMenu.systemDrives")}
            </div>
            <div className="tools-proto-local-path-menu__list">
              {isLocalDrivesLoading ? (
                <div className="tools-proto-local-path-menu__empty">
                  {t("common.status.inProgress")}
                </div>
              ) : localDrives.length > 0 ? (
                localDrives.map((drive) => (
                  <button
                    key={drive.path}
                    type="button"
                    className="tools-proto-local-path-menu__item"
                    title={drive.path}
                    onMouseDown={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                    }}
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      void handleOpenLocalShortcut(drive.path);
                    }}
                  >
                    <span className="tools-proto-local-path-menu__item-icon">
                      {nativeIconMap[drive.path] ? (
                        <img
                          src={nativeIconMap[drive.path]}
                          alt=""
                          className="tools-proto-entry-icon tools-proto-entry-icon--native"
                        />
                      ) : (
                        <DesktopOutlined />
                      )}
                    </span>
                    <span className="tools-proto-local-path-menu__item-text">
                      {drive.label}
                    </span>
                  </button>
                ))
              ) : (
                <div className="tools-proto-local-path-menu__empty">
                  {t("tools.fileAssistant.localPathMenu.emptyDrives")}
                </div>
              )}
            </div>
          </>
        ) : null}

        {(isLocal ? isWindowsPlatform : false) && shortcuts.length > 0 ? (
          <div className="tools-proto-local-path-menu__divider" />
        ) : null}

        <div className="tools-proto-local-path-menu__section-title">
          {t("tools.fileAssistant.localPathMenu.shortcutSection")}
        </div>
        <div className="tools-proto-local-path-menu__list">
          {visibleShortcuts.length > 0 ? (
            visibleShortcuts.map((shortcut) => (
              <div
                key={shortcut.id}
                className="tools-proto-local-path-menu__item-row"
              >
                <button
                  type="button"
                  className="tools-proto-local-path-menu__item"
                  title={shortcut.path}
                  onMouseDown={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                  }}
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    if (isLocal) {
                      void handleOpenLocalShortcut(shortcut.path);
                    } else {
                      void handleOpenRemoteShortcut(shortcut.path);
                    }
                  }}
                >
                  <span className="tools-proto-local-path-menu__item-icon">
                    {isLocal && nativeIconMap[shortcut.path] ? (
                      <img
                        src={nativeIconMap[shortcut.path]}
                        alt=""
                        className="tools-proto-entry-icon tools-proto-entry-icon--native"
                      />
                    ) : (
                      <FolderFilled />
                    )}
                  </span>
                  <span className="tools-proto-local-path-menu__item-text">
                    {shortcut.label}
                  </span>
                </button>
                <button
                  type="button"
                  className="tools-proto-local-path-menu__remove"
                  title={t("common.actions.delete")}
                  disabled={Boolean(shortcut.isDefault)}
                  onMouseDown={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                  }}
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    if (shortcut.isDefault) {
                      return;
                    }
                    if (isLocal) {
                      handleRemoveLocalShortcut(shortcut);
                    } else {
                      handleRemoveRemoteShortcut(shortcut);
                    }
                  }}
                >
                  <CloseOutlined />
                </button>
              </div>
            ))
          ) : (
            <div className="tools-proto-local-path-menu__empty">
              {t("tools.fileAssistant.localPathMenu.emptyShortcuts")}
            </div>
          )}
        </div>
      </div>
    );
  };

  const getTransferSummaryText = (summary: TransferAnimationSummary) =>
    t(
      summary.phase === "preparing"
        ? summary.direction === "upload"
          ? "tools.fileAssistant.queue.preparingUploadSummary"
          : "tools.fileAssistant.queue.preparingDownloadSummary"
        : summary.direction === "upload"
          ? "tools.fileAssistant.queue.currentUploadSummary"
          : "tools.fileAssistant.queue.currentDownloadSummary",
      { count: summary.count },
    );

  const getTransferProgressText = (summary: TransferAnimationSummary) => {
    if (summary.phase === "preparing") {
      return t("tools.fileAssistant.queue.preparing");
    }
    if (!summary.totalBytes) {
      return `${summary.progress}%`;
    }

    return `${summary.progress}% (${formatBytes(summary.transferredBytes)} / ${formatBytes(summary.totalBytes)})`;
  };

  const renderFileDiffLegend = () => (
    <div
      className="tools-proto-diff-legend"
      aria-label={t("tools.fileAssistant.diff.legendLabel")}
    >
      <span className="tools-proto-diff-legend__item">
        <span className="tools-proto-diff-legend__dot tools-proto-diff-legend__dot--older" />
        {t("tools.fileAssistant.diff.older")}
      </span>
      <span className="tools-proto-diff-legend__item">
        <span className="tools-proto-diff-legend__dot tools-proto-diff-legend__dot--newer" />
        {t("tools.fileAssistant.diff.newer")}
      </span>
      <span className="tools-proto-diff-legend__item">
        <span className="tools-proto-diff-legend__dot tools-proto-diff-legend__dot--equal" />
        {t("tools.fileAssistant.diff.equal")}
      </span>
    </div>
  );

  const renderTransferAnimation = (summary: TransferAnimationSummary) => (
    <div
      className={`tools-proto-transfer-float tools-proto-transfer-float--${summary.direction} tools-proto-transfer-float--${summary.phase}`}
      role="status"
      aria-live="polite"
    >
      <div className="tools-proto-transfer-float__title">
        {getTransferSummaryText(summary)}
      </div>
      <div className="tools-proto-transfer-float__route" aria-hidden="true">
        <span className="tools-proto-transfer-float__device tools-proto-transfer-float__device--local">
          <DesktopOutlined />
        </span>
        <span className="tools-proto-transfer-float__track">
          <span />
        </span>
        <span className="tools-proto-transfer-float__device tools-proto-transfer-float__device--remote">
          <DatabaseOutlined />
        </span>
      </div>
      <div className="tools-proto-transfer-float__progress-text">
        {getTransferProgressText(summary)}
      </div>
      <div className="tools-proto-transfer-progress">
        <span style={{ width: `${summary.progress}%` }} />
      </div>
    </div>
  );

  const renderFilePanel = ({
    title,
    icon,
    target,
    entries,
    selectedEntries,
    currentPath,
    canGoBack,
    canGoForward,
    onBack,
    onForward,
    onUp,
    onToggleExpand,
    pathInputValue,
    onPathInputChange,
    onPathInputSubmit,
    onPathSegmentClick,
    onRowSelect,
    onRowContextMenu,
    onRowOpen,
    onPanelDragOver,
    onPanelDragLeave,
    onPanelDrop,
    onPanelContextMenu,
    isDropActive = false,
    enableRowDrag = false,
    onRowDragStart,
    onRowDragEnd,
    onRowDrop,
    onParentDrop,
    headerActions,
    emptyState,
    emptyPathAction,
    entryDiffStates,
    showDiffLegend = false,
  }: {
    title: string;
    icon: ReactNode;
    target: "local" | "remote";
    entries: Array<LocalEntry | RemoteEntry>;
    selectedEntries: Array<LocalEntry | RemoteEntry>;
    currentPath: string;
    canGoBack: boolean;
    canGoForward: boolean;
    onBack: () => Promise<void> | void;
    onForward: () => Promise<void> | void;
    onUp: () => Promise<void> | void;
    onToggleExpand: () => void;
    pathInputValue: string;
    onPathInputChange: (value: string) => void;
    onPathInputSubmit: () => Promise<void> | void;
    onPathSegmentClick?: (path: string) => Promise<void> | void;
    onRowSelect: (
      entry: LocalEntry | RemoteEntry,
      event?: FilePanelSelectionEvent,
    ) => void;
    onRowContextMenu: (
      entry: LocalEntry | RemoteEntry,
      event: MouseEvent<HTMLTableRowElement>,
    ) => void;
    onRowOpen: (entry: LocalEntry | RemoteEntry) => Promise<void> | void;
    onPanelDragOver?: (event: DragEvent<HTMLElement>) => void;
    onPanelDragLeave?: (event: DragEvent<HTMLElement>) => void;
    onPanelDrop?: (event: DragEvent<HTMLElement>) => void;
    onPanelContextMenu?: (event: MouseEvent<HTMLDivElement>) => void;
    isDropActive?: boolean;
    enableRowDrag?: boolean;
    onRowDragStart?: (
      entry: LocalEntry | RemoteEntry,
      event: DragEvent<HTMLTableRowElement>,
    ) => void;
    onRowDragEnd?: () => void;
    onRowDrop?: (
      entry: LocalEntry | RemoteEntry,
      event: DragEvent<HTMLTableRowElement>,
    ) => void;
    onParentDrop?: (
      parentPath: string,
      event: DragEvent<HTMLDivElement>,
    ) => void;
    headerActions?: ReactNode;
    emptyState?: ReactNode;
    emptyPathAction?: {
      icon?: ReactNode;
      label: string;
      onClick: () => void;
    };
    entryDiffStates?: Map<string, FileSyncDiffState>;
    showDiffLegend?: boolean;
  }) => {
    const isExpanded = expandedPane === target;
    const isCollapsed = expandedPane && expandedPane !== target;
    const selectionPaths = selectedEntries.map((entry) => entry.path);
    const isPathEditing = editingPathTarget === target;
    const pathSegments = currentPath
      ? target === "local"
        ? getLocalPathSegments(currentPath)
        : getRemotePathSegments(currentPath)
      : [];
    const columnWidths = getAdaptiveFileTableColumnWidths(
      fileAssistantColumnWidths[target],
      filePanelBodyWidths[target],
    );
    const tableMinWidth = getFileTableWidthTotal(columnWidths);
    const scrollAreaActive = Boolean(activeScrollAreas[target]);
    const shouldShowPathMenu = openPathMenuTarget === target;
    const isPathHovered = hoveredPathTarget === target;
    const shouldShowBreadcrumbs =
      !isPathEditing &&
      isPathHovered &&
      pathSegments.length > 0 &&
      !shouldShowPathMenu;
    const isActivePanel = activePane === target;
    const currentSort = filePanelSort[target];
    const bodyRef = target === "local" ? localPanelBodyRef : remotePanelBodyRef;
    const parentDirectoryPath = currentPath
      ? getParentPath(currentPath, target)
      : "";
    const activeInternalTransferSource =
      internalTransferDragPayload?.source || parentDropDragSource;
    const canDropToParent =
      Boolean(onParentDrop) &&
      Boolean(parentDirectoryPath) &&
      parentDirectoryPath !== currentPath &&
      activeInternalTransferSource === target;
    const isParentDropActive = activeParentDropTarget === target;

    return (
      <section
        className={`tools-proto-panel ${isExpanded ? "is-expanded" : ""} ${isCollapsed ? "is-collapsed" : ""} ${isDropActive ? "is-drop-active" : ""} ${isActivePanel ? "is-active" : ""}`}
        onMouseEnter={() => setActivePane(target)}
        onClick={() => {
          setActivePane(target);
          focusToolsPage();
        }}
        onDragOver={onPanelDragOver}
        onDragLeave={onPanelDragLeave}
        onDrop={onPanelDrop}
      >
        <header className="tools-proto-panel__header">
          <div className="tools-proto-panel__heading">
            <div className="tools-proto-panel__title">
              <span className="tools-proto-panel__title-icon">{icon}</span>
              <h2>{title}</h2>
            </div>
            <div className="tools-proto-panel__heading-actions">
              {headerActions}
              <button
                type="button"
                className="tools-proto-text-button"
                onClick={onToggleExpand}
                title={
                  isExpanded
                    ? t("tools.fileAssistant.paneActions.collapse")
                    : t("tools.fileAssistant.paneActions.expand")
                }
              >
                {isExpanded ? (
                  <FullscreenExitOutlined />
                ) : (
                  <FullscreenOutlined />
                )}
              </button>
            </div>
          </div>

          <div className="tools-proto-panel__nav">
            <div className="tools-proto-panel__nav-buttons">
              <button
                type="button"
                className="tools-proto-icon-button"
                onClick={() => void onBack()}
                disabled={!canGoBack}
              >
                <ArrowLeftOutlined />
              </button>
              <button
                type="button"
                className="tools-proto-icon-button"
                onClick={() => void onForward()}
                disabled={!canGoForward}
              >
                <ArrowRightOutlined />
              </button>
              <button
                type="button"
                className="tools-proto-icon-button"
                onClick={() => void onUp()}
              >
                <ArrowUpOutlined />
              </button>
            </div>
            <div className="tools-proto-panel__path">
              <button
                type="button"
                className={`tools-proto-panel__path-icon tools-proto-panel__path-icon-button ${
                  shouldShowPathMenu ? "is-active" : ""
                }`}
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  setActivePane(target);
                  if (shouldShowPathMenu) {
                    setOpenPathMenuTarget(null);
                  } else {
                    openPathMenu(target);
                  }
                }}
                onMouseEnter={() => {
                  setActivePane(target);
                  openPathMenu(target);
                }}
                onMouseLeave={() => {
                  schedulePathMenuClose();
                }}
              >
                {target === "local" ? <FolderFilled /> : <ApartmentOutlined />}
              </button>
              {shouldShowPathMenu ? renderPathMenu(target) : null}
              <div
                className="tools-proto-panel__path-main"
                onMouseLeave={() =>
                  setHoveredPathTarget((current) =>
                    current === target ? null : current,
                  )
                }
                onClick={(event) => {
                  event.stopPropagation();
                  if (!isPathEditing && !(!currentPath && emptyPathAction)) {
                    setEditingPathTarget(target);
                  }
                }}
              >
                {isPathEditing ? (
                  <input
                    ref={(node) => {
                      if (target === "local") {
                        localPathInputRef.current = node;
                      } else {
                        remotePathInputRef.current = node;
                      }
                    }}
                    value={pathInputValue}
                    autoFocus
                    className="tools-proto-panel__path-input"
                    placeholder={
                      currentPath ||
                      (target === "local"
                        ? "--"
                        : t("tools.fileAssistant.statusHint.notConnected"))
                    }
                    onBlur={() => setEditingPathTarget(null)}
                    onChange={(event) => onPathInputChange(event.target.value)}
                    onClick={(event) => event.stopPropagation()}
                    onContextMenu={(event) =>
                      handlePathInputContextMenu(target, event)
                    }
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        void onPathInputSubmit();
                        setEditingPathTarget(null);
                      }
                      if (event.key === "Escape") {
                        setEditingPathTarget(null);
                      }
                    }}
                  />
                ) : shouldShowBreadcrumbs ? (
                  <div
                    className="tools-proto-panel__breadcrumbs"
                    onClick={(event) => event.stopPropagation()}
                  >
                    {pathSegments.map((segment, index) => (
                      <div
                        key={segment.key}
                        className="tools-proto-panel__breadcrumb-item"
                      >
                        <button
                          type="button"
                          className="tools-proto-panel__breadcrumb"
                          title={segment.path}
                          onClick={(event) => {
                            event.stopPropagation();
                            void onPathSegmentClick?.(segment.path);
                          }}
                        >
                          {segment.label}
                        </button>
                        {index < pathSegments.length - 1 ? (
                          <span className="tools-proto-panel__breadcrumb-separator">
                            /
                          </span>
                        ) : null}
                      </div>
                    ))}
                  </div>
                ) : !currentPath && emptyPathAction ? (
                  <button
                    type="button"
                    className="tools-proto-panel__path-text tools-proto-panel__path-text--action"
                    onClick={(event) => {
                      event.stopPropagation();
                      emptyPathAction.onClick();
                    }}
                  >
                    {emptyPathAction.icon ? (
                      <span className="tools-proto-panel__path-text-icon">
                        {emptyPathAction.icon}
                      </span>
                    ) : null}
                    <span>{emptyPathAction.label}</span>
                  </button>
                ) : (
                  <span
                    className="tools-proto-panel__path-text"
                    title={currentPath}
                    onMouseEnter={() => setHoveredPathTarget(target)}
                    onMouseDown={(event) => event.stopPropagation()}
                    onClick={(event) => event.stopPropagation()}
                  >
                    <span className="tools-proto-panel__path-value">
                      {currentPath ||
                        (target === "local"
                          ? "--"
                          : t("tools.fileAssistant.statusHint.notConnected"))}
                    </span>
                  </span>
                )}
              </div>
            </div>
          </div>
        </header>

        <div
          ref={bodyRef}
          data-file-panel-target={target}
          className={`tools-proto-panel__body tools-proto-scrollable ${
            scrollAreaActive ? "is-scroll-active" : ""
          }`}
          onScroll={() => markScrollActivity(target)}
          onMouseDown={(event) => beginDragSelection(target, event)}
          onContextMenu={onPanelContextMenu}
        >
          {canDropToParent ? (
            <div
              data-file-parent-drop-target={target}
              className={`tools-proto-parent-drop ${
                isParentDropActive ? "is-active" : ""
              }`}
              onMouseDown={(event) => event.stopPropagation()}
              onDragOver={(event) => {
                if (
                  activeInternalTransferSource !== target ||
                  !hasInternalTransferDragPayload(event.dataTransfer)
                ) {
                  return;
                }
                event.preventDefault();
                event.stopPropagation();
                event.dataTransfer.dropEffect = "move";
                setActiveParentDropTarget(target);
              }}
              onDragLeave={(event) => {
                if (
                  event.currentTarget.contains(
                    event.relatedTarget as Node | null,
                  )
                ) {
                  return;
                }
                setActiveParentDropTarget((current) =>
                  current === target ? null : current,
                );
              }}
              onDrop={(event) => {
                event.preventDefault();
                event.stopPropagation();
                setActiveParentDropTarget(null);
                onParentDrop?.(parentDirectoryPath, event);
              }}
            >
              <span className="tools-proto-parent-drop__icon">
                <ArrowUpOutlined />
              </span>
              <span className="tools-proto-parent-drop__text">
                <strong>{t("tools.fileAssistant.parentDrop.title")}</strong>
                <small title={parentDirectoryPath}>
                  {t("tools.fileAssistant.parentDrop.description", {
                    path:
                      getPathLeafName(parentDirectoryPath) ||
                      parentDirectoryPath,
                  })}
                </small>
              </span>
            </div>
          ) : null}
          <table
            className="tools-proto-table"
            style={{ minWidth: `${tableMinWidth}px` }}
          >
            <colgroup>
              {FILE_TABLE_COLUMNS.map((column) => (
                <col
                  key={column}
                  style={{ width: `${columnWidths[column]}px` }}
                />
              ))}
            </colgroup>
            <thead>
              <tr>
                {FILE_TABLE_COLUMNS.map((column) => (
                  <th
                    key={column}
                    className={`tools-proto-table__head tools-proto-table__head--${column} ${
                      resizingFileColumn?.target === target &&
                      resizingFileColumn.column === column
                        ? "is-resizing"
                        : ""
                    }`}
                    aria-sort={
                      currentSort.column === column
                        ? currentSort.direction === "asc"
                          ? "ascending"
                          : "descending"
                        : "none"
                    }
                  >
                    <div className="tools-proto-table__head-inner">
                      <button
                        type="button"
                        className={`tools-proto-table__sort-button ${
                          currentSort.column === column ? "is-active" : ""
                        }`}
                        onClick={() => handleFilePanelSort(target, column)}
                      >
                        <span>{t(FILE_TABLE_COLUMN_LABEL_KEYS[column])}</span>
                        <span className="tools-proto-table__sort-icon">
                          {currentSort.column === column ? (
                            currentSort.direction === "asc" ? (
                              <CaretUpOutlined />
                            ) : (
                              <CaretDownOutlined />
                            )
                          ) : null}
                        </span>
                      </button>
                      <span
                        className="tools-proto-table__resizer"
                        onMouseDown={(event) =>
                          handleColumnResizeStart(
                            target,
                            column,
                            event,
                            columnWidths[column],
                          )
                        }
                      />
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => {
                const isSelected = selectionPaths.includes(entry.path);
                const diffState = entryDiffStates?.get(entry.path) || "none";
                const diffCellClassName = getFileDiffCellClassName(diffState);
                const isRenamingEntry =
                  inlineRenameTarget?.scope === "file-panel" &&
                  inlineRenameTarget.pane === target &&
                  inlineRenameTarget.path === entry.path;
                const canDragRow = Boolean(enableRowDrag && !isRenamingEntry);
                const isDraggingRow = Boolean(
                  internalTransferDragPayload?.source === target &&
                    internalTransferDragPayload.entries.some(
                      (item) => item.path === entry.path,
                    ),
                );
                return (
                  <tr
                    key={entry.path}
                    data-file-entry-row="true"
                    data-file-panel-target={target}
                    data-file-entry-path={entry.path}
                    data-file-entry-kind={entry.kind}
                    ref={(node) => {
                      const refs =
                        target === "local"
                          ? localEntryRowRefsRef.current
                          : remoteEntryRowRefsRef.current;
                      if (node) {
                        refs[entry.path] = node;
                      } else {
                        delete refs[entry.path];
                      }
                    }}
                    className={[
                      isSelected ? "is-selected" : "",
                      canDragRow ? "is-draggable" : "",
                      isDraggingRow ? "is-dragging" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    draggable={false}
                    onClick={(event) => {
                      if (isDragSelectingRef.current) {
                        return;
                      }
                      onRowSelect(entry, event);
                    }}
                    onContextMenu={(event) => onRowContextMenu(entry, event)}
                    onDoubleClick={() => {
                      void onRowOpen(entry);
                    }}
                    onMouseDown={(event) => {
                      if (canDragRow) {
                        handleFileRowMouseDown(target, entry, event);
                      }
                    }}
                    onDragStart={(event) => {
                      if (!canDragRow) {
                        event.preventDefault();
                        event.stopPropagation();
                        return;
                      }
                      onRowDragStart?.(entry, event);
                    }}
                    onDragEnd={() => onRowDragEnd?.()}
                    onDragOver={(event) => {
                      if (entry.kind !== "directory") return;
                      if (!hasInternalTransferDragPayload(event.dataTransfer)) {
                        return;
                      }
                      event.preventDefault();
                      event.dataTransfer.dropEffect = "move";
                    }}
                    onDrop={(event) => onRowDrop?.(entry, event)}
                  >
                    <td className="tools-proto-table__cell tools-proto-table__cell--name">
                      <div className="tools-proto-entry">
                        <EntryIcon
                          entry={{
                            ...entry,
                            nativeIcon:
                              target === "local" && entry.kind !== "directory"
                                ? nativeIconMap[entry.path]
                                : target === "remote" &&
                                    entry.kind !== "directory"
                                  ? nativeIconByExtension[
                                      getFileIconExtension(entry.name)
                                    ]
                                  : undefined,
                          }}
                        />
                        {isRenamingEntry ? (
                          renderInlineRenameInput()
                        ) : (
                          <span title={entry.path}>
                            {renderHighlightedText(entry.name, searchTokens)}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="tools-proto-table__cell tools-proto-table__cell--type">
                      <span
                        className="tools-proto-table__cell-text"
                        title={getEntryTypeLabel(entry, t)}
                      >
                        {getEntryTypeLabel(entry, t)}
                      </span>
                    </td>
                    <td className="tools-proto-table__cell tools-proto-table__cell--modifiedAt">
                      <span
                        className={`tools-proto-table__cell-text ${diffCellClassName}`}
                        title={formatDateTime(entry.modifiedAt)}
                      >
                        {formatDateTime(entry.modifiedAt)}
                      </span>
                    </td>
                    <td className="tools-proto-table__cell tools-proto-table__cell--size is-right">
                      <span
                        className={`tools-proto-table__cell-text ${diffCellClassName}`}
                        title={getEntrySizeLabel(entry)}
                      >
                        {getEntrySizeLabel(entry)}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {entries.length === 0
            ? emptyState || (
                <div className="tools-proto-panel__hint">
                  <ApartmentOutlined />
                  <p>
                    {target === "remote"
                      ? connectionState?.connected
                        ? t("common.empty.noData")
                        : t("tools.fileAssistant.statusHint.watching")
                      : t("common.empty.noData")}
                  </p>
                </div>
              )
            : null}
          {showDiffLegend ? renderFileDiffLegend() : null}
          {dragSelection?.target === target ? (
            <div
              className="tools-proto-selection-marquee"
              style={{
                left: `${Math.min(dragSelection.startX, dragSelection.currentX)}px`,
                top: `${Math.min(dragSelection.startY, dragSelection.currentY)}px`,
                width: `${Math.abs(dragSelection.currentX - dragSelection.startX)}px`,
                height: `${Math.abs(dragSelection.currentY - dragSelection.startY)}px`,
              }}
            />
          ) : null}
        </div>
      </section>
    );
  };

  const renderFavoriteItems = (
    items: LocalFavoriteItem[],
    options?: {
      emptyLabel?: string;
      section?: "pinned" | "folders" | "files";
    },
  ) => {
    if (items.length === 0 && options?.emptyLabel) {
      return (
        <div className="tools-proto-favorites__section-empty">
          {options.emptyLabel}
        </div>
      );
    }

    return items.map((favorite) => {
      const isAvailable = favoriteAvailability[favorite.id] !== false;
      const displayName = favorite.alias || favorite.name;
      const isSelected = selectedFavoriteId === favorite.id;
      const isRenamingFavorite =
        inlineRenameTarget?.scope === "favorite" &&
        inlineRenameTarget.favoriteId === favorite.id;

      return (
        <article
          key={favorite.id}
          className={`tools-proto-favorite-card ${
            isAvailable ? "" : "is-missing"
          } ${isSelected ? "is-selected" : ""} ${
            draggingFavoriteId === favorite.id ? "is-dragging" : ""
          } ${favoriteDropTargetId === favorite.id ? "is-drop-target" : ""}`}
          draggable={isAvailable && !isRenamingFavorite}
          title={[
            displayName,
            favorite.sourcePath,
            isAvailable
              ? null
              : t("tools.fileAssistant.favorites.status.missing"),
          ]
            .filter(Boolean)
            .join("\n")}
          onClick={() => {
            setActivePane("favorite");
            setSelectedFavoriteId(favorite.id);
            focusToolsPage();
          }}
          onDoubleClick={() => void handleFavoriteOpen(favorite)}
          onContextMenu={(event) => {
            event.preventDefault();
            setActivePane("favorite");
            setSelectedFavoriteId(favorite.id);
            setContextMenu({
              x: event.clientX,
              y: event.clientY,
              pane: "favorite",
              entry: favorite,
            });
          }}
          onDragStart={(event) => {
            if (isRenamingFavorite) {
              event.preventDefault();
              event.stopPropagation();
              return;
            }
            setActivePane("favorite");
            setSelectedFavoriteId(favorite.id);
            setDraggingFavoriteId(favorite.id);
            event.dataTransfer.effectAllowed = "copyMove";
            event.dataTransfer.setData(FAVORITE_REORDER_MIME, favorite.id);
            event.dataTransfer.setData(
              "application/x-qiuge-favorite-entry",
              JSON.stringify([favorite.sourcePath]),
            );
          }}
          onDragOver={(event) => {
            const sourceFavoriteId = event.dataTransfer.getData(
              FAVORITE_REORDER_MIME,
            );
            if (!sourceFavoriteId || sourceFavoriteId === favorite.id) {
              return;
            }
            event.preventDefault();
            event.stopPropagation();
            event.dataTransfer.dropEffect = "move";
            setFavoriteDropTargetId(favorite.id);
          }}
          onDragLeave={(event) => {
            if (
              (event.currentTarget as HTMLElement).contains(
                event.relatedTarget as Node | null,
              )
            ) {
              return;
            }
            setFavoriteDropTargetId((current) =>
              current === favorite.id ? null : current,
            );
          }}
          onDrop={(event) => {
            event.preventDefault();
            event.stopPropagation();
            const sourceFavoriteId = event.dataTransfer.getData(
              FAVORITE_REORDER_MIME,
            );
            setFavoriteDropTargetId(null);
            if (sourceFavoriteId) {
              updateFileAssistantFavorite(sourceFavoriteId, {
                isPinned: options?.section === "pinned",
              });
            }
            handleFavoriteReorder(sourceFavoriteId, favorite.id);
          }}
          onDragEnd={() => {
            setDraggingFavoriteId(null);
            setFavoriteDropTargetId(null);
          }}
        >
          <div className="tools-proto-favorite-card__meta">
            <span className="tools-proto-favorite-card__icon">
              <EntryIcon
                entry={{
                  name: favorite.name,
                  path: favorite.sourcePath,
                  kind: favorite.kind,
                  size: 0,
                  nativeIcon:
                    favorite.kind !== "directory"
                      ? nativeIconMap[favorite.sourcePath]
                      : undefined,
                }}
              />
            </span>
            <div className="tools-proto-favorite-card__text">
              {isRenamingFavorite ? (
                renderInlineRenameInput()
              ) : (
                <strong>
                  {renderHighlightedText(displayName, searchTokens)}
                </strong>
              )}
            </div>
          </div>
          {!isAvailable ? (
            <div className="tools-proto-favorite-card__badge">
              {t("tools.fileAssistant.favorites.status.missing")}
            </div>
          ) : null}
        </article>
      );
    });
  };

  const renderFavoritesPanel = () => (
    <section
      data-file-favorite-drop-target="default"
      className={`tools-proto-panel tools-proto-favorites-panel ${
        expandedPane === "favorite" ? "is-expanded" : ""
      } ${expandedPane && expandedPane !== "favorite" ? "is-collapsed" : ""} ${
        isFavoriteDropActive ? "is-drop-active" : ""
      } ${activePane === "favorite" ? "is-active" : ""}`}
      onMouseEnter={() => setActivePane("favorite")}
      onClick={() => {
        setActivePane("favorite");
        focusToolsPage();
      }}
      onDragOver={(event) => {
        if (dataTransferHasType(event.dataTransfer, FAVORITE_REORDER_MIME)) {
          return;
        }
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
        setIsFavoriteDropActive(true);
      }}
      onDragLeave={(event) => {
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) {
          return;
        }
        setIsFavoriteDropActive(false);
      }}
      onDrop={(event) => {
        void handleFavoriteDrop(event);
      }}
      onDragEnd={() => {
        setDraggingFavoriteId(null);
        setFavoriteDropTargetId(null);
      }}
    >
      <header className="tools-proto-panel__header">
        <div className="tools-proto-panel__heading">
          <div className="tools-proto-panel__title">
            <span className="tools-proto-panel__title-icon">
              <FolderFilled />
            </span>
            <h2>{t("tools.fileAssistant.favorites.title")}</h2>
          </div>
          <div className="tools-proto-panel__heading-actions">
            <span className="tools-proto-favorites-panel__count">
              {t("tools.fileAssistant.favorites.count", {
                count: fileAssistantFavorites.length,
              })}
            </span>
            <button
              type="button"
              className="tools-proto-text-button"
              title={
                expandedPane === "favorite"
                  ? t("tools.fileAssistant.paneActions.collapse")
                  : t("tools.fileAssistant.paneActions.expand")
              }
              onClick={() =>
                setExpandedPane((current) =>
                  current === "favorite" ? null : "favorite",
                )
              }
            >
              {expandedPane === "favorite" ? (
                <FullscreenExitOutlined />
              ) : (
                <FullscreenOutlined />
              )}
            </button>
          </div>
        </div>
      </header>

      <div
        className={`tools-proto-favorites-panel__body tools-proto-scrollable ${
          activeScrollAreas.favorite ? "is-scroll-active" : ""
        }`}
        onScroll={() => markScrollActivity("favorite")}
      >
        {fileAssistantFavorites.length === 0 ? (
          <div className="tools-proto-favorites-panel__empty">
            <FolderOpenOutlined />
            <h3>{t("tools.fileAssistant.favorites.empty.title")}</h3>
            <p>{t("tools.fileAssistant.favorites.empty.description")}</p>
          </div>
        ) : (
          <>
            <section className="tools-proto-favorites-panel__section">
              <div className="tools-proto-favorites-panel__section-header">
                <span>
                  <PushpinFilled />
                  {t("tools.fileAssistant.favorites.sections.pinned")}
                </span>
              </div>
              <div
                className="tools-proto-favorites-panel__grid"
                data-file-favorite-drop-target="pinned"
                onDragOver={(event) => {
                  const hasFavoriteReorder = dataTransferHasType(
                    event.dataTransfer,
                    FAVORITE_REORDER_MIME,
                  );
                  const hasFavoriteAdd =
                    dataTransferHasType(
                      event.dataTransfer,
                      "application/x-qiuge-local-entry",
                    ) || (event.dataTransfer.items?.length || 0) > 0;
                  if (!hasFavoriteReorder && !hasFavoriteAdd) {
                    return;
                  }
                  event.preventDefault();
                  event.stopPropagation();
                  event.dataTransfer.dropEffect = hasFavoriteReorder
                    ? "move"
                    : "copy";
                  setIsFavoriteDropActive(true);
                }}
                onDragLeave={(event) => {
                  if (
                    event.currentTarget.contains(
                      event.relatedTarget as Node | null,
                    )
                  ) {
                    return;
                  }
                  setIsFavoriteDropActive(false);
                }}
                onDrop={(event) => {
                  void handlePinnedFavoriteDrop(event);
                }}
              >
                {renderFavoriteItems(favoriteSections.pinned, {
                  emptyLabel: t(
                    "tools.fileAssistant.favorites.empty.noPinnedItems",
                  ),
                  section: "pinned",
                })}
              </div>
            </section>

            <section className="tools-proto-favorites-panel__section">
              <div className="tools-proto-favorites-panel__section-header">
                <span>
                  <FolderFilled />
                  {t("tools.fileAssistant.favorites.sections.folders")}
                </span>
              </div>
              <div
                className="tools-proto-favorites-panel__grid"
                onDragOver={(event) => {
                  if (
                    !dataTransferHasType(
                      event.dataTransfer,
                      FAVORITE_REORDER_MIME,
                    )
                  ) {
                    return;
                  }
                  event.preventDefault();
                  event.stopPropagation();
                  event.dataTransfer.dropEffect = "move";
                }}
                onDrop={(event) => {
                  const sourceFavoriteId = event.dataTransfer.getData(
                    FAVORITE_REORDER_MIME,
                  );
                  if (!sourceFavoriteId) {
                    return;
                  }
                  event.preventDefault();
                  event.stopPropagation();
                  setFavoriteDropTargetId(null);
                  updateFileAssistantFavorite(sourceFavoriteId, {
                    isPinned: false,
                  });
                }}
              >
                {renderFavoriteItems(favoriteSections.folders, {
                  emptyLabel: t(
                    "tools.fileAssistant.favorites.empty.noFolderItems",
                  ),
                  section: "folders",
                })}
              </div>
            </section>

            <section className="tools-proto-favorites-panel__section">
              <div className="tools-proto-favorites-panel__section-header">
                <span>
                  <FileFilled />
                  {t("tools.fileAssistant.favorites.sections.files")}
                </span>
              </div>
              <div
                className="tools-proto-favorites-panel__grid"
                onDragOver={(event) => {
                  if (
                    !dataTransferHasType(
                      event.dataTransfer,
                      FAVORITE_REORDER_MIME,
                    )
                  ) {
                    return;
                  }
                  event.preventDefault();
                  event.stopPropagation();
                  event.dataTransfer.dropEffect = "move";
                }}
                onDrop={(event) => {
                  const sourceFavoriteId = event.dataTransfer.getData(
                    FAVORITE_REORDER_MIME,
                  );
                  if (!sourceFavoriteId) {
                    return;
                  }
                  event.preventDefault();
                  event.stopPropagation();
                  setFavoriteDropTargetId(null);
                  updateFileAssistantFavorite(sourceFavoriteId, {
                    isPinned: false,
                  });
                }}
              >
                {renderFavoriteItems(favoriteSections.files, {
                  emptyLabel: t(
                    "tools.fileAssistant.favorites.empty.noFileItems",
                  ),
                  section: "files",
                })}
              </div>
            </section>
          </>
        )}
      </div>
    </section>
  );

  const renderRemoteQuickConnectState = () => (
    <div className="tools-proto-panel__hint tools-proto-panel__hint--remote-connect">
      <ApartmentOutlined />
      <p>{t("tools.fileAssistant.empty.connectFirst")}</p>

      {recentSites.length > 0 ? (
        <div className="tools-proto-remote-connect__list">
          <div className="tools-proto-remote-connect__title-bar">
            <div className="tools-proto-remote-connect__title">
              {t("tools.fileAssistant.siteManager.recentSites")}
            </div>
            <button
              type="button"
              className="tools-proto-text-button"
              onClick={() => {
                setSiteManagerSection("assistant");
                setIsSiteManagerOpen(true);
              }}
            >
              <SettingOutlined />
              <span>{t("tools.fileAssistant.settings.title")}</span>
            </button>
          </div>
          {recentSites.map((site) => {
            const canConnect = canConnectFileAssistantSite(site);
            const endpoint = getFileAssistantSiteEndpoint(site);
            const displayName =
              site.name || endpoint || t("tools.fileAssistant.messages.noHost");
            const metaLine = [
              site.connectionType.toUpperCase(),
              endpoint || t("tools.fileAssistant.messages.noHost"),
            ].join(" · ");

            return (
              <button
                key={site.id}
                type="button"
                className="tools-proto-remote-connect__item"
                onClick={() =>
                  canConnect
                    ? void handleQuickConnectSite(site)
                    : handleOpenSiteManager(site.id)
                }
              >
                <div className="tools-proto-remote-connect__item-copy">
                  <strong>{displayName}</strong>
                  <span>{metaLine}</span>
                </div>
                <span className="tools-proto-remote-connect__item-state">
                  {canConnect
                    ? t("tools.fileAssistant.siteManager.footer.connect")
                    : t("tools.fileAssistant.siteManager.continueSetup")}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <>
          <div className="tools-proto-remote-connect__empty">
            {t("tools.fileAssistant.siteManager.emptyQuickConnect")}
          </div>
          <button
            type="button"
            className="tools-proto-primary-button"
            onClick={() => handleCreateSite()}
          >
            <PlusOutlined />
            <span>{t("tools.fileAssistant.siteManager.footer.newSite")}</span>
          </button>
        </>
      )}
    </div>
  );

  const renderSiteSwitcher = () => (
    <div
      className="tools-proto-site-switcher"
      onClick={(event) => event.stopPropagation()}
    >
      <button
        type="button"
        className={`tools-proto-pill-button ${
          isSiteSwitcherOpen ? "is-active" : ""
        }`}
        onClick={(event) => {
          event.stopPropagation();
          setIsSiteSwitcherOpen((current) => !current);
        }}
      >
        <ApartmentOutlined />
        <span>{t("tools.fileAssistant.hero.switchSite")}</span>
      </button>

      {isSiteSwitcherOpen ? (
        <div className="tools-proto-site-switcher__menu">
          {sites.length > 0 ? (
            sites.map((site) => {
              const canConnect = canConnectFileAssistantSite(site);
              const endpoint = getFileAssistantSiteEndpoint(site);
              return (
                <button
                  key={site.id}
                  type="button"
                  className={`tools-proto-site-switcher__item ${
                    site.id === activeSiteId ? "is-active" : ""
                  }`}
                  onClick={() => {
                    setIsSiteSwitcherOpen(false);
                    if (canConnect) {
                      void handleQuickConnectSite(site);
                    } else {
                      handleOpenSiteManager(site.id);
                    }
                  }}
                >
                  <ApartmentOutlined />
                  <span>
                    <strong>
                      {site.name ||
                        endpoint ||
                        t("tools.fileAssistant.messages.noHost")}
                    </strong>
                    <em>
                      {site.connectionType.toUpperCase()} ·{" "}
                      {endpoint || t("tools.fileAssistant.messages.noHost")}
                    </em>
                  </span>
                </button>
              );
            })
          ) : (
            <div className="tools-proto-site-switcher__empty">
              {t("tools.fileAssistant.siteManager.emptyQuickConnect")}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );

  const renderSyncToolbarControls = () => {
    const isSyncBusy = syncOperation !== null;
    const isSyncScanning = syncOperation === "scan";
    const isSyncExecuting = syncOperation === "run";

    if (selectedSyncTask) {
      return (
        <>
          <button
            type="button"
            className="tools-proto-sync-toolbar-task"
            title={[
              selectedSyncTask.localPath,
              selectedSyncTask.remotePath,
            ].join(" ↔ ")}
            onClick={() => setIsSyncTaskManagerOpen(true)}
          >
            <SyncOutlined />
            <span>
              <strong>{selectedSyncTask.name}</strong>
              <em>
                {t(
                  `tools.fileAssistant.sync.directions.${selectedSyncTask.direction}`,
                )}
                {" · "}
                {selectedSyncTask.enabled
                  ? t("tools.fileAssistant.sync.metadata.nextRun", {
                      time: formatSyncTimestamp(selectedSyncTask.nextRunAt, t),
                    })
                  : t("tools.fileAssistant.sync.status.disabled")}
              </em>
            </span>
          </button>
          <button
            type="button"
            className="tools-proto-pill-button"
            onClick={() => {
              setSyncDraft(createSyncDraftFromTask(selectedSyncTask));
              setIsSyncTaskDraftOpen(true);
            }}
          >
            <EditOutlined />
            <span>{t("common.actions.edit")}</span>
          </button>
          <button
            type="button"
            className="tools-proto-pill-button"
            onClick={() => setIsSyncTaskManagerOpen(true)}
          >
            <SettingOutlined />
            <span>{t("tools.fileAssistant.sync.actions.manageTasks")}</span>
          </button>
          <button
            type="button"
            className="tools-proto-pill-button"
            onClick={() => void handleScanSyncTask()}
            disabled={isSyncLoading || isSyncBusy}
          >
            {isSyncScanning ? <LoadingOutlined /> : <SearchOutlined />}
            <span>
              {t(
                isSyncScanning
                  ? "tools.fileAssistant.sync.actions.scanning"
                  : "tools.fileAssistant.sync.actions.scan",
              )}
            </span>
          </button>
          <button
            type="button"
            className="tools-proto-primary-button"
            onClick={() => void handleRunSyncTask()}
            disabled={isSyncLoading || isSyncBusy}
          >
            <SyncOutlined spin={isSyncExecuting} />
            <span>
              {t(
                isSyncExecuting
                  ? "tools.fileAssistant.sync.actions.running"
                  : "tools.fileAssistant.sync.actions.run",
              )}
            </span>
          </button>
        </>
      );
    }

    return (
      <>
        <button
          type="button"
          className="tools-proto-primary-button"
          onClick={handleNewSyncTask}
        >
          <PlusOutlined />
          <span>{t("tools.fileAssistant.sync.actions.newTask")}</span>
        </button>
        <button
          type="button"
          className="tools-proto-pill-button"
          onClick={() => setIsSyncTaskManagerOpen(true)}
          disabled={syncTasks.length === 0}
        >
          <SettingOutlined />
          <span>{t("tools.fileAssistant.sync.actions.manageTasks")}</span>
        </button>
      </>
    );
  };

  const resolvedPreviewContentKind = useMemo(() => {
    if (!previewSession) {
      return "binary" as PreviewContentKind;
    }

    if (!previewPayload) {
      return previewSession.descriptor.viewerType;
    }

    if (previewPayload.kind === "json") {
      return "json";
    }

    if (previewPayload.kind === "text") {
      return previewSession.descriptor.viewerType === "code" ? "code" : "text";
    }

    return previewSession.descriptor.viewerType;
  }, [previewPayload, previewSession]);

  const isPreviewDirectory =
    previewPayload?.kind === "directory" &&
    resolvedPreviewContentKind === "directory";

  const previewSheet =
    previewPayload?.kind === "spreadsheet"
      ? previewPayload.sheets[
          Math.min(
            activePreviewSheetIndex,
            Math.max(previewPayload.sheets.length - 1, 0),
          )
        ] || null
      : null;

  const handlePreviewPrimaryAction = useCallback(async () => {
    if (!previewSession) {
      return;
    }

    if (
      previewSession.sourceType === "remote" &&
      previewSession.entryKind === "directory"
    ) {
      await closePreviewSession();
      await navigateRemoteDirectory(previewSession.originalPath);
      return;
    }

    if (!previewSession.descriptor.localPath) {
      return;
    }

    const opened = await rendererIpc.openFile(
      previewSession.descriptor.localPath,
    );
    if (!opened) {
      message.error(t("tools.fileAssistant.messages.openLocalFailed"));
    }
  }, [closePreviewSession, navigateRemoteDirectory, previewSession, t]);

  const persistRemoteWorkbenchFile = useCallback(
    async (force = false) => {
      const currentPreview = previewSessionRef.current;
      if (
        !currentPreview?.previewSite ||
        !currentPreview.descriptor.localPath ||
        currentPreview.sourceType !== "remote"
      ) {
        return { ok: true as const };
      }

      const result = (await fileAssistantIpc.saveRemoteWorkbenchFile(
        currentPreview.previewSite,
        currentPreview.descriptor.localPath,
        currentPreview.originalPath,
        currentPreview.descriptor.sourceRevision,
        force,
      )) as { ok: true } | { ok: false; message: string; conflict?: boolean };

      if (!result.ok && result.conflict && !force) {
        Modal.confirm({
          title: t("tools.fileAssistant.workbench.conflictTitle"),
          content: t("tools.fileAssistant.workbench.conflictDescription"),
          okText: t("tools.fileAssistant.workbench.overwriteRemote"),
          cancelText: t("common.actions.cancel"),
          onOk: async () => {
            const forced = await persistRemoteWorkbenchFile(true);
            if (!forced.ok) {
              message.error(forced.message);
            }
          },
        });
      }

      return result;
    },
    [t],
  );

  const handleSaveWorkbench = useCallback(
    async (saveAs = false) => {
      const currentPreview = previewSessionRef.current;
      if (!currentPreview?.descriptor.localPath) {
        return;
      }

      setIsWorkbenchSaving(true);
      setWorkbenchSaveError("");
      try {
        const editorType = currentPreview.descriptor.editorType;
        const canSaveText =
          editorType === "text" ||
          editorType === "code" ||
          editorType === "json" ||
          editorType === "markdown";

        if (!canSaveText) {
          return;
        }

        const result = (await (saveAs
          ? rendererIpc.saveWorkbenchFileAs(
              currentPreview.descriptor.localPath,
              workbenchText,
              currentPreview.descriptor.displayName,
            )
          : rendererIpc.saveWorkbenchFile(
              currentPreview.descriptor.localPath,
              workbenchText,
            ))) as FileWorkbenchSaveResult;

        if (!result.ok) {
          if (result.message !== "cancelled") {
            throw new Error(result.message);
          }
          return;
        }

        if (!saveAs && currentPreview.sourceType === "remote") {
          const remoteResult = await persistRemoteWorkbenchFile(false);
          if (!remoteResult.ok) {
            if (remoteResult.conflict) return;
            throw new Error(remoteResult.message);
          }
          await loadRemote(remotePathRef.current || activeSite?.remotePath);
        }

        if (currentPreview.sourceType !== "remote" || saveAs) {
          await loadLocal(localPathRef.current || undefined);
        }

        if (result.descriptor) {
          setPreviewSession((current) =>
            current
              ? {
                  ...current,
                  descriptor: {
                    ...current.descriptor,
                    ...result.descriptor,
                  },
                  originalPath: saveAs ? result.path : current.originalPath,
                }
              : current,
          );
        }

        setIsWorkbenchDirty(false);
        message.success(t("tools.fileAssistant.workbench.saved"));
      } catch (error) {
        const messageText =
          error instanceof Error
            ? error.message
            : t("tools.fileAssistant.workbench.saveFailed");
        setWorkbenchSaveError(messageText);
        message.error(messageText);
      } finally {
        setIsWorkbenchSaving(false);
      }
    },
    [
      activeSite?.remotePath,
      loadLocal,
      loadRemote,
      persistRemoteWorkbenchFile,
      t,
      workbenchText,
    ],
  );

  const handleSaveWorkbenchImage = useCallback(
    async (dataUrl: string, saveAs = false) => {
      const currentPreview = previewSessionRef.current;
      if (!currentPreview?.descriptor.localPath) {
        return;
      }
      setIsWorkbenchSaving(true);
      try {
        const result = (await rendererIpc.saveWorkbenchDataUrl(
          currentPreview.descriptor.localPath,
          dataUrl,
          saveAs,
        )) as FileWorkbenchSaveResult;
        if (!result.ok) {
          if (result.message !== "cancelled") {
            throw new Error(result.message);
          }
          return;
        }
        if (!saveAs && currentPreview.sourceType === "remote") {
          const remoteResult = await persistRemoteWorkbenchFile(false);
          if (!remoteResult.ok) {
            if (remoteResult.conflict) return;
            throw new Error(remoteResult.message);
          }
          await loadRemote(remotePathRef.current || activeSite?.remotePath);
        } else {
          await loadLocal(localPathRef.current || undefined);
        }
        setIsWorkbenchDirty(false);
        message.success(t("tools.fileAssistant.workbench.saved"));
      } catch (error) {
        message.error(
          error instanceof Error
            ? error.message
            : t("tools.fileAssistant.workbench.saveFailed"),
        );
      } finally {
        setIsWorkbenchSaving(false);
      }
    },
    [
      activeSite?.remotePath,
      loadLocal,
      loadRemote,
      persistRemoteWorkbenchFile,
      t,
    ],
  );

  const handleExportMediaEdit = useCallback(
    async (input: FileWorkbenchMediaExportInput) => {
      setIsWorkbenchSaving(true);
      try {
        const result = (await rendererIpc.exportMediaEdit(
          input,
        )) as FileWorkbenchSaveResult;
        if (!result.ok) {
          if (result.message !== "cancelled") {
            throw new Error(result.message);
          }
          return;
        }
        await loadLocal(localPathRef.current || undefined);
        message.success(t("tools.fileAssistant.workbench.exported"));
      } catch (error) {
        message.error(
          error instanceof Error
            ? error.message
            : t("tools.fileAssistant.workbench.exportFailed"),
        );
      } finally {
        setIsWorkbenchSaving(false);
      }
    },
    [loadLocal, t],
  );

  const renderPreviewLoadingPlaceholder = () => (
    <div className="tools-proto-preview__placeholder">
      <LoadingOutlined />
      <p>{t("tools.fileAssistant.preview.loadingText")}</p>
    </div>
  );

  const renderPreviewStage = (): ReactNode => {
    const editorType = previewSession?.descriptor.editorType;

    if (
      previewSession?.descriptor.canEdit &&
      (editorType === "text" ||
        editorType === "code" ||
        editorType === "json" ||
        editorType === "markdown")
    ) {
      if (isPreviewPayloadLoading) {
        return renderPreviewLoadingPlaceholder();
      }
      if (previewPayloadError) {
        return (
          <div className="tools-proto-preview__placeholder">
            <ExclamationCircleFilled />
            <h4>{t("tools.fileAssistant.preview.messages.loadFailed")}</h4>
            <p>{previewPayloadError}</p>
          </div>
        );
      }
      return (
        <Suspense fallback={renderPreviewLoadingPlaceholder()}>
          <TextWorkbenchEditor
            value={workbenchText}
            language={workbenchLanguage}
            editorType={editorType}
            readOnly={!previewSession.descriptor.canSave}
            onChange={(nextValue) => {
              setWorkbenchText(nextValue);
              setIsWorkbenchDirty(true);
            }}
            labels={{
              source: t("tools.fileAssistant.workbench.source"),
              preview: t("tools.fileAssistant.workbench.preview"),
              split: t("tools.fileAssistant.workbench.split"),
            }}
          />
        </Suspense>
      );
    }

    if (previewSession?.descriptor.viewerType === "fallback") {
      return (
        <div className="tools-proto-preview__placeholder">
          <FileTextFilled />
          <h4>{t("tools.fileAssistant.preview.messages.systemOpenTitle")}</h4>
          <p>
            {previewSession.descriptor.fallbackReason ||
              t("tools.fileAssistant.preview.messages.systemOpenOnly")}
          </p>
        </div>
      );
    }

    if (
      previewSession?.descriptor.viewerType === "pdf" &&
      previewSession.descriptor.previewUrl
    ) {
      if ((previewSession.descriptor.fileSize || 0) <= 0) {
        return (
          <div className="tools-proto-preview__placeholder">
            <ExclamationCircleFilled />
            <h4>{t("tools.fileAssistant.preview.messages.loadFailed")}</h4>
            <p>{t("tools.fileAssistant.workbench.emptyFile")}</p>
          </div>
        );
      }
      return (
        <Suspense fallback={renderPreviewLoadingPlaceholder()}>
          <PdfPreview
            previewUrl={previewSession.descriptor.previewUrl}
            labels={{
              loading: t("tools.fileAssistant.preview.loadingText"),
              failed: t("tools.fileAssistant.preview.messages.loadFailed"),
              previousPage: t("tools.fileAssistant.preview.pdf.previousPage"),
              nextPage: t("tools.fileAssistant.preview.pdf.nextPage"),
              zoomIn: t("tools.fileAssistant.preview.pdf.zoomIn"),
              zoomOut: t("tools.fileAssistant.preview.pdf.zoomOut"),
              page: t("tools.fileAssistant.preview.pdf.page"),
            }}
          />
        </Suspense>
      );
    }

    if (
      previewSession?.descriptor.viewerType === "document" &&
      previewSession.descriptor.previewUrl
    ) {
      return (
        <Suspense fallback={renderPreviewLoadingPlaceholder()}>
          <DocxPreview
            previewUrl={previewSession.descriptor.previewUrl}
            loadingText={t("tools.fileAssistant.preview.loadingText")}
            emptyText={t("tools.fileAssistant.preview.document.empty")}
            failedText={t("tools.fileAssistant.preview.messages.loadFailed")}
          />
        </Suspense>
      );
    }

    if (isPreviewPayloadLoading) {
      return renderPreviewLoadingPlaceholder();
    }

    if (previewPayloadError) {
      return (
        <div className="tools-proto-preview__placeholder">
          <ExclamationCircleFilled />
          <h4>{t("tools.fileAssistant.preview.messages.loadFailed")}</h4>
          <p>{previewPayloadError}</p>
        </div>
      );
    }

    if (previewSession?.descriptor.viewerType === "image") {
      if (previewSession.descriptor.previewUrl) {
        return (
          <Suspense fallback={renderPreviewLoadingPlaceholder()}>
            <ImageWorkbenchEditor
              previewUrl={previewSession.descriptor.previewUrl}
              displayName={previewSession.descriptor.displayName}
              canEdit={Boolean(previewSession.descriptor.canEdit)}
              onDirtyChange={setIsWorkbenchDirty}
              onSaveDataUrl={handleSaveWorkbenchImage}
              labels={{
                view: t("tools.fileAssistant.workbench.view"),
                edit: t("common.actions.edit"),
                save: t("common.actions.save"),
                saveAs: t("tools.fileAssistant.workbench.saveAs"),
                loadFailed: t(
                  "tools.fileAssistant.preview.messages.loadFailed",
                ),
              }}
            />
          </Suspense>
        );
      }
    }

    if (previewSession?.descriptor.viewerType === "video") {
      if (previewSession.descriptor.previewUrl) {
        return (
          <Suspense fallback={renderPreviewLoadingPlaceholder()}>
            <MediaWorkbenchEditor
              previewUrl={previewSession.descriptor.previewUrl}
              sourcePath={previewSession.descriptor.localPath || ""}
              mediaType="video"
              onExport={handleExportMediaEdit}
              labels={{
                start: t("tools.fileAssistant.workbench.media.start"),
                end: t("tools.fileAssistant.workbench.media.end"),
                mute: t("tools.fileAssistant.workbench.media.mute"),
                rotate: t("tools.fileAssistant.workbench.media.rotate"),
                export: t("tools.fileAssistant.workbench.media.export"),
              }}
            />
          </Suspense>
        );
      }
    }

    if (previewSession?.descriptor.viewerType === "audio") {
      if (previewSession.descriptor.previewUrl) {
        return (
          <Suspense fallback={renderPreviewLoadingPlaceholder()}>
            <MediaWorkbenchEditor
              previewUrl={previewSession.descriptor.previewUrl}
              sourcePath={previewSession.descriptor.localPath || ""}
              mediaType="audio"
              onExport={handleExportMediaEdit}
              labels={{
                start: t("tools.fileAssistant.workbench.media.start"),
                end: t("tools.fileAssistant.workbench.media.end"),
                mute: t("tools.fileAssistant.workbench.media.mute"),
                rotate: t("tools.fileAssistant.workbench.media.rotate"),
                export: t("tools.fileAssistant.workbench.media.export"),
              }}
            />
          </Suspense>
        );
      }
    }

    if (!previewPayload) {
      return (
        <div className="tools-proto-preview__placeholder">
          <FileFilled />
          <p>{t("tools.fileAssistant.preview.emptyText")}</p>
        </div>
      );
    }

    if (previewPayload.kind === "text") {
      return previewSession?.descriptor.viewerType === "code" ? (
        <Suspense fallback={renderPreviewLoadingPlaceholder()}>
          <CodePreview
            code={previewPayload.text}
            language={previewPayload.language}
          />
        </Suspense>
      ) : (
        <div className="tools-proto-preview__text-shell">
          <pre className="tools-proto-preview__text">
            {previewPayload.text || t("tools.fileAssistant.preview.emptyText")}
          </pre>
          {previewPayload.isTruncated ? (
            <div className="tools-proto-preview__note">
              {t("tools.fileAssistant.preview.messages.textTruncated")}
            </div>
          ) : null}
        </div>
      );
    }

    if (previewPayload.kind === "json") {
      return (
        <Suspense fallback={renderPreviewLoadingPlaceholder()}>
          <JsonPreview
            text={previewPayload.text}
            parsed={previewPayload.parsed}
            isTruncated={previewPayload.isTruncated}
            labels={{
              tree: t("tools.fileAssistant.preview.json.tree"),
              code: t("tools.fileAssistant.preview.json.code"),
              searchPlaceholder: t(
                "tools.fileAssistant.preview.json.searchPlaceholder",
              ),
              truncated: t("tools.fileAssistant.preview.json.truncated"),
              empty: t("tools.fileAssistant.preview.json.empty"),
            }}
          />
        </Suspense>
      );
    }

    if (previewPayload.kind === "spreadsheet") {
      return (
        <div className="tools-proto-preview__sheet-shell">
          <div className="tools-proto-preview__sheet-tabs">
            {previewPayload.sheets.map((sheet, index) => (
              <button
                key={sheet.name}
                type="button"
                className={`tools-proto-preview__sheet-tab ${
                  index === activePreviewSheetIndex ? "is-active" : ""
                }`}
                onClick={() => setActivePreviewSheetIndex(index)}
              >
                {sheet.name}
              </button>
            ))}
          </div>
          {previewSheet ? (
            <>
              <div className="tools-proto-preview__sheet-meta">
                <span>
                  {t("tools.fileAssistant.preview.spreadsheet.range", {
                    rows: previewSheet.rowCount,
                    columns: previewSheet.columnCount,
                  })}
                </span>
                {previewSheet.truncatedRows || previewSheet.truncatedColumns ? (
                  <strong>
                    {t("tools.fileAssistant.preview.spreadsheet.truncated")}
                  </strong>
                ) : null}
              </div>
              <div className="tools-proto-preview__sheet-table-wrap">
                <div
                  className="tools-proto-preview__sheet-table tools-proto-preview__sheet-html"
                  dangerouslySetInnerHTML={{ __html: previewSheet.html }}
                />
              </div>
            </>
          ) : (
            <div className="tools-proto-preview__placeholder">
              <FileTextFilled />
              <p>{t("tools.fileAssistant.preview.spreadsheet.empty")}</p>
            </div>
          )}
        </div>
      );
    }

    if (previewPayload.kind === "directory") {
      return (
        <div className="tools-proto-preview__directory-shell">
          <div className="tools-proto-preview__directory-meta">
            <div className="tools-proto-preview__directory-meta-main">
              <span>
                {t("tools.fileAssistant.preview.directory.count", {
                  count: previewPayload.totalCount,
                })}
              </span>
              {previewPayload.truncated ? (
                <strong>
                  {t("tools.fileAssistant.preview.directory.truncated")}
                </strong>
              ) : null}
            </div>
            <div className="tools-proto-preview__directory-actions">
              <button
                type="button"
                className="tools-proto-text-button"
                disabled={!selectedPreviewDirectoryEntry}
                onClick={() => {
                  if (selectedPreviewDirectoryEntry) {
                    void handlePreviewNavigateEntry(
                      selectedPreviewDirectoryEntry,
                    );
                  }
                }}
              >
                {t("tools.fileAssistant.contextMenu.open")}
              </button>
              <button
                type="button"
                className="tools-proto-text-button"
                disabled={!selectedPreviewDirectoryEntry}
                onClick={() => handleRenamePreviewDirectoryEntry()}
              >
                {t("tools.fileAssistant.contextMenu.rename")}
              </button>
            </div>
          </div>
          {previewPayload.entries.length > 0 ? (
            <div className="tools-proto-preview__directory-table-wrap">
              <table className="tools-proto-preview__directory-table">
                <thead>
                  <tr>
                    <th>{t("tools.fileAssistant.table.name")}</th>
                    <th>{t("tools.fileAssistant.table.modifiedAt")}</th>
                    <th>{t("tools.fileAssistant.table.size")}</th>
                  </tr>
                </thead>
                <tbody>
                  {previewPayload.entries.map((entry) => {
                    const isRenamingPreviewEntry =
                      inlineRenameTarget?.scope === "preview-directory" &&
                      inlineRenameTarget.path === entry.path;
                    return (
                      <tr
                        key={entry.path}
                        className={
                          selectedPreviewDirectoryPath === entry.path
                            ? "is-selected"
                            : ""
                        }
                        onClick={() =>
                          setSelectedPreviewDirectoryPath(entry.path)
                        }
                        onDoubleClick={() =>
                          void handlePreviewNavigateEntry(entry)
                        }
                      >
                        <td>
                          <span className="tools-proto-preview__directory-name">
                            <EntryIcon
                              entry={{
                                ...entry,
                                nativeIcon:
                                  previewSession?.sourceType !== "remote" &&
                                  entry.kind !== "directory"
                                    ? nativeIconMap[entry.path]
                                    : previewSession?.sourceType === "remote" &&
                                        entry.kind !== "directory"
                                      ? nativeIconByExtension[
                                          getFileIconExtension(entry.name)
                                        ]
                                      : undefined,
                              }}
                            />
                            {isRenamingPreviewEntry ? (
                              renderInlineRenameInput()
                            ) : (
                              <strong>{entry.name}</strong>
                            )}
                          </span>
                        </td>
                        <td>{formatDateTime(entry.modifiedAt)}</td>
                        <td>
                          {entry.kind === "directory"
                            ? "—"
                            : formatBytes(entry.size)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="tools-proto-preview__placeholder">
              <FolderFilled />
              <p>{t("tools.fileAssistant.preview.directory.empty")}</p>
            </div>
          )}
        </div>
      );
    }

    if (previewPayload.kind === "binary") {
      return (
        <div className="tools-proto-preview__binary-shell">
          <div className="tools-proto-preview__binary-summary">
            <strong>
              {previewPayload.data.detectedLabel || previewPayload.data.summary}
            </strong>
            <p>{previewPayload.data.summary}</p>
          </div>
          {previewPayload.data.extractedText ? (
            <section className="tools-proto-preview__binary-section">
              <h4>{t("tools.fileAssistant.preview.binary.extractedText")}</h4>
              <pre className="tools-proto-preview__text">
                {previewPayload.data.extractedText}
              </pre>
            </section>
          ) : null}
          <section className="tools-proto-preview__binary-section">
            <h4>{t("tools.fileAssistant.preview.binary.hex")}</h4>
            <pre className="tools-proto-preview__binary-hex">
              {previewPayload.data.hexPreview}
            </pre>
          </section>
        </div>
      );
    }

    return null;
  };

  const renderSyncSummaryChip = (
    summary: FileSyncScanResult["summary"] | FileSyncRunHistoryItem["summary"],
    action: keyof FileSyncScanResult["summary"],
  ) => (
    <span className="tools-proto-sync-summary__chip">
      <span>{t(`tools.fileAssistant.sync.actions.${action}`)}</span>
      <strong>{summary[action] || 0}</strong>
    </span>
  );

  const getSyncChangeExecutionState = (
    change: SyncChangeLike,
  ): SyncChangeExecutionState | undefined => {
    const queuedItem = findQueueItemForSyncChange(change, queueItems);
    if (queuedItem && syncChangeExecutionState[change.id]) {
      return {
        status: queuedItem.status,
        progress: queuedItem.progress,
        error: queuedItem.error,
      };
    }
    return syncChangeExecutionState[change.id];
  };

  const formatSyncChangeExecutionState = (state?: SyncChangeExecutionState) => {
    if (!state) return "";
    if (state.status === "applying") {
      return t("tools.fileAssistant.sync.executionStatus.applying");
    }

    const statusText = t(`tools.fileAssistant.queue.statuses.${state.status}`);
    const progressText =
      state.status === "running" && state.progress !== undefined
        ? ` ${state.progress}%`
        : "";
    return state.error
      ? `${statusText}${progressText} · ${state.error}`
      : `${statusText}${progressText}`;
  };

  const renderSyncFilePanel = (
    side: "local" | "remote",
    changes: FileSyncScanResult["changes"],
  ) => {
    const isLocal = side === "local";
    const rootPath = isLocal
      ? syncScanResult?.localRoot || selectedSyncTask?.localPath || ""
      : syncScanResult?.remoteRoot || selectedSyncTask?.remotePath || "";

    return (
      <section className="tools-proto-panel tools-proto-sync-preview-panel">
        <header className="tools-proto-panel__header">
          <div className="tools-proto-panel__heading">
            <div className="tools-proto-panel__title">
              <span className="tools-proto-panel__title-icon">
                {isLocal ? <DesktopOutlined /> : <ApartmentOutlined />}
              </span>
              <h2>
                {t(
                  isLocal
                    ? "tools.fileAssistant.panels.local"
                    : "tools.fileAssistant.panels.remote",
                )}
              </h2>
            </div>
          </div>

          <div className="tools-proto-panel__nav">
            <div className="tools-proto-panel__nav-buttons">
              <button
                type="button"
                className="tools-proto-icon-button"
                disabled
              >
                <ArrowLeftOutlined />
              </button>
              <button
                type="button"
                className="tools-proto-icon-button"
                disabled
              >
                <ArrowRightOutlined />
              </button>
              <button
                type="button"
                className="tools-proto-icon-button"
                disabled
              >
                <ArrowUpOutlined />
              </button>
            </div>
            <div className="tools-proto-panel__path">
              <span className="tools-proto-panel__path-icon">
                {isLocal ? <FolderFilled /> : <ApartmentOutlined />}
              </span>
              <span className="tools-proto-panel__path-text" title={rootPath}>
                <span className="tools-proto-panel__path-value">
                  {rootPath || "--"}
                </span>
              </span>
            </div>
          </div>
        </header>

        <div
          ref={(node) => {
            syncPreviewScrollRefs.current[side] = node;
          }}
          className="tools-proto-panel__body tools-proto-scrollable"
          onScroll={(event) =>
            handleSyncPreviewScroll(side, event.currentTarget.scrollTop)
          }
        >
          <table className="tools-proto-table">
            <thead>
              <tr>
                {FILE_TABLE_COLUMNS.map((column) => (
                  <th
                    key={column}
                    className={`tools-proto-table__head tools-proto-table__head--${column}`}
                  >
                    <div className="tools-proto-table__head-inner">
                      <span className="tools-proto-table__sort-button">
                        <span>{t(FILE_TABLE_COLUMN_LABEL_KEYS[column])}</span>
                        {column === "name" ? (
                          <span className="tools-proto-table__sort-icon">
                            <CaretUpOutlined />
                          </span>
                        ) : null}
                      </span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {changes.slice(0, 200).map((change) => {
                const exists = isLocal
                  ? change.localExists
                  : change.remoteExists;
                const size = isLocal ? change.localSize : change.remoteSize;
                const modifiedAt = isLocal
                  ? change.localModifiedAt
                  : change.remoteModifiedAt;
                return (
                  <tr
                    key={`${side}:${change.id}`}
                    className={[
                      !exists ? "is-missing" : "",
                      `is-sync-${change.action}`,
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    <td className="tools-proto-table__cell tools-proto-table__cell--name">
                      <div className="tools-proto-entry">
                        <EntryIcon
                          entry={{
                            name: change.relativePath || "/",
                            path:
                              (isLocal
                                ? change.localPath
                                : change.remotePath) || change.relativePath,
                            kind: change.kind,
                            size: size || 0,
                          }}
                        />
                        <span title={change.relativePath}>
                          {change.relativePath || "/"}
                        </span>
                      </div>
                    </td>
                    <td className="tools-proto-table__cell tools-proto-table__cell--type">
                      {exists
                        ? getSyncChangeTypeLabel(change, t)
                        : t("tools.fileAssistant.sync.compare.missing")}
                    </td>
                    <td className="tools-proto-table__cell tools-proto-table__cell--modifiedAt">
                      <span className="tools-proto-table__cell-text">
                        {modifiedAt && exists
                          ? formatDateTime(modifiedAt)
                          : "—"}
                      </span>
                    </td>
                    <td className="tools-proto-table__cell tools-proto-table__cell--size is-right">
                      {exists &&
                      change.kind !== "directory" &&
                      size !== undefined
                        ? formatBytes(size)
                        : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="tools-proto-diff-legend">
            <span className="tools-proto-diff-legend__item">
              <span className="tools-proto-diff-legend__dot tools-proto-diff-legend__dot--older" />
              {t("tools.fileAssistant.diff.older")}
            </span>
            <span className="tools-proto-diff-legend__item">
              <span className="tools-proto-diff-legend__dot tools-proto-diff-legend__dot--newer" />
              {t("tools.fileAssistant.diff.newer")}
            </span>
            <span className="tools-proto-diff-legend__item">
              <span className="tools-proto-diff-legend__dot tools-proto-diff-legend__dot--equal" />
              {t("tools.fileAssistant.diff.equal")}
            </span>
          </div>
        </div>
      </section>
    );
  };

  const renderSyncTaskForm = () => (
    <div className="tools-proto-form__grid">
      <div className="tools-proto-form__row tools-proto-form__row--2">
        <Field label={t("tools.fileAssistant.sync.fields.name")}>
          <input
            value={syncDraft.name}
            className="tools-proto-form__control"
            placeholder={t("tools.fileAssistant.sync.placeholders.name")}
            onChange={(event) =>
              setSyncDraft((current) => ({
                ...current,
                name: event.target.value,
              }))
            }
          />
        </Field>
        <Field label={t("tools.fileAssistant.sync.fields.site")}>
          <select
            value={syncDraft.siteId}
            className="tools-proto-form__control"
            onChange={(event) => {
              const site = sites.find((item) => item.id === event.target.value);
              setSyncDraft((current) => ({
                ...current,
                siteId: event.target.value,
                localPath: current.localPath || site?.localPath || "",
                remotePath: current.remotePath || site?.remotePath || "/",
              }));
            }}
          >
            <option value="">
              {t("tools.fileAssistant.sync.placeholders.site")}
            </option>
            {sites.map((site) => (
              <option key={site.id} value={site.id}>
                {site.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label={t("tools.fileAssistant.sync.fields.direction")}>
        <div className="tools-proto-sync-direction-grid">
          {SYNC_DIRECTIONS.map((direction) => (
            <button
              key={direction}
              type="button"
              className={
                syncDraft.direction === direction ? "is-active" : undefined
              }
              onClick={() =>
                setSyncDraft((current) => ({
                  ...current,
                  direction,
                }))
              }
            >
              {t(`tools.fileAssistant.sync.directions.${direction}`)}
            </button>
          ))}
        </div>
      </Field>
      <div className="tools-proto-form__row tools-proto-form__row--2">
        <Field label={t("tools.fileAssistant.sync.fields.localPath")}>
          <div className="tools-proto-form__composite tools-proto-form__composite--double">
            <input
              value={syncDraft.localPath}
              className="tools-proto-form__control tools-proto-form__control--composite"
              onChange={(event) =>
                setSyncDraft((current) => ({
                  ...current,
                  localPath: event.target.value,
                }))
              }
            />
            <button
              type="button"
              className="tools-proto-form__addon"
              title={t("tools.fileAssistant.actions.chooseLocal")}
              onClick={async () => {
                const selectedPath =
                  await fileAssistantIpc.selectLocalDirectory();
                if (selectedPath) {
                  setSyncDraft((current) => ({
                    ...current,
                    localPath: selectedPath,
                  }));
                }
              }}
            >
              <DesktopOutlined />
            </button>
            <button
              type="button"
              className="tools-proto-form__addon"
              title={t("tools.fileAssistant.actions.useCurrentLocal")}
              disabled={!connectionState?.localPath}
              onClick={() => {
                if (connectionState?.localPath) {
                  setSyncDraft((current) => ({
                    ...current,
                    localPath: connectionState.localPath,
                  }));
                }
              }}
            >
              <FolderOpenOutlined />
            </button>
          </div>
        </Field>
        <Field label={t("tools.fileAssistant.sync.fields.remotePath")}>
          <div className="tools-proto-form__composite">
            <input
              value={syncDraft.remotePath}
              className="tools-proto-form__control tools-proto-form__control--composite"
              onChange={(event) =>
                setSyncDraft((current) => ({
                  ...current,
                  remotePath: event.target.value,
                }))
              }
            />
            <button
              type="button"
              className="tools-proto-form__addon"
              title={t("tools.fileAssistant.actions.useCurrentRemote")}
              disabled={!connectionState?.connected}
              onClick={() => {
                setSyncDraft((current) => ({
                  ...current,
                  remotePath: connectionState?.remotePath || "/",
                }));
              }}
            >
              <ApartmentOutlined />
            </button>
          </div>
        </Field>
      </div>
      <div className="tools-proto-form__row tools-proto-form__row--2">
        <Field label={t("tools.fileAssistant.sync.fields.schedule")}>
          <select
            value={syncDraft.schedulePreset}
            className="tools-proto-form__control"
            disabled={!syncDraft.enabled}
            onChange={(event) => {
              const preset = event.target.value as FileSyncSchedulePreset;
              setSyncDraft((current) => ({
                ...current,
                schedulePreset: preset,
                intervalMinutes:
                  preset === "custom"
                    ? current.intervalMinutes
                    : getSyncPresetMinutes(preset),
              }));
            }}
          >
            {SYNC_SCHEDULE_PRESETS.map((preset) => (
              <option key={preset.key} value={preset.key}>
                {t(preset.labelKey)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t("tools.fileAssistant.sync.fields.interval")}>
          <input
            type="number"
            min={1}
            value={syncDraft.intervalMinutes}
            className="tools-proto-form__control"
            disabled={
              !syncDraft.enabled || syncDraft.schedulePreset !== "custom"
            }
            onChange={(event) =>
              setSyncDraft((current) => ({
                ...current,
                intervalMinutes: Math.max(1, Number(event.target.value || 1)),
              }))
            }
          />
        </Field>
      </div>
      <div className="tools-proto-toggle-grid">
        <button
          type="button"
          className={`tools-proto-toggle ${syncDraft.enabled ? "is-active" : ""}`}
          onClick={() =>
            setSyncDraft((current) => ({
              ...current,
              enabled: !current.enabled,
            }))
          }
        >
          {t(
            syncDraft.enabled
              ? "tools.fileAssistant.sync.fields.enabled"
              : "tools.fileAssistant.sync.fields.disabled",
          )}
        </button>
        <button
          type="button"
          className={`tools-proto-toggle ${
            syncDraft.syncDeletes ? "is-active" : ""
          }`}
          onClick={() => {
            if (syncDraft.syncDeletes) {
              setSyncDraft((current) => ({
                ...current,
                syncDeletes: false,
              }));
              return;
            }
            setSyncDeleteConfirmationText("");
            setIsSyncDeleteConfirmOpen(true);
          }}
        >
          {t("tools.fileAssistant.sync.fields.syncDeletes")}
        </button>
      </div>
    </div>
  );

  const renderSyncAssistant = () => {
    const selectedHistory = selectedSyncTaskId
      ? syncHistory.filter((item) => item.taskId === selectedSyncTaskId)
      : syncHistory;
    const scanChanges = syncScanResult?.changes || [];

    return (
      <div className="tools-proto-sync tools-proto-sync--workbench">
        {!selectedSyncTask ? (
          <div className="tools-proto-sync-empty-stage">
            <div>
              <h3>{t("tools.fileAssistant.sync.empty.noTaskTitle")}</h3>
            </div>
          </div>
        ) : (
          <>
            <section className="tools-proto-sync-compare-shell">
              <div className="tools-proto-sync-compare-shell__header">
                <div>
                  <h3>{t("tools.fileAssistant.sync.scanTitle")}</h3>
                </div>
                {syncScanResult ? (
                  <div className="tools-proto-sync-summary">
                    {renderSyncSummaryChip(syncScanResult.summary, "upload")}
                    {renderSyncSummaryChip(syncScanResult.summary, "download")}
                    {renderSyncSummaryChip(syncScanResult.summary, "conflict")}
                    {renderSyncSummaryChip(syncScanResult.summary, "skip")}
                  </div>
                ) : null}
              </div>
              {!syncScanResult || scanChanges.length === 0 ? (
                <div className="tools-proto-sync__empty">
                  {syncScanResult
                    ? t("tools.fileAssistant.sync.empty.noChanges")
                    : t("tools.fileAssistant.sync.empty.scan")}
                </div>
              ) : (
                <div className="tools-proto-sync-compare-grid">
                  {renderSyncFilePanel("local", scanChanges)}
                  <div
                    ref={(node) => {
                      syncPreviewScrollRefs.current.action = node;
                    }}
                    className="tools-proto-sync-action-rail tools-proto-scrollable"
                    onScroll={(event) =>
                      handleSyncPreviewScroll(
                        "action",
                        event.currentTarget.scrollTop,
                      )
                    }
                  >
                    {scanChanges.slice(0, 200).map((change) => {
                      const executionStatus = formatSyncChangeExecutionState(
                        getSyncChangeExecutionState(change),
                      );
                      const actionReason =
                        change.reason || getSyncChangeTypeLabel(change, t);
                      return (
                        <div
                          key={change.id}
                          className={`tools-proto-sync-action-rail__item tools-proto-sync-action-rail__item--${change.action}`}
                        >
                          <strong>
                            {t(
                              `tools.fileAssistant.sync.actions.${change.action}`,
                            )}
                          </strong>
                          <span>
                            {executionStatus
                              ? `${actionReason} · ${executionStatus}`
                              : actionReason}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  {renderSyncFilePanel("remote", scanChanges)}
                </div>
              )}
            </section>

            <section
              className={`tools-proto-sync-history-dock ${
                isSyncHistoryCollapsed ? "is-collapsed" : ""
              }`}
            >
              <header className="tools-proto-queue__header">
                <button
                  type="button"
                  className="tools-proto-queue__toggle"
                  onClick={() =>
                    setIsSyncHistoryCollapsed((current) => !current)
                  }
                  aria-expanded={!isSyncHistoryCollapsed}
                  title={
                    isSyncHistoryCollapsed
                      ? t("tools.fileAssistant.queue.expand")
                      : t("tools.fileAssistant.queue.collapse")
                  }
                >
                  <span className="tools-proto-queue__title">
                    <ClockCircleFilled />
                    <span>{t("tools.fileAssistant.sync.historyTitle")}</span>
                    <em>{selectedHistory.length}</em>
                  </span>
                </button>
              </header>

              {!isSyncHistoryCollapsed ? (
                <div className="tools-proto-sync__history tools-proto-scrollable">
                  {selectedHistory.length === 0 ? (
                    <div className="tools-proto-sync__empty">
                      {t("tools.fileAssistant.sync.empty.history")}
                    </div>
                  ) : (
                    selectedHistory.slice(0, 12).map((item) => (
                      <div key={item.id} className="tools-proto-sync-history">
                        <span
                          className={`tools-proto-sync-history__status tools-proto-sync-history__status--${item.status}`}
                        >
                          {t(
                            `tools.fileAssistant.sync.runStatus.${item.status}`,
                          )}
                        </span>
                        <strong>{item.taskName}</strong>
                        <em>
                          {t(
                            `tools.fileAssistant.sync.triggers.${item.trigger}`,
                          )}
                          {" · "}
                          {formatDateTime(item.finishedAt)}
                        </em>
                        <div className="tools-proto-sync-summary">
                          {renderSyncSummaryChip(item.summary, "upload")}
                          {renderSyncSummaryChip(item.summary, "download")}
                          {renderSyncSummaryChip(item.summary, "conflict")}
                          {renderSyncSummaryChip(item.summary, "skip")}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              ) : null}
            </section>
          </>
        )}
      </div>
    );
  };

  return (
    <div
      ref={toolsPageRef}
      tabIndex={-1}
      className={`theme-page theme-page--management tools-proto ${
        activeTool === "file-assistant" ? "tools-proto--file-assistant" : ""
      }`}
    >
      <div className="tools-proto__glow tools-proto__glow--top" />
      <div className="tools-proto__glow tools-proto__glow--bottom" />

      <header className="tools-proto__header tools-proto__header--sticky">
        <div className="tools-proto-brand tools-proto-brand--switcher">
          <button
            type="button"
            className={`tools-proto-brand__icon-button ${
              activeTool === "file-assistant" ? "is-active" : ""
            }`}
            onClick={() => {
              setActiveTool("file-assistant");
              setSearchParams({ tool: "file-assistant" }, { replace: true });
            }}
            title={t("tools.tabs.fileAssistant")}
          >
            <DesktopOutlined />
          </button>
          <button
            type="button"
            className={`tools-proto-brand__icon-button ${
              activeTool === "lan-assistant" ? "is-active" : ""
            }`}
            onClick={() => {
              setActiveTool("lan-assistant");
              setSearchParams({ tool: "lan-assistant" }, { replace: true });
            }}
            title={t("tools.fileAssistant.hero.title")}
          >
            <ApartmentOutlined />
          </button>
          <button
            type="button"
            className={`tools-proto-brand__icon-button ${
              activeTool === "sync-assistant" ? "is-active" : ""
            }`}
            onClick={() => {
              setActiveTool("sync-assistant");
              setSearchParams({ tool: "sync-assistant" }, { replace: true });
            }}
            title={t("tools.fileAssistant.sync.title")}
          >
            <SyncOutlined />
          </button>
        </div>

        <div className="tools-proto-toolbar">
          <label className="tools-proto-search">
            <SearchOutlined />
            <input
              value={searchKeyword}
              placeholder={t("tools.fileAssistant.hero.searchPlaceholder")}
              onChange={(event) => setSearchKeyword(event.target.value)}
            />
          </label>

          {activeTool === "lan-assistant" && lanQuotaSummary ? (
            <div className="tools-proto-quota-strip">
              <span
                className={`tools-proto-quota-chip tools-proto-quota-chip--summary${
                  lanQuotaSummary.isEmpty ? " is-empty" : ""
                }`}
                title={lanQuotaSummary.details}
                aria-label={lanQuotaSummary.details}
              >
                <CloudUploadOutlined />
                <CloudDownloadOutlined />
              </span>
            </div>
          ) : null}

          {activeTool === "lan-assistant" ? (
            <>
              <button
                type="button"
                className={`tools-proto-pill-button ${
                  isSyncBrowseEnabled ? "is-active" : ""
                }`}
                onClick={() =>
                  setLanAssistantSyncBrowseEnabled(!isSyncBrowseEnabled)
                }
              >
                <SyncOutlined spin={isLoadingPanels} />
                <span>{t("tools.fileAssistant.hero.syncBrowse")}</span>
              </button>

              {renderSiteSwitcher()}

              <button
                type="button"
                className="tools-proto-pill-button"
                onClick={() => {
                  setSiteManagerSection("assistant");
                  setIsSiteManagerOpen(true);
                }}
              >
                <SettingOutlined />
                <span>{t("tools.fileAssistant.settings.title")}</span>
              </button>
            </>
          ) : null}

          {activeTool === "sync-assistant" ? renderSyncToolbarControls() : null}
        </div>
      </header>

      <div className="tools-proto__body">
        {activeTool === "file-assistant" ? (
          <div
            ref={favoritesWorkspaceRef}
            className="tools-proto__workspace tools-proto__workspace--favorites"
            style={favoriteWorkspaceStyle}
          >
            {renderFilePanel({
              title: t("tools.fileAssistant.panels.local"),
              icon: <DesktopOutlined />,
              target: "local",
              entries: filteredLocalEntries,
              selectedEntries: selectedLocalEntries,
              currentPath: connectionState?.localPath || "",
              canGoBack: localBackStack.length > 0,
              canGoForward: localForwardStack.length > 0,
              onBack: handleLocalBack,
              onForward: handleLocalForward,
              onUp: handleLocalUp,
              onToggleExpand: () => togglePane("local"),
              pathInputValue: localPathInput,
              onPathInputChange: setLocalPathInput,
              onPathInputSubmit: async () => {
                await handleSubmitPath("local");
              },
              onPathSegmentClick: async (path) => {
                await navigateLocalDirectory(path);
              },
              onRowSelect: (entry, event) =>
                handleSelectEntries(
                  "local",
                  filteredLocalEntries,
                  selectedLocalEntries,
                  setSelectedLocalEntries,
                  entry as LocalEntry,
                  event,
                ),
              onRowContextMenu: (entry, event) => {
                event.preventDefault();
                setActivePane("local");
                preserveContextSelection(
                  "local",
                  selectedLocalEntries,
                  setSelectedLocalEntries,
                  entry as LocalEntry,
                );
                setContextMenu({
                  x: event.clientX,
                  y: event.clientY,
                  pane: "local",
                  entry: entry as LocalEntry,
                });
              },
              onRowOpen: async (entry) => {
                await handleSystemOpenLocalEntry(entry as LocalEntry);
              },
              onPanelDragOver: (event) => {
                const hasFavoritePayload = dataTransferHasType(
                  event.dataTransfer,
                  "application/x-qiuge-favorite-entry",
                );
                const transferSource = getInternalTransferDragSource(
                  event.dataTransfer,
                );
                const hasLocalMovePayload =
                  transferSource === "local" &&
                  hasInternalTransferDragPayload(event.dataTransfer);
                if (!hasFavoritePayload && !hasLocalMovePayload) {
                  return;
                }
                event.preventDefault();
                event.dataTransfer.dropEffect = hasLocalMovePayload
                  ? "move"
                  : "copy";
                setIsLocalFavoriteDropActive(hasFavoritePayload);
              },
              onPanelDragLeave: (event) => {
                if (
                  event.currentTarget.contains(
                    event.relatedTarget as Node | null,
                  )
                ) {
                  return;
                }
                setIsLocalFavoriteDropActive(false);
              },
              onPanelDrop: (event) => {
                event.preventDefault();
                setIsLocalFavoriteDropActive(false);
                const payload = event.dataTransfer.getData(
                  "application/x-qiuge-favorite-entry",
                );
                if (!payload) {
                  return;
                }
                try {
                  const sourcePaths = JSON.parse(payload) as string[];
                  const favorites = fileAssistantFavorites.filter((item) =>
                    sourcePaths.includes(item.sourcePath),
                  );
                  void handleCopyFavoritesToCurrentDirectory(favorites);
                } catch (error) {
                  console.error(
                    "Failed to parse favorite drop payload:",
                    error,
                  );
                }
              },
              onPanelContextMenu: (event) =>
                handlePanelContextMenu("local", event),
              headerActions: (
                <button
                  type="button"
                  className="tools-proto-icon-button"
                  title={t("tools.fileAssistant.actions.newLocalDirectory")}
                  onClick={() => handleCreateDirectory("local")}
                >
                  <PlusOutlined />
                </button>
              ),
              isDropActive: isLocalFavoriteDropActive,
              enableRowDrag: true,
              onRowDragStart: (entry, event) => {
                handleLocalRowDragStart(entry as LocalEntry, event);
              },
              onRowDragEnd: handleFilePanelDragEnd,
              onRowDrop: (entry, event) =>
                void handleDirectoryRowDrop("local", entry, event),
              onParentDrop: (parentPath, event) =>
                void handleParentDirectoryDrop("local", parentPath, event),
            })}
            <div
              className={`tools-proto__favorites-resizer ${
                isDraggingFavoritesResizer ? "is-dragging" : ""
              } ${expandedPane ? "is-hidden" : ""}`}
              onMouseDown={handleFavoritesResizeStart}
              role="separator"
              aria-orientation="vertical"
              aria-label={t("tools.fileAssistant.paneActions.resizePanes")}
              title={t("tools.fileAssistant.paneActions.resizePanes")}
            />
            {renderFavoritesPanel()}
          </div>
        ) : activeTool === "sync-assistant" ? (
          renderSyncAssistant()
        ) : (
          <div
            ref={lanWorkspaceRef}
            className="tools-proto__workspace tools-proto__workspace--lan"
            style={lanWorkspaceStyle}
          >
            {renderFilePanel({
              title: t("tools.fileAssistant.panels.local"),
              icon: <DesktopOutlined />,
              target: "local",
              entries: filteredLocalEntries,
              selectedEntries: selectedLocalEntries,
              currentPath: connectionState?.localPath || "",
              canGoBack: localBackStack.length > 0,
              canGoForward: localForwardStack.length > 0,
              onBack: handleLocalBack,
              onForward: handleLocalForward,
              onUp: handleLocalUp,
              onToggleExpand: () => togglePane("local"),
              pathInputValue: localPathInput,
              onPathInputChange: setLocalPathInput,
              onPathInputSubmit: async () => {
                await handleSubmitPath("local");
              },
              onPathSegmentClick: async (path) => {
                await navigateLocalDirectory(path);
              },
              onRowSelect: (entry, event) =>
                handleSelectEntries(
                  "local",
                  filteredLocalEntries,
                  selectedLocalEntries,
                  setSelectedLocalEntries,
                  entry as LocalEntry,
                  event,
                ),
              onRowContextMenu: (entry, event) => {
                event.preventDefault();
                setActivePane("local");
                preserveContextSelection(
                  "local",
                  selectedLocalEntries,
                  setSelectedLocalEntries,
                  entry as LocalEntry,
                );
                setContextMenu({
                  x: event.clientX,
                  y: event.clientY,
                  pane: "local",
                  entry: entry as LocalEntry,
                });
              },
              onRowOpen: async (entry) => {
                await handleSystemOpenLocalEntry(entry as LocalEntry);
              },
              onPanelDragOver: (event) => {
                const acceptsFavorite = dataTransferHasType(
                  event.dataTransfer,
                  "application/x-qiuge-favorite-entry",
                );
                const transferSource = getInternalTransferDragSource(
                  event.dataTransfer,
                );
                const hasInternalTransfer = hasInternalTransferDragPayload(
                  event.dataTransfer,
                );
                const acceptsRemoteTransfer =
                  transferSource === "remote" && hasInternalTransfer;
                const acceptsLocalParentMove =
                  transferSource === "local" && hasInternalTransfer;
                if (
                  !acceptsFavorite &&
                  !acceptsRemoteTransfer &&
                  !acceptsLocalParentMove
                ) {
                  return;
                }
                event.preventDefault();
                event.dataTransfer.dropEffect = acceptsLocalParentMove
                  ? "move"
                  : "copy";
                setIsLocalFavoriteDropActive(
                  acceptsFavorite || acceptsRemoteTransfer,
                );
              },
              onPanelDragLeave: (event) => {
                if (
                  event.currentTarget.contains(
                    event.relatedTarget as Node | null,
                  )
                ) {
                  return;
                }
                setIsLocalFavoriteDropActive(false);
              },
              onPanelDrop: (event) => {
                void handleLocalPanelDrop(event);
              },
              onPanelContextMenu: (event) =>
                handlePanelContextMenu("local", event),
              headerActions: (
                <>
                  {activeTool === "lan-assistant" ? (
                    <button
                      type="button"
                      className="tools-proto-icon-button"
                      title={t("tools.fileAssistant.actions.upload")}
                      onClick={() => void handleEnqueueUpload()}
                    >
                      <CloudUploadOutlined />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="tools-proto-icon-button"
                    title={t("tools.fileAssistant.actions.newLocalDirectory")}
                    onClick={() => handleCreateDirectory("local")}
                  >
                    <PlusOutlined />
                  </button>
                </>
              ),
              isDropActive: isLocalFavoriteDropActive,
              enableRowDrag: true,
              onRowDragStart: (entry, event) => {
                handleLocalRowDragStart(entry as LocalEntry, event);
              },
              onRowDragEnd: handleFilePanelDragEnd,
              onRowDrop: (entry, event) =>
                void handleDirectoryRowDrop("local", entry, event),
              onParentDrop: (parentPath, event) =>
                void handleParentDirectoryDrop("local", parentPath, event),
              entryDiffStates: lanFileDiffMaps.local,
              showDiffLegend: lanFileDiffMaps.hasComparableEntries,
            })}
            <div
              className={`tools-proto__favorites-resizer ${
                isDraggingLanResizer ? "is-dragging" : ""
              } ${expandedPane ? "is-hidden" : ""}`}
              onMouseDown={handleLanResizeStart}
              onDoubleClick={handleLanResizeReset}
              role="separator"
              aria-orientation="vertical"
              aria-label={t("tools.fileAssistant.paneActions.resizeLanPanes")}
              title={t("tools.fileAssistant.paneActions.resizeLanPanes")}
            />

            {renderFilePanel({
              title: t("tools.fileAssistant.panels.remote"),
              icon: <ApartmentOutlined />,
              target: "remote",
              entries: filteredRemoteEntries,
              selectedEntries: selectedRemoteEntries,
              currentPath: connectionState?.connected
                ? connectionState.remotePath
                : "",
              canGoBack: remoteBackStack.length > 0,
              canGoForward: remoteForwardStack.length > 0,
              onBack: handleRemoteBack,
              onForward: handleRemoteForward,
              onUp: handleRemoteUp,
              onToggleExpand: () => togglePane("remote"),
              pathInputValue: remotePathInput,
              onPathInputChange: setRemotePathInput,
              onPathInputSubmit: async () => {
                await handleSubmitPath("remote");
              },
              onRowSelect: (entry, event) =>
                handleSelectEntries(
                  "remote",
                  filteredRemoteEntries,
                  selectedRemoteEntries,
                  setSelectedRemoteEntries,
                  entry as RemoteEntry,
                  event,
                ),
              onRowContextMenu: (entry, event) => {
                event.preventDefault();
                setActivePane("remote");
                preserveContextSelection(
                  "remote",
                  selectedRemoteEntries,
                  setSelectedRemoteEntries,
                  entry as RemoteEntry,
                );
                setContextMenu({
                  x: event.clientX,
                  y: event.clientY,
                  pane: "remote",
                  entry: entry as RemoteEntry,
                });
              },
              onRowOpen: async (entry) => {
                await handleSystemOpenRemoteEntry(entry as RemoteEntry);
              },
              onPanelDragOver: (event) => {
                const transferSource = getInternalTransferDragSource(
                  event.dataTransfer,
                );
                const hasInternalTransfer = hasInternalTransferDragPayload(
                  event.dataTransfer,
                );
                const acceptsLocalTransfer =
                  transferSource === "local" && hasInternalTransfer;
                const acceptsRemoteParentMove =
                  transferSource === "remote" && hasInternalTransfer;
                const acceptsTransfer =
                  acceptsLocalTransfer ||
                  acceptsRemoteParentMove ||
                  dataTransferHasType(
                    event.dataTransfer,
                    "application/x-qiuge-favorite-entry",
                  ) ||
                  (event.dataTransfer.items?.length || 0) > 0;
                if (!acceptsTransfer) {
                  return;
                }
                event.preventDefault();
                event.dataTransfer.dropEffect = acceptsRemoteParentMove
                  ? "move"
                  : "copy";
                setIsRemoteTransferDropActive(!acceptsRemoteParentMove);
              },
              onPanelDragLeave: (event) => {
                if (
                  event.currentTarget.contains(
                    event.relatedTarget as Node | null,
                  )
                ) {
                  return;
                }
                setIsRemoteTransferDropActive(false);
              },
              onPanelDrop: (event) => {
                void handleRemotePanelDrop(event);
              },
              onPanelContextMenu: (event) =>
                handlePanelContextMenu("remote", event),
              headerActions: connectionState?.connected ? (
                <>
                  <button
                    type="button"
                    className="tools-proto-icon-button"
                    title={t("tools.fileAssistant.actions.download")}
                    onClick={() => void handleEnqueueDownload()}
                    disabled={!selectedRemoteEntries.length}
                  >
                    <CloudDownloadOutlined />
                  </button>
                  <button
                    type="button"
                    className="tools-proto-icon-button"
                    title={t("tools.fileAssistant.actions.newRemoteDirectory")}
                    onClick={() => handleCreateDirectory("remote")}
                  >
                    <PlusOutlined />
                  </button>
                </>
              ) : null,
              emptyPathAction: !connectionState?.connected
                ? {
                    icon: <LinkOutlined />,
                    label: t(
                      "tools.fileAssistant.siteManager.quickConnectEntry",
                    ),
                    onClick: handleRemoteQuickConnectEntry,
                  }
                : undefined,
              emptyState: !connectionState?.connected
                ? renderRemoteQuickConnectState()
                : undefined,
              isDropActive: isRemoteTransferDropActive,
              enableRowDrag: Boolean(connectionState?.connected),
              onRowDragStart: (entry, event) => {
                handleRemoteRowDragStart(entry as RemoteEntry, event);
              },
              onRowDragEnd: handleFilePanelDragEnd,
              onRowDrop: (entry, event) =>
                void handleDirectoryRowDrop("remote", entry, event),
              onParentDrop: (parentPath, event) =>
                void handleParentDirectoryDrop("remote", parentPath, event),
              entryDiffStates: lanFileDiffMaps.remote,
              showDiffLegend: lanFileDiffMaps.hasComparableEntries,
            })}
            {visibleTransferAnimationSummary
              ? renderTransferAnimation(visibleTransferAnimationSummary)
              : null}
          </div>
        )}
      </div>

      {internalPointerDrag ? (
        <div
          className="tools-proto-internal-drag-preview"
          style={{
            left: internalPointerDrag.x + 14,
            top: internalPointerDrag.y + 14,
          }}
        >
          <span className="tools-proto-internal-drag-preview__icon">
            {internalPointerDrag.entries[0]?.kind === "directory" ? (
              <FolderFilled />
            ) : (
              <FileFilled />
            )}
          </span>
          <span className="tools-proto-internal-drag-preview__name">
            {internalPointerDrag.entries[0]?.name ||
              internalPointerDrag.entries[0]?.path ||
              ""}
          </span>
          {internalPointerDrag.entries.length > 1 ? (
            <em>{internalPointerDrag.entries.length}</em>
          ) : null}
        </div>
      ) : null}

      {previewSession?.previewMode === "modal" ? (
        <div className="tools-proto-modal">
          <div
            className="tools-proto-modal__backdrop"
            onClick={() => requestClosePreviewSession()}
          />
          <div
            className="tools-proto-modal__dialog tools-proto-modal__dialog--preview tools-workbench"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="tools-workbench__topbar">
              <div className="tools-workbench__identity">
                <DesktopOutlined />
                <div>
                  <h3>{previewSession.descriptor.displayName}</h3>
                  <span>
                    {isWorkbenchSaving
                      ? t("tools.fileAssistant.workbench.saving")
                      : isWorkbenchDirty
                        ? t("tools.fileAssistant.workbench.unsaved")
                        : t("tools.fileAssistant.workbench.savedState")}
                  </span>
                </div>
              </div>
              {isPreviewDirectory ? (
                <div className="tools-workbench__nav">
                  <button
                    type="button"
                    className="tools-proto-icon-button"
                    title={t("tools.fileAssistant.paneActions.back")}
                    onClick={() => void handlePreviewHistoryBack()}
                    disabled={!previewHistoryBack.length || isWorkbenchDirty}
                  >
                    <ArrowLeftOutlined />
                  </button>
                  <button
                    type="button"
                    className="tools-proto-icon-button"
                    title={t("tools.fileAssistant.paneActions.forward")}
                    onClick={() => void handlePreviewHistoryForward()}
                    disabled={!previewHistoryForward.length || isWorkbenchDirty}
                  >
                    <ArrowRightOutlined />
                  </button>
                  <button
                    type="button"
                    className="tools-proto-icon-button"
                    title={t("tools.fileAssistant.paneActions.up")}
                    onClick={() => void handlePreviewNavigateUp()}
                    disabled={isWorkbenchDirty}
                  >
                    <ArrowUpOutlined />
                  </button>
                </div>
              ) : null}
              <div className="tools-workbench__commands">
                {previewSession.descriptor.canSave ? (
                  <button
                    type="button"
                    className="tools-proto-icon-button"
                    title={t("common.actions.save")}
                    disabled={isWorkbenchSaving || !isWorkbenchDirty}
                    onClick={() => void handleSaveWorkbench(false)}
                  >
                    <SaveOutlined />
                  </button>
                ) : null}
                {previewSession.descriptor.canSaveAs &&
                previewSession.descriptor.canSave ? (
                  <button
                    type="button"
                    className="tools-proto-text-button"
                    disabled={isWorkbenchSaving}
                    onClick={() => void handleSaveWorkbench(true)}
                  >
                    {t("tools.fileAssistant.workbench.saveAs")}
                  </button>
                ) : null}
                <button
                  type="button"
                  className="tools-proto-text-button"
                  onClick={() => setIsWorkbenchMetaOpen((current) => !current)}
                >
                  {isWorkbenchMetaOpen
                    ? t("tools.fileAssistant.workbench.hideInfo")
                    : t("tools.fileAssistant.workbench.showInfo")}
                </button>
                <button
                  type="button"
                  className="tools-proto-icon-button"
                  onClick={() => requestClosePreviewSession()}
                >
                  <CloseOutlined />
                </button>
              </div>
            </div>

            <div
              className={`tools-proto-preview ${
                isWorkbenchMetaOpen ? "" : "tools-proto-preview--meta-collapsed"
              }`}
            >
              <div className="tools-proto-preview__stage">
                {renderPreviewStage()}
              </div>

              {isWorkbenchMetaOpen ? (
                <aside className="tools-proto-preview__meta">
                  <div className="tools-proto-preview__meta-header">
                    <span className="tools-proto-preview__meta-icon">
                      {resolvedPreviewContentKind === "directory" ? (
                        <FolderFilled />
                      ) : resolvedPreviewContentKind === "image" ? (
                        <FileImageFilled />
                      ) : resolvedPreviewContentKind === "text" ||
                        resolvedPreviewContentKind === "code" ||
                        resolvedPreviewContentKind === "json" ||
                        resolvedPreviewContentKind === "spreadsheet" ||
                        resolvedPreviewContentKind === "document" ? (
                        <CodeOutlined />
                      ) : resolvedPreviewContentKind === "fallback" ? (
                        <FileTextFilled />
                      ) : (
                        <FileFilled />
                      )}
                    </span>
                    <div className="tools-proto-preview__meta-text">
                      <strong>{previewSession.descriptor.displayName}</strong>
                      <span>
                        {t(getPreviewKindLabelKey(resolvedPreviewContentKind))}
                      </span>
                    </div>
                  </div>

                  <div className="tools-proto-preview__meta-list">
                    <div className="tools-proto-preview__meta-item">
                      <span>
                        {t("tools.fileAssistant.preview.fields.source")}
                      </span>
                      <strong>
                        {previewSession.sourceType === "favorite"
                          ? t("tools.fileAssistant.favorites.title")
                          : previewSession.sourceType === "remote"
                            ? t("tools.fileAssistant.panels.remote")
                            : t("tools.fileAssistant.panels.local")}
                      </strong>
                    </div>
                    <div className="tools-proto-preview__meta-item">
                      <span>
                        {t("tools.fileAssistant.preview.fields.path")}
                      </span>
                      <code>{previewSession.originalPath}</code>
                    </div>
                    {previewSession.descriptor.fileSize !== undefined ? (
                      <div className="tools-proto-preview__meta-item">
                        <span>
                          {t("tools.fileAssistant.preview.fields.size")}
                        </span>
                        <strong>
                          {formatBytes(previewSession.descriptor.fileSize)}
                        </strong>
                      </div>
                    ) : null}
                    {previewSession.descriptor.mimeType ? (
                      <div className="tools-proto-preview__meta-item">
                        <span>
                          {t("tools.fileAssistant.preview.fields.type")}
                        </span>
                        <strong>{previewSession.descriptor.mimeType}</strong>
                      </div>
                    ) : null}
                    {previewSession.descriptor.isTruncated ? (
                      <div className="tools-proto-preview__meta-item">
                        <span>
                          {t("tools.fileAssistant.preview.fields.preview")}
                        </span>
                        <strong>
                          {t("tools.fileAssistant.preview.messages.truncated")}
                        </strong>
                      </div>
                    ) : null}
                    {previewSession.descriptor.openMode ? (
                      <div className="tools-proto-preview__meta-item">
                        <span>{t("tools.fileAssistant.workbench.mode")}</span>
                        <strong>
                          {t(
                            previewSession.descriptor.openMode === "edit"
                              ? "tools.fileAssistant.workbench.editMode"
                              : "tools.fileAssistant.workbench.viewMode",
                          )}
                        </strong>
                      </div>
                    ) : null}
                    {workbenchSaveError ? (
                      <div className="tools-proto-preview__meta-item">
                        <span>
                          {t("tools.fileAssistant.workbench.saveError")}
                        </span>
                        <strong>{workbenchSaveError}</strong>
                      </div>
                    ) : null}
                  </div>

                  <div className="tools-proto-preview__actions">
                    {(previewSession.sourceType !== "remote" ||
                      previewSession.entryKind !== "directory" ||
                      connectionState?.connected) && (
                      <button
                        type="button"
                        className="tools-proto-primary-button"
                        onClick={() => void handlePreviewPrimaryAction()}
                      >
                        <FolderOpenOutlined />
                        <span>
                          {t(
                            previewSession.sourceType === "remote" &&
                              previewSession.entryKind === "directory"
                              ? "tools.fileAssistant.preview.actions.enterDirectory"
                              : "tools.fileAssistant.preview.actions.openDefault",
                          )}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="tools-proto-text-button"
                      onClick={() => requestClosePreviewSession()}
                    >
                      {t("common.actions.close")}
                    </button>
                  </div>
                </aside>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {isWorkbenchClosePromptOpen ? (
        <div className="tools-proto-modal tools-proto-modal--compact">
          <div className="tools-proto-modal__backdrop" />
          <div
            className="tools-proto-modal__dialog tools-proto-modal__dialog--confirm"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="tools-proto-modal__header">
              <div className="tools-proto-modal__title">
                <ExclamationCircleFilled />
                <h3>{t("tools.fileAssistant.workbench.unsavedTitle")}</h3>
              </div>
            </div>
            <div className="tools-proto-modal__body">
              <p>{t("tools.fileAssistant.workbench.unsavedDescription")}</p>
            </div>
            <div className="tools-proto-modal__footer">
              <button
                type="button"
                className="tools-proto-text-button"
                onClick={() => setIsWorkbenchClosePromptOpen(false)}
              >
                {t("common.actions.cancel")}
              </button>
              <button
                type="button"
                className="tools-proto-text-button tools-proto-text-button--danger"
                onClick={() => {
                  setIsWorkbenchDirty(false);
                  void closePreviewSession();
                }}
              >
                {t("tools.fileAssistant.workbench.discard")}
              </button>
              <button
                type="button"
                className="tools-proto-primary-button"
                disabled={isWorkbenchSaving}
                onClick={async () => {
                  await handleSaveWorkbench(false);
                  if (!isWorkbenchDirtyRef.current) {
                    await closePreviewSession();
                  }
                }}
              >
                <SaveOutlined />
                <span>{t("tools.fileAssistant.workbench.saveAndClose")}</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {contextMenu ? (
        <div
          className="tools-proto-context-menu"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(event) => event.stopPropagation()}
        >
          {(contextMenu.pane === "local" || contextMenu.pane === "remote") &&
          !contextMenu.entry ? (
            (() => {
              const targetPane = contextMenu.pane as "local" | "remote";
              return (
                <>
                  <div className="tools-proto-context-menu__submenu">
                    <div className="tools-proto-context-menu__submenu-label">
                      <PlusOutlined />
                      <span>
                        {contextMenu.pane === "local"
                          ? t("tools.fileAssistant.actions.newLocalDirectory")
                          : t("tools.fileAssistant.actions.newRemoteDirectory")}
                      </span>
                    </div>
                    <div className="tools-proto-context-menu__submenu-panel">
                      {getCurrentDateNameOptions().map((name) => (
                        <button
                          key={name}
                          type="button"
                          onClick={() => {
                            void createDirectoryWithName(targetPane, name);
                            setContextMenu(null);
                          }}
                        >
                          <FolderFilled />
                          <span>{name}</span>
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          handleCreateDirectory(targetPane);
                          setContextMenu(null);
                        }}
                      >
                        <FolderOpenOutlined />
                        <span>
                          {t("tools.fileAssistant.contextMenu.customName")}
                        </span>
                      </button>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      handleCreateFile(targetPane);
                      setContextMenu(null);
                    }}
                  >
                    <FileTextFilled />
                    <span>{t("tools.fileAssistant.actions.newFile")}</span>
                  </button>
                </>
              );
            })()
          ) : contextMenu.pane === "local" && contextMenu.entry ? (
            (() => {
              const localEntry = contextMenu.entry as LocalEntry;
              return (
                <>
                  {activeTool === "lan-assistant" ? (
                    <button
                      type="button"
                      className="is-priority"
                      onClick={() => {
                        void handleEnqueueUpload(
                          selectedLocalEntries.some(
                            (item) => item.path === localEntry.path,
                          )
                            ? selectedLocalEntries
                            : [localEntry],
                        );
                        setContextMenu(null);
                      }}
                    >
                      <CloudUploadOutlined />
                      <span>{t("tools.fileAssistant.actions.upload")}</span>
                    </button>
                  ) : null}
                  {activeTool === "lan-assistant" ? (
                    <div className="tools-proto-context-menu__divider" />
                  ) : null}
                  <button
                    type="button"
                    onClick={() => {
                      void handleSystemOpenLocalEntry(localEntry);
                      setContextMenu(null);
                    }}
                  >
                    <FolderOpenOutlined />
                    <span>{t("tools.fileAssistant.contextMenu.open")}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void handleRevealLocalEntry();
                      setContextMenu(null);
                    }}
                  >
                    <ScissorOutlined />
                    <span>{t("tools.fileAssistant.contextMenu.reveal")}</span>
                  </button>
                  {activeTool === "lan-assistant" ? (
                    <button
                      type="button"
                      onClick={() => {
                        handleCreateDirectory("local");
                        setContextMenu(null);
                      }}
                    >
                      <PlusOutlined />
                      <span>
                        {t("tools.fileAssistant.actions.newLocalDirectory")}
                      </span>
                    </button>
                  ) : null}
                  {localEntry.kind === "directory" ? (
                    <button
                      type="button"
                      onClick={() => {
                        handleAddLocalShortcut(localEntry.path);
                        setContextMenu(null);
                      }}
                    >
                      <PushpinFilled />
                      <span>
                        {t("tools.fileAssistant.contextMenu.pinToShortcut")}
                      </span>
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => {
                      void handleDuplicateLocalEntry(localEntry);
                      setContextMenu(null);
                    }}
                  >
                    <CopyOutlined />
                    <span>{t("tools.fileAssistant.contextMenu.copy")}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      startInlineRename(
                        {
                          scope: "file-panel",
                          pane: "local",
                          path: localEntry.path,
                          originalName: localEntry.name,
                          kind: localEntry.kind,
                        },
                        localEntry.name,
                      );
                    }}
                  >
                    <EditOutlined />
                    <span>{t("tools.fileAssistant.contextMenu.rename")}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleDelete("local");
                      setContextMenu(null);
                    }}
                  >
                    <DeleteOutlined />
                    <span>{t("tools.fileAssistant.contextMenu.delete")}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void handleCopyPath(localEntry);
                      setContextMenu(null);
                    }}
                  >
                    <LinkOutlined />
                    <span>{t("tools.fileAssistant.contextMenu.copyPath")}</span>
                  </button>
                </>
              );
            })()
          ) : contextMenu.pane === "remote" && contextMenu.entry ? (
            <>
              <button
                type="button"
                className="is-priority"
                onClick={() => {
                  const remoteEntry = contextMenu.entry as RemoteEntry;
                  void handleEnqueueDownload(
                    selectedRemoteEntries.some(
                      (item) => item.path === remoteEntry.path,
                    )
                      ? selectedRemoteEntries
                      : [remoteEntry],
                  );
                  setContextMenu(null);
                }}
              >
                <CloudDownloadOutlined />
                <span>{t("tools.fileAssistant.contextMenu.download")}</span>
              </button>
              <div className="tools-proto-context-menu__divider" />
              <button
                type="button"
                onClick={() => {
                  void handleSystemOpenRemoteEntry(
                    contextMenu.entry as RemoteEntry,
                  );
                  setContextMenu(null);
                }}
              >
                <FolderOpenOutlined />
                <span>{t("tools.fileAssistant.contextMenu.open")}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  void handleRevealRemoteEntry(
                    contextMenu.entry as RemoteEntry,
                  );
                  setContextMenu(null);
                }}
              >
                <ScissorOutlined />
                <span>{t("tools.fileAssistant.contextMenu.reveal")}</span>
              </button>
              {(contextMenu.entry as RemoteEntry).kind === "directory" ? (
                <button
                  type="button"
                  onClick={() => {
                    handleAddRemoteShortcut(
                      (contextMenu.entry as RemoteEntry).path,
                    );
                    setContextMenu(null);
                  }}
                >
                  <PushpinFilled />
                  <span>
                    {t("tools.fileAssistant.contextMenu.pinToShortcut")}
                  </span>
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  handleCreateDirectory("remote");
                  setContextMenu(null);
                }}
              >
                <PlusOutlined />
                <span>
                  {t("tools.fileAssistant.actions.newRemoteDirectory")}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const remoteEntry = contextMenu.entry as RemoteEntry;
                  startInlineRename(
                    {
                      scope: "file-panel",
                      pane: "remote",
                      path: remoteEntry.path,
                      originalName: remoteEntry.name,
                      kind: remoteEntry.kind,
                    },
                    remoteEntry.name,
                  );
                }}
              >
                <EditOutlined />
                <span>{t("tools.fileAssistant.contextMenu.rename")}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  handleDelete("remote");
                  setContextMenu(null);
                }}
              >
                <DeleteOutlined />
                <span>{t("tools.fileAssistant.contextMenu.delete")}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  void handleCopyPath(contextMenu.entry as RemoteEntry);
                  setContextMenu(null);
                }}
              >
                <LinkOutlined />
                <span>{t("tools.fileAssistant.contextMenu.copyPath")}</span>
              </button>
            </>
          ) : contextMenu.entry ? (
            <>
              <button
                type="button"
                onClick={() => {
                  void handleSystemOpenFavorite(
                    contextMenu.entry as LocalFavoriteItem,
                  );
                  setContextMenu(null);
                }}
              >
                <FolderOpenOutlined />
                <span>{t("tools.fileAssistant.contextMenu.open")}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  void handleFavoriteReveal(
                    contextMenu.entry as LocalFavoriteItem,
                  );
                  setContextMenu(null);
                }}
              >
                <LinkOutlined />
                <span>{t("tools.fileAssistant.favorites.actions.reveal")}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  handleToggleFavoritePin(
                    contextMenu.entry as LocalFavoriteItem,
                  );
                  setContextMenu(null);
                }}
              >
                <PushpinFilled />
                <span>
                  {(contextMenu.entry as LocalFavoriteItem).isPinned
                    ? t("tools.fileAssistant.favorites.actions.unpin")
                    : t("tools.fileAssistant.favorites.actions.pin")}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  void handleCopyFavoritesToCurrentDirectory([
                    contextMenu.entry as LocalFavoriteItem,
                  ]);
                  setContextMenu(null);
                }}
              >
                <CopyOutlined />
                <span>
                  {t("tools.fileAssistant.favorites.actions.copyToCurrent")}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  handleRenameFavorite(contextMenu.entry as LocalFavoriteItem);
                  setContextMenu(null);
                }}
              >
                <EditOutlined />
                <span>
                  {t("tools.fileAssistant.favorites.actions.renameAlias")}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteFileAssistantFavorite(
                    (contextMenu.entry as LocalFavoriteItem).id,
                  );
                  setContextMenu(null);
                }}
              >
                <DeleteOutlined />
                <span>{t("tools.fileAssistant.favorites.actions.remove")}</span>
              </button>
            </>
          ) : null}
        </div>
      ) : null}

      {pathInputContextMenu ? (
        <div
          className="tools-proto-context-menu"
          style={{
            left: pathInputContextMenu.x,
            top: pathInputContextMenu.y,
          }}
          onClick={(event) => event.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => void handleCopySelectedPathText()}
          >
            <CopyOutlined />
            <span>{t("tools.fileAssistant.pathMenu.copy")}</span>
          </button>
          <button type="button" onClick={handleDeleteSelectedPathText}>
            <DeleteOutlined />
            <span>{t("tools.fileAssistant.pathMenu.delete")}</span>
          </button>
        </div>
      ) : null}

      <UiModal
        isOpen={isSyncTaskManagerOpen}
        onOpenChange={(open) => setIsSyncTaskManagerOpen(open)}
        title={t("tools.fileAssistant.sync.manager.title")}
        description={t("tools.fileAssistant.sync.manager.description")}
        size="3xl"
        footer={
          <>
            <UiButton
              variant="light"
              onPress={() => setIsSyncTaskManagerOpen(false)}
            >
              {t("common.actions.close")}
            </UiButton>
            <UiButton
              color="primary"
              variant="solid"
              onPress={handleNewSyncTask}
            >
              {t("tools.fileAssistant.sync.actions.newTask")}
            </UiButton>
          </>
        }
      >
        <div className="tools-proto-sync-manager-list">
          {syncTasks.length === 0 ? (
            <div className="tools-proto-sync__empty">
              {t("tools.fileAssistant.sync.empty.tasks")}
            </div>
          ) : (
            syncTasks.map((task) => (
              <div key={task.id} className="tools-proto-sync-manager-item">
                <button
                  type="button"
                  className="tools-proto-sync-manager-item__main"
                  onClick={() => {
                    setSelectedSyncTaskId(task.id);
                    setSyncDraft(createSyncDraftFromTask(task));
                    setSyncScanResult(null);
                    setSyncChangeExecutionState({});
                    setIsSyncTaskManagerOpen(false);
                  }}
                >
                  <strong>{task.name}</strong>
                  <span>
                    {t(`tools.fileAssistant.sync.directions.${task.direction}`)}
                    {" · "}
                    {task.localPath}
                    {" -> "}
                    {task.remotePath}
                  </span>
                  <em>
                    {task.enabled
                      ? t("tools.fileAssistant.sync.metadata.nextRun", {
                          time: formatSyncTimestamp(task.nextRunAt, t),
                        })
                      : t("tools.fileAssistant.sync.status.disabled")}
                  </em>
                </button>
                <div className="tools-proto-sync-manager-item__actions">
                  <button
                    type="button"
                    className="tools-proto-icon-button"
                    title={t("common.actions.edit")}
                    onClick={() => {
                      setSelectedSyncTaskId(task.id);
                      setSyncDraft(createSyncDraftFromTask(task));
                      setSyncChangeExecutionState({});
                      setIsSyncTaskDraftOpen(true);
                    }}
                  >
                    <EditOutlined />
                  </button>
                  <button
                    type="button"
                    className="tools-proto-icon-button"
                    title={t("common.actions.delete")}
                    onClick={() => setSyncTaskDeleteTarget(task)}
                  >
                    <DeleteOutlined />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </UiModal>

      <UiModal
        isOpen={isSyncTaskDraftOpen}
        onOpenChange={(open) => setIsSyncTaskDraftOpen(open)}
        title={
          syncDraft.id
            ? t("tools.fileAssistant.sync.editor.editTitle")
            : t("tools.fileAssistant.sync.editor.createTitle")
        }
        description={t("tools.fileAssistant.sync.editor.description")}
        size="4xl"
        footer={
          <>
            <UiButton
              variant="light"
              onPress={() => setIsSyncTaskDraftOpen(false)}
            >
              {t("common.actions.cancel")}
            </UiButton>
            <UiButton
              color="primary"
              variant="solid"
              onPress={() => void saveSyncDraft()}
            >
              {t("common.actions.save")}
            </UiButton>
          </>
        }
      >
        {renderSyncTaskForm()}
      </UiModal>

      <UiModal
        isOpen={Boolean(syncTaskDeleteTarget)}
        onOpenChange={(open) => {
          if (!open) setSyncTaskDeleteTarget(null);
        }}
        title={t("tools.fileAssistant.sync.deleteTaskConfirm.title")}
        description={t(
          "tools.fileAssistant.sync.deleteTaskConfirm.description",
          {
            name: syncTaskDeleteTarget?.name || "",
          },
        )}
        size="md"
        footer={
          <>
            <UiButton
              variant="light"
              onPress={() => setSyncTaskDeleteTarget(null)}
            >
              {t("common.actions.cancel")}
            </UiButton>
            <UiButton
              color="danger"
              variant="solid"
              onPress={() => void handleDeleteSyncTask()}
            >
              {t("common.actions.delete")}
            </UiButton>
          </>
        }
      >
        <span className="tools-proto-modal__helper">
          {t("tools.fileAssistant.sync.deleteTaskConfirm.helper")}
        </span>
      </UiModal>

      <UiModal
        isOpen={isSyncDeleteConfirmOpen}
        onOpenChange={(open) => {
          if (!open) setIsSyncDeleteConfirmOpen(false);
        }}
        title={t("tools.fileAssistant.sync.deleteConfirm.title")}
        description={t("tools.fileAssistant.sync.deleteConfirm.description")}
        size="md"
        footer={
          <>
            <UiButton
              variant="light"
              onPress={() => setIsSyncDeleteConfirmOpen(false)}
            >
              {t("common.actions.cancel")}
            </UiButton>
            <UiButton
              color="danger"
              variant="solid"
              isDisabled={
                syncDeleteConfirmationText !== remoteDeleteConfirmKeyword
              }
              onPress={() => {
                setSyncDraft((current) => ({
                  ...current,
                  syncDeletes: true,
                }));
                setIsSyncDeleteConfirmOpen(false);
              }}
            >
              {t("common.actions.confirm")}
            </UiButton>
          </>
        }
      >
        <UiInput
          autoFocus
          aria-label={t("tools.fileAssistant.sync.deleteConfirm.inputLabel")}
          value={syncDeleteConfirmationText}
          placeholder={t(
            "tools.fileAssistant.messages.confirmRemoteDeletePlaceholder",
            {
              keyword: remoteDeleteConfirmKeyword,
            },
          )}
          isInvalid={
            syncDeleteConfirmationText.length > 0 &&
            syncDeleteConfirmationText !== remoteDeleteConfirmKeyword
          }
          onValueChange={setSyncDeleteConfirmationText}
        />
      </UiModal>

      <UiModal
        isOpen={Boolean(remoteDeletePrompt)}
        onOpenChange={(open) => {
          if (!open) closeRemoteDeletePrompt();
        }}
        title={t("tools.fileAssistant.messages.confirmRemoteDeleteTitle")}
        description={t("tools.fileAssistant.messages.confirmRemoteDelete", {
          count: remoteDeletePrompt?.entries.length || 0,
        })}
        size="md"
        footer={
          <>
            <UiButton
              variant="light"
              onPress={closeRemoteDeletePrompt}
              isDisabled={isRemoteDeleteSubmitting}
            >
              {t("common.actions.cancel")}
            </UiButton>
            <UiButton
              color="danger"
              variant="solid"
              isDisabled={!canConfirmRemoteDelete}
              isLoading={isRemoteDeleteSubmitting}
              onPress={() => void confirmRemoteDelete()}
            >
              {t("common.actions.delete")}
            </UiButton>
          </>
        }
      >
        <div className="space-y-3">
          <p className="m-0 text-sm leading-6 text-[var(--text-secondary)]">
            {t("tools.fileAssistant.messages.confirmRemoteDeleteInstruction", {
              keyword: remoteDeleteConfirmKeyword,
            })}
          </p>
          <UiInput
            autoFocus
            aria-label={t(
              "tools.fileAssistant.messages.confirmRemoteDeleteInputLabel",
            )}
            value={remoteDeleteConfirmationText}
            placeholder={t(
              "tools.fileAssistant.messages.confirmRemoteDeletePlaceholder",
              { keyword: remoteDeleteConfirmKeyword },
            )}
            isDisabled={isRemoteDeleteSubmitting}
            isInvalid={
              remoteDeleteConfirmationText.length > 0 && !canConfirmRemoteDelete
            }
            onValueChange={setRemoteDeleteConfirmationText}
            onKeyDown={(event) => {
              if (event.key === "Enter" && canConfirmRemoteDelete) {
                event.preventDefault();
                void confirmRemoteDelete();
              }
            }}
          />
        </div>
      </UiModal>

      <Modal
        open={activeTool === "lan-assistant" && Boolean(syncBrowsePrompt)}
        className="tools-proto-choice-modal"
        title={t("tools.fileAssistant.syncBrowse.createMissingTitle")}
        onCancel={() => settleSyncBrowsePrompt("disable")}
        footer={[
          <Button
            key="disable"
            onClick={() => settleSyncBrowsePrompt("disable")}
          >
            {t("tools.fileAssistant.syncBrowse.closeSync")}
          </Button>,
          <Button key="parent" onClick={() => settleSyncBrowsePrompt("parent")}>
            {t("tools.fileAssistant.syncBrowse.goToParent")}
          </Button>,
          <Button
            key="create"
            type="primary"
            onClick={() => settleSyncBrowsePrompt("create")}
          >
            {t("tools.fileAssistant.syncBrowse.createFolder")}
          </Button>,
        ]}
        destroyOnHidden
      >
        <p className="m-0 text-[13px] leading-6 text-[var(--text-secondary)]">
          {t("tools.fileAssistant.syncBrowse.createMissingDescription", {
            path: syncBrowsePrompt?.counterpart.path || "",
          })}
        </p>
      </Modal>

      <Modal
        open={Boolean(transferConflictPrompt)}
        className="tools-proto-choice-modal"
        title={t("tools.fileAssistant.transferConflict.title")}
        onCancel={() => settleTransferConflictPrompt("cancel")}
        footer={[
          <Button
            key="cancel"
            onClick={() => settleTransferConflictPrompt("cancel")}
          >
            {t("common.actions.cancel")}
          </Button>,
          <Button
            key="skip"
            onClick={() => settleTransferConflictPrompt("skip")}
          >
            {t("tools.fileAssistant.transferConflict.skip")}
          </Button>,
          <Button
            key="skipAll"
            onClick={() => settleTransferConflictPrompt("skipAll")}
          >
            {t("tools.fileAssistant.transferConflict.skipAll")}
          </Button>,
          <Button
            key="overwrite"
            type="primary"
            onClick={() => settleTransferConflictPrompt("overwrite")}
          >
            {t("tools.fileAssistant.transferConflict.overwrite")}
          </Button>,
          <Button
            key="overwriteAll"
            type="primary"
            onClick={() => settleTransferConflictPrompt("overwriteAll")}
          >
            {t("tools.fileAssistant.transferConflict.overwriteAll")}
          </Button>,
        ]}
        destroyOnHidden
      >
        <div className="space-y-2">
          <p className="m-0 text-[13px] leading-6 text-[var(--text-secondary)]">
            {t(
              transferConflictPrompt?.conflict.direction === "upload"
                ? "tools.fileAssistant.transferConflict.uploadDescription"
                : "tools.fileAssistant.transferConflict.downloadDescription",
              {
                path: transferConflictPrompt?.conflict.targetPath || "",
              },
            )}
          </p>
          <code className="block break-all rounded-xl bg-[var(--surface-2)] px-3 py-2 text-[12px] text-[var(--text-primary)]">
            {transferConflictPrompt?.conflict.targetPath}
          </code>
          {transferConflictPrompt?.remainingCount ? (
            <p className="m-0 text-[12px] text-[var(--text-tertiary)]">
              {t("tools.fileAssistant.transferConflict.remaining", {
                count: transferConflictPrompt.remainingCount,
              })}
            </p>
          ) : null}
        </div>
      </Modal>

      {activeTool === "lan-assistant" && isSiteManagerOpen ? (
        <div className="tools-proto-modal">
          <div
            className="tools-proto-modal__backdrop"
            onClick={() => setIsSiteManagerOpen(false)}
          />
          <div className="tools-proto-modal__dialog">
            <div className="tools-proto-modal__header">
              <div className="tools-proto-modal__title">
                <SettingOutlined />
                <h3>{t("tools.fileAssistant.settings.title")}</h3>
              </div>
              <button
                type="button"
                className="tools-proto-icon-button"
                onClick={() => setIsSiteManagerOpen(false)}
              >
                <CloseOutlined />
              </button>
            </div>

            <div className="tools-proto-modal__content">
              <aside className="tools-proto-modal__sidebar">
                <div className="tools-proto-modal__nav-list tools-proto-modal__nav-list--static">
                  <button
                    type="button"
                    className={`tools-proto-modal__nav-item ${
                      siteManagerSection === "assistant" ? "is-active" : ""
                    }`}
                    onClick={() => setSiteManagerSection("assistant")}
                  >
                    <SyncOutlined />
                    <span>
                      {t("tools.fileAssistant.settings.sections.assistant")}
                    </span>
                  </button>
                  <button
                    type="button"
                    className={`tools-proto-modal__nav-item ${
                      siteManagerSection === "sites" ? "is-active" : ""
                    }`}
                    onClick={() => setSiteManagerSection("sites")}
                  >
                    <ApartmentOutlined />
                    <span>
                      {t("tools.fileAssistant.settings.sections.sites")}
                    </span>
                  </button>
                </div>

                {siteManagerSection === "sites" ? (
                  <>
                    <div className="tools-proto-modal__sidebar-panel">
                      <label className="tools-proto-search tools-proto-search--compact">
                        <SearchOutlined />
                        <input
                          value={searchKeyword}
                          placeholder={t(
                            "tools.fileAssistant.siteManager.searchPlaceholder",
                          )}
                          onChange={(event) =>
                            setSearchKeyword(event.target.value)
                          }
                        />
                      </label>

                      <div className="tools-proto-modal__nav-list">
                        {visibleSites.map((site) => {
                          const endpoint = getFileAssistantSiteEndpoint(site);
                          return (
                            <button
                              key={site.id}
                              type="button"
                              className={`tools-proto-modal__site ${site.id === activeSiteId ? "is-active" : ""}`}
                              onClick={() => {
                                setActiveSiteId(site.id);
                                setConfigTab("general");
                                setSiteEditorMode("simple");
                              }}
                            >
                              <span className="tools-proto-modal__site-icon">
                                <ApartmentOutlined />
                              </span>
                              <span className="tools-proto-modal__site-main">
                                <span className="tools-proto-modal__site-top">
                                  <strong>
                                    {site.name ||
                                      endpoint ||
                                      t("tools.fileAssistant.messages.noHost")}
                                  </strong>
                                  <em className="tools-proto-modal__site-badge">
                                    {site.connectionType.toUpperCase()}
                                  </em>
                                </span>
                                <em>
                                  {endpoint ||
                                    t("tools.fileAssistant.messages.noHost")}
                                </em>
                              </span>
                            </button>
                          );
                        })}

                        {visibleSites.length === 0 ? (
                          <div className="tools-proto-modal__empty">
                            <div className="tools-proto-modal__empty-stack">
                              <Empty
                                image={Empty.PRESENTED_IMAGE_SIMPLE}
                                description={t(
                                  "tools.fileAssistant.empty.sites",
                                )}
                              />
                              <button
                                type="button"
                                className="tools-proto-primary-button"
                                onClick={() => handleCreateSite()}
                              >
                                <PlusOutlined />
                                <span>
                                  {t(
                                    "tools.fileAssistant.siteManager.footer.newSite",
                                  )}
                                </span>
                              </button>
                            </div>
                          </div>
                        ) : null}
                      </div>
                    </div>

                    <div className="tools-proto-modal__sidebar-footer">
                      <button
                        type="button"
                        className="tools-proto-primary-button"
                        onClick={() => handleCreateSite()}
                      >
                        {t("tools.fileAssistant.siteManager.footer.newSite")}
                      </button>
                      <button
                        type="button"
                        className="tools-proto-secondary-button tools-proto-secondary-button--danger"
                        onClick={handleDeleteSelectedSite}
                        disabled={!activeSite}
                      >
                        {t("common.actions.delete")}
                      </button>
                    </div>
                  </>
                ) : null}
              </aside>

              <div className="tools-proto-modal__main">
                {siteManagerSection === "sites" ? (
                  <>
                    <div className="tools-proto-modal__editor-header">
                      <div className="tools-proto-modal__editor-copy">
                        <h4>
                          {activeSite?.name ||
                            activeSite?.host ||
                            t("tools.fileAssistant.settings.simpleSiteTitle")}
                        </h4>
                      </div>
                      <div className="tools-proto-modal__mode-switch">
                        <button
                          type="button"
                          className={
                            siteEditorMode === "simple" ? "is-active" : ""
                          }
                          onClick={() => {
                            setConfigTab("general");
                            setSiteEditorMode("simple");
                          }}
                        >
                          {t("tools.fileAssistant.settings.simpleMode")}
                        </button>
                        <button
                          type="button"
                          className={
                            siteEditorMode === "advanced" ? "is-active" : ""
                          }
                          onClick={() => setSiteEditorMode("advanced")}
                        >
                          {t("tools.fileAssistant.settings.advancedMode")}
                        </button>
                      </div>
                    </div>

                    {siteEditorMode === "advanced" ? (
                      <div className="tools-proto-modal__tabs">
                        <>
                          {CONFIG_TABS.map((tab) => (
                            <button
                              key={tab.key}
                              type="button"
                              className={
                                configTab === tab.key ? "is-active" : ""
                              }
                              onClick={() => setConfigTab(tab.key)}
                            >
                              {t(tab.labelKey)}
                            </button>
                          ))}
                        </>
                      </div>
                    ) : null}

                    <div className="tools-proto-modal__panel">
                      {renderSettingsContent()}
                    </div>

                    {activeSite ? (
                      <div className="tools-proto-modal__footer">
                        <div className="tools-proto-modal__footer-actions">
                          {connectionState?.connected ? (
                            <button
                              type="button"
                              className="tools-proto-primary-button tools-proto-primary-button--danger"
                              onClick={() => void handleDisconnect()}
                            >
                              {t("tools.fileAssistant.actions.disconnect")}
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="tools-proto-primary-button"
                              onClick={() => void handleConnect()}
                              disabled={
                                !canConnectFileAssistantSite(activeSite)
                              }
                            >
                              {isConnecting
                                ? t("common.status.inProgress")
                                : t(
                                    "tools.fileAssistant.siteManager.footer.connect",
                                  )}
                            </button>
                          )}
                        </div>
                      </div>
                    ) : null}
                  </>
                ) : (
                  <div className="tools-proto-modal__panel">
                    {renderSettingsContent()}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
