import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import { message } from "antd";

import * as supplierApi from "../../api/slice/supplier";
import type {
  Supplier,
  SupplierCreate,
  SupplierUpdate,
  SupplierQuery,
} from "../../api/slice/supplier/types";

interface SuppliersState {
  suppliers: Supplier[];
  isLoading: boolean;
  error: string | null;
  pagination: {
    total: number;
    current: number;
    pageSize: number;
  };
  fetchSuppliers: (params?: SupplierQuery) => Promise<void>;
  createSupplier: (data: SupplierCreate) => Promise<void>;
  updateSupplier: (id: string, data: SupplierUpdate) => Promise<void>;
  deleteSupplier: (id: string) => Promise<void>;
  setPage: (page: number) => void;
  setPageSize: (pageSize: number) => void;
}

export const useSuppliersStore = create<SuppliersState>()(
  immer(
    devtools(
      (set, get) => ({
        suppliers: [],
        isLoading: false,
        error: null,
        pagination: {
          total: 0,
          current: 1,
          pageSize: 10,
        },
        fetchSuppliers: async (params) => {
          set({ isLoading: true, error: null });
          try {
            const { pagination } = get();
            const queryParams: SupplierQuery = {
              skip: (pagination.current - 1) * pagination.pageSize,
              limit: pagination.pageSize,
              ...params,
            };

            const response = await supplierApi.listSuppliers(queryParams);
            console.log("supplier response: ", response);
            set({
              suppliers: response.data,
              pagination: {
                ...pagination,
                total: response.count,
              },
              isLoading: false,
            });
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.detail || "Failed to fetch suppliers";
            set({ error: errorMessage, isLoading: false });
            message.error(errorMessage);
          }
        },
        createSupplier: async (data) => {
          try {
            await supplierApi.createSupplier(data);
            message.success("Supplier created successfully");
            get().fetchSuppliers();
          } catch (error: any) {
            console.error("创建供应商错误详情:", error);
            console.error("错误响应:", error.response?.data);

            let errorMessage = "Failed to create supplier";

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
        updateSupplier: async (id, data) => {
          try {
            await supplierApi.updateSupplier(id, data);
            message.success("Supplier updated successfully");
            get().fetchSuppliers();
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.detail || "Failed to update supplier";
            message.error(errorMessage);
            throw error;
          }
        },
        deleteSupplier: async (id) => {
          try {
            await supplierApi.deleteSupplier(id);
            message.success("Supplier deleted successfully");
            get().fetchSuppliers();
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.detail || "Failed to delete supplier";
            message.error(errorMessage);
            throw error;
          }
        },
        setPage: (page) => {
          set((state) => {
            state.pagination.current = page;
          });
          get().fetchSuppliers();
        },
        setPageSize: (pageSize) => {
          set((state) => {
            state.pagination.pageSize = pageSize;
            state.pagination.current = 1;
          });
          get().fetchSuppliers();
        },
      }),
      { name: "suppliers-store" },
    ),
  ),
);
