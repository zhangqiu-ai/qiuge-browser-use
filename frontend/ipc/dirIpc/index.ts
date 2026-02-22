import config from "../../../config";

const { dirKeys } = config.ipcKeys;

// 目录处理
export const dirHandler = {
  // 获取目录
  getDirPath: async () => {
    return await window.ipcRenderer.invoke(dirKeys.getDirPath);
  },

  // 打开文件所在目录
  openFileDirectory: async (filePath: string) => {
    try {
      return await window.ipcRenderer.invoke(
        dirKeys.openFileDirectory,
        filePath,
      );
    } catch (error) {
      console.error("Failed to open file directory:", error);
    }
  },

  // 打开聊天文件所在目录并选中文件
  openChatFileDirectory: async (relativePath: string) => {
    try {
      return await window.ipcRenderer.invoke(
        dirKeys.openChatFileDirectory,
        relativePath,
      );
    } catch (error) {
      console.error("Failed to open chat file directory:", error);
    }
  },

  // 打开聊天文件（使用系统默认程序）
  openChatFile: async (relativePath: string) => {
    try {
      return await window.ipcRenderer.invoke(
        dirKeys.openChatFile,
        relativePath,
      );
    } catch (error) {
      console.error("Failed to open chat file:", error);
    }
  },

  // 移动目录，将一个文件夹移动到另一个文件夹
  moveDir: async (sourceDir: string, targetDir: string) => {
    return await window.ipcRenderer.invoke(
      dirKeys.moveDir,
      sourceDir,
      targetDir,
    );
  },

  // 获取目录列表
  getDirList: async (dirPath: string) => {
    return await window.ipcRenderer.invoke(dirKeys.getDirList, dirPath);
  },
};
