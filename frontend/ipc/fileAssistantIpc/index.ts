import config from "../../../config";
import type {
  CopyLocalEntriesResult,
  FileAssistantSessionSnapshot,
  LocalDriveItem,
  FileAssistantSite,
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

  listLocal: async (localPath?: string) =>
    await window.ipcRenderer.invoke(fileAssistantKeys.listLocal, localPath),

  listLocalDrives: async () =>
    (await window.ipcRenderer.invoke(
      fileAssistantKeys.listLocalDrives,
    )) as LocalDriveItem[],

  copyLocalEntriesToDirectory: async (
    sourcePaths: string[],
    targetDirectory: string,
  ) =>
    (await window.ipcRenderer.invoke(
      fileAssistantKeys.copyLocalEntriesToDirectory,
      sourcePaths,
      targetDirectory,
    )) as CopyLocalEntriesResult,

  listRemote: async (siteId: string, remotePath?: string) =>
    await window.ipcRenderer.invoke(
      fileAssistantKeys.listRemote,
      siteId,
      remotePath,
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

  restoreLastSession: async (site: FileAssistantSite) =>
    await window.ipcRenderer.invoke(fileAssistantKeys.restoreLastSession, site),

  clearSessionRestore: async (siteId: string) =>
    await window.ipcRenderer.invoke(
      fileAssistantKeys.clearSessionRestore,
      siteId,
    ),
};
