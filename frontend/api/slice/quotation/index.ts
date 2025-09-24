import { myAxios } from "../../../common/utils/slice/myAxios";
import config from "../../../../config";
import type {
  Quotation,
  QuotationQuery,
  CreateQuotationRequest,
  UpdateQuotationRequest,
} from "./types";
import type { ApiResponse, CountResponse } from "../types";

const { apiPaths } = config;

export const quotationService = {
  getQuotations: async (
    params: QuotationQuery,
  ): Promise<CountResponse<Quotation>> => {
    const response = await myAxios.get(apiPaths.quotation.getAll, { params });
    return response.data;
  },

  getQuotation: async (id: string): Promise<ApiResponse<Quotation>> => {
    const response = await myAxios.get(
      apiPaths.quotation.getOne.replace("{id}", id),
    );
    return response.data;
  },

  createQuotation: async (
    data: CreateQuotationRequest,
  ): Promise<ApiResponse<Quotation>> => {
    const response = await myAxios.post(apiPaths.quotation.create, data);
    return response.data;
  },

  updateQuotation: async (
    id: string,
    data: UpdateQuotationRequest,
  ): Promise<ApiResponse<Quotation>> => {
    const response = await myAxios.put(
      apiPaths.quotation.update.replace("{id}", id),
      data,
    );
    return response.data;
  },

  deleteQuotation: async (id: string): Promise<ApiResponse<void>> => {
    const response = await myAxios.delete(
      apiPaths.quotation.delete.replace("{id}", id),
    );
    return response.data;
  },

  approveQuotation: async (id: string): Promise<ApiResponse<Quotation>> => {
    const response = await myAxios.post(
      apiPaths.quotation.approve.replace("{id}", id),
    );
    return response.data;
  },

  rejectQuotation: async (
    id: string,
    reason: string,
  ): Promise<ApiResponse<Quotation>> => {
    const response = await myAxios.post(
      apiPaths.quotation.reject.replace("{id}", id),
      { reason },
    );
    return response.data;
  },

  acceptQuotation: async (id: string): Promise<ApiResponse<Quotation>> => {
    const response = await myAxios.post(
      apiPaths.quotation.accept.replace("{id}", id),
    );
    return response.data;
  },
};
