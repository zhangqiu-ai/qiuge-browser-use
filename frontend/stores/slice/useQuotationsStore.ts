import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import { quotationService, quotationTemplateService } from "../../api";
import type {
  Quotation,
  QuotationQuery,
  CreateQuotationRequest,
  UpdateQuotationRequest,
  QuotationTemplate,
  QuotationTemplateQuery,
  CreateQuotationTemplateRequest,
  UpdateQuotationTemplateRequest,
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
  createQuotation: (data: CreateQuotationRequest) => Promise<void>;
  updateQuotation: (data: UpdateQuotationRequest) => Promise<void>;
  deleteQuotation: (id: string) => Promise<void>;
  approveQuotation: (id: string) => Promise<void>;
  rejectQuotation: (id: string, reason: string) => Promise<void>;
  acceptQuotation: (id: string) => Promise<void>;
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
              error.response?.data?.message || "Failed to fetch quotations";
            set({ error: errorMessage });
            message.error(errorMessage);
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
              error.response?.data?.error || "获取报价模板失败";
            set({ error: errorMessage });
            message.error(errorMessage);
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
        createQuotation: async (data: CreateQuotationRequest) => {
          set({ isLoading: true });
          try {
            await quotationService.createQuotation(data);
            message.success("报价单创建成功");
            await get().fetchQuotations(get().queryParams);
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
      }),
      { name: "QuotationsStore" },
    ),
  ),
);
