import { myAxios } from "../../../common/utils";
import { ApiResponse, CountResponse } from "../types";
import { Project, ProjectQuery } from "./types";
import config from "../../../../config";

const { project: projectApi } = config.apiPaths;

export const projectService = {
  getProjects: async (
    params: ProjectQuery,
  ): Promise<CountResponse<Project>> => {
    const response = await myAxios.get<CountResponse<Project>>(
      projectApi.getAll,
      { params },
    );
    return response.data;
  },

  getProject: async (id: string) => {
    const url = projectApi.getOne.replace("{id}", id);
    const response = await myAxios.get<ApiResponse<Project>>(url);
    return response.data;
  },

  createProject: async (data: Partial<Project>) => {
    const response = await myAxios.post<ApiResponse<Project>>(
      projectApi.create,
      data,
    );
    return response.data;
  },

  updateProject: async (id: string, data: Partial<Project>) => {
    const url = projectApi.update.replace("{id}", id);
    const response = await myAxios.put<ApiResponse<Project>>(url, data);
    return response.data;
  },

  deleteProject: async (id: string) => {
    const url = projectApi.delete.replace("{id}", id);
    const response = await myAxios.delete<ApiResponse<null>>(url);
    return response.data;
  },
};
