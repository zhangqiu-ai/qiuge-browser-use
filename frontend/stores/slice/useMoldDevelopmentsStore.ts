import { create } from "zustand";
import { message } from "antd";
import { moldDevelopmentService } from "../../api";
import {
  MoldDevelopment,
  MoldDevelopmentQuery,
  CreateMoldDevelopmentRequest,
  UpdateMoldDevelopmentRequest,
} from "../../api/slice/mold-development/types";

const getErrorMessage = (error: any, fallback: string) =>
  error?.response?.data?.message || error?.response?.data?.error || fallback;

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
        const errorMessage = getErrorMessage(error, "获取模具开发列表失败");
        message.error(errorMessage);
        set({ error: errorMessage, isLoading: false });
      }
    },

    createMoldDevelopment: async (data) => {
      try {
        await moldDevelopmentService.createMoldDevelopment(data);
        message.success("模具开发记录创建成功");
        await get().fetchMoldDevelopments(get().queryParams);
      } catch (error: any) {
        const errorMessage = getErrorMessage(error, "创建模具开发记录失败");
        message.error(errorMessage);
        throw new Error(errorMessage);
      }
    },

    updateMoldDevelopment: async (data) => {
      try {
        await moldDevelopmentService.updateMoldDevelopment(data);
        message.success("模具开发记录更新成功");
        await get().fetchMoldDevelopments(get().queryParams);
      } catch (error: any) {
        const errorMessage = getErrorMessage(error, "更新模具开发记录失败");
        message.error(errorMessage);
        throw new Error(errorMessage);
      }
    },

    deleteMoldDevelopment: async (id) => {
      try {
        await moldDevelopmentService.deleteMoldDevelopment(id);
        message.success("模具开发记录删除成功");
        await get().fetchMoldDevelopments(get().queryParams);
      } catch (error: any) {
        const errorMessage = getErrorMessage(error, "删除模具开发记录失败");
        message.error(errorMessage);
        throw new Error(errorMessage);
      }
    },

    fetchDevelopmentStages: async () => {
      try {
        const stages = await moldDevelopmentService.getDevelopmentStages();
        set({ developmentStages: stages });
      } catch (error: any) {
        message.error(getErrorMessage(error, "获取开发阶段失败"));
      }
    },

    fetchDevelopmentStatuses: async () => {
      try {
        const statuses = await moldDevelopmentService.getDevelopmentStatuses();
        set({ developmentStatuses: statuses });
      } catch (error: any) {
        message.error(getErrorMessage(error, "获取开发状态失败"));
      }
    },
  }),
);
