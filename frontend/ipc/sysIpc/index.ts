import config from "../../../config";

const { sysKeys } = config.ipcKeys;

export const sysIpc = {
  getFileIcon: (path: string) => {
    return window.ipcRenderer.invoke(sysKeys.getFileIcon, path);
  },
  openExternalLink: async (url: string) => {
    return await window.ipcRenderer.invoke(sysKeys.openExternalLink, url);
  },
  getLocalIP: async (): Promise<string[]> => {
    return await window.ipcRenderer.invoke(sysKeys.getLocalIP);
  },
};
