import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import { message } from "antd";

import * as positionTypeApi from "../../api/slice/position-type";
import type {
  PositionType,
  PositionTypeCreate,
  PositionTypeUpdate,
  PositionTypeQuery,
} from "../../api/slice/position-type/types";

interface PositionTypesState {
  positionTypes: PositionType[];
  isLoading: boolean;
  error: string | null;
  pagination: {
    total: number;
    current: number;
    pageSize: number;
  };
  fetchPositionTypes: (params?: PositionTypeQuery) => Promise<void>;
  createPositionType: (data: PositionTypeCreate) => Promise<void>;
  updatePositionType: (id: string, data: PositionTypeUpdate) => Promise<void>;
  deletePositionType: (id: string) => Promise<void>;
  initializePositionTypes: () => Promise<void>;
  setPage: (page: number) => void;
  setPageSize: (pageSize: number) => void;
}

export const usePositionTypesStore = create<PositionTypesState>()(
  immer(
    devtools(
      (set, get) => ({
        positionTypes: [],
        isLoading: false,
        error: null,
        pagination: {
          total: 0,
          current: 1,
          pageSize: 10,
        },
        fetchPositionTypes: async (params) => {
          set({ isLoading: true, error: null });
          try {
            const { pagination } = get();
            const queryParams: PositionTypeQuery = {
              skip: (pagination.current - 1) * pagination.pageSize,
              limit: pagination.pageSize,
              ...params,
            };

            const response =
              await positionTypeApi.listPositionTypes(queryParams);
            set({
              positionTypes: response.data,
              pagination: {
                ...pagination,
                total: response.count,
              },
              isLoading: false,
            });
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.detail || "Failed to fetch position types";
            set({ error: errorMessage, isLoading: false });
            message.error(errorMessage);
          }
        },
        createPositionType: async (data) => {
          try {
            await positionTypeApi.createPositionType(data);
            message.success("Position type created successfully");
            get().fetchPositionTypes();
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.detail || "Failed to create position type";
            message.error(errorMessage);
            throw error;
          }
        },
        updatePositionType: async (id, data) => {
          try {
            await positionTypeApi.updatePositionType(id, data);
            message.success("Position type updated successfully");
            get().fetchPositionTypes();
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.detail || "Failed to update position type";
            message.error(errorMessage);
            throw error;
          }
        },
        deletePositionType: async (id) => {
          try {
            await positionTypeApi.deletePositionType(id);
            message.success("Position type deleted successfully");
            get().fetchPositionTypes();
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.detail || "Failed to delete position type";
            message.error(errorMessage);
            throw error;
          }
        },
        initializePositionTypes: async () => {
          try {
            await positionTypeApi.initializePositionTypes();
            message.success("Position types initialized successfully");
            get().fetchPositionTypes();
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.detail ||
              "Failed to initialize position types";
            message.error(errorMessage);
            throw error;
          }
        },
        setPage: (page) => {
          set((state) => {
            state.pagination.current = page;
          });
          get().fetchPositionTypes();
        },
        setPageSize: (pageSize) => {
          set((state) => {
            state.pagination.pageSize = pageSize;
            state.pagination.current = 1;
          });
          get().fetchPositionTypes();
        },
      }),
      { name: "position-types-store" },
    ),
  ),
);
