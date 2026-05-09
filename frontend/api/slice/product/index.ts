import { myAxios } from "../../../common/utils";
import { ApiResponse, CountResponse } from "../types";
import {
  CreateProductRequest,
  Product,
  ProductQuery,
  UpdateProductRequest,
} from "./types";
import config from "../../../../config";

const { product: productApi } = config.apiPaths;

export const productService = {
  getProducts: async (params: ProductQuery) => {
    const { page, size, ...rest } = params;
    const skip = page && size ? (page - 1) * size : 0;
    const response = await myAxios.get<CountResponse<Product>>(
      productApi.getAll,
      {
        params: { ...rest, skip, limit: size },
      },
    );
    return response.data;
  },

  getProduct: async (id: string) => {
    const url = productApi.getOne.replace("{id}", id);
    const data = await myAxios.get<ApiResponse<Product>>(url);
    return data.data;
  },

  createProduct: async (data: CreateProductRequest) => {
    const res = await myAxios.post<ApiResponse<Product>>(
      productApi.create,
      data,
    );
    return res.data;
  },

  updateProduct: async (data: UpdateProductRequest) => {
    const url = productApi.update.replace("{id}", data.id);
    const res = await myAxios.put<ApiResponse<Product>>(url, data);
    return res.data;
  },

  deleteProduct: async (id: string) => {
    const url = productApi.delete.replace("{id}", id);
    const res = await myAxios.delete<ApiResponse<null>>(url);
    return res.data;
  },

  getProductStatuses: async () => {
    const response = await myAxios.get<Record<string, string>>(
      productApi.getStatuses,
    );
    return response.data;
  },

  // ==================== Version Management ====================

  createVersion: async (
    productId: string,
    params: { change_description?: string; change_type?: string },
  ) => {
    const url = productApi.createVersion.replace("{id}", productId);
    const response = await myAxios.post(url, params);
    return response.data;
  },

  getVersionHistory: async (productId: string) => {
    const url = productApi.getVersionHistory.replace("{id}", productId);
    const response = await myAxios.get(url);
    return response.data;
  },

  getVersionDetail: async (productId: string, versionId: string) => {
    const url = productApi.getVersionDetail
      .replace("{id}", productId)
      .replace("{versionId}", versionId);
    const response = await myAxios.get(url);
    return response.data;
  },

  restoreVersion: async (productId: string, versionId: string) => {
    const url = productApi.restoreVersion
      .replace("{id}", productId)
      .replace("{versionId}", versionId);
    const response = await myAxios.post(url);
    return response.data;
  },
};
