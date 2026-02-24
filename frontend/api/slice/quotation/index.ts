import { myAxios } from "../../../common/utils/slice/myAxios";
import config from "../../../../config";
import type {
  Quotation,
  QuotationQuery,
  CreateQuotationRequest,
  UpdateQuotationRequest,
  QuotationTemplate,
  QuotationTemplateQuery,
  QuotationTemplatesResponse,
  CreateQuotationTemplateRequest,
  UpdateQuotationTemplateRequest,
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

export const quotationTemplateService = {
  getTemplates: async (
    params: QuotationTemplateQuery = {},
  ): Promise<QuotationTemplatesResponse> => {
    const response = await myAxios.get("/api/v1/quotation-templates", {
      params,
    });
    return response.data;
  },

  getTemplate: async (id: string): Promise<QuotationTemplate> => {
    const response = await myAxios.get(`/api/v1/quotation-templates/${id}`);
    return response.data;
  },

  createTemplate: async (
    payload: CreateQuotationTemplateRequest,
  ): Promise<QuotationTemplate> => {
    const response = await myAxios.post("/api/v1/quotation-templates", payload);
    return response.data;
  },

  updateTemplate: async (
    id: string,
    payload: UpdateQuotationTemplateRequest,
  ): Promise<QuotationTemplate> => {
    const response = await myAxios.put(
      `/api/v1/quotation-templates/${id}`,
      payload,
    );
    return response.data;
  },

  deleteTemplate: async (id: string): Promise<ApiResponse<void>> => {
    const response = await myAxios.delete(`/api/v1/quotation-templates/${id}`);
    return response.data;
  },

  restoreDefaults: async (): Promise<{
    message: string;
    template_id: string;
  }> => {
    const response = await myAxios.post(
      "/api/v1/quotation-templates/restore-defaults",
    );
    return response.data;
  },
};
