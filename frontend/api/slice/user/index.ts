import { myAxios } from "../../../common/utils";
import { ApiResponse, CountResponse } from "../types";
import { User, UserPermissionSnapshot, UserQuery } from "./types";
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
    console.log("📡 [userService] getPublicUsers 被调用，参数:", params);
    const { page = 1, size = 100 } = params || {};
    const skip = (page - 1) * size;
    console.log("📡 [userService] 计算后的参数 - skip:", skip, "limit:", size);
    console.log("📡 [userService] API路径:", userApi.getPublicUsers);

    try {
      const response = await myAxios.get<CountResponse<User>>(
        userApi.getPublicUsers,
        {
          params: { skip, limit: size },
        },
      );
      console.log("📨 [userService] API响应状态:", response.status);
      console.log("📨 [userService] API响应数据:", response.data);
      return response.data;
    } catch (error) {
      console.error("❌ [userService] API请求失败:", error);
      throw error;
    }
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

  getUserPermissions: async (id: string): Promise<UserPermissionSnapshot> => {
    const url = userApi.getPermissions.replace("{id}", id);
    const response = await myAxios.get<{ data: UserPermissionSnapshot }>(url);
    return response.data.data;
  },

  setUserPermissions: async (
    id: string,
    overrides: Array<{ permission_code: string; effect: "allow" | "deny" }>,
  ): Promise<UserPermissionSnapshot> => {
    const url = userApi.setPermissions.replace("{id}", id);
    const response = await myAxios.put<{ data: UserPermissionSnapshot }>(url, {
      overrides,
    });
    return response.data.data;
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
