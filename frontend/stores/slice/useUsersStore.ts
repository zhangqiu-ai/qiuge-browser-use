import { create } from "zustand";
import { message } from "antd";
import { userService } from "../../api";
import {
  User,
  UserQuery,
  CreateUserRequest,
  UpdateUserRequest,
} from "../../api/slice/user/types";

interface UsersState {
  users: User[];
  count: number;
  isLoading: boolean;
  error: string | null;
  queryParams: UserQuery;
}

interface UsersActions {
  fetchUsers: (params: UserQuery) => Promise<void>;
  createUser: (data: CreateUserRequest) => Promise<void>;
  updateUser: (data: UpdateUserRequest) => Promise<void>;
  deleteUser: (id: string) => Promise<void>;
  setQueryParams: (params: UserQuery) => void;
}

export const useUsersStore = create<UsersState & UsersActions>((set, get) => ({
  users: [],
  count: 0,
  isLoading: false,
  error: null,
  queryParams: { page: 1, size: 10 },

  setQueryParams: (params: UserQuery) => {
    set({ queryParams: { ...get().queryParams, ...params } });
  },

  fetchUsers: async (params: UserQuery) => {
    set({ isLoading: true, error: null });
    try {
      // 使用公开接口获取用户信息，无需认证
      const response = await userService.getPublicUsers({
        page: params.page || 1,
        size: params.size || 100,
      });
      set({
        users: response.data,
        count: response.count,
        isLoading: false,
        queryParams: params,
      });
    } catch (err: any) {
      set({
        isLoading: false,
        error: err.message || "Failed to fetch users.",
      });
      message.error(err.message || "Failed to fetch users.");
    }
  },

  createUser: async (data: CreateUserRequest) => {
    set({ isLoading: true });
    try {
      await userService.createUser(data);
      message.success("User created successfully.");
      await get().fetchUsers(get().queryParams);
    } catch (err: any) {
      set({ error: err.message });
      message.error(err.message || "Failed to create user.");
    } finally {
      set({ isLoading: false });
    }
  },

  updateUser: async (data: UpdateUserRequest) => {
    set({ isLoading: true });
    try {
      await userService.updateUser(data.id, data);
      message.success("User updated successfully.");
      await get().fetchUsers(get().queryParams);
    } catch (err: any) {
      set({ error: err.message });
      message.error(err.message || "Failed to update user.");
    } finally {
      set({ isLoading: false });
    }
  },

  deleteUser: async (id: string) => {
    set({ isLoading: true });
    try {
      await userService.deleteUser(id);
      message.success("User deleted successfully.");
      await get().fetchUsers(get().queryParams);
    } catch (err: any) {
      set({ error: err.message });
      message.error(err.message || "Failed to delete user.");
    } finally {
      set({ isLoading: false });
    }
  },
}));
