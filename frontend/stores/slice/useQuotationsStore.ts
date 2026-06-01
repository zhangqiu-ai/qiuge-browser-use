import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import { quotationService, quotationTemplateService } from "../../api";
import type {
  Quotation,
  QuotationQuery,
  CreateQuotationRequest,
  UpdateQuotationRequest,
  QuotationCalculateRequest,
  QuotationCalculateResponse,
  QuotationTemplate,
  QuotationTemplateQuery,
  CreateQuotationTemplateRequest,
  UpdateQuotationTemplateRequest,
  QuotationTemplateSchema,
  QuotationTemplateValidationResult,
} from "../../api/slice/quotation/types";
import { message } from "antd";

interface QuotationsState {
  quotations: Quotation[];
  templates: QuotationTemplate[];
  templateCount: number;
  count: number;
  isLoading: boolean;
  error: string | null;
  queryParams: QuotationQuery;
  fetchQuotations: (params: QuotationQuery) => Promise<void>;
  fetchTemplates: (params?: QuotationTemplateQuery) => Promise<void>;
  createTemplate: (payload: CreateQuotationTemplateRequest) => Promise<void>;
  updateTemplate: (
    id: string,
    payload: UpdateQuotationTemplateRequest,
  ) => Promise<void>;
  deleteTemplate: (id: string) => Promise<void>;
  restoreDefaultTemplates: () => Promise<void>;
  validateTemplate: (
    schema: QuotationTemplateSchema,
  ) => Promise<QuotationTemplateValidationResult>;
  copyTemplate: (id: string, name: string) => Promise<void>;
  calculateQuotation: (
    data: QuotationCalculateRequest,
  ) => Promise<QuotationCalculateResponse>;
  createQuotation: (data: CreateQuotationRequest) => Promise<Quotation>;
  updateQuotation: (data: UpdateQuotationRequest) => Promise<void>;
  deleteQuotation: (id: string) => Promise<void>;
  submitQuotation: (id: string) => Promise<void>;
  approveQuotation: (id: string) => Promise<void>;
  rejectQuotation: (id: string, reason: string) => Promise<void>;
  acceptQuotation: (id: string) => Promise<void>;
  expireQuotation: (id: string) => Promise<void>;
  cancelQuotation: (id: string, reason?: string) => Promise<void>;
  createQuotationExport: (
    id: string,
    payload: { export_type: "pdf" | "excel"; file_name?: string },
  ) => Promise<void>;
  uploadAttachment: (id: string, file: File) => Promise<void>;
  deleteAttachment: (id: string, attachmentId: string) => Promise<void>;
}

