import { create } from "zustand";
import { message } from "antd";
import { productService } from "../../api";
import {
  Product,
  ProductQuery,
  CreateProductRequest,
  UpdateProductRequest,
} from "../../api/slice/product/types";

interface ProductsState {
  products: Product[];
  count: number;
  isLoading: boolean;
  error: string | null;
  queryParams: ProductQuery;
  productStatuses: Record<string, string>;
  fetchProducts: (params: ProductQuery) => Promise<void>;
  createProduct: (data: CreateProductRequest) => Promise<void>;
  updateProduct: (
    data: UpdateProductRequest & { mold_id?: string | null },
    options?: { silent?: boolean },
  ) => Promise<Product>;
  deleteProduct: (id: string) => Promise<void>;
  fetchProductStatuses: () => Promise<void>;
  setQueryParams: (params: ProductQuery) => void;
}

export const useProductsStore = create<ProductsState>((set, get) => ({
  products: [],
  count: 0,
  isLoading: false,
  error: null,
  queryParams: { page: 1, size: 10, is_active: true },
  productStatuses: {},
  setQueryParams: (params) => {
    set({ queryParams: { ...get().queryParams, ...params } });
  },

  fetchProducts: async (params) => {
    set({ isLoading: true, error: null, queryParams: params });
    try {
      const { data, count } = await productService.getProducts(params);
      set({ products: data, count, isLoading: false });
    } catch (error: any) {
      const errorMessage =
        error.response?.data?.detail || "Failed to fetch products";
      message.error(errorMessage);
      set({ error: errorMessage, isLoading: false });
    }
  },

  createProduct: async (data) => {
    try {
      await productService.createProduct(data);
      message.success("Product created successfully");
      await get().fetchProducts(get().queryParams);
    } catch (error: any) {
      const errorMessage =
        error.response?.data?.detail || "Failed to create product";
      message.error(errorMessage);
      throw new Error(errorMessage);
    }
  },

  updateProduct: async (data, options) => {
    try {
      console.log("更新产品数据:", data);
      const result = await productService.updateProduct(data);
      console.log("产品更新API返回:", result);
      if (!options?.silent) {
        message.success("Product updated successfully");
        await get().fetchProducts(get().queryParams);
      }
      return result.data;
    } catch (error: any) {
      const errorMessage =
        error.response?.data?.detail || "Failed to update product";
      message.error(errorMessage);
      throw new Error(errorMessage);
    }
  },

  deleteProduct: async (id) => {
    try {
      await productService.deleteProduct(id);
      message.success("Product deleted successfully");
      await get().fetchProducts(get().queryParams);
    } catch (error: any) {
      const errorMessage =
        error.response?.data?.detail || "Failed to delete product";
      message.error(errorMessage);
      throw new Error(errorMessage);
    }
  },

  fetchProductStatuses: async () => {
    try {
      const statuses = await productService.getProductStatuses();
      set({ productStatuses: statuses });
    } catch (error: any) {
      message.error("Failed to fetch product statuses");
    }
  },
}));
