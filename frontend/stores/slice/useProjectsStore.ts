import { create } from "zustand";
import { message } from "antd";
import { projectService } from "../../api";
import {
  Project,
  ProjectQuery,
  CreateProjectRequest,
  UpdateProjectRequest,
} from "../../api/slice/project/types";

const getErrorMessage = (error: any, fallback: string) =>
  error?.response?.data?.message ||
  error?.response?.data?.error ||
  error?.response?.data?.detail ||
  fallback;

interface ProjectsState {
  projects: Project[];
  count: number;
  isLoading: boolean;
  error: string | null;
  queryParams: ProjectQuery;
  projectStatuses: Record<string, string>;
  projectTypes: Record<string, string>;
  fetchProjects: (params: ProjectQuery) => Promise<void>;
  createProject: (data: CreateProjectRequest) => Promise<void>;
  updateProject: (data: UpdateProjectRequest) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  fetchProjectStatuses: () => Promise<void>;
  fetchProjectTypes: () => Promise<void>;
}

export const useProjectsStore = create<ProjectsState>((set, get) => ({
  projects: [],
  count: 0,
  isLoading: false,
  error: null,
  queryParams: { page: 1, size: 10 },
  projectStatuses: {},
  projectTypes: {},

  fetchProjects: async (params) => {
    set({ isLoading: true, error: null, queryParams: params });
    try {
      const { data, count } = await projectService.getProjects(params);
      set({ projects: data, count, isLoading: false });
    } catch (error: any) {
      const errorMessage = getErrorMessage(error, "获取项目列表失败");
      message.error(errorMessage);
      set({ error: errorMessage, isLoading: false });
    }
  },

  createProject: async (data) => {
    try {
      await projectService.createProject(data);
      message.success("项目创建成功");
      await get().fetchProjects(get().queryParams);
    } catch (error: any) {
      const errorMessage = getErrorMessage(error, "创建项目失败");
      message.error(errorMessage);
      throw new Error(errorMessage);
    }
  },

  updateProject: async (data) => {
    try {
      await projectService.updateProject(data);
      message.success("项目更新成功");
      await get().fetchProjects(get().queryParams);
    } catch (error: any) {
      const errorMessage = getErrorMessage(error, "更新项目失败");
      message.error(errorMessage);
      throw new Error(errorMessage);
    }
  },

  deleteProject: async (id) => {
    try {
      await projectService.deleteProject(id);
      message.success("项目删除成功");
      await get().fetchProjects(get().queryParams);
    } catch (error: any) {
      const errorMessage = getErrorMessage(error, "删除项目失败");
      message.error(errorMessage);
      throw new Error(errorMessage);
    }
  },

  fetchProjectStatuses: async () => {
    try {
      const statuses = await projectService.getProjectStatuses();
      set({ projectStatuses: statuses });
    } catch (error: any) {
      message.error(getErrorMessage(error, "获取项目状态失败"));
    }
  },

  fetchProjectTypes: async () => {
    try {
      const types = await projectService.getProjectTypes();
      set({ projectTypes: types });
    } catch (error: any) {
      message.error(getErrorMessage(error, "获取项目类型失败"));
    }
  },
}));
