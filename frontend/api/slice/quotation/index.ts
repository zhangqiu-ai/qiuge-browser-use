import { myAxios } from "../../../common/utils";
import { ApiResponse, CountResponse } from "../types";
import { Quotation, QuotationQuery } from "./types";
import config from "../../../../config";

const { quotation: quotationApi } = config.apiPaths;

export const quotationService = {
  getQuotations: async (
    params: QuotationQuery,
  ): Promise<CountResponse<Quotation>> => {
    const response = await myAxios.get<CountResponse<Quotation>>(
      quotationApi.getAll,
      { params },
    );
    return response.data;
  },

  getQuotation: async (id: string) => {
    const url = quotationApi.getOne.replace("{id}", id);
    const response = await myAxios.get<ApiResponse<Quotation>>(url);
    return response.data;
  },

  createQuotation: async (data: Partial<Quotation>) => {
    const response = await myAxios.post<ApiResponse<Quotation>>(
      quotationApi.create,
      data,
    );
    return response.data;
  },

  updateQuotation: async (id: string, data: Partial<Quotation>) => {
    const url = quotationApi.update.replace("{id}", id);
    const response = await myAxios.put<ApiResponse<Quotation>>(url, data);
    return response.data;
  },

  deleteQuotation: async (id: string) => {
    const url = quotationApi.delete.replace("{id}", id);
    const response = await myAxios.delete<ApiResponse<null>>(url);
    return response.data;
  },
};
