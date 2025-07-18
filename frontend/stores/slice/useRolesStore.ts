import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import { message } from "antd";

import * as roleApi from "../../api/slice/role";
import type {
  Role,
  RoleCreate,
  RoleUpdate,
  Permission,
} from "../../api/slice/role/types";

interface RolesState {
  roles: Role[];
  permissions: Permission[];
  isLoading: boolean;
  error: string | null;
  fetchRoles: () => Promise<void>;
  fetchPermissions: () => Promise<void>;
  createRole: (data: RoleCreate) => Promise<void>;
  updateRole: (id: string, data: RoleUpdate) => Promise<void>;
  deleteRole: (id: string) => Promise<void>;
}

export const useRolesStore = create<RolesState>()(
  immer(
    devtools(
      (set, get) => ({
        roles: [],
        permissions: [],
        isLoading: false,
        error: null,
        fetchRoles: async () => {
          set({ isLoading: true, error: null });
          try {
            const roles = await roleApi.listRoles();
            set({ roles, isLoading: false });
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.detail || "Failed to fetch roles";
            set({ error: errorMessage, isLoading: false });
            message.error(errorMessage);
          }
        },
        fetchPermissions: async () => {
          try {
            const permissions = await roleApi.listPermissions();
            set({ permissions });
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.detail || "Failed to fetch permissions";
            message.error(errorMessage);
          }
        },
        createRole: async (data: RoleCreate) => {
          set({ isLoading: true });
          try {
            await roleApi.createRole(data);
            message.success("Role created successfully");
            await get().fetchRoles();
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.detail || "Failed to create role";
            set({ error: errorMessage });
            message.error(errorMessage);
            throw error;
          } finally {
            set({ isLoading: false });
          }
        },
        updateRole: async (id: string, data: RoleUpdate) => {
          set({ isLoading: true });
          try {
            await roleApi.updateRole(id, data);
            message.success("Role updated successfully");
            await get().fetchRoles();
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.detail || "Failed to update role";
            set({ error: errorMessage });
            message.error(errorMessage);
            throw error;
          } finally {
            set({ isLoading: false });
          }
        },
        deleteRole: async (id: string) => {
          set({ isLoading: true });
          try {
            await roleApi.deleteRole(id);
            message.success("Role deleted successfully");
            await get().fetchRoles();
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.detail || "Failed to delete role";
            set({ error: errorMessage });
            message.error(errorMessage);
          } finally {
            set({ isLoading: false });
          }
        },
      }),
      { name: "RolesStore" },
    ),
  ),
);
