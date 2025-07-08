import { dialog } from "electron";

export const dialogHandler = {
  // 获取文件夹路径
  getDirPath: async () => {
    try {
      console.log("getDirPath");
      const result = await dialog.showOpenDialog({
        properties: ["openDirectory"],
      });
      return result.filePaths;
    } catch (error) {
      console.error("Failed to open directory dialog:", error);
      return null;
    }
  },

  // 获取文件路径
  getFilePath: async () => {
    try {
      console.log("getFilePath");
      const result = await dialog.showOpenDialog({
        properties: ["openFile"],
      });
      return result.filePaths;
    } catch (error) {
      console.error("Failed to open file dialog:", error);
      return null;
    }
  },
};
