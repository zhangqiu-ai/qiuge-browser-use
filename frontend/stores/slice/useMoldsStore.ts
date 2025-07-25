import { create } from "zustand";
import { message } from "antd";
import { moldService } from "../../api";
import {
  Mold,
  MoldQuery,
  CreateMoldRequest,
  UpdateMoldRequest,
} from "../../api/slice/mold/types";

interface MoldsState {
  molds: Mold[];
  count: number;
  isLoading: boolean;
  error: string | null;
  queryParams: MoldQuery;
}

interface MoldsActions {
  fetchMolds: (params: MoldQuery) => Promise<void>;
  createMold: (data: CreateMoldRequest) => Promise<Mold>;
  updateMold: (data: UpdateMoldRequest) => Promise<void>;
  deleteMold: (id: string) => Promise<void>;
  setQueryParams: (params: MoldQuery) => void;
}

export const useMoldsStore = create<MoldsState & MoldsActions>((set, get) => ({
  molds: [],
  count: 0,
  isLoading: false,
  error: null,
  queryParams: { page: 1, size: 10 },

  setQueryParams: (params: MoldQuery) => {
    set({ queryParams: { ...get().queryParams, ...params } });
  },

  fetchMolds: async (params: MoldQuery) => {
    set({ isLoading: true, error: null });
    try {
      const response = await moldService.getMolds(params);
      set({
        molds: response.data,
        count: response.count,
        isLoading: false,
        queryParams: params,
      });
    } catch (err: any) {
      set({
        isLoading: false,
        error: err.message || "Failed to fetch molds.",
      });
      message.error(err.message || "Failed to fetch molds.");
    }
  },

  createMold: async (data: CreateMoldRequest) => {
    set({ isLoading: true });
    try {
      console.log("开始创建模具，数据:", data);
      const response = await moldService.createMold(data);
      console.log("createMold API 返回:", response);
      message.success("Mold created successfully.");
      // 移除自动刷新，让组件自己控制刷新时机
      // await get().fetchMolds(get().queryParams);
      console.log("返回的模具数据:", response);
      return response; // 直接返回 response，因为后端直接返回 Mold 对象
    } catch (err: any) {
      console.error("创建模具失败:", err);
      set({ error: err.message });
      message.error(err.message || "Failed to create mold.");
      throw err; // Re-throw to maintain Promise<Mold> type
    } finally {
      set({ isLoading: false });
    }
  },

  updateMold: async (data: UpdateMoldRequest) => {
    set({ isLoading: true });
    try {
      console.log("updateMold", data);
      await moldService.updateMold(data);
      message.success("Mold updated successfully.");
      await get().fetchMolds(get().queryParams);
    } catch (err: any) {
      set({ error: err.message });
      message.error(err.message || "Failed to update mold.");
    } finally {
      set({ isLoading: false });
    }
  },

  deleteMold: async (id: string) => {
    set({ isLoading: true });
    try {
      await moldService.deleteMold(id);
      message.success("Mold deleted successfully.");
      await get().fetchMolds(get().queryParams);
    } catch (err: any) {
      set({ error: err.message });
      message.error(err.message || "Failed to delete mold.");
    } finally {
      set({ isLoading: false });
    }
  },
}));
