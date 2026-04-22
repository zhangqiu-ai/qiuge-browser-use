import {
  mkdir,
  rename,
  readFile,
  writeFile,
  access,
  readdir,
  rm,
  stat,
} from "fs/promises";
import path from "path";
import { BrowserWindow, shell } from "electron";
import { getStorageRootConfigSnapshot } from "../../common/storageConfig";

const sanitizeFileName = (name: string): string => {
  const cleaned = (name || "")
    .replace(/[\\/:*?"<>|]+/g, "_")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[. ]+$/g, "");
  return cleaned || "未命名文件";
};

const resolveUniquePath = async (
  rootDir: string,
  fileName: string,
): Promise<string> => {
  const ext = path.extname(fileName);
  const base = ext ? path.basename(fileName, ext) : fileName;
  let index = 0;
  while (index < 10000) {
    const candidate = index === 0 ? `${base}${ext}` : `${base}(${index})${ext}`;
    const candidatePath = path.join(rootDir, candidate);
    try {
      await access(candidatePath);
      index += 1;
    } catch {
      return candidatePath;
    }
  }
  throw new Error("unable to resolve unique file path");
};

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

  getDefaultChatReceiveRootPath: async () => {
    const snapshot = await getStorageRootConfigSnapshot();
    await mkdir(snapshot.layout.chatReceived, { recursive: true });
    return snapshot.layout.chatReceived;
  },

  saveBinaryFile: async (
    rootDir: string,
    preferredName: string,
    base64Content: string,
  ) => {
    try {
      const fallbackRoot = await filesHandler.getDefaultChatReceiveRootPath();
      const targetRoot = path.resolve(rootDir || fallbackRoot);
      await mkdir(targetRoot, { recursive: true });

      const normalizedName = sanitizeFileName(preferredName);
      const targetPath = await resolveUniquePath(targetRoot, normalizedName);
      const buffer = Buffer.from(base64Content, "base64");
      await writeFile(targetPath, buffer);
      return {
        ok: true,
        path: targetPath,
        fileName: path.basename(targetPath),
      };
    } catch (error) {
      console.error("Failed to save binary file:", error);
      return {
        ok: false,
        error: error instanceof Error ? error.message : "保存文件失败",
      };
    }
  },

  // 打开文件所在目录并选中文件
  openFileDirectory: async (filePath: string) => {
    try {
      // 使用 showItemInFolder 打开文件所在目录并选中文件
      shell.showItemInFolder(filePath);
      return true;
    } catch (error) {
      console.error("Failed to open file directory:", error);
      return false;
    }
  },

  openFile: async (filePath: string) => {
    try {
      const openResult = await shell.openPath(filePath);
      return openResult === "";
    } catch (error) {
      console.error("Failed to open file:", error);
      return false;
    }
  },

  previewLocalFile: async (
    mainWindow: BrowserWindow,
    filePath: string,
    displayName?: string,
  ) => {
    try {
      if (process.platform !== "darwin") {
        return {
          ok: false as const,
          mode: "unsupported" as const,
        };
      }

      if (!mainWindow || mainWindow.isDestroyed()) {
        return {
          ok: false as const,
          mode: "error" as const,
          message: "Main window is not available",
        };
      }

      mainWindow.previewFile(filePath, displayName);
      return {
        ok: true as const,
        mode: "native" as const,
      };
    } catch (error) {
      console.error("Failed to preview local file:", error);
      return {
        ok: false as const,
        mode: "error" as const,
        message: error instanceof Error ? error.message : "Preview failed",
      };
    }
  },

  closeFilePreview: async (mainWindow: BrowserWindow) => {
    try {
      if (!mainWindow || mainWindow.isDestroyed()) {
        return { ok: true };
      }
      mainWindow.closeFilePreview();
      return { ok: true };
    } catch (error) {
      console.error("Failed to close file preview:", error);
      return {
        ok: false,
        message:
          error instanceof Error ? error.message : "Close preview failed",
      };
    }
  },

  cleanupPreviewTemp: async (tempPath: string) => {
    try {
      if (!tempPath) {
        return { ok: true };
      }
      await rm(tempPath, { recursive: true, force: true });
      return { ok: true };
    } catch (error) {
      console.error("Failed to cleanup preview temp:", error);
      return {
        ok: false,
        message:
          error instanceof Error ? error.message : "Cleanup preview failed",
      };
    }
  },

  fileExists: async (filePath: string) => {
    try {
      await access(filePath);
      return true;
    } catch {
      return false;
    }
  },

  getDirList: async (dirPath: string) => {
    try {
      const resolvedPath = path.resolve(dirPath);
      const entries = await readdir(resolvedPath, { withFileTypes: true });
      const rows = await Promise.all(
        entries.map(async (entry) => {
          const targetPath = path.join(resolvedPath, entry.name);
          const info = await stat(targetPath);
          return {
            name: entry.name,
            path: targetPath,
            isDirectory: entry.isDirectory(),
            size: entry.isDirectory() ? 0 : info.size,
            modifiedAt: info.mtime.toISOString(),
          };
        }),
      );

      return rows.sort((left, right) => {
        if (left.isDirectory === right.isDirectory) {
          return left.name.localeCompare(right.name, "zh-CN");
        }
        return left.isDirectory ? -1 : 1;
      });
    } catch (error) {
      console.error("Failed to list directory:", error);
      return [];
    }
  },

  // 打开聊天文件所在目录并选中文件（relativePath: YYYY/MM/DD/file.ext）
  openChatFileDirectory: async (relativePath: string) => {
    try {
      const normalizedRelative = path
        .normalize((relativePath || "").replace(/\\/g, "/"))
        .replace(/^(\.\.(\/|\\|$))+/, "")
        .replace(/^[/\\]+/, "");
      if (!normalizedRelative || path.isAbsolute(normalizedRelative)) {
        return false;
      }

      const snapshot = await getStorageRootConfigSnapshot();
      const storageRoot = path.resolve(snapshot.layout.chatFiles);
      const absolutePath = path.resolve(
        path.join(storageRoot, normalizedRelative),
      );

      if (!absolutePath.startsWith(storageRoot)) {
        return false;
      }

      shell.showItemInFolder(absolutePath);
      return true;
    } catch (error) {
      console.error("Failed to open chat file directory:", error);
      return false;
    }
  },

  // 打开聊天文件（使用系统默认程序）
  openChatFile: async (relativePath: string) => {
    try {
      const normalizedRelative = path
        .normalize((relativePath || "").replace(/\\/g, "/"))
        .replace(/^(\.\.(\/|\\|$))+/, "")
        .replace(/^[/\\]+/, "");
      if (!normalizedRelative || path.isAbsolute(normalizedRelative)) {
        return false;
      }

      const snapshot = await getStorageRootConfigSnapshot();
      const storageRoot = path.resolve(snapshot.layout.chatFiles);
      const absolutePath = path.resolve(
        path.join(storageRoot, normalizedRelative),
      );
      if (!absolutePath.startsWith(storageRoot)) {
        return false;
      }

      const openResult = await shell.openPath(absolutePath);
      return openResult === "";
    } catch (error) {
      console.error("Failed to open chat file:", error);
      return false;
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
