import { create } from "zustand";
import { message } from "antd";
import { projectService } from "../../api";
import {
  Project,
  ProjectQuery,
  CreateProjectRequest,
  UpdateProjectRequest,
} from "../../api/slice/project/types";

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
      const errorMessage =
        error.response?.data?.detail || "Failed to fetch projects";
      message.error(errorMessage);
      set({ error: errorMessage, isLoading: false });
    }
  },

  createProject: async (data) => {
    try {
      await projectService.createProject(data);
      message.success("Project created successfully");
      await get().fetchProjects(get().queryParams);
    } catch (error: any) {
      const errorMessage =
        error.response?.data?.detail || "Failed to create project";
      message.error(errorMessage);
      throw new Error(errorMessage);
    }
  },

  updateProject: async (data) => {
    try {
      await projectService.updateProject(data);
      message.success("Project updated successfully");
      await get().fetchProjects(get().queryParams);
    } catch (error: any) {
      const errorMessage =
        error.response?.data?.detail || "Failed to update project";
      message.error(errorMessage);
      throw new Error(errorMessage);
    }
  },

  deleteProject: async (id) => {
    try {
      await projectService.deleteProject(id);
      message.success("Project deleted successfully");
      await get().fetchProjects(get().queryParams);
    } catch (error: any) {
      const errorMessage =
        error.response?.data?.detail || "Failed to delete project";
      message.error(errorMessage);
      throw new Error(errorMessage);
    }
  },

  fetchProjectStatuses: async () => {
    try {
      const statuses = await projectService.getProjectStatuses();
      set({ projectStatuses: statuses });
    } catch (error: any) {
      message.error("Failed to fetch project statuses");
    }
  },

  fetchProjectTypes: async () => {
    try {
      const types = await projectService.getProjectTypes();
      set({ projectTypes: types });
    } catch (error: any) {
      message.error("Failed to fetch project types");
    }
  },
}));
