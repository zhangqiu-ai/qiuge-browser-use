import config from "../../../../config";
import { useGlobalStore } from "../../../stores";

const { appKeys } = config.ipcKeys;

// 自动更新
export const autoUpdateApp = async () => {
  try {
    await window.ipcRenderer.invoke(appKeys.checkForUpdates, {
      manual: false,
    });

    // 监听更新事件
    window.ipcRenderer.on(appKeys.checkingForUpdate, () => {
      console.log("正在检查更新...");
    });

    window.ipcRenderer.on(appKeys.updateStateChanged, (_, state) => {
      if (state?.latestVersion) {
        useGlobalStore.getState().setAppLatestYml(state.latestVersion);
      }
      if (state) {
        useGlobalStore.getState().setUpdateState(state);
      }
    });

    window.ipcRenderer.on(appKeys.updateAvailable, (_, info) => {
      console.log("发现新版本:", info);
      useGlobalStore.getState().setAppLatestYml(info.version);
    });

    window.ipcRenderer.on(appKeys.updateNotAvailable, () => {
      console.log("当前已是最新版本");
    });

    window.ipcRenderer.on(appKeys.downloadProgress, (_, progressObj) => {
      console.log("下载进度:", progressObj.percent);
      useGlobalStore.getState().setDownloadProgress(progressObj.percent);
    });

    window.ipcRenderer.on(appKeys.updateDownloaded, () => {
      console.log("新版本下载完成");
    });

    window.ipcRenderer.on(appKeys.updateError, (_, error) => {
      console.error("更新出错:", error);
    });
  } catch (error) {
    console.error("自动更新初始化失败:", error);
  }
};
