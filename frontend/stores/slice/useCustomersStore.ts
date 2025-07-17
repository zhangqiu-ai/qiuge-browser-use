import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import { message } from "antd";

import { customerService } from "../../api";
import type {
  Customer,
  CustomerQuery,
  CreateCustomerRequest,
  UpdateCustomerRequest,
} from "../../api/slice/customer/types";

interface CustomersState {
  customers: Customer[];
  count: number;
  isLoading: boolean;
  error: string | null;
  queryParams: CustomerQuery;
  fetchCustomers: (params: CustomerQuery) => Promise<void>;
  createCustomer: (data: CreateCustomerRequest) => Promise<void>;
  updateCustomer: (data: UpdateCustomerRequest) => Promise<void>;
  deleteCustomer: (id: string) => Promise<void>;
}

export const useCustomersStore = create<CustomersState>()(
  immer(
    devtools(
      (set, get) => ({
        customers: [],
        count: 0,
        isLoading: false,
        error: null,
        queryParams: {
          page: 1,
          size: 10,
        },
        fetchCustomers: async (params: CustomerQuery) => {
          set({ isLoading: true, error: null });
          try {
            const response = await customerService.getCustomers(params);
            if (response && response.data) {
              set({
                customers: response.data,
                count: response.count,
                queryParams: params,
              });
            }
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.message || "Failed to fetch customers";
            set({ error: errorMessage });
            message.error(errorMessage);
          } finally {
            set({ isLoading: false });
          }
        },
        createCustomer: async (data: CreateCustomerRequest) => {
          set({ isLoading: true });
          try {
            await customerService.createCustomer(data);
            message.success("客户创建成功");
            await get().fetchCustomers(get().queryParams);
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.message || "Failed to create customer";
            set({ error: errorMessage });
            message.error(errorMessage);
            throw error;
          } finally {
            set({ isLoading: false });
          }
        },
        updateCustomer: async (data: UpdateCustomerRequest) => {
          set({ isLoading: true });
          try {
            await customerService.updateCustomer(data.id, data);
            message.success("客户更新成功");
            await get().fetchCustomers(get().queryParams);
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.message || "Failed to update customer";
            set({ error: errorMessage });
            message.error(errorMessage);
            throw error;
          } finally {
            set({ isLoading: false });
          }
        },
        deleteCustomer: async (id: string) => {
          set({ isLoading: true });
          try {
            await customerService.deleteCustomer(id);
            message.success("客户删除成功");
            await get().fetchCustomers(get().queryParams);
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.message || "Failed to delete customer";
            set({ error: errorMessage });
            message.error(errorMessage);
          } finally {
            set({ isLoading: false });
          }
        },
      }),
      { name: "CustomersStore" },
    ),
  ),
);
