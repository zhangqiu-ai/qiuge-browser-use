import { create } from "zustand";
import { persist } from "zustand/middleware";
import { message } from "antd";
import { RecurringTaskService } from "../../api/slice/recurring-task";
import type {
  RecurringTask,
  RecurringTaskQuery,
  RecurringTaskInstance,
  RecurringTaskInstanceQuery,
  RecurringTaskStatistics,
  CreateRecurringTaskRequest,
  UpdateRecurringTaskRequest,
  ViewMode,
} from "../../api/slice/recurring-task/types";

interface RecurringTasksState {
  // 数据状态
  recurringTasks: RecurringTask[];
  count: number;
  isLoading: boolean;
  error: string | null;
  queryParams: RecurringTaskQuery;

  // 视图模式：全部任务 / 我的任务
  viewMode: ViewMode;

  // 单个任务详情
  currentTask: RecurringTask | null;
  currentTaskLoading: boolean;

  // 执行记录
  instances: RecurringTaskInstance[];
  instancesCount: number;
  instancesLoading: boolean;

  // 即将执行的任务
  upcomingTasks: RecurringTask[];
  upcomingLoading: boolean;

  // 统计信息
  statistics: RecurringTaskStatistics | null;
  statisticsLoading: boolean;

  // 枚举数据
  recurrenceTypes: Record<string, string>;
  statuses: Record<string, string>;

  // CRUD 操作
  fetchRecurringTasks: (params?: RecurringTaskQuery) => Promise<void>;
  fetchRecurringTask: (id: string) => Promise<void>;
  createRecurringTask: (
    data: CreateRecurringTaskRequest,
  ) => Promise<RecurringTask>;
  updateRecurringTask: (data: UpdateRecurringTaskRequest) => Promise<void>;
  deleteRecurringTask: (id: string) => Promise<void>;

  // 状态操作
  pauseRecurringTask: (id: string) => Promise<void>;
  resumeRecurringTask: (id: string) => Promise<void>;
  cancelRecurringTask: (id: string) => Promise<void>;
  triggerRecurringTask: (id: string) => Promise<void>;

  // 查询操作
  fetchInstances: (
    id: string,
    params?: RecurringTaskInstanceQuery,
  ) => Promise<void>;
  fetchUpcoming: (hours?: number) => Promise<void>;
  fetchStatistics: () => Promise<void>;

  // 枚举获取
  fetchRecurrenceTypes: () => Promise<void>;
  fetchStatuses: () => Promise<void>;

  // 实例操作
  acceptInstance: (instanceId: string) => Promise<void>;
  completeInstance: (instanceId: string, resultNotes?: string) => Promise<void>;
  skipInstance: (instanceId: string, skipReason: string) => Promise<void>;

  // 视图模式
  setViewMode: (mode: ViewMode) => void;

  // 清理
  clearCurrentTask: () => void;
  clearInstances: () => void;
}

