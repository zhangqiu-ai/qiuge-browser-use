import { myAxios } from "../../../common/utils";
import { getEnvironment } from "../../../common/utils/slice/getEnvironment";
import { ApiResponse, CountResponse } from "../types";
import { User, UserPermissionSnapshot, UserQuery } from "./types";
import config from "../../../../config";

const { user: userApi } = config.apiPaths;

export const userService = {
  getUsers: async (params: UserQuery): Promise<CountResponse<User>> => {
    const page = params.page || 1;
    const size = params.size || 100;
    const offset = (page - 1) * size;
    const response = await myAxios.get<CountResponse<User>>(userApi.getAll, {
      params: {
        limit: size,
        offset,
      },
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
        params: { offset: skip, limit: size },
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
    const dynamicBaseUrl = (getEnvironment.getUrl() || "").replace(/\/$/, "");
    const axiosBaseUrl = (myAxios.defaults.baseURL || "").replace(/\/$/, "");
    const baseUrl = dynamicBaseUrl || axiosBaseUrl;
    const fullUrl =
      baseUrl && !/^https?:\/\//i.test(url) ? `${baseUrl}${url}` : url;

    try {
      const rawAuth = localStorage.getItem("auth-storage");
      if (!rawAuth) return fullUrl;
      const parsedAuth = JSON.parse(rawAuth);
      const token = parsedAuth?.state?.token || "";
      if (!token || /[?&]token=/.test(fullUrl)) return fullUrl;
      const separator = fullUrl.includes("?") ? "&" : "?";
      return `${fullUrl}${separator}token=${encodeURIComponent(token)}`;
    } catch {
      return fullUrl;
    }
  },
};
