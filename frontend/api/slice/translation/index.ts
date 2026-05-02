import { myAxios } from "../../../common/utils";
import type {
  TranslationCacheEntry,
  TranslationLanguage,
  TranslationRecord,
} from "../../../types";

export interface TranslationHistoryResponse {
  data: TranslationRecord[];
  count: number;
}

export interface TranslationCacheLookupResponse {
  hit: boolean;
  cache_key: string;
  data: TranslationCacheEntry | null;
}

export const translationApi = {
  listHistory: async (params?: {
    query?: string;
    limit?: number;
  }): Promise<TranslationHistoryResponse> => {
    const response = await myAxios.get("/api/v1/translations/history", {
      params,
    });
    return response.data;
  },

  createRecord: async (payload: {
    source_text: string;
    translated_text: string;
    source_language?: string | null;
    target_language: TranslationLanguage;
    provider_id?: string | null;
    model?: string | null;
    from_cache?: boolean;
    metadata?: Record<string, any>;
  }): Promise<TranslationRecord> => {
    const response = await myAxios.post(
      "/api/v1/translations/records",
      payload,
    );
    return response.data;
  },

  deleteRecord: async (id: string): Promise<void> => {
    await myAxios.delete(`/api/v1/translations/history/${id}`);
  },

  clearHistory: async (): Promise<{ deleted: number }> => {
    const response = await myAxios.delete("/api/v1/translations/history");
    return response.data;
  },

  lookupCache: async (payload: {
    source_text: string;
    source_language?: string | null;
    target_language: TranslationLanguage;
    provider_id: string;
    model: string;
    prompt_version: string;
  }): Promise<TranslationCacheLookupResponse> => {
    const response = await myAxios.post(
      "/api/v1/translations/cache/lookup",
      payload,
    );
    return response.data;
  },

  upsertCache: async (payload: {
    source_text: string;
    translated_text: string;
    source_language?: string | null;
    target_language: TranslationLanguage;
    provider_id: string;
    model: string;
    prompt_version: string;
    max_entries?: number;
    metadata?: Record<string, any>;
  }): Promise<TranslationCacheEntry> => {
    const response = await myAxios.post(
      "/api/v1/translations/cache/upsert",
      payload,
    );
    return response.data;
  },
};