export const useRecurringTasksStore = create<RecurringTasksState>()(
  persist(
    (set, get) => ({
      // 初始状态
      recurringTasks: [],
      count: 0,
      isLoading: false,
      error: null,
      queryParams: { page: 1, size: 20 },

      // 视图模式默认为 "all" (全部任务)
      viewMode: "all" as ViewMode,

      currentTask: null,
      currentTaskLoading: false,

      instances: [],
      instancesCount: 0,
      instancesLoading: false,

      upcomingTasks: [],
      upcomingLoading: false,

      statistics: null,
      statisticsLoading: false,

      recurrenceTypes: {},
      statuses: {},

      // ====== CRUD 操作 ======

      fetchRecurringTasks: async (params) => {
        const viewMode = get().viewMode;
        const baseParams = params || get().queryParams;

        // 根据视图模式决定查询参数
        const queryParams: RecurringTaskQuery =
          viewMode === "mine"
            ? {
                ...baseParams,
                created_by_id: "me", // 后端会自动替换为当前用户ID
              }
            : {
                ...baseParams,
                created_by_id: undefined, // 清除 created_by_id，显示所有有权限的任务
              };

        set({ isLoading: true, error: null, queryParams: baseParams });
        try {
          const { data, count } =
            await RecurringTaskService.getRecurringTasks(queryParams);
          set({ recurringTasks: data, count, isLoading: false });
        } catch (error: any) {
          const errorMessage =
            error?.response?.data?.error || "获取循环任务列表失败";
          message.error(errorMessage);
          set({ error: errorMessage, isLoading: false });
        }
      },

      fetchRecurringTask: async (id) => {
        set({ currentTaskLoading: true });
        try {
          const data = await RecurringTaskService.getRecurringTask(id);
          set({ currentTask: data, currentTaskLoading: false });
        } catch (error: any) {
          const errorMessage =
            error?.response?.data?.error || "获取循环任务详情失败";
          message.error(errorMessage);
          set({ currentTaskLoading: false });
        }
      },

      createRecurringTask: async (data) => {
        try {
          const result = await RecurringTaskService.createRecurringTask(data);
          message.success("循环任务创建成功");
          // 刷新列表
          await get().fetchRecurringTasks();
          return result;
        } catch (error: any) {
          const errorMessage =
            error?.response?.data?.error || "创建循环任务失败";
          message.error(errorMessage);
          throw error;
        }
      },

      updateRecurringTask: async (data) => {
        try {
          await RecurringTaskService.updateRecurringTask(data);
          message.success("循环任务更新成功");
          // 刷新列表和当前任务
          await get().fetchRecurringTasks();
          if (get().currentTask?.id === data.id) {
            await get().fetchRecurringTask(data.id);
          }
        } catch (error: any) {
          const errorMessage =
            error?.response?.data?.error || "更新循环任务失败";
          message.error(errorMessage);
          throw error;
        }
      },

      deleteRecurringTask: async (id) => {
        try {
          await RecurringTaskService.deleteRecurringTask(id);
          message.success("循环任务删除成功");
          // 刷新列表
          await get().fetchRecurringTasks();
          // 如果删除的是当前任务，清空
          if (get().currentTask?.id === id) {
            set({ currentTask: null });
          }
        } catch (error: any) {
          const errorMessage =
            error?.response?.data?.error || "删除循环任务失败";
          message.error(errorMessage);
          throw error;
        }
      },

      // ====== 状态操作 ======

      pauseRecurringTask: async (id) => {
        try {
          await RecurringTaskService.pauseRecurringTask(id);
          message.success("循环任务已暂停");
          await get().fetchRecurringTasks();
          if (get().currentTask?.id === id) {
            await get().fetchRecurringTask(id);
          }
        } catch (error: any) {
          const errorMessage =
            error?.response?.data?.error || "暂停循环任务失败";
          message.error(errorMessage);
          throw error;
        }
      },

      resumeRecurringTask: async (id) => {
        try {
          await RecurringTaskService.resumeRecurringTask(id);
          message.success("循环任务已恢复");
          await get().fetchRecurringTasks();
          if (get().currentTask?.id === id) {
            await get().fetchRecurringTask(id);
          }
        } catch (error: any) {
          const errorMessage =
            error?.response?.data?.error || "恢复循环任务失败";
          message.error(errorMessage);
          throw error;
        }
      },

      cancelRecurringTask: async (id) => {
        try {
          await RecurringTaskService.cancelRecurringTask(id);
          message.success("循环任务已取消");
          await get().fetchRecurringTasks();
          if (get().currentTask?.id === id) {
            await get().fetchRecurringTask(id);
          }
        } catch (error: any) {
          const errorMessage =
            error?.response?.data?.error || "取消循环任务失败";
          message.error(errorMessage);
          throw error;
        }
      },

      triggerRecurringTask: async (id) => {
        try {
          await RecurringTaskService.triggerRecurringTask(id);
          message.success("已手动触发执行");
          await get().fetchRecurringTasks();
          if (get().currentTask?.id === id) {
            await get().fetchRecurringTask(id);
            await get().fetchInstances(id);
          }
        } catch (error: any) {
          const errorMessage = error?.response?.data?.error || "手动触发失败";
          message.error(errorMessage);
          throw error;
        }
      },

      // ====== 查询操作 ======

      fetchInstances: async (id, params) => {
        set({ instancesLoading: true });
        try {
          const { data, count } = await RecurringTaskService.getInstances(
            id,
            params,
          );
          set({
            instances: data,
            instancesCount: count,
            instancesLoading: false,
          });
        } catch (error: any) {
          const errorMessage =
            error?.response?.data?.error || "获取执行记录失败";
          message.error(errorMessage);
          set({ instancesLoading: false });
        }
      },

      fetchUpcoming: async (hours = 24) => {
        set({ upcomingLoading: true });
        try {
          const { data } = await RecurringTaskService.getUpcoming(hours);
          set({ upcomingTasks: data, upcomingLoading: false });
        } catch (error: any) {
          const errorMessage =
            error?.response?.data?.error || "获取即将执行的任务失败";
          message.error(errorMessage);
          set({ upcomingLoading: false });
        }
      },

      fetchStatistics: async () => {
        set({ statisticsLoading: true });
        try {
          const data = await RecurringTaskService.getStatistics();
          set({ statistics: data, statisticsLoading: false });
        } catch (error: any) {
          const errorMessage =
            error?.response?.data?.error || "获取统计信息失败";
          message.error(errorMessage);
          set({ statisticsLoading: false });
        }
      },

      // ====== 枚举获取 ======

      fetchRecurrenceTypes: async () => {
        try {
          const data = await RecurringTaskService.getRecurrenceTypes();
          set({ recurrenceTypes: data });
        } catch (error: any) {
          console.error("获取循环类型失败:", error);
        }
      },

      fetchStatuses: async () => {
        try {
          const data = await RecurringTaskService.getStatuses();
          set({ statuses: data });
        } catch (error: any) {
          console.error("获取状态列表失败:", error);
        }
      },

      // ====== 实例操作 ======

      acceptInstance: async (instanceId) => {
        try {
          await RecurringTaskService.acceptInstance(instanceId);
          message.success("任务已接受");
          // 刷新实例列表
          const currentTask = get().currentTask;
          if (currentTask) {
            await get().fetchInstances(currentTask.id);
          }
        } catch (error: any) {
          const errorMessage = error?.response?.data?.error || "接受任务失败";
          message.error(errorMessage);
          throw error;
        }
      },

      completeInstance: async (instanceId, resultNotes) => {
        try {
          await RecurringTaskService.completeInstance(instanceId, resultNotes);
          message.success("任务已完成");
          // 刷新实例列表
          const currentTask = get().currentTask;
          if (currentTask) {
            await get().fetchInstances(currentTask.id);
          }
        } catch (error: any) {
          const errorMessage = error?.response?.data?.error || "完成任务失败";
          message.error(errorMessage);
          throw error;
        }
      },

      skipInstance: async (instanceId, skipReason) => {
        try {
          await RecurringTaskService.skipInstance(instanceId, skipReason);
          message.success("任务已跳过");
          // 刷新实例列表
          const currentTask = get().currentTask;
          if (currentTask) {
            await get().fetchInstances(currentTask.id);
          }
        } catch (error: any) {
          const errorMessage = error?.response?.data?.error || "跳过任务失败";
          message.error(errorMessage);
          throw error;
        }
      },

      // ====== 视图模式 ======

      setViewMode: (mode: ViewMode) => {
        set({ viewMode: mode });
        // 切换模式后自动刷新列表（不刷新统计，统计始终显示全部任务）
        get().fetchRecurringTasks({ ...get().queryParams, page: 1 });
      },

      // ====== 清理 ======

      clearCurrentTask: () => {
        set({ currentTask: null });
      },

      clearInstances: () => {
        set({ instances: [], instancesCount: 0 });
      },
    }),
    {
      name: "recurring-tasks-storage",
      partialize: (state) => ({
        viewMode: state.viewMode,
      }),
    },
  ),
);
