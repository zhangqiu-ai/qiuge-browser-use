import { create } from "zustand";
import { message } from "antd";
import { personalTaskService } from "../../api";
import {
  CreatePersonalTaskRequest,
  PersonalTask,
  PersonalTaskQuery,
  UpdatePersonalTaskRequest,
} from "../../api/slice/personal-task/types";

interface PersonalTasksState {
  personalTasks: PersonalTask[];
  count: number;
  isLoading: boolean;
  error: string | null;
  queryParams: PersonalTaskQuery;
  statuses: Record<string, string>;
  productUpdateStatuses: Record<string, string>;
  drawingUploadStatuses: Record<string, string>;

  fetchPersonalTasks: (params: PersonalTaskQuery) => Promise<void>;
  createPersonalTask: (data: CreatePersonalTaskRequest) => Promise<void>;
  updatePersonalTask: (data: UpdatePersonalTaskRequest) => Promise<void>;
  deletePersonalTask: (id: string) => Promise<void>;
  fetchStatuses: () => Promise<void>;
  fetchProductUpdateStatuses: () => Promise<void>;
  fetchDrawingUploadStatuses: () => Promise<void>;
}

export const usePersonalTasksStore = create<PersonalTasksState>((set, get) => ({
  personalTasks: [],
  count: 0,
  isLoading: false,
  error: null,
  queryParams: { page: 1, size: 10 },
  statuses: {},
  productUpdateStatuses: {},
  drawingUploadStatuses: {},

  fetchPersonalTasks: async (params) => {
    set({ isLoading: true, error: null, queryParams: params });
    try {
      const { data, count } =
        await personalTaskService.getPersonalTasks(params);
      set({ personalTasks: data, count, isLoading: false });
    } catch (error: any) {
      const errorMessage =
        error?.response?.data?.detail || "Failed to fetch personal tasks";
      message.error(errorMessage);
      set({ error: errorMessage, isLoading: false });
    }
  },

  createPersonalTask: async (data) => {
    try {
      console.log("🏪 Store creating task with data:", data);
      console.log("🖼️ Store images data:", data.images);
      const result = await personalTaskService.createPersonalTask(data);
      console.log("✅ Store create result:", result);
      message.success("Personal task created successfully");
      await get().fetchPersonalTasks(get().queryParams);
    } catch (error: any) {
      console.error("❌ Store create error:", error);
      const errorMessage =
        error?.response?.data?.detail || "Failed to create personal task";
      message.error(errorMessage);
      throw new Error(errorMessage);
    }
  },

  updatePersonalTask: async (data) => {
    try {
      await personalTaskService.updatePersonalTask(data);
      message.success("Personal task updated successfully");
      await get().fetchPersonalTasks(get().queryParams);
    } catch (error: any) {
      const errorMessage =
        error?.response?.data?.detail || "Failed to update personal task";
      message.error(errorMessage);
      throw new Error(errorMessage);
    }
  },

  deletePersonalTask: async (id) => {
    try {
      await personalTaskService.deletePersonalTask(id);
      message.success("Personal task deleted successfully");
      await get().fetchPersonalTasks(get().queryParams);
    } catch (error: any) {
      const errorMessage =
        error?.response?.data?.detail || "Failed to delete personal task";
      message.error(errorMessage);
      throw new Error(errorMessage);
    }
  },

  fetchStatuses: async () => {
    try {
      const statuses = await personalTaskService.getStatuses();
      set({ statuses });
    } catch {
      message.error("Failed to fetch personal task statuses");
    }
  },

  fetchProductUpdateStatuses: async () => {
    try {
      const statuses = await personalTaskService.getProductUpdateStatuses();
      set({ productUpdateStatuses: statuses });
    } catch {
      message.error("Failed to fetch product update statuses");
    }
  },

  fetchDrawingUploadStatuses: async () => {
    try {
      const statuses = await personalTaskService.getDrawingUploadStatuses();
      set({ drawingUploadStatuses: statuses });
    } catch {
      message.error("Failed to fetch drawing upload statuses");
    }
  },
}));
