import { rename, readFile, writeFile } from "fs/promises";
import { shell } from "electron";

export const filesHandler = {
  // 保存到本地json文件
  saveToLocalFileJson: async (data: any, filename: string) => {
    try {
      const jsonData = JSON.stringify(data, null, 2);
      await writeFile(filename, jsonData, "utf8");
      return true;
    } catch (error) {
      console.error("Failed to save file:", error);
      return false;
    }
  },

  // 读取本地json文件数据
  readLocalFileJson: async (filePath: string) => {
    try {
      console.log("json path", filePath);

      const json = await readFile(filePath, "utf-8");
      return JSON.parse(json);
    } catch (error) {
      console.error("Failed to read file:", error);
      return null;
    }
  },

  // 打开文件所在目录并选中文件
  openFileDirectory: async (filePath: string) => {
    try {
      // 使用 showItemInFolder 打开文件所在目录并选中文件
      shell.showItemInFolder(filePath);
    } catch (error) {
      console.error("Failed to open file directory:", error);
    }
  },

  // 移动目录，将一个文件夹移动到另一个文件夹
  moveDir: async (sourceDir: string, targetDir: string) => {
    try {
      console.log("sourceDir", sourceDir);
      console.log("targetDir", targetDir);

      await rename(sourceDir, targetDir);

      return true;
    } catch (error) {
      console.error("Failed to move video directory:", error);
      return false;
    }
  },
};
