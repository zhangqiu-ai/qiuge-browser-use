import config from "../../../config";

const { jobTaskKeys } = config.ipcKeys;

export const jobTaskIpc = {
  // 导出 JobTasks 为 Excel
  exportExcel: async (data: any[], defaultFilename: string) => {
    return await window.ipcRenderer.invoke(
      jobTaskKeys.exportExcel,
      data,
      defaultFilename,
    );
  },
};
