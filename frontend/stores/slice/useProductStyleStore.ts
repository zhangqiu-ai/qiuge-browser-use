import { create } from "zustand";
import { message } from "antd";
import { productStyleService } from "../../api/slice/product-style";
import {
  ProductStyle,
  ProductStyleQuery,
  CreateProductStyleRequest,
  UpdateProductStyleRequest,
  AddProductsToStyleRequest,
  UpdateProductInStyleRequest,
} from "../../api/slice/product-style/types";

interface ProductStyleState {
  styles: ProductStyle[];
  count: number;
  isLoading: boolean;
  error: string | null;
  queryParams: ProductStyleQuery;
  fetchStyles: (params: ProductStyleQuery) => Promise<void>;
  createStyle: (data: CreateProductStyleRequest) => Promise<void>;
  updateStyle: (data: UpdateProductStyleRequest) => Promise<void>;
  deleteStyle: (id: string) => Promise<void>;
  addProducts: (
    styleId: string,
    data: AddProductsToStyleRequest,
  ) => Promise<void>;
  removeProduct: (styleId: string, productId: string) => Promise<void>;
  updateProduct: (
    styleId: string,
    productId: string,
    data: UpdateProductInStyleRequest,
  ) => Promise<void>;
}

export const useProductStyleStore = create<ProductStyleState>((set, get) => ({
  styles: [],
  count: 0,
  isLoading: false,
  error: null,
  queryParams: { is_active: true },

  fetchStyles: async (params) => {
    set({ isLoading: true, error: null, queryParams: params });
    try {
      const { data, count } = await productStyleService.getStyles(params);
      set({ styles: data, count, isLoading: false });
    } catch (error: any) {
      const errorMessage =
        error.response?.data?.error || "Failed to fetch product styles";
      message.error(errorMessage);
      set({ error: errorMessage, isLoading: false });
    }
  },

  createStyle: async (data) => {
    try {
      await productStyleService.createStyle(data);
      message.success("款式创建成功");
      await get().fetchStyles(get().queryParams);
    } catch (error: any) {
      const errorMessage =
        error.response?.data?.error || "Failed to create product style";
      message.error(errorMessage);
      throw new Error(errorMessage);
    }
  },

  updateStyle: async (data) => {
    try {
      await productStyleService.updateStyle(data);
      message.success("款式更新成功");
      await get().fetchStyles(get().queryParams);
    } catch (error: any) {
      const errorMessage =
        error.response?.data?.error || "Failed to update product style";
      message.error(errorMessage);
      throw new Error(errorMessage);
    }
  },

  deleteStyle: async (id) => {
    try {
      await productStyleService.deleteStyle(id);
      message.success("款式删除成功");
      await get().fetchStyles(get().queryParams);
    } catch (error: any) {
      const errorMessage =
        error.response?.data?.error || "Failed to delete product style";
      message.error(errorMessage);
      throw new Error(errorMessage);
    }
  },

  addProducts: async (styleId, data) => {
    try {
      await productStyleService.addProducts(styleId, data);
      message.success("产品添加成功");
      await get().fetchStyles(get().queryParams);
    } catch (error: any) {
      const errorMessage =
        error.response?.data?.error || "Failed to add products";
      message.error(errorMessage);
      throw new Error(errorMessage);
    }
  },

  removeProduct: async (styleId, productId) => {
    try {
      await productStyleService.removeProduct(styleId, productId);
      message.success("产品移除成功");
      await get().fetchStyles(get().queryParams);
    } catch (error: any) {
      const errorMessage =
        error.response?.data?.error || "Failed to remove product";
      message.error(errorMessage);
      throw new Error(errorMessage);
    }
  },

  updateProduct: async (styleId, productId, data) => {
    try {
      await productStyleService.updateProduct(styleId, productId, data);
      message.success("产品更新成功");
      await get().fetchStyles(get().queryParams);
    } catch (error: any) {
      const errorMessage =
        error.response?.data?.error || "Failed to update product";
      message.error(errorMessage);
      throw new Error(errorMessage);
    }
  },
}));
