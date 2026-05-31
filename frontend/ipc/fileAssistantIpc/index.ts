import config from "../../../config";
import type {
  CopyLocalEntriesResult,
  FileAssistantPathExistsResult,
  FileAssistantListOptions,
  FileAssistantQuotaContext,
  FileAssistantSmbShareListResult,
  FileAssistantTransferQuotaSnapshot,
  FileAssistantSessionSnapshot,
  FileAssistantSessionRestoreResult,
  FileSyncRunResult,
  FileSyncRunTrigger,
  FileSyncScanResult,
  FileSyncTask,
  LocalDriveItem,
  FileAssistantSite,
  TransferConflictInspectionResult,
  TransferConflictResolution,
  TrustedHostRecord,
} from "../../types";

const { fileAssistantKeys } = config.ipcKeys;

export const fileAssistantIpc = {
  testConnection: async (site: FileAssistantSite) =>
    await window.ipcRenderer.invoke(fileAssistantKeys.testConnection, site),

  connect: async (site: FileAssistantSite) =>
    await window.ipcRenderer.invoke(fileAssistantKeys.connect, site),

  disconnect: async (siteId: string) =>
    await window.ipcRenderer.invoke(fileAssistantKeys.disconnect, siteId),

  listLocal: async (localPath?: string, options?: FileAssistantListOptions) =>
    await window.ipcRenderer.invoke(
      fileAssistantKeys.listLocal,
      localPath,
      options,
    ),

  listLocalDrives: async () =>
    (await window.ipcRenderer.invoke(
      fileAssistantKeys.listLocalDrives,
    )) as LocalDriveItem[],

  listSmbShares: async (site: FileAssistantSite) =>
    (await window.ipcRenderer.invoke(
      fileAssistantKeys.listSmbShares,
      site,
    )) as FileAssistantSmbShareListResult,

  getNativeFileIcons: async (filePaths: string[]) =>
    (await window.ipcRenderer.invoke(
      fileAssistantKeys.getNativeFileIcons,
      filePaths,
    )) as Record<string, string>,

  getNativeFileExtensionIcons: async (extensions: string[]) =>
    (await window.ipcRenderer.invoke(
      fileAssistantKeys.getNativeFileExtensionIcons,
      extensions,
    )) as Record<string, string>,

  copyLocalEntriesToDirectory: async (
    sourcePaths: string[],
    targetDirectory: string,
  ) =>
    (await window.ipcRenderer.invoke(
      fileAssistantKeys.copyLocalEntriesToDirectory,
      sourcePaths,
      targetDirectory,
    )) as CopyLocalEntriesResult,

  listRemote: async (
    siteId: string,
    remotePath?: string,
    options?: FileAssistantListOptions,
  ) =>
    await window.ipcRenderer.invoke(
      fileAssistantKeys.listRemote,
      siteId,
      remotePath,
      options,
    ),

  selectLocalDirectory: async () =>
    await window.ipcRenderer.invoke(fileAssistantKeys.selectLocalDirectory),

  mkdir: async (
    siteId: string,
    target: "local" | "remote",
    targetPath: string,
  ) =>
    await window.ipcRenderer.invoke(
      fileAssistantKeys.mkdir,
      siteId,
      target,
      targetPath,
    ),

  createEmptyFile: async (
    siteId: string,
    target: "local" | "remote",
    targetPath: string,
  ) =>
    await window.ipcRenderer.invoke(
      fileAssistantKeys.createEmptyFile,
      siteId,
      target,
      targetPath,
    ),

  rename: async (
    siteId: string,
    target: "local" | "remote",
    fromPath: string,
    toPath: string,
  ) =>
    await window.ipcRenderer.invoke(
      fileAssistantKeys.rename,
      siteId,
      target,
      fromPath,
      toPath,
    ),

  copy: async (
    siteId: string,
    target: "local" | "remote",
    sourcePath: string,
  ) =>
    await window.ipcRenderer.invoke(
      fileAssistantKeys.copy,
      siteId,
      target,
      sourcePath,
    ),

  delete: async (
    siteId: string,
    target: "local" | "remote",
    targets: Array<{ path: string; kind: "file" | "directory" }>,
  ) =>
    await window.ipcRenderer.invoke(
      fileAssistantKeys.delete,
      siteId,
      target,
      targets,
    ),

  enqueueUpload: async (
    site: FileAssistantSite,
    sourcePaths: string[],
    targetDirectory: string,
  ) =>
    await window.ipcRenderer.invoke(
      fileAssistantKeys.enqueueUpload,
      site,
      sourcePaths,
      targetDirectory,
    ),

  enqueueDownload: async (
    site: FileAssistantSite,
    sourcePaths: Array<{ path: string; kind: "file" | "directory" }>,
    targetDirectory: string,
  ) =>
    await window.ipcRenderer.invoke(
      fileAssistantKeys.enqueueDownload,
      site,
      sourcePaths,
      targetDirectory,
    ),

  getQueue: async () =>
    await window.ipcRenderer.invoke(fileAssistantKeys.getQueue),

  getTransferQuota: async (
    accountId?: string,
    limits?: FileAssistantQuotaContext["limits"],
  ) =>
    (await window.ipcRenderer.invoke(
      fileAssistantKeys.getTransferQuota,
      accountId,
      limits,
    )) as FileAssistantTransferQuotaSnapshot[],

  cancelQueueItem: async (queueItemId: string) =>
    await window.ipcRenderer.invoke(
      fileAssistantKeys.cancelQueueItem,
      queueItemId,
    ),

  retryQueueItem: async (queueItemId: string, site?: FileAssistantSite) =>
    await window.ipcRenderer.invoke(
      fileAssistantKeys.retryQueueItem,
      queueItemId,
      site,
    ),

  trustHost: async (
    record: Omit<TrustedHostRecord, "id" | "trustedAt" | "algorithm">,
  ) => await window.ipcRenderer.invoke(fileAssistantKeys.trustHost, record),

  getTrustedHosts: async () =>
    await window.ipcRenderer.invoke(fileAssistantKeys.getTrustedHosts),

  getConnectionState: async (siteId: string) =>
    await window.ipcRenderer.invoke(
      fileAssistantKeys.getConnectionState,
      siteId,
    ),

  saveSessionSnapshot: async (snapshot: FileAssistantSessionSnapshot) =>
    await window.ipcRenderer.invoke(
      fileAssistantKeys.saveSessionSnapshot,
      snapshot,
    ),

  getSessionSnapshot: async (siteId?: string) =>
    await window.ipcRenderer.invoke(
      fileAssistantKeys.getSessionSnapshot,
      siteId,
    ),

  restoreLastSession: async (site: FileAssistantSite) =>
    (await window.ipcRenderer.invoke(
      fileAssistantKeys.restoreLastSession,
      site,
    )) as FileAssistantSessionRestoreResult,

  clearSessionRestore: async (siteId: string) =>
    await window.ipcRenderer.invoke(
      fileAssistantKeys.clearSessionRestore,
      siteId,
    ),

  checkPathExists: async (
    siteId: string,
    target: "local" | "remote",
    targetPath: string,
  ) =>
    (await window.ipcRenderer.invoke(
      fileAssistantKeys.checkPathExists,
      siteId,
      target,
      targetPath,
    )) as FileAssistantPathExistsResult,

  inspectUploadConflicts: async (
    site: FileAssistantSite,
    sourcePaths: string[],
    targetDirectory: string,
  ) =>
    (await window.ipcRenderer.invoke(
      fileAssistantKeys.inspectUploadConflicts,
      site,
      sourcePaths,
      targetDirectory,
    )) as TransferConflictInspectionResult,

  inspectDownloadConflicts: async (
    site: FileAssistantSite,
    sourcePaths: Array<{ path: string; kind: "file" | "directory" }>,
    targetDirectory: string,
  ) =>
    (await window.ipcRenderer.invoke(
      fileAssistantKeys.inspectDownloadConflicts,
      site,
      sourcePaths,
      targetDirectory,
    )) as TransferConflictInspectionResult,

  saveRemoteWorkbenchFile: async (
    site: FileAssistantSite,
    workingCopyPath: string,
    remotePath: string,
    expectedRevision?: import("../../types").FileSourceRevision,
    force?: boolean,
  ) =>
    await window.ipcRenderer.invoke(
      fileAssistantKeys.saveRemoteWorkbenchFile,
      site,
      workingCopyPath,
      remotePath,
      expectedRevision,
      force,
    ),

  enqueueUploadWithResolution: async (
    site: FileAssistantSite,
    sourcePaths: string[],
    targetDirectory: string,
    resolution?: TransferConflictResolution,
    quotaContext?: FileAssistantQuotaContext,
  ) =>
    await window.ipcRenderer.invoke(
      fileAssistantKeys.enqueueUpload,
      site,
      sourcePaths,
      targetDirectory,
      resolution,
      quotaContext,
    ),

  enqueueDownloadWithResolution: async (
    site: FileAssistantSite,
    sourcePaths: Array<{ path: string; kind: "file" | "directory" }>,
    targetDirectory: string,
    resolution?: TransferConflictResolution,
    quotaContext?: FileAssistantQuotaContext,
  ) =>
    await window.ipcRenderer.invoke(
      fileAssistantKeys.enqueueDownload,
      site,
      sourcePaths,
      targetDirectory,
      resolution,
      quotaContext,
    ),

  listSyncTasks: async () =>
    (await window.ipcRenderer.invoke(
      fileAssistantKeys.listSyncTasks,
    )) as FileSyncTask[],

  saveSyncTask: async (
    task: Partial<FileSyncTask> & {
      siteSnapshot: FileAssistantSite;
      localPath: string;
      remotePath: string;
    },
  ) =>
    (await window.ipcRenderer.invoke(
      fileAssistantKeys.saveSyncTask,
      task,
    )) as FileSyncTask,

  deleteSyncTask: async (taskId: string) =>
    await window.ipcRenderer.invoke(fileAssistantKeys.deleteSyncTask, taskId),

  scanSyncTask: async (taskId: string) =>
    (await window.ipcRenderer.invoke(
      fileAssistantKeys.scanSyncTask,
      taskId,
    )) as FileSyncScanResult,

  runSyncTask: async (taskId: string, trigger?: FileSyncRunTrigger) =>
    (await window.ipcRenderer.invoke(
      fileAssistantKeys.runSyncTask,
      taskId,
      trigger,
    )) as FileSyncRunResult,

  getSyncHistory: async (taskId?: string) =>
    (await window.ipcRenderer.invoke(
      fileAssistantKeys.getSyncHistory,
      taskId,
    )) as import("../../types").FileSyncRunHistoryItem[],
};
