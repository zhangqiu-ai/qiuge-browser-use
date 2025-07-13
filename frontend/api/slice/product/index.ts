import { myAxios } from "../../../common/utils";
import { ApiResponse, CountResponse } from "../types";
import { Product, ProductQuery } from "./types";
import config from "../../../../config";

const { product: productApi } = config.apiPaths;

export const productService = {
  getProducts: async (
    params: ProductQuery,
  ): Promise<CountResponse<Product>> => {
    const response = await myAxios.get<CountResponse<Product>>(
      productApi.getAll,
      { params },
    );
    return response.data;
  },

  getProduct: async (id: string) => {
    const url = productApi.getOne.replace("{id}", id);
    const response = await myAxios.get<ApiResponse<Product>>(url);
    return response.data;
  },

  createProduct: async (data: Partial<Product>) => {
    const response = await myAxios.post<ApiResponse<Product>>(
      productApi.create,
      data,
    );
    return response.data;
  },

  updateProduct: async (id: string, data: Partial<Product>) => {
    const url = productApi.update.replace("{id}", id);
    const response = await myAxios.put<ApiResponse<Product>>(url, data);
    return response.data;
  },

  deleteProduct: async (id: string) => {
    const url = productApi.delete.replace("{id}", id);
    const response = await myAxios.delete<ApiResponse<null>>(url);
    return response.data;
  },
};
