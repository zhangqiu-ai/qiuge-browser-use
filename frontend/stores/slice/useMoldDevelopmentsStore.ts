import { create } from "zustand";
import { message } from "antd";
import { moldDevelopmentService } from "../../api";
import {
  MoldDevelopment,
  MoldDevelopmentQuery,
  CreateMoldDevelopmentRequest,
  UpdateMoldDevelopmentRequest,
} from "../../api/slice/mold-development/types";

interface MoldDevelopmentsState {
  moldDevelopments: MoldDevelopment[];
  count: number;
  isLoading: boolean;
  error: string | null;
  queryParams: MoldDevelopmentQuery;
  developmentStages: Record<string, string>;
  developmentStatuses: Record<string, string>;
  fetchMoldDevelopments: (params: MoldDevelopmentQuery) => Promise<void>;
  createMoldDevelopment: (data: CreateMoldDevelopmentRequest) => Promise<void>;
  updateMoldDevelopment: (data: UpdateMoldDevelopmentRequest) => Promise<void>;
  deleteMoldDevelopment: (id: string) => Promise<void>;
  fetchDevelopmentStages: () => Promise<void>;
  fetchDevelopmentStatuses: () => Promise<void>;
}

export const useMoldDevelopmentsStore = create<MoldDevelopmentsState>(
  (set, get) => ({
    moldDevelopments: [],
    count: 0,
    isLoading: false,
    error: null,
    queryParams: { page: 1, size: 10 },
    developmentStages: {},
    developmentStatuses: {},

    fetchMoldDevelopments: async (params) => {
      set({ isLoading: true, error: null, queryParams: params });
      try {
        const { data, count } =
          await moldDevelopmentService.getMoldDevelopments(params);
        set({ moldDevelopments: data, count, isLoading: false });
      } catch (error: any) {
        const errorMessage =
          error.response?.data?.detail || "Failed to fetch mold developments";
        message.error(errorMessage);
        set({ error: errorMessage, isLoading: false });
      }
    },

    createMoldDevelopment: async (data) => {
      try {
        await moldDevelopmentService.createMoldDevelopment(data);
        message.success("Mold development record created successfully");
        await get().fetchMoldDevelopments(get().queryParams);
      } catch (error: any) {
        const errorMessage =
          error.response?.data?.detail ||
          "Failed to create mold development record";
        message.error(errorMessage);
        throw new Error(errorMessage);
      }
    },

    updateMoldDevelopment: async (data) => {
      try {
        await moldDevelopmentService.updateMoldDevelopment(data);
        message.success("Mold development record updated successfully");
        await get().fetchMoldDevelopments(get().queryParams);
      } catch (error: any) {
        const errorMessage =
          error.response?.data?.detail ||
          "Failed to update mold development record";
        message.error(errorMessage);
        throw new Error(errorMessage);
      }
    },

    deleteMoldDevelopment: async (id) => {
      try {
        await moldDevelopmentService.deleteMoldDevelopment(id);
        message.success("Mold development record deleted successfully");
        await get().fetchMoldDevelopments(get().queryParams);
      } catch (error: any) {
        const errorMessage =
          error.response?.data?.detail ||
          "Failed to delete mold development record";
        message.error(errorMessage);
        throw new Error(errorMessage);
      }
    },

    fetchDevelopmentStages: async () => {
      try {
        const stages = await moldDevelopmentService.getDevelopmentStages();
        set({ developmentStages: stages });
      } catch (error: any) {
        message.error("Failed to fetch development stages");
      }
    },

    fetchDevelopmentStatuses: async () => {
      try {
        const statuses = await moldDevelopmentService.getDevelopmentStatuses();
        set({ developmentStatuses: statuses });
      } catch (error: any) {
        message.error("Failed to fetch development statuses");
      }
    },
  }),
);
