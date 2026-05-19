import config from "../../../config";

const { fileKeys } = config.ipcKeys;

// 文件处理
export const fileHandler = {
  // 获取文件路径
  getFilePath: async () => {
    return await window.ipcRenderer.invoke(fileKeys.getFilePath);
  },

  // 保存到本地json文件
  saveToLocalFileJson: async (data: any, filename: string) => {
    return await window.ipcRenderer.invoke(
      fileKeys.saveToLocalFileJson,
      data,
      filename,
    );
  },

  saveBinaryFile: async (
    rootDir: string,
    preferredName: string,
    binaryContent: string | ArrayBuffer | ArrayBufferView | number[],
  ) => {
    return await window.ipcRenderer.invoke(
      fileKeys.saveBinaryFile,
      rootDir,
      preferredName,
      binaryContent,
    );
  },

  getDefaultChatReceiveRootPath: async () => {
    return await window.ipcRenderer.invoke(
      fileKeys.getDefaultChatReceiveRootPath,
    );
  },

  // 读取本地json文件数据
  readLocalFileJson: async (filePath: string | false) => {
    if (!filePath) {
      return false;
    }
    return await window.ipcRenderer.invoke(
      fileKeys.readLocalFileJson,
      filePath,
    );
  },

  // 打开文件
  openFile: async (filePath: string) => {
    return await window.ipcRenderer.invoke(fileKeys.openFile, filePath);
  },

  previewLocalFile: async (filePath: string, displayName?: string) => {
    return await window.ipcRenderer.invoke(
      fileKeys.previewLocalFile,
      filePath,
      displayName,
    );
  },

  closeFilePreview: async () => {
    return await window.ipcRenderer.invoke(fileKeys.closeFilePreview);
  },

  resolvePreviewDescriptor: async (filePath: string, displayName?: string) => {
    return await window.ipcRenderer.invoke(
      fileKeys.resolvePreviewDescriptor,
      filePath,
      displayName,
    );
  },

  loadPreviewPayload: async (filePath: string) => {
    return await window.ipcRenderer.invoke(
      fileKeys.loadPreviewPayload,
      filePath,
    );
  },

  loadEditableContent: async (filePath: string) => {
    return await window.ipcRenderer.invoke(
      fileKeys.loadEditableContent,
      filePath,
    );
  },

  saveWorkbenchFile: async (filePath: string, text: string) => {
    return await window.ipcRenderer.invoke(
      fileKeys.saveWorkbenchFile,
      filePath,
      text,
    );
  },

  saveWorkbenchFileAs: async (
    sourcePath: string,
    text: string,
    suggestedName?: string,
  ) => {
    return await window.ipcRenderer.invoke(
      fileKeys.saveWorkbenchFileAs,
      sourcePath,
      text,
      suggestedName,
    );
  },

  saveWorkbenchDataUrl: async (
    sourcePath: string,
    dataUrl: string,
    saveAs?: boolean,
  ) => {
    return await window.ipcRenderer.invoke(
      fileKeys.saveWorkbenchDataUrl,
      sourcePath,
      dataUrl,
      saveAs,
    );
  },

  exportMediaEdit: async (
    input: import("../../types").FileWorkbenchMediaExportInput,
  ) => {
    return await window.ipcRenderer.invoke(fileKeys.exportMediaEdit, input);
  },

  prepareRemotePreview: async (
    site: import("../../types").FileAssistantSite,
    remotePath: string,
    fileName: string,
    metadata?: { size?: number; modifiedAt?: string },
  ) => {
    return await window.ipcRenderer.invoke(
      fileKeys.prepareRemotePreview,
      site,
      remotePath,
      fileName,
      metadata,
    );
  },

  cleanupPreviewTemp: async (tempPath: string) => {
    return await window.ipcRenderer.invoke(
      fileKeys.cleanupPreviewTemp,
      tempPath,
    );
  },

  previewRemoteDirectory: async (
    site: import("../../types").FileAssistantSite,
    remotePath: string,
  ) => {
    return await window.ipcRenderer.invoke(
      fileKeys.previewRemoteDirectory,
      site,
      remotePath,
    );
  },

  // 检查文件是否存在
  fileExists: async (filePath: string) => {
    return await window.ipcRenderer.invoke(fileKeys.fileExists, filePath);
  },
};
