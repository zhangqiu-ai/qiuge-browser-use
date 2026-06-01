import { myAxios } from "../../../common/utils/slice/myAxios";
import config from "../../../../config";
import type {
  Quotation,
  QuotationQuery,
  CreateQuotationRequest,
  UpdateQuotationRequest,
  QuotationCalculateRequest,
  QuotationCalculateResponse,
  QuotationAttachment,
  QuotationExportRecord,
  QuotationHistoryEntry,
  QuotationTemplate,
  QuotationTemplateQuery,
  QuotationTemplatesResponse,
  CreateQuotationTemplateRequest,
  UpdateQuotationTemplateRequest,
  QuotationTemplateValidationResult,
  QuotationTemplateSchema,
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

  createQuotation: async (data: CreateQuotationRequest): Promise<Quotation> => {
    const response = await myAxios.post(apiPaths.quotation.create, data);
    return response.data;
  },

  calculateQuotation: async (
    data: QuotationCalculateRequest,
  ): Promise<QuotationCalculateResponse> => {
    const response = await myAxios.post(apiPaths.quotation.calculate, data);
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

  submitQuotation: async (id: string): Promise<ApiResponse<Quotation>> => {
    const response = await myAxios.post(
      apiPaths.quotation.submit.replace("{id}", id),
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

  expireQuotation: async (id: string): Promise<ApiResponse<Quotation>> => {
    const response = await myAxios.post(
      apiPaths.quotation.expire.replace("{id}", id),
    );
    return response.data;
  },

  cancelQuotation: async (
    id: string,
    reason?: string,
  ): Promise<ApiResponse<Quotation>> => {
    const response = await myAxios.post(
      apiPaths.quotation.cancel.replace("{id}", id),
      { reason },
    );
    return response.data;
  },

  getQuotationHistory: async (id: string): Promise<QuotationHistoryEntry[]> => {
    const response = await myAxios.get(
      apiPaths.quotation.history.replace("{id}", id),
    );
    return response.data;
  },

  createQuotationExport: async (
    id: string,
    payload: { export_type: "pdf" | "excel"; file_name?: string },
  ): Promise<QuotationExportRecord> => {
    const response = await myAxios.post(
      apiPaths.quotation.exports.replace("{id}", id),
      payload,
    );
    return response.data;
  },

  uploadAttachment: async (
    id: string,
    file: File,
  ): Promise<QuotationAttachment> => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await myAxios.post(
      apiPaths.quotation.uploadAttachment.replace("{id}", id),
      formData,
      { headers: { "Content-Type": "multipart/form-data" } },
    );
    return response.data;
  },

  deleteAttachment: async (
    id: string,
    attachmentId: string,
  ): Promise<{ message: string }> => {
    const response = await myAxios.delete(
      apiPaths.quotation.deleteAttachment
        .replace("{id}", id)
        .replace("{attachmentId}", attachmentId),
    );
    return response.data;
  },

  downloadAttachment: async (
    fileUrl: string,
  ): Promise<{ blob: Blob; fileName?: string }> => {
    const response = await myAxios.get(fileUrl, { responseType: "blob" });
    const disposition = response.headers["content-disposition"];
    const match = /filename\*=UTF-8''([^;]+)/i.exec(disposition || "");
    return {
      blob: response.data,
      fileName: match?.[1] ? decodeURIComponent(match[1]) : undefined,
    };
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

  validateTemplate: async (
    schema: QuotationTemplateSchema,
  ): Promise<QuotationTemplateValidationResult> => {
    const response = await myAxios.post(
      "/api/v1/quotation-templates/validate",
      {
        schema,
      },
    );
    return response.data;
  },

  calculatePreview: async (
    payload: QuotationCalculateRequest & { template_id: string },
  ): Promise<{
    template_id: string;
    total_field_id: string;
    total: number;
    calculated: Record<string, number>;
    errors: string[];
  }> => {
    const response = await myAxios.post(
      "/api/v1/quotation-templates/calculate",
      payload,
    );
    return response.data;
  },

  copyTemplate: async (
    id: string,
    name: string,
  ): Promise<QuotationTemplate> => {
    const response = await myAxios.post(
      `/api/v1/quotation-templates/${id}/copy`,
      { name },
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
