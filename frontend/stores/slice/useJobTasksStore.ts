import { create } from "zustand";
import { message } from "antd";
import { JobTaskService } from "../../api";
import {
  CreateJobTaskRequest,
  JobTask,
  JobTaskQuery,
  UpdateJobTaskRequest,
  JobTaskMoveRequest,
} from "../../api/slice/job-task/types";

interface JobTasksState {
  JobTasks: JobTask[];
  count: number;
  isLoading: boolean;
  error: string | null;
  queryParams: JobTaskQuery;
  statuses: Record<string, string>;
  productUpdateStatuses: Record<string, string>;
  drawingUploadStatuses: Record<string, string>;
  priorities: Record<string, string>;
  taskTypes: Record<string, string>;
  unread: JobTask[];

  // 树形结构相关
  jobTasksTree: JobTask[];
  isTreeView: boolean;

  // 状态过滤（支持多选）
  archiveFilter: "all" | string[];

  // 用于父任务选择的所有任务列表
  allJobTasksForSelection: JobTask[];

  fetchJobTasks: (params: JobTaskQuery) => Promise<void>;
  createJobTask: (data: CreateJobTaskRequest) => Promise<JobTask>;
  updateJobTask: (data: UpdateJobTaskRequest) => Promise<void>;
  deleteJobTask: (id: string) => Promise<void>;
  fetchStatuses: () => Promise<void>;
  fetchProductUpdateStatuses: () => Promise<void>;
  fetchDrawingUploadStatuses: () => Promise<void>;
  fetchPriorities: () => Promise<void>;
  fetchTaskTypes: () => Promise<void>;
  fetchUnread: () => Promise<void>;
  markRead: (id: string) => Promise<void>;
  accept: (id: string) => Promise<void>;
  complete: (id: string) => Promise<void>;
  archive: (id: string) => Promise<void>;

  // 树形操作
  fetchJobTasksTree: () => Promise<void>;
  moveJobTask: (id: string, moveRequest: JobTaskMoveRequest) => Promise<void>;
  setTreeView: (isTree: boolean) => void;

  // 获取所有任务（用于父任务选择）
  getAllTasks: () => JobTask[];
  fetchAllJobTasksForSelection: () => Promise<void>;

  // 状态过滤切换
  setArchiveFilter: (filter: "all" | string[]) => void;
  fetchJobTasksWithArchived: (
    params: JobTaskQuery,
    isSilent?: boolean,
  ) => Promise<void>;
  fetchJobTasksTreeWithArchived: (isSilent?: boolean) => Promise<void>;
}

let jobTasksRequestVersion = 0;
let jobTasksTreeRequestVersion = 0;
let allJobTasksRequestVersion = 0;

