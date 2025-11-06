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

  // 归档状态过滤
  archiveFilter: "all" | "unarchived" | "archived";

  fetchJobTasks: (params: JobTaskQuery) => Promise<void>;
  createJobTask: (data: CreateJobTaskRequest) => Promise<void>;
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

  // 归档状态切换
  setArchiveFilter: (filter: "all" | "unarchived" | "archived") => void;
  fetchJobTasksWithArchived: (params: JobTaskQuery) => Promise<void>;
  fetchJobTasksTreeWithArchived: () => Promise<void>;
}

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

  // 归档状态过滤
  archiveFilter: "unarchived",

  fetchJobTasks: async (params) => {
    set({ isLoading: true, error: null, queryParams: params });
    try {
      const { data, count } = await JobTaskService.getJobTasks(params);
      set({ JobTasks: data, count, isLoading: false });
    } catch (error: any) {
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
    // 始终返回平铺数据，因为它包含所有任务（主任务和子任务）
    return state.JobTasks;
  },

  // 归档状态切换
  setArchiveFilter: (filter) => {
    set({ archiveFilter: filter });
  },

  // 带归档状态的获取方法
  fetchJobTasksWithArchived: async (params) => {
    const state = get();
    let show_archived = null;
    if (state.archiveFilter === "archived") {
      show_archived = true;
    } else if (state.archiveFilter === "unarchived") {
      show_archived = false;
    }
    // archiveFilter === 'all' 时 show_archived 为 null，不过滤

    const paramsWithArchived = {
      ...params,
      show_archived,
    };
    set({ isLoading: true, error: null, queryParams: paramsWithArchived });
    try {
      const { data, count } =
        await JobTaskService.getJobTasks(paramsWithArchived);
      set({ JobTasks: data, count, isLoading: false });
    } catch (error: any) {
      const errorMessage =
        error?.response?.data?.detail || "Failed to fetch personal tasks";
      message.error(errorMessage);
      set({ error: errorMessage, isLoading: false });
    }
  },

  fetchJobTasksTreeWithArchived: async () => {
    const state = get();
    let show_archived = null;
    if (state.archiveFilter === "archived") {
      show_archived = true;
    } else if (state.archiveFilter === "unarchived") {
      show_archived = false;
    }
    // archiveFilter === 'all' 时 show_archived 为 null，不过滤

    set({ isLoading: true, error: null });
    try {
      const { data, count } = await JobTaskService.getJobTasksTree({
        show_archived,
        search: state.queryParams.search,
      });
      set({ jobTasksTree: data, count, isLoading: false });
    } catch (error: any) {
      const errorMessage =
        error?.response?.data?.detail || "Failed to fetch task tree";
      message.error(errorMessage);
      set({ error: errorMessage, isLoading: false });
    }
  },
}));
