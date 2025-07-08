import config from "../../../config";

const { httpKeys } = config.ipcKeys;

export const httpIpc = {
  // 获取 HTTP 请求状态
  getHTTPRequestStatus: async (url: string) => {
    return await window.ipcRenderer.invoke(httpKeys.HTTPRequestStatus, url);
  },
};
