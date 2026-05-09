import { myAxios } from "../../../common/utils";
import config from "../../../../config";
import type {
  RecurringTask,
  RecurringTaskQuery,
  RecurringTaskListResponse,
  RecurringTaskInstance,
  RecurringTaskInstanceQuery,
  RecurringTaskInstanceListResponse,
  RecurringTaskStatistics,
  CreateRecurringTaskRequest,
  UpdateRecurringTaskRequest,
} from "./types";

const { RecurringTask: apiPaths } = config.apiPaths;

export const RecurringTaskService = {
  // ====== CRUD ======

  /**
   * 获取循环任务列表
   */
  getRecurringTasks: async (params: RecurringTaskQuery = {}) => {
    const { page = 1, size = 100, ...rest } = params;
    const skip = (page - 1) * size;
    const response = await myAxios.get<RecurringTaskListResponse>(
      apiPaths.getAll,
      {
        params: { ...rest, skip, limit: size },
      },
    );
    return response.data;
  },

  /**
   * 获取单个循环任务
   */
  getRecurringTask: async (id: string) => {
    const url = apiPaths.getOne.replace("{id}", id);
    const response = await myAxios.get<RecurringTask>(url);
    return response.data;
  },

  /**
   * 创建循环任务
   */
  createRecurringTask: async (data: CreateRecurringTaskRequest) => {
    const response = await myAxios.post<RecurringTask>(apiPaths.create, data);
    return response.data;
  },

  /**
   * 更新循环任务
   */
  updateRecurringTask: async (data: UpdateRecurringTaskRequest) => {
    const url = apiPaths.update.replace("{id}", data.id);
    const response = await myAxios.put<RecurringTask>(url, data);
    return response.data;
  },

  /**
   * 删除循环任务
   */
  deleteRecurringTask: async (id: string) => {
    const url = apiPaths.delete.replace("{id}", id);
    const response = await myAxios.delete(url);
    return response.data;
  },

  // ====== 状态操作 ======

  /**
   * 暂停循环任务
   */
  pauseRecurringTask: async (id: string) => {
    const url = apiPaths.pause.replace("{id}", id);
    const response = await myAxios.post<RecurringTask>(url);
    return response.data;
  },

  /**
   * 恢复循环任务
   */
  resumeRecurringTask: async (id: string) => {
    const url = apiPaths.resume.replace("{id}", id);
    const response = await myAxios.post<RecurringTask>(url);
    return response.data;
  },

  /**
   * 取消循环任务
   */
  cancelRecurringTask: async (id: string) => {
    const url = apiPaths.cancel.replace("{id}", id);
    const response = await myAxios.post<RecurringTask>(url);
    return response.data;
  },

  /**
   * 手动触发循环任务
   */
  triggerRecurringTask: async (id: string) => {
    const url = apiPaths.trigger.replace("{id}", id);
    const response = await myAxios.post<RecurringTaskInstance>(url);
    return response.data;
  },

  // ====== 查询 ======

  /**
   * 获取执行记录列表
   */
  getInstances: async (id: string, params: RecurringTaskInstanceQuery = {}) => {
    const { page = 1, size = 100, ...rest } = params;
    const skip = (page - 1) * size;
    const url = apiPaths.getInstances.replace("{id}", id);
    const response = await myAxios.get<RecurringTaskInstanceListResponse>(url, {
      params: { ...rest, skip, limit: size },
    });
    return response.data;
  },

  /**
   * 获取即将执行的任务
   */
  getUpcoming: async (hours: number = 24) => {
    const response = await myAxios.get<RecurringTaskListResponse>(
      apiPaths.getUpcoming,
      {
        params: { hours },
      },
    );
    return response.data;
  },

  /**
   * 获取统计信息
   */
  getStatistics: async () => {
    const response = await myAxios.get<RecurringTaskStatistics>(
      apiPaths.getStatistics,
    );
    return response.data;
  },

  // ====== 枚举 ======

  /**
   * 获取循环类型列表
   */
  getRecurrenceTypes: async () => {
    const response = await myAxios.get<Record<string, string>>(
      apiPaths.getRecurrenceTypes,
    );
    return response.data;
  },

  /**
   * 获取状态列表
   */
  getStatuses: async () => {
    const response = await myAxios.get<Record<string, string>>(
      apiPaths.getStatuses,
    );
    return response.data;
  },

  // ====== 实例操作 ======

  /**
   * 接受任务实例
   */
  acceptInstance: async (instanceId: string) => {
    const url = apiPaths.acceptInstance.replace("{instanceId}", instanceId);
    const response = await myAxios.post<RecurringTaskInstance>(url);
    return response.data;
  },

  /**
   * 完成任务实例
   */
  completeInstance: async (instanceId: string, resultNotes?: string) => {
    const url = apiPaths.completeInstance.replace("{instanceId}", instanceId);
    const response = await myAxios.post<RecurringTaskInstance>(url, {
      result_notes: resultNotes,
    });
    return response.data;
  },

  /**
   * 跳过任务实例
   */
  skipInstance: async (instanceId: string, skipReason: string) => {
    const url = apiPaths.skipInstance.replace("{instanceId}", instanceId);
    const response = await myAxios.post<RecurringTaskInstance>(url, {
      skip_reason: skipReason,
    });
    return response.data;
  },
};

export * from "./types";
