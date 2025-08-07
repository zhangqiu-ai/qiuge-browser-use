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

  // 公开接口（无需认证）
  getPublicUsers: async (params?: {
    page?: number;
    size?: number;
  }): Promise<CountResponse<User>> => {
    const { page = 1, size = 100 } = params || {};
    const skip = (page - 1) * size;
    const response = await myAxios.get<CountResponse<User>>(
      userApi.getPublicUsers,
      {
        params: { skip, limit: size },
      },
    );
    return response.data;
  },

  getPublicUser: async (id: string): Promise<User> => {
    const url = userApi.getPublicUser.replace("{id}", id);
    const response = await myAxios.get<User>(url);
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

  // 获取用户头像URL（使用完整的API基础URL）
  getUserAvatarUrl: (id: string): string => {
    const url = userApi.getUserAvatar.replace("{id}", id);
    // 获取axios实例的baseURL来构建完整URL
    const baseURL = myAxios.defaults.baseURL || "";
    return `${baseURL}${url}`;
  },
};
