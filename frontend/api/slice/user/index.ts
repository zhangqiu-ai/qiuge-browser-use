import { myAxios } from "../../../common/utils";
import { ApiResponse, CountResponse } from "../types";
import { User, UserQuery } from "./types";
import config from "../../../../config";

const { user: userApi } = config.apiPaths;

export const userService = {
  getUsers: async (params: UserQuery): Promise<CountResponse<User>> => {
    const response = await myAxios.get<CountResponse<User>>(userApi.getAll, {
      params,
    });
    return response.data;
  },

  getUser: async (id: string) => {
    const url = userApi.getOne.replace("{id}", id);
    const response = await myAxios.get<ApiResponse<User>>(url);
    return response.data;
  },

  createUser: async (data: Partial<User>) => {
    const response = await myAxios.post<ApiResponse<User>>(
      userApi.create,
      data,
    );
    return response.data;
  },

  updateUser: async (id: string, data: Partial<User>) => {
    const url = userApi.update.replace("{id}", id);
    const response = await myAxios.put<ApiResponse<User>>(url, data);
    return response.data;
  },

  deleteUser: async (id: string) => {
    const url = userApi.delete.replace("{id}", id);
    const response = await myAxios.delete<ApiResponse<null>>(url);
    return response.data;
  },
};
