import { myAxios } from "../../../common/utils";
import type {
  MaintenanceSchedulerStatus,
  TriggerMaintenanceTaskResponse,
} from "./types";

const MAINTENANCE_TASKS_PATH = "/api/v1/maintenance/tasks";

export const maintenanceApi = {
  /**
   * 获取维护任务状态（仅管理员）
   */
  getTasksStatus: async () => {
    const response = await myAxios.get<MaintenanceSchedulerStatus>(
      MAINTENANCE_TASKS_PATH,
    );
    return response.data;
  },

  /**
   * 手动触发指定维护任务（仅管理员）
   */
  triggerTask: async (taskName: string) => {
    const response = await myAxios.post<TriggerMaintenanceTaskResponse>(
      `${MAINTENANCE_TASKS_PATH}/${encodeURIComponent(taskName)}/trigger`,
    );
    return response.data;
  },
};
