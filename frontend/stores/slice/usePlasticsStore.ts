import { create } from "zustand";
import { message } from "antd";
import { plasticService } from "../../api";
import {
  Plastic,
  PlasticQuery,
  CreatePlasticRequest,
  UpdatePlasticRequest,
} from "../../api/slice/plastic/types";

interface PlasticsState {
  plastics: Plastic[];
  count: number;
  isLoading: boolean;
  error: string | null;
  queryParams: PlasticQuery;
  fetchPlastics: (params: PlasticQuery) => Promise<void>;
  createPlastic: (data: CreatePlasticRequest) => Promise<void>;
  updatePlastic: (data: UpdatePlasticRequest) => Promise<void>;
  deletePlastic: (id: string) => Promise<void>;
}

export const usePlasticsStore = create<PlasticsState>((set, get) => ({
  plastics: [],
  count: 0,
  isLoading: false,
  error: null,
  queryParams: { page: 1, size: 10, is_active: true },

  fetchPlastics: async (params) => {
    set({ isLoading: true, error: null, queryParams: params });
    try {
      const { data, count } = await plasticService.getPlastics(params);
      set({ plastics: data, count, isLoading: false });
    } catch (error: any) {
      const errorMessage =
        error.response?.data?.detail || "Failed to fetch plastics";
      message.error(errorMessage);
      set({ error: errorMessage, isLoading: false });
    }
  },

  createPlastic: async (data) => {
    try {
      await plasticService.createPlastic(data);
      message.success("Plastic created successfully");
      await get().fetchPlastics(get().queryParams);
    } catch (error: any) {
      const errorMessage =
        error.response?.data?.detail || "Failed to create plastic";
      message.error(errorMessage);
      throw new Error(errorMessage);
    }
  },

  updatePlastic: async (data) => {
    try {
      await plasticService.updatePlastic(data);
      message.success("Plastic updated successfully");
      await get().fetchPlastics(get().queryParams);
    } catch (error: any) {
      const errorMessage =
        error.response?.data?.detail || "Failed to update plastic";
      message.error(errorMessage);
      throw new Error(errorMessage);
    }
  },

  deletePlastic: async (id) => {
    try {
      await plasticService.deletePlastic(id);
      message.success("Plastic deleted successfully");
      await get().fetchPlastics(get().queryParams);
    } catch (error: any) {
      const errorMessage =
        error.response?.data?.detail || "Failed to delete plastic";
      message.error(errorMessage);
      throw new Error(errorMessage);
    }
  },
}));
