import { myAxios } from "../../../common/utils";
import { ApiResponse, CountResponse } from "../types";
import { Role, RoleQuery } from "./types";
import config from "../../../../config";

const { role: roleApi } = config.apiPaths;

export const roleService = {
  getRoles: async (params: RoleQuery): Promise<CountResponse<Role>> => {
    const response = await myAxios.get<CountResponse<Role>>(roleApi.getAll, {
      params,
    });
    return response.data;
  },

  getRole: async (id: string) => {
    const url = roleApi.getOne.replace("{id}", id);
    const response = await myAxios.get<ApiResponse<Role>>(url);
    return response.data;
  },

  createRole: async (data: Partial<Role>) => {
    const response = await myAxios.post<ApiResponse<Role>>(
      roleApi.create,
      data,
    );
    return response.data;
  },

  updateRole: async (id: string, data: Partial<Role>) => {
    const url = roleApi.update.replace("{id}", id);
    const response = await myAxios.put<ApiResponse<Role>>(url, data);
    return response.data;
  },

  deleteRole: async (id: string) => {
    const url = roleApi.delete.replace("{id}", id);
    const response = await myAxios.delete<ApiResponse<null>>(url);
    return response.data;
  },
};
