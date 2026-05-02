import { dirHandler } from "./dirIpc";
import { fileHandler } from "./fileIpc";
import { otherIpc } from "./otherIpc";
import { appIpc } from "./appIpc";
import { httpIpc } from "./httpIpc";
import { sysIpc } from "./sysIpc";
import { jobTaskIpc } from "./jobTaskIpc";
import { notificationIpc } from "./notificationIpc";
import { databaseIpc } from "./databaseIpc";
import { fileAssistantIpc } from "./fileAssistantIpc";
import { aiIpc } from "./aiIpc";
import { translationIpc } from "./translationIpc";

// 导出所有ipc
export const rendererIpc = {
  ...dirHandler,
  ...fileHandler,
  ...otherIpc,
  ...appIpc,
  ...httpIpc,
  ...sysIpc,
  ...jobTaskIpc,
  ...notificationIpc,
  ...databaseIpc,
  ...fileAssistantIpc,
  ...aiIpc,
  ...translationIpc,
};

// 单独导出通知 IPC 以便直接使用
export { notificationIpc };

// 导出数据库 IPC 类型
export type {
  DatabaseBackupResult,
  DatabaseRestoreResult,
  DatabaseSizeInfo,
} from "./databaseIpc";
