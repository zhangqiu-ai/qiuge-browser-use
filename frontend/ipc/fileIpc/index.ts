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
    base64Content: string,
  ) => {
    return await window.ipcRenderer.invoke(
      fileKeys.saveBinaryFile,
      rootDir,
      preferredName,
      base64Content,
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

  // 检查文件是否存在
  fileExists: async (filePath: string) => {
    return await window.ipcRenderer.invoke(fileKeys.fileExists, filePath);
  },
};
