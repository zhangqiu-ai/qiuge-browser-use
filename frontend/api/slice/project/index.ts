import { myAxios } from "../../../common/utils";
import { ApiResponse, CountResponse } from "../types";
import {
  CreateProjectRequest,
  Project,
  ProjectQuery,
  UpdateProjectRequest,
} from "./types";
import config from "../../../../config";

const { project: projectApi } = config.apiPaths;

export const projectService = {
  getProjects: async (params: ProjectQuery) => {
    const { page, size, ...rest } = params;
    const skip = page && size ? (page - 1) * size : 0;
    const response = await myAxios.get<CountResponse<Project>>(
      projectApi.getAll,
      {
        params: { ...rest, skip, limit: size },
      },
    );
    return response.data;
  },

  getProject: async (id: string) => {
    const url = projectApi.getOne.replace("{id}", id);
    const data = await myAxios.get<ApiResponse<Project>>(url);
    return data.data;
  },

  createProject: async (data: CreateProjectRequest) => {
    const res = await myAxios.post<ApiResponse<Project>>(
      projectApi.create,
      data,
    );
    return res.data;
  },

  updateProject: async (data: UpdateProjectRequest) => {
    const url = projectApi.update.replace("{id}", data.id);
    const res = await myAxios.put<ApiResponse<Project>>(url, data);
    return res.data;
  },

  deleteProject: async (id: string) => {
    const url = projectApi.delete.replace("{id}", id);
    const res = await myAxios.delete<ApiResponse<null>>(url);
    return res.data;
  },

  getProjectStatuses: async () => {
    const response = await myAxios.get<Record<string, string>>(
      projectApi.getStatuses,
    );
    return response.data;
  },

  getProjectTypes: async () => {
    const response = await myAxios.get<Record<string, string>>(
      projectApi.getTypes,
    );
    return response.data;
  },
};
