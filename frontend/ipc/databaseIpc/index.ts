import config from "../../../config";

const { databaseKeys } = config.ipcKeys;

export interface DatabaseBackupResult {
  success: boolean;
  message: string;
  filePath?: string;
}

export interface DatabaseRestoreResult {
  success: boolean;
  message: string;
  requiresRestart?: boolean;
}

export interface DatabaseSizeInfo {
  size: number;
  sizeFormatted: string;
}

export const databaseIpc = {
  /**
   * 备份数据库
   * 弹出保存对话框让用户选择保存位置
   */
  backupDatabase: async (): Promise<DatabaseBackupResult> => {
    return await window.ipcRenderer.invoke(databaseKeys.backupDatabase);
  },

  /**
   * 恢复数据库
   * 弹出打开对话框让用户选择备份文件
   */
  restoreDatabase: async (): Promise<DatabaseRestoreResult> => {
    return await window.ipcRenderer.invoke(databaseKeys.restoreDatabase);
  },

  /**
   * 获取当前数据库文件路径
   */
  getDatabasePath: async (): Promise<string> => {
    return await window.ipcRenderer.invoke(databaseKeys.getDatabasePath);
  },

  /**
   * 获取数据库文件大小信息
   */
  getDatabaseSize: async (): Promise<DatabaseSizeInfo | null> => {
    return await window.ipcRenderer.invoke(databaseKeys.getDatabaseSize);
  },
};
