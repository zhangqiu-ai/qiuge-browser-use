import { create } from "zustand";
import { message } from "antd";
import {
  moldModificationService,
  type MoldModification,
  type MoldModificationQuery,
  type CreateMoldModificationRequest,
  type UpdateMoldModificationRequest,
} from "../../api";

const getErrorMessage = (error: any, fallback: string) =>
  error?.response?.data?.message || error?.response?.data?.error || fallback;

interface MoldModificationsState {
  moldModifications: MoldModification[];
  count: number;
  isLoading: boolean;
  error: string | null;
  queryParams: MoldModificationQuery;
  statusOptions: Record<string, string>;
  reasonTypeOptions: Record<string, string>;
  roleTypeOptions: Record<string, string>;
  fetchMoldModifications: (params: MoldModificationQuery) => Promise<void>;
  createMoldModification: (
    data: CreateMoldModificationRequest,
  ) => Promise<void>;
  updateMoldModification: (
    data: UpdateMoldModificationRequest,
  ) => Promise<void>;
  deleteMoldModification: (id: string) => Promise<void>;
  fetchStatusOptions: () => Promise<void>;
  fetchReasonTypeOptions: () => Promise<void>;
  fetchRoleTypeOptions: () => Promise<void>;
}

export const useMoldModificationsStore = create<MoldModificationsState>(
  (set, get) => ({
    moldModifications: [],
    count: 0,
    isLoading: false,
    error: null,
    queryParams: { page: 1, size: 10 },
    statusOptions: {},
    reasonTypeOptions: {},
    roleTypeOptions: {},

    fetchMoldModifications: async (params) => {
      set({ isLoading: true, error: null, queryParams: params });
      try {
        const response =
          await moldModificationService.getMoldModifications(params);
        set({
          moldModifications: response.data,
          count: response.count,
          isLoading: false,
        });
      } catch (error: any) {
        const errorMessage = getErrorMessage(error, "获取修模列表失败");
        set({ error: errorMessage, isLoading: false });
        message.error(errorMessage);
      }
    },

    createMoldModification: async (data) => {
      try {
        await moldModificationService.createMoldModification(data);
        message.success("修模单创建成功");
        await get().fetchMoldModifications(get().queryParams);
      } catch (error: any) {
        const errorMessage = getErrorMessage(error, "创建修模单失败");
        set({ error: errorMessage });
        message.error(errorMessage);
        throw new Error(errorMessage);
      }
    },

    updateMoldModification: async (data) => {
      try {
        await moldModificationService.updateMoldModification(data.id, data);
        message.success("修模单更新成功");
        await get().fetchMoldModifications(get().queryParams);
      } catch (error: any) {
        const errorMessage = getErrorMessage(error, "更新修模单失败");
        set({ error: errorMessage });
        message.error(errorMessage);
        throw new Error(errorMessage);
      }
    },

    deleteMoldModification: async (id) => {
      try {
        await moldModificationService.deleteMoldModification(id);
        message.success("修模单删除成功");
        await get().fetchMoldModifications(get().queryParams);
      } catch (error: any) {
        const errorMessage = getErrorMessage(error, "删除修模单失败");
        set({ error: errorMessage });
        message.error(errorMessage);
        throw new Error(errorMessage);
      }
    },

    fetchStatusOptions: async () => {
      try {
        const statusOptions = await moldModificationService.getStatuses();
        set({ statusOptions });
      } catch (error: any) {
        message.error(getErrorMessage(error, "获取修模状态失败"));
      }
    },

    fetchReasonTypeOptions: async () => {
      try {
        const reasonTypeOptions =
          await moldModificationService.getReasonTypes();
        set({ reasonTypeOptions });
      } catch (error: any) {
        message.error(getErrorMessage(error, "获取修模原因失败"));
      }
    },

    fetchRoleTypeOptions: async () => {
      try {
        const roleTypeOptions = await moldModificationService.getRoleTypes();
        set({ roleTypeOptions });
      } catch (error: any) {
        message.error(getErrorMessage(error, "获取修模岗位类型失败"));
      }
    },
  }),
);
