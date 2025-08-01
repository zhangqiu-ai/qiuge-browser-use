import { create } from "zustand";
import { message } from "antd";
import { assemblyService } from "../../api/slice/assembly";
import {
  Assembly,
  AssemblyQuery,
  CreateAssemblyRequest,
  UpdateAssemblyRequest,
} from "../../api/slice/assembly/types";

interface AssemblyState {
  assemblies: Assembly[];
  count: number;
  isLoading: boolean;
  error: string | null;
  queryParams: AssemblyQuery;
  fetchAssemblies: (params: AssemblyQuery) => Promise<void>;
  createAssembly: (data: CreateAssemblyRequest) => Promise<void>;
  updateAssembly: (data: UpdateAssemblyRequest) => Promise<void>;
  deleteAssembly: (id: string) => Promise<void>;
}

export const useAssemblyStore = create<AssemblyState>((set, get) => ({
  assemblies: [],
  count: 0,
  isLoading: false,
  error: null,
  queryParams: { is_active: true },

  fetchAssemblies: async (params) => {
    set({ isLoading: true, error: null, queryParams: params });
    try {
      const { data, count } = await assemblyService.getAssemblies(params);
      console.log("assembly data", data);
      console.log("assembly count", count);
      set({ assemblies: data, count, isLoading: false });
    } catch (error: any) {
      const errorMessage =
        error.response?.data?.detail || "Failed to fetch assemblies";
      message.error(errorMessage);
      set({ error: errorMessage, isLoading: false });
    }
  },

  createAssembly: async (data) => {
    try {
      await assemblyService.createAssembly(data);
      message.success("Assembly created successfully");
      await get().fetchAssemblies(get().queryParams);
    } catch (error: any) {
      const errorMessage =
        error.response?.data?.detail || "Failed to create assembly";
      message.error(errorMessage);
      throw new Error(errorMessage);
    }
  },

  updateAssembly: async (data) => {
    try {
      await assemblyService.updateAssembly(data);
      message.success("Assembly updated successfully");
      await get().fetchAssemblies(get().queryParams);
    } catch (error: any) {
      const errorMessage =
        error.response?.data?.detail || "Failed to update assembly";
      message.error(errorMessage);
      throw new Error(errorMessage);
    }
  },

  deleteAssembly: async (id) => {
    try {
      await assemblyService.deleteAssembly(id);
      message.success("Assembly deleted successfully");
      await get().fetchAssemblies(get().queryParams);
    } catch (error: any) {
      const errorMessage =
        error.response?.data?.detail || "Failed to delete assembly";
      message.error(errorMessage);
      throw new Error(errorMessage);
    }
  },
}));
