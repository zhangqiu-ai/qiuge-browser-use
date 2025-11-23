import { dirHandler } from "./dirIpc";
import { fileHandler } from "./fileIpc";
import { otherIpc } from "./otherIpc";
import { appIpc } from "./appIpc";
import { httpIpc } from "./httpIpc";
import { sysIpc } from "./sysIpc";
import { jobTaskIpc } from "./jobTaskIpc";

// 导出所有ipc
export const rendererIpc = {
  ...dirHandler,
  ...fileHandler,
  ...otherIpc,
  ...appIpc,
  ...httpIpc,
  ...sysIpc,
  ...jobTaskIpc,
};
