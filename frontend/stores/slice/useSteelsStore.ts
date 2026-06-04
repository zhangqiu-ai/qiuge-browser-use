import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import { message } from "antd";

import * as steelApi from "../../api/slice/steel";
import * as supplierApi from "../../api/slice/supplier";
import type {
  Steel,
  SteelCreate,
  SteelUpdate,
  SteelQuery,
  SteelStatus,
} from "../../api/slice/steel/types";
import type { Supplier } from "../../api/slice/supplier/types";

interface SteelsState {
  steels: Steel[];
  isLoading: boolean;
  error: string | null;
  pagination: {
    total: number;
    current: number;
    pageSize: number;
  };
  queryParams: SteelQuery;
  steelTypes: string[];
  steelStatuses: SteelStatus[];
  suppliers: Supplier[];
  isLoadingTypes: boolean;
  isLoadingStatuses: boolean;
  isLoadingSuppliers: boolean;
  fetchSteels: (params?: SteelQuery) => Promise<void>;
  createSteel: (data: SteelCreate) => Promise<void>;
  updateSteel: (id: string, data: SteelUpdate) => Promise<void>;
  deleteSteel: (id: string) => Promise<void>;
  fetchSteelTypes: () => Promise<void>;
  fetchSteelStatuses: () => Promise<void>;
  fetchSuppliers: () => Promise<void>;
  setPage: (page: number) => void;
  setPageSize: (pageSize: number) => void;
}

export const useSteelsStore = create<SteelsState>()(
  immer(
    devtools(
      (set, get) => ({
        steels: [],
        isLoading: false,
        error: null,
        pagination: {
          total: 0,
          current: 1,
          pageSize: 10,
        },
        queryParams: {},
        steelTypes: [],
        steelStatuses: [],
        suppliers: [],
        isLoadingTypes: false,
        isLoadingStatuses: false,
        isLoadingSuppliers: false,
        fetchSteels: async (params) => {
          set({ isLoading: true, error: null });
          try {
            const { pagination } = get();
            const isOneOffRequest =
              params?.skip !== undefined || params?.limit !== undefined;
            const shouldResetPage = !isOneOffRequest && params !== undefined;
            const pageForRequest = shouldResetPage ? 1 : pagination.current;
            const mergedQueryParams = isOneOffRequest
              ? params || {}
              : { ...get().queryParams, ...params };
            const queryParams: SteelQuery = isOneOffRequest
              ? mergedQueryParams
              : {
                  ...mergedQueryParams,
                  skip: (pageForRequest - 1) * pagination.pageSize,
                  limit: pagination.pageSize,
                };

            const response = await steelApi.listSteels(queryParams);
            set({
              steels: response.data,
              queryParams: isOneOffRequest
                ? get().queryParams
                : mergedQueryParams,
              pagination: {
                ...pagination,
                current: pageForRequest,
                total: response.count,
              },
              isLoading: false,
            });
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.detail || "Failed to fetch steels";
            set({ error: errorMessage, isLoading: false });
            message.error(errorMessage);
          }
        },
        createSteel: async (data) => {
          try {
            await steelApi.createSteel(data);
            message.success("Steel created successfully");
            get().fetchSteels();
          } catch (error: any) {
            console.error("创建钢料错误详情:", error);
            console.error("错误响应:", error.response?.data);

            let errorMessage = "Failed to create steel";

            if (error.response?.data?.detail) {
              // 如果detail是数组（Pydantic验证错误）
              if (Array.isArray(error.response.data.detail)) {
                const validationErrors = error.response.data.detail
                  .map((err: any) => `${err.loc?.join(".")}: ${err.msg}`)
                  .join("; ");
                errorMessage = `Validation errors: ${validationErrors}`;
              } else {
                errorMessage = error.response.data.detail;
              }
            }

            message.error(errorMessage);
            throw error;
          }
        },
        updateSteel: async (id, data) => {
          try {
            await steelApi.updateSteel(id, data);
            message.success("Steel updated successfully");
            get().fetchSteels();
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.detail || "Failed to update steel";
            message.error(errorMessage);
            throw error;
          }
        },
        deleteSteel: async (id) => {
          try {
            await steelApi.deleteSteel(id);
            message.success("Steel deleted successfully");
            get().fetchSteels();
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.detail || "Failed to delete steel";
            message.error(errorMessage);
            throw error;
          }
        },
        fetchSteelTypes: async () => {
          set({ isLoadingTypes: true });
          try {
            const response = await steelApi.getSteelTypes();
            set({ steelTypes: response.steel_types, isLoadingTypes: false });
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.detail || "Failed to fetch steel types";
            message.error(errorMessage);
            set({ isLoadingTypes: false });
          }
        },
        fetchSteelStatuses: async () => {
          set({ isLoadingStatuses: true });
          try {
            const response = await steelApi.getSteelStatuses();
            set({ steelStatuses: response.statuses, isLoadingStatuses: false });
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.detail || "Failed to fetch steel statuses";
            message.error(errorMessage);
            set({ isLoadingStatuses: false });
          }
        },
        fetchSuppliers: async () => {
          set({ isLoadingSuppliers: true });
          try {
            const suppliers = await supplierApi.listSuppliersSimple();
            set({ suppliers, isLoadingSuppliers: false });
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.detail || "Failed to fetch suppliers";
            message.error(errorMessage);
            set({ isLoadingSuppliers: false });
          }
        },
        setPage: (page) => {
          set((state) => {
            state.pagination.current = page;
          });
          get().fetchSteels();
        },
        setPageSize: (pageSize) => {
          set((state) => {
            state.pagination.pageSize = pageSize;
            state.pagination.current = 1;
          });
          get().fetchSteels();
        },
      }),
      { name: "steels-store" },
    ),
  ),
);
