import { dirHandler } from "./dirIpc";
import { fileHandler } from "./fileIpc";
import { otherIpc } from "./otherIpc";
import { appIpc } from "./appIpc";
import { httpIpc } from "./httpIpc";
import { sysIpc } from "./sysIpc";
import { jobTaskIpc } from "./jobTaskIpc";
import { notificationIpc } from "./notificationIpc";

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
};

// 单独导出通知 IPC 以便直接使用
export { notificationIpc };
