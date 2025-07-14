import { create } from "zustand";
import { customerService } from "../../api";
import { Customer } from "../../api/slice/customer/types";

interface CustomerState {
  customers: Customer[];
  fetchCustomers: () => Promise<void>;
}

export const useCustomerStore = create<CustomerState>((set) => ({
  customers: [],
  fetchCustomers: async () => {
    try {
      const response = await customerService.getCustomers({
        page: 1,
        size: 999,
      });
      set({ customers: response.data });
    } catch (error) {
      console.error("Failed to fetch customers:", error);
    }
  },
}));
