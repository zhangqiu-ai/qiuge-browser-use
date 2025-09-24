import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import { message } from "antd";

import * as positionApi from "../../api/slice/position";
import type {
  Position,
  PositionCreate,
  PositionUpdate,
  PositionQuery,
} from "../../api/slice/position/types";

interface PositionsState {
  positions: Position[];
  isLoading: boolean;
  error: string | null;
  pagination: {
    total: number;
    current: number;
    pageSize: number;
  };
  fetchPositions: (params?: PositionQuery) => Promise<void>;
  createPosition: (data: PositionCreate) => Promise<void>;
  updatePosition: (id: string, data: PositionUpdate) => Promise<void>;
  deletePosition: (id: string) => Promise<void>;
  setPage: (page: number) => void;
  setPageSize: (pageSize: number) => void;
}

export const usePositionsStore = create<PositionsState>()(
  immer(
    devtools(
      (set, get) => ({
        positions: [],
        isLoading: false,
        error: null,
        pagination: {
          total: 0,
          current: 1,
          pageSize: 10,
        },
        fetchPositions: async (params) => {
          set({ isLoading: true, error: null });
          try {
            const { pagination } = get();
            const queryParams: PositionQuery = {
              skip: (pagination.current - 1) * pagination.pageSize,
              limit: pagination.pageSize,
              ...params,
            };

            const response = await positionApi.listPositions(queryParams);
            console.log("position response: ", response);
            set({
              positions: response.data,
              pagination: {
                ...pagination,
                total: response.count,
              },
              isLoading: false,
            });
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.detail || "Failed to fetch positions";
            set({ error: errorMessage, isLoading: false });
            message.error(errorMessage);
          }
        },
        createPosition: async (data) => {
          try {
            await positionApi.createPosition(data);
            message.success("Position created successfully");
            get().fetchPositions();
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.detail || "Failed to create position";
            message.error(errorMessage);
            throw error;
          }
        },
        updatePosition: async (id, data) => {
          try {
            await positionApi.updatePosition(id, data);
            message.success("Position updated successfully");
            get().fetchPositions();
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.detail || "Failed to update position";
            message.error(errorMessage);
            throw error;
          }
        },
        deletePosition: async (id) => {
          try {
            await positionApi.deletePosition(id);
            message.success("Position deleted successfully");
            get().fetchPositions();
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.detail || "Failed to delete position";
            message.error(errorMessage);
            throw error;
          }
        },
        setPage: (page) => {
          set((state) => {
            state.pagination.current = page;
          });
          get().fetchPositions();
        },
        setPageSize: (pageSize) => {
          set((state) => {
            state.pagination.pageSize = pageSize;
            state.pagination.current = 1;
          });
          get().fetchPositions();
        },
      }),
      { name: "positions-store" },
    ),
  ),
);