export const useJobTasksStore = create<JobTasksState>((set, get) => ({
  JobTasks: [],
  count: 0,
  isLoading: false,
  error: null,
  queryParams: { page: 1, size: 10 },
  statuses: {},
  productUpdateStatuses: {},
  drawingUploadStatuses: {},
  priorities: {},
  taskTypes: {},
  unread: [],

  // 树形结构相关
  jobTasksTree: [],
  isTreeView: true,

  // 状态过滤（默认显示全部）
  archiveFilter: "all",

  // 用于父任务选择的所有任务列表
  allJobTasksForSelection: [],

  fetchJobTasks: async (params) => {
    const requestVersion = ++jobTasksRequestVersion;
    set({ isLoading: true, error: null, queryParams: params });
    try {
      const { data, count } = await JobTaskService.getJobTasks(params);
      if (requestVersion !== jobTasksRequestVersion) {
        return;
      }
      set({ JobTasks: data, count, isLoading: false });
    } catch (error: any) {
      if (requestVersion !== jobTasksRequestVersion) {
        return;
      }
      const errorMessage =
        error?.response?.data?.detail || "Failed to fetch personal tasks";
      message.error(errorMessage);
      set({ error: errorMessage, isLoading: false });
    }
  },

  createJobTask: async (data) => {
    try {
      console.log("🏪 Store creating task with data:", data);
      console.log("🖼️ Store images data:", data.images);
      const result = await JobTaskService.createJobTask(data);
      console.log("✅ Store create result:", result);
      // message.success("Personal task created successfully");
      // 根据当前视图模式刷新数据
      if (get().isTreeView) {
        await get().fetchJobTasksTreeWithArchived();
      } else {
        await get().fetchJobTasksWithArchived(get().queryParams);
      }
      // 刷新父任务选择列表
      await get().fetchAllJobTasksForSelection();
      return result;
    } catch (error: any) {
      console.error("❌ Store create error:", error);
      const errorMessage =
        error?.response?.data?.detail || "Failed to create personal task";
      message.error(errorMessage);
      throw new Error(errorMessage);
    }
  },

  updateJobTask: async (data) => {
    try {
      await JobTaskService.updateJobTask(data);
      // message.success("Personal task updated successfully");
      // 根据当前视图模式刷新数据
      if (get().isTreeView) {
        await get().fetchJobTasksTreeWithArchived();
      } else {
        await get().fetchJobTasksWithArchived(get().queryParams);
      }
      // 刷新父任务选择列表
      await get().fetchAllJobTasksForSelection();
    } catch (error: any) {
      const errorMessage =
        error?.response?.data?.detail || "Failed to update personal task";
      message.error(errorMessage);
      throw new Error(errorMessage);
    }
  },

  deleteJobTask: async (id) => {
    try {
      await JobTaskService.deleteJobTask(id);
      // message.success("Personal task deleted successfully");
      // 根据当前视图模式刷新数据
      if (get().isTreeView) {
        await get().fetchJobTasksTreeWithArchived();
      } else {
        await get().fetchJobTasksWithArchived(get().queryParams);
      }
      // 刷新父任务选择列表
      await get().fetchAllJobTasksForSelection();
    } catch (error: any) {
      const errorMessage =
        error?.response?.data?.detail || "Failed to delete personal task";
      message.error(errorMessage);
      throw new Error(errorMessage);
    }
  },

  fetchStatuses: async () => {
    try {
      const statuses = await JobTaskService.getStatuses();
      set({ statuses });
    } catch {
      message.error("Failed to fetch personal task statuses");
    }
  },

  fetchProductUpdateStatuses: async () => {
    try {
      const statuses = await JobTaskService.getProductUpdateStatuses();
      set({ productUpdateStatuses: statuses });
    } catch {
      message.error("Failed to fetch product update statuses");
    }
  },

  fetchDrawingUploadStatuses: async () => {
    try {
      const statuses = await JobTaskService.getDrawingUploadStatuses();
      set({ drawingUploadStatuses: statuses });
    } catch {
      message.error("Failed to fetch drawing upload statuses");
    }
  },

  fetchPriorities: async () => {
    try {
      const priorities = await JobTaskService.getPriorities();
      set({ priorities });
    } catch {
      message.error("Failed to fetch priorities");
    }
  },

  fetchTaskTypes: async () => {
    try {
      const taskTypes = await JobTaskService.getTaskTypes();
      set({ taskTypes });
    } catch {
      message.error("Failed to fetch task types");
    }
  },

  fetchUnread: async () => {
    try {
      const unread = await JobTaskService.getUnread();
      set({ unread });
    } catch {
      // silent
    }
  },

  markRead: async (id) => {
    try {
      await JobTaskService.markRead(id);
      set({ unread: get().unread.filter((t) => t.id !== id) });
    } catch {
      // Silent error handling for mark read
    }
  },

  accept: async (id) => {
    try {
      await JobTaskService.accept(id);
      message.success("已接收任务");
      // 根据当前视图模式刷新数据
      if (get().isTreeView) {
        await get().fetchJobTasksTreeWithArchived();
      } else {
        await get().fetchJobTasksWithArchived(get().queryParams);
      }
      await get().fetchUnread();
    } catch (error: any) {
      const errorMessage = error?.response?.data?.detail || "接收任务失败";
      message.error(errorMessage);
      throw new Error(errorMessage);
    }
  },

  complete: async (id) => {
    try {
      await JobTaskService.complete(id);
      message.success("已完成任务");
      // 根据当前视图模式刷新数据
      if (get().isTreeView) {
        await get().fetchJobTasksTreeWithArchived();
      } else {
        await get().fetchJobTasksWithArchived(get().queryParams);
      }
      await get().fetchUnread();
    } catch (error: any) {
      const errorMessage = error?.response?.data?.detail || "完成任务失败";
      message.error(errorMessage);
      throw new Error(errorMessage);
    }
  },

  archive: async (id) => {
    try {
      await JobTaskService.archive(id);
      message.success("已归档任务");
      // 根据当前视图模式刷新数据
      if (get().isTreeView) {
        await get().fetchJobTasksTreeWithArchived();
      } else {
        await get().fetchJobTasksWithArchived(get().queryParams);
      }
      // 刷新父任务选择列表
      await get().fetchAllJobTasksForSelection();
    } catch (error: any) {
      const errorMessage = error?.response?.data?.detail || "归档任务失败";
      message.error(errorMessage);
      throw new Error(errorMessage);
    }
  },

  // 树形操作实现
  fetchJobTasksTree: async () => {
    set({ isLoading: true, error: null });
    try {
      const { data, count } = await JobTaskService.getJobTasksTree();
      set({ jobTasksTree: data, count, isLoading: false });
    } catch (error: any) {
      const errorMessage =
        error?.response?.data?.detail || "Failed to fetch task tree";
      message.error(errorMessage);
      set({ error: errorMessage, isLoading: false });
    }
  },

  moveJobTask: async (id, moveRequest) => {
    try {
      await JobTaskService.moveJobTask(id, moveRequest);
      message.success("任务移动成功");
      // 根据当前视图刷新数据
      if (get().isTreeView) {
        await get().fetchJobTasksTreeWithArchived();
      } else {
        await get().fetchJobTasksWithArchived(get().queryParams);
      }
      // 刷新父任务选择列表
      await get().fetchAllJobTasksForSelection();
    } catch (error: any) {
      const errorMessage = error?.response?.data?.detail || "任务移动失败";
      message.error(errorMessage);
      throw new Error(errorMessage);
    }
  },

  setTreeView: (isTree) => {
    set({ isTreeView: isTree });
  },

  // 获取所有任务（用于父任务选择）
  getAllTasks: () => {
    const state = get();
    // 返回专用于选择的完整任务列表
    return state.allJobTasksForSelection;
  },

  // 获取所有任务用于父任务选择（无分页限制）
  fetchAllJobTasksForSelection: async () => {
    const requestVersion = ++allJobTasksRequestVersion;
    try {
      const { data } = await JobTaskService.getJobTasks({
        page: 1,
        size: 9999,
      });
      if (requestVersion !== allJobTasksRequestVersion) {
        return;
      }
      set({ allJobTasksForSelection: data });
    } catch (error: any) {
      if (requestVersion !== allJobTasksRequestVersion) {
        return;
      }
      console.error("Failed to fetch all tasks for selection:", error);
    }
  },

  // 归档状态切换
  setArchiveFilter: (filter) => {
    set({ archiveFilter: filter });
  },

  // 带状态过滤的获取方法（支持多选）
  fetchJobTasksWithArchived: async (params, isSilent = false) => {
    const requestVersion = ++jobTasksRequestVersion;
    const state = get();
    const paramsWithStatus = { ...params };

    // 根据 archiveFilter 设置状态过滤
    if (state.archiveFilter !== "all") {
      if (
        Array.isArray(state.archiveFilter) &&
        state.archiveFilter.length > 0
      ) {
        // 多选状态：前端过滤
        // 注意：这里我们先获取所有数据，然后在前端过滤
        // 如果后端支持多状态查询，可以传递数组
        paramsWithStatus.status = undefined; // 先获取所有数据
      } else if (typeof state.archiveFilter === "string") {
        paramsWithStatus.status = state.archiveFilter;
      }
    }

    if (!isSilent) {
      set({ isLoading: true, error: null, queryParams: paramsWithStatus });
    } else {
      set({ error: null, queryParams: paramsWithStatus });
    }
    try {
      const { data } = await JobTaskService.getJobTasks(paramsWithStatus);
      if (requestVersion !== jobTasksRequestVersion) {
        return;
      }

      // 如果是多选状态，在前端过滤
      let filteredData = data;
      if (
        Array.isArray(state.archiveFilter) &&
        state.archiveFilter.length > 0
      ) {
        filteredData = data.filter((task: any) =>
          state.archiveFilter.includes(task.status),
        );
      }

      set({
        JobTasks: filteredData,
        count: filteredData.length,
        isLoading: false,
      });
    } catch (error: any) {
      if (requestVersion !== jobTasksRequestVersion) {
        return;
      }
      const errorMessage =
        error?.response?.data?.detail || "Failed to fetch personal tasks";
      message.error(errorMessage);
      set({ error: errorMessage, isLoading: false });
    }
  },

  fetchJobTasksTreeWithArchived: async (isSilent = false) => {
    const requestVersion = ++jobTasksTreeRequestVersion;
    const state = get();
    const treeParams: any = {
      search: state.queryParams.search,
    };

    // 根据 archiveFilter 设置状态过滤
    if (state.archiveFilter !== "all") {
      if (
        Array.isArray(state.archiveFilter) &&
        state.archiveFilter.length > 0
      ) {
        // 多选状态：不传 status 参数，在前端过滤
        treeParams.status = undefined;
      } else if (typeof state.archiveFilter === "string") {
        treeParams.status = state.archiveFilter;
      }
    }

    if (!isSilent) {
      set({ isLoading: true, error: null });
    } else {
      set({ error: null });
    }
    try {
      const { data } = await JobTaskService.getJobTasksTree(treeParams);
      if (requestVersion !== jobTasksTreeRequestVersion) {
        return;
      }

      // 如果是多选状态，在前端过滤树形数据
      let filteredData = data;
      if (
        Array.isArray(state.archiveFilter) &&
        state.archiveFilter.length > 0
      ) {
        const filterTree = (tasks: any[]): any[] => {
          return tasks
            .filter((task) => state.archiveFilter.includes(task.status))
            .map((task) => ({
              ...task,
              sub_tasks: task.sub_tasks ? filterTree(task.sub_tasks) : [],
            }));
        };
        filteredData = filterTree(data);
      }

      set({
        jobTasksTree: filteredData,
        count: filteredData.length,
        isLoading: false,
      });
    } catch (error: any) {
      if (requestVersion !== jobTasksTreeRequestVersion) {
        return;
      }
      const errorMessage =
        error?.response?.data?.detail || "Failed to fetch task tree";
      message.error(errorMessage);
      set({ error: errorMessage, isLoading: false });
    }
  },
}));
