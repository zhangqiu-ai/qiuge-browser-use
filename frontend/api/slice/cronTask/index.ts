import type {
  APSchedulerTask,
  APSchedulerTaskCreateRequest,
  APSchedulerTaskUpdateRequest,
  APSchedulerTasksResponse,
  PaginationParamsRequest,
  APSchedulerStrategyConfigsResponse,
} from "./types";
import { myAxios } from "../../../common/utils";
import config from "../../../../config";

export const cronTaskApi = {
  // 创建任务
  createTaskApi: async (data: APSchedulerTaskCreateRequest) => {
    const response = await myAxios.post<APSchedulerTask>(
      config.apiPaths.cronTask.createTask,
      data,
    );
    return response.data;
  },

  // 获取任务列表
  getTasksApi: async (params?: PaginationParamsRequest) => {
    const response = await myAxios.get<APSchedulerTasksResponse>(
      config.apiPaths.cronTask.getTasks,
      {
        params,
      },
    );
    return response.data;
  },

  // 获取任务详情
  getTaskApi: async (taskId: string) => {
    const response = await myAxios.get<APSchedulerTask>(
      config.apiPaths.cronTask.getTask.replace("{task_id}", taskId),
    );
    return response.data;
  },

  // 更新任务
  updateTaskApi: async (taskId: string, data: APSchedulerTaskUpdateRequest) => {
    const response = await myAxios.patch<APSchedulerTask>(
      config.apiPaths.cronTask.updateTask.replace("{task_id}", taskId),
      data,
    );
    return response.data;
  },

  // 删除任务
  deleteTaskApi: async (taskId: string) => {
    const response = await myAxios.delete<void>(
      config.apiPaths.cronTask.deleteTask.replace("{task_id}", taskId),
    );
    return response.data;
  },

  // 启动任务
  startTaskApi: async (taskId: string) => {
    const response = await myAxios.post<APSchedulerTask>(
      config.apiPaths.cronTask.startTask.replace("{task_id}", taskId),
    );
    return response.data;
  },

  // 停止任务
  stopTaskApi: async (taskId: string) => {
    const response = await myAxios.post<APSchedulerTask>(
      config.apiPaths.cronTask.stopTask.replace("{task_id}", taskId),
    );
    return response.data;
  },

  // 获取所有任务策略配置
  getAllStrategyConfigsApi: async () => {
    const response = await myAxios.get<APSchedulerStrategyConfigsResponse>(
      config.apiPaths.cronTask.getAllStrategyConfigs,
    );
    return response.data;
  },
};
