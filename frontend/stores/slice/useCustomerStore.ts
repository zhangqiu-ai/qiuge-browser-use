import { create } from "zustand";
import { message } from "antd";
import { customerService } from "../../api";
import {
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
}

interface CustomersActions {
  fetchCustomers: (params: CustomerQuery) => Promise<void>;
  createCustomer: (data: CreateCustomerRequest) => Promise<void>;
  updateCustomer: (data: UpdateCustomerRequest) => Promise<void>;
  deleteCustomer: (id: string) => Promise<void>;
  setQueryParams: (params: CustomerQuery) => void;
}

export const useCustomerStore = create<CustomersState & CustomersActions>(
  (set, get) => ({
    customers: [],
    count: 0,
    isLoading: false,
    error: null,
    queryParams: { page: 1, size: 10 },

    setQueryParams: (params: CustomerQuery) => {
      set({ queryParams: { ...get().queryParams, ...params } });
    },

    fetchCustomers: async (params: CustomerQuery) => {
      set({ isLoading: true, error: null });
      try {
        const response = await customerService.getCustomers(params);
        set({
          customers: response.data,
          count: response.count,
          isLoading: false,
          queryParams: params,
        });
      } catch (err: any) {
        set({
          isLoading: false,
          error: err.message || "Failed to fetch customers.",
        });
        message.error(err.message || "Failed to fetch customers.");
      }
    },

    createCustomer: async (data: CreateCustomerRequest) => {
      set({ isLoading: true });
      try {
        await customerService.createCustomer(data);
        message.success("Customer created successfully.");
        await get().fetchCustomers(get().queryParams);
      } catch (err: any) {
        set({ error: err.message });
        message.error(err.message || "Failed to create customer.");
      } finally {
        set({ isLoading: false });
      }
    },

    updateCustomer: async (data: UpdateCustomerRequest) => {
      set({ isLoading: true });
      try {
        await customerService.updateCustomer(data.id, data);
        message.success("Customer updated successfully.");
        await get().fetchCustomers(get().queryParams);
      } catch (err: any) {
        set({ error: err.message });
        message.error(err.message || "Failed to update customer.");
      } finally {
        set({ isLoading: false });
      }
    },

    deleteCustomer: async (id: string) => {
      set({ isLoading: true });
      try {
        await customerService.deleteCustomer(id);
        message.success("Customer deleted successfully.");
        await get().fetchCustomers(get().queryParams);
      } catch (err: any) {
        set({ error: err.message });
        message.error(err.message || "Failed to delete customer.");
      } finally {
        set({ isLoading: false });
      }
    },
  }),
);