export const useQuotationsStore = create<QuotationsState>()(
  immer(
    devtools(
      (set, get) => ({
        quotations: [],
        templates: [],
        templateCount: 0,
        count: 0,
        isLoading: false,
        error: null,
        queryParams: {
          page: 1,
          size: 10,
        },
        fetchQuotations: async (params: QuotationQuery) => {
          set({ isLoading: true, error: null });
          try {
            const response = await quotationService.getQuotations(params);
            if (response && response.data) {
              set({
                quotations: response.data,
                count: response.count,
                queryParams: params,
              });
            }
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.log || "Failed to fetch quotations";
            set({ error: errorMessage });
            console.error(errorMessage);
          } finally {
            set({ isLoading: false });
          }
        },
        fetchTemplates: async (
          params: QuotationTemplateQuery = { page: 1, size: 100 },
        ) => {
          try {
            const response =
              await quotationTemplateService.getTemplates(params);
            set({ templates: response.data, templateCount: response.count });
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.log || "获取报价模板失败";
            set({ error: errorMessage });
            console.error(errorMessage);
          }
        },
        createTemplate: async (payload: CreateQuotationTemplateRequest) => {
          set({ isLoading: true });
          try {
            await quotationTemplateService.createTemplate(payload);
            message.success("模板创建成功");
            await get().fetchTemplates();
          } catch (error: any) {
            const errorMessage = error.response?.data?.error || "模板创建失败";
            set({ error: errorMessage });
            message.error(errorMessage);
            throw error;
          } finally {
            set({ isLoading: false });
          }
        },
        updateTemplate: async (
          id: string,
          payload: UpdateQuotationTemplateRequest,
        ) => {
          set({ isLoading: true });
          try {
            await quotationTemplateService.updateTemplate(id, payload);
            message.success("模板更新成功");
            await get().fetchTemplates();
          } catch (error: any) {
            const errorMessage = error.response?.data?.error || "模板更新失败";
            set({ error: errorMessage });
            message.error(errorMessage);
            throw error;
          } finally {
            set({ isLoading: false });
          }
        },
        deleteTemplate: async (id: string) => {
          set({ isLoading: true });
          try {
            await quotationTemplateService.deleteTemplate(id);
            message.success("模板删除成功");
            await get().fetchTemplates();
          } catch (error: any) {
            const errorMessage = error.response?.data?.error || "模板删除失败";
            set({ error: errorMessage });
            message.error(errorMessage);
            throw error;
          } finally {
            set({ isLoading: false });
          }
        },
        restoreDefaultTemplates: async () => {
          set({ isLoading: true });
          try {
            await quotationTemplateService.restoreDefaults();
            message.success("已恢复默认模板");
            await get().fetchTemplates();
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.error || "恢复默认模板失败";
            set({ error: errorMessage });
            message.error(errorMessage);
            throw error;
          } finally {
            set({ isLoading: false });
          }
        },
        validateTemplate: async (schema: QuotationTemplateSchema) =>
          await quotationTemplateService.validateTemplate(schema),
        copyTemplate: async (id: string, name: string) => {
          set({ isLoading: true });
          try {
            await quotationTemplateService.copyTemplate(id, name);
            message.success("模板复制成功");
            await get().fetchTemplates();
          } catch (error: any) {
            const errorMessage = error.response?.data?.error || "模板复制失败";
            set({ error: errorMessage });
            message.error(errorMessage);
            throw error;
          } finally {
            set({ isLoading: false });
          }
        },
        calculateQuotation: async (data: QuotationCalculateRequest) =>
          await quotationService.calculateQuotation(data),
        createQuotation: async (data: CreateQuotationRequest) => {
          set({ isLoading: true });
          try {
            const createdQuotation =
              await quotationService.createQuotation(data);
            message.success("报价单创建成功");
            await get().fetchQuotations(get().queryParams);
            return createdQuotation;
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.message || "Failed to create quotation";
            set({ error: errorMessage });
            message.error(errorMessage);
            throw error;
          } finally {
            set({ isLoading: false });
          }
        },
        updateQuotation: async (data: UpdateQuotationRequest) => {
          set({ isLoading: true });
          try {
            await quotationService.updateQuotation(data.id, data);
            message.success("报价单更新成功");
            await get().fetchQuotations(get().queryParams);
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.message || "Failed to update quotation";
            set({ error: errorMessage });
            message.error(errorMessage);
            throw error;
          } finally {
            set({ isLoading: false });
          }
        },
        deleteQuotation: async (id: string) => {
          set({ isLoading: true });
          try {
            await quotationService.deleteQuotation(id);
            message.success("报价单删除成功");
            await get().fetchQuotations(get().queryParams);
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.message || "Failed to delete quotation";
            set({ error: errorMessage });
            message.error(errorMessage);
          } finally {
            set({ isLoading: false });
          }
        },
        submitQuotation: async (id: string) => {
          set({ isLoading: true });
          try {
            await quotationService.submitQuotation(id);
            message.success("报价单已提交审核");
            await get().fetchQuotations(get().queryParams);
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.error || "Failed to submit quotation";
            set({ error: errorMessage });
            message.error(errorMessage);
            throw error;
          } finally {
            set({ isLoading: false });
          }
        },
        approveQuotation: async (id: string) => {
          set({ isLoading: true });
          try {
            await quotationService.approveQuotation(id);
            message.success("报价单已审核通过");
            await get().fetchQuotations(get().queryParams);
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.message || "Failed to approve quotation";
            set({ error: errorMessage });
            message.error(errorMessage);
            throw error;
          } finally {
            set({ isLoading: false });
          }
        },
        rejectQuotation: async (id: string, reason: string) => {
          set({ isLoading: true });
          try {
            await quotationService.rejectQuotation(id, reason);
            message.success("报价单已拒绝");
            await get().fetchQuotations(get().queryParams);
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.message || "Failed to reject quotation";
            set({ error: errorMessage });
            message.error(errorMessage);
            throw error;
          } finally {
            set({ isLoading: false });
          }
        },
        acceptQuotation: async (id: string) => {
          set({ isLoading: true });
          try {
            await quotationService.acceptQuotation(id);
            message.success("报价单已接受");
            await get().fetchQuotations(get().queryParams);
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.message || "Failed to accept quotation";
            set({ error: errorMessage });
            message.error(errorMessage);
            throw error;
          } finally {
            set({ isLoading: false });
          }
        },
        expireQuotation: async (id: string) => {
          set({ isLoading: true });
          try {
            await quotationService.expireQuotation(id);
            message.success("报价单已标记过期");
            await get().fetchQuotations(get().queryParams);
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.error || "Failed to expire quotation";
            set({ error: errorMessage });
            message.error(errorMessage);
            throw error;
          } finally {
            set({ isLoading: false });
          }
        },
        cancelQuotation: async (id: string, reason?: string) => {
          set({ isLoading: true });
          try {
            await quotationService.cancelQuotation(id, reason);
            message.success("报价单已取消");
            await get().fetchQuotations(get().queryParams);
          } catch (error: any) {
            const errorMessage =
              error.response?.data?.error || "Failed to cancel quotation";
            set({ error: errorMessage });
            message.error(errorMessage);
            throw error;
          } finally {
            set({ isLoading: false });
          }
        },
        createQuotationExport: async (
          id: string,
          payload: { export_type: "pdf" | "excel"; file_name?: string },
        ) => {
          try {
            await quotationService.createQuotationExport(id, payload);
          } catch (error: any) {
            const errorMessage = error.response?.data?.error || "导出记录失败";
            message.error(errorMessage);
            throw error;
          }
        },
        uploadAttachment: async (id: string, file: File) => {
          set({ isLoading: true });
          try {
            await quotationService.uploadAttachment(id, file);
            message.success("附件上传成功");
            await get().fetchQuotations(get().queryParams);
          } catch (error: any) {
            const errorMessage = error.response?.data?.error || "附件上传失败";
            set({ error: errorMessage });
            message.error(errorMessage);
            throw error;
          } finally {
            set({ isLoading: false });
          }
        },
        deleteAttachment: async (id: string, attachmentId: string) => {
          set({ isLoading: true });
          try {
            await quotationService.deleteAttachment(id, attachmentId);
            message.success("附件已删除");
            await get().fetchQuotations(get().queryParams);
          } catch (error: any) {
            const errorMessage = error.response?.data?.error || "附件删除失败";
            set({ error: errorMessage });
            message.error(errorMessage);
            throw error;
          } finally {
            set({ isLoading: false });
          }
        },
      }),
      { name: "QuotationsStore" },
    ),
  ),
);
