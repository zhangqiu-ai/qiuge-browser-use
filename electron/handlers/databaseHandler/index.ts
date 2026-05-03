import { app, dialog } from "electron";
import fs from "fs";
import path from "path";
import log from "../../common/logger";

/**
 * 数据库备份/恢复处理器
 * 处理 SQLite 数据库文件的备份和恢复操作
 */

/**
 * 获取数据库文件路径
 * 开发环境：项目目录下的 local_server/prisma/qiuge_helper.db
 * 生产环境：用户数据目录下的 qiuge_helper.db
 */
const getDatabasePath = (): string => {
  if (app.isPackaged) {
    // 生产环境
    const userDataPath = app.getPath("userData");
    return path.join(userDataPath, "qiuge_helper.db");
  } else {
    // 开发环境
    const appRoot = process.env.APP_ROOT || process.cwd();
    return path.join(appRoot, "local_server", "prisma", "qiuge_helper.db");
  }
};

const ensureDatabaseWritable = (dbPath: string): void => {
  const dbDir = path.dirname(dbPath);

  fs.mkdirSync(dbDir, { recursive: true });

  try {
    fs.chmodSync(dbDir, 0o755);
  } catch (error) {
    log.warn(`修复数据库目录权限失败: ${dbDir}`, error as Error);
  }

  if (!fs.existsSync(dbPath)) {
    fs.closeSync(fs.openSync(dbPath, "a"));
  }

  try {
    fs.chmodSync(dbPath, 0o644);
  } catch (error) {
    log.warn(`修复数据库文件权限失败: ${dbPath}`, error as Error);
  }

  fs.accessSync(dbPath, fs.constants.R_OK | fs.constants.W_OK);
};

/**
 * 获取数据库文件大小
 */
const getDatabaseSize = async (): Promise<{
  size: number;
  sizeFormatted: string;
} | null> => {
  try {
    const dbPath = getDatabasePath();
    if (!fs.existsSync(dbPath)) {
      log.warn(`数据库文件不存在: ${dbPath}`);
      return null;
    }

    const stats = fs.statSync(dbPath);
    const size = stats.size;

    // 格式化文件大小
    let sizeFormatted: string;
    if (size < 1024) {
      sizeFormatted = `${size} B`;
    } else if (size < 1024 * 1024) {
      sizeFormatted = `${(size / 1024).toFixed(2)} KB`;
    } else if (size < 1024 * 1024 * 1024) {
      sizeFormatted = `${(size / (1024 * 1024)).toFixed(2)} MB`;
    } else {
      sizeFormatted = `${(size / (1024 * 1024 * 1024)).toFixed(2)} GB`;
    }

    return { size, sizeFormatted };
  } catch (error) {
    log.error("获取数据库大小失败:", error as Error);
    return null;
  }
};

/**
 * 备份数据库
 * 弹出保存对话框让用户选择保存位置，然后复制数据库文件
 */
const backupDatabase = async (): Promise<{
  success: boolean;
  message: string;
  filePath?: string;
}> => {
  try {
    const dbPath = getDatabasePath();

    // 检查数据库文件是否存在
    if (!fs.existsSync(dbPath)) {
      return {
        success: false,
        message: `数据库文件不存在: ${dbPath}`,
      };
    }

    // 生成默认文件名（带时间戳）
    const date = new Date();
    const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    const timeStr = `${String(date.getHours()).padStart(2, "0")}-${String(date.getMinutes()).padStart(2, "0")}-${String(date.getSeconds()).padStart(2, "0")}`;
    const defaultFilename = `qiuge_helper_backup_${dateStr}_${timeStr}.db`;

    // 弹出保存对话框
    const result = await dialog.showSaveDialog({
      title: "备份数据库",
      defaultPath: defaultFilename,
      filters: [
        { name: "SQLite 数据库", extensions: ["db"] },
        { name: "所有文件", extensions: ["*"] },
      ],
    });

    if (result.canceled || !result.filePath) {
      return {
        success: false,
        message: "用户取消了备份操作",
      };
    }

    // 复制数据库文件
    fs.copyFileSync(dbPath, result.filePath);

    log.info(`✅ 数据库备份成功: ${result.filePath}`);
    return {
      success: true,
      message: "数据库备份成功",
      filePath: result.filePath,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "未知错误";
    log.error("数据库备份失败:", error as Error);
    return {
      success: false,
      message: `备份失败: ${errorMessage}`,
    };
  }
};

/**
 * 恢复数据库
 * 弹出打开对话框让用户选择备份文件，然后替换当前数据库
 * 注意：恢复前会创建当前数据库的备份
 */
const restoreDatabase = async (): Promise<{
  success: boolean;
  message: string;
  requiresRestart?: boolean;
}> => {
  try {
    const dbPath = getDatabasePath();

    // 弹出打开对话框
    const result = await dialog.showOpenDialog({
      title: "选择要恢复的备份文件",
      filters: [
        { name: "SQLite 数据库", extensions: ["db"] },
        { name: "所有文件", extensions: ["*"] },
      ],
      properties: ["openFile"],
    });

    if (result.canceled || result.filePaths.length === 0) {
      return {
        success: false,
        message: "用户取消了恢复操作",
      };
    }

    const backupFile = result.filePaths[0];

    // 验证备份文件
    if (!fs.existsSync(backupFile)) {
      return {
        success: false,
        message: "选择的备份文件不存在",
      };
    }

    // 简单验证是否为 SQLite 文件（检查文件头）
    const fileBuffer = Buffer.alloc(16);
    const fd = fs.openSync(backupFile, "r");
    fs.readSync(fd, fileBuffer, 0, 16, 0);
    fs.closeSync(fd);

    const sqliteHeader = "SQLite format 3";
    if (
      !fileBuffer.toString("utf8", 0, 15).startsWith(sqliteHeader.slice(0, 15))
    ) {
      return {
        success: false,
        message: "选择的文件不是有效的 SQLite 数据库文件",
      };
    }

    // 如果当前数据库存在，先创建备份
    if (fs.existsSync(dbPath)) {
      const date = new Date();
      const dateStr = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, "0")}${String(date.getDate()).padStart(2, "0")}`;
      const timeStr = `${String(date.getHours()).padStart(2, "0")}${String(date.getMinutes()).padStart(2, "0")}${String(date.getSeconds()).padStart(2, "0")}`;
      const autoBackupPath = `${dbPath}.backup_before_restore_${dateStr}_${timeStr}`;

      try {
        fs.copyFileSync(dbPath, autoBackupPath);
        log.info(`✅ 恢复前自动备份已创建: ${autoBackupPath}`);
      } catch (backupError) {
        log.warn("创建恢复前备份失败，继续恢复操作:", backupError);
      }
    }

    // 复制备份文件覆盖当前数据库
    fs.copyFileSync(backupFile, dbPath);
    ensureDatabaseWritable(dbPath);

    log.info(`✅ 数据库恢复成功: ${backupFile} -> ${dbPath}`);
    return {
      success: true,
      message: "数据库恢复成功，需要重启应用以使更改生效",
      requiresRestart: true,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "未知错误";
    log.error("数据库恢复失败:", error as Error);
    return {
      success: false,
      message: `恢复失败: ${errorMessage}`,
    };
  }
};

export const databaseHandler = {
  getDatabasePath,
  getDatabaseSize,
  backupDatabase,
  restoreDatabase,
};
