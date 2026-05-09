import { dialog } from "electron";
import log from "../../common/logger";

export const dialogHandler = {
  // 获取文件夹路径
  getDirPath: async () => {
    try {
      log.info("getDirPath");
      const result = await dialog.showOpenDialog({
        properties: ["openDirectory"],
      });
      return result.filePaths;
    } catch (error) {
      log.error("Failed to open directory dialog:", error as Error);
      return null;
    }
  },

  // 获取文件路径
  getFilePath: async () => {
    try {
      log.info("getFilePath");
      const result = await dialog.showOpenDialog({
        properties: ["openFile"],
      });
      return result.filePaths;
    } catch (error) {
      log.error("Failed to open file dialog:", error as Error);
      return null;
    }
  },
};
