import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import {
  moldModificationService,
  type MoldModification,
  type MoldModificationQuery,
  type CreateMoldModificationRequest,
  type UpdateMoldModificationRequest,
} from "../../api";
import { message } from "antd";

interface MoldsModificationState {
  moldModifications: MoldModification[];
  count: number;
  isLoading: boolean;
  error: string | null;
  queryParams: MoldModificationQuery;
  fetchMoldModifications: (params: MoldModificationQuery) => Promise<void>;
  createMoldModification: (
    data: CreateMoldModificationRequest,
  ) => Promise<void>;
  updateMoldModification: (
    data: UpdateMoldModificationRequest,
  ) => Promise<void>;
  deleteMoldModification: (id: string) => Promise<void>;
}

export const useMoldModificationsStore = create<MoldsModificationState>()(
  immer(
    devtools(
      (set, get) => ({
        moldModifications: [],
        count: 0,
        isLoading: false,
        error: null,
        queryParams: {
          page: 1,
          size: 10,
        },
        fetchMoldModifications: async (params: MoldModificationQuery) => {
          set({ isLoading: true, error: null });
          try {
            const response =
              await moldModificationService.getMoldModifications(params);
            if (response && response.data) {
              set({
                moldModifications: response.data,
                count: response.count,
                queryParams: params,
              });
            }
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.message || "Failed to fetch molds";
            set({ error: errorMessage });
            message.error(errorMessage);
          } finally {
            set({ isLoading: false });
          }
        },
        createMoldModification: async (data: CreateMoldModificationRequest) => {
          set({ isLoading: true });
          try {
            await moldModificationService.createMoldModification(data);
            message.success("Mold modification created successfully");
            await get().fetchMoldModifications(get().queryParams);
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.message ||
              "Failed to create mold modification";
            set({ error: errorMessage });
            message.error(errorMessage);
            throw error;
          } finally {
            set({ isLoading: false });
          }
        },
        updateMoldModification: async (data: UpdateMoldModificationRequest) => {
          set({ isLoading: true });
          try {
            await moldModificationService.updateMoldModification(data.id, data);
            message.success("Mold modification updated successfully");
            await get().fetchMoldModifications(get().queryParams);
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.message ||
              "Failed to update mold modification";
            set({ error: errorMessage });
            message.error(errorMessage);
            throw error;
          } finally {
            set({ isLoading: false });
          }
        },
        deleteMoldModification: async (id: string) => {
          set({ isLoading: true });
          try {
            await moldModificationService.deleteMoldModification(id);
            message.success("Mold modification deleted successfully");
            await get().fetchMoldModifications(get().queryParams);
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.message ||
              "Failed to delete mold modification";
            set({ error: errorMessage });
            message.error(errorMessage);
          } finally {
            set({ isLoading: false });
          }
        },
      }),
      { name: "MoldModificationsStore" },
    ),
  ),
);
