import { myAxios } from "../../../common/utils";
import { ApiResponse, CountResponse } from "../types";
import { Customer, CustomerQuery } from "./types";
import config from "../../../../config";

const { customer: customerApi } = config.apiPaths;

export const customerService = {
  getCustomers: async (
    params: CustomerQuery,
  ): Promise<CountResponse<Customer>> => {
    const response = await myAxios.get<CountResponse<Customer>>(
      customerApi.getCustomers,
      { params },
    );
    return response.data;
  },

  getCustomer: async (id: string) => {
    const url = customerApi.getCustomer.replace("{id}", id);
    const response = await myAxios.get<ApiResponse<Customer>>(url);
    return response.data;
  },

  createCustomer: async (data: Partial<Customer>) => {
    const response = await myAxios.post<ApiResponse<Customer>>(
      customerApi.createCustomer,
      data,
    );
    return response.data;
  },

  updateCustomer: async (id: string, data: Partial<Customer>) => {
    const url = customerApi.updateCustomer.replace("{id}", id);
    const response = await myAxios.put<ApiResponse<Customer>>(url, data);
    return response.data;
  },

  deleteCustomer: async (id: string) => {
    const url = customerApi.deleteCustomer.replace("{id}", id);
    const response = await myAxios.delete<ApiResponse<null>>(url);
    return response.data;
  },
};
