import { myAxios } from "../../../common/utils";
import {
  CreateProductStyleRequest,
  UpdateProductStyleRequest,
  ProductStyleQuery,
  AddProductsToStyleRequest,
  UpdateProductInStyleRequest,
} from "./types";
import config from "../../../../config";

const { productStyle: productStyleApi } = config.apiPaths;

export const productStyleService = {
  getStyles: async (params: ProductStyleQuery) => {
    const { page, size, ...rest } = params;
    const skip = page && size ? (page - 1) * size : 0;
    const response = await myAxios.get(productStyleApi.getAll, {
      params: { ...rest, skip, limit: size },
    });
    return response.data;
  },

  getStyleById: async (id: string) => {
    const url = productStyleApi.getOne.replace("{id}", id);
    const data = await myAxios.get(url);
    return data.data;
  },

  createStyle: async (data: CreateProductStyleRequest) => {
    const res = await myAxios.post(productStyleApi.create, data);
    return res.data;
  },

  updateStyle: async (data: UpdateProductStyleRequest) => {
    const url = productStyleApi.update.replace("{id}", data.id);
    const res = await myAxios.put(url, data);
    return res.data;
  },

  deleteStyle: async (id: string) => {
    const url = productStyleApi.delete.replace("{id}", id);
    const res = await myAxios.delete(url);
    return res.data;
  },

  addProducts: async (styleId: string, data: AddProductsToStyleRequest) => {
    const url = productStyleApi.addProducts.replace("{id}", styleId);
    const res = await myAxios.post(url, data);
    return res.data;
  },

  removeProduct: async (styleId: string, productId: string) => {
    const url = productStyleApi.removeProduct
      .replace("{id}", styleId)
      .replace("{productId}", productId);
    const res = await myAxios.delete(url);
    return res.data;
  },

  updateProduct: async (
    styleId: string,
    productId: string,
    data: UpdateProductInStyleRequest,
  ) => {
    const url = productStyleApi.updateProduct
      .replace("{id}", styleId)
      .replace("{productId}", productId);
    const res = await myAxios.put(url, data);
    return res.data;
  },
};
