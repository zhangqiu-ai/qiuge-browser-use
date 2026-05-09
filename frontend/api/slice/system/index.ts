// 导入自建组件
import { myAxios } from "../../../common/utils";
import config from "../../../../config";

export const systemApi = {
  // 获取后端服务状态
  getPlayActionStatus: async (options?: { timeoutMs?: number }) => {
    try {
      const res = await myAxios.get(config.apiPaths.system.getSystemStatus, {
        timeout: options?.timeoutMs,
      });
      if (res.status === 200) {
        return res.data.status;
      } else {
        return false;
      }
    } catch (error) {
      console.error(error);
      throw error;
    }
  },
};
