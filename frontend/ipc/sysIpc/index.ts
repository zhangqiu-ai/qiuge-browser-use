import config from "../../../config";

const { sysKeys } = config.ipcKeys;

export const sysIpc = {
  getFileIcon: (path: string) => {
    return window.ipcRenderer.invoke(sysKeys.getFileIcon, path);
  },
};
