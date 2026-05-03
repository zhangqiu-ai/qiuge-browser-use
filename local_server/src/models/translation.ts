export type TranslationLanguage =
  | "auto"
  | "zh-CN"
  | "en-US"
  | "ja-JP"
  | "ko-KR";

export interface TranslationRecordCreate {
  source_text: string;
  translated_text: string;
  source_language?: string | null;
  target_language: TranslationLanguage;
  provider_id?: string | null;
  model?: string | null;
  from_cache?: boolean;
  metadata?: Record<string, any>;
}

export interface TranslationCacheLookup {
  source_text: string;
  source_language?: string | null;
  target_language: TranslationLanguage;
  provider_id: string;
  model: string;
  prompt_version: string;
}

export interface TranslationCacheUpsert extends TranslationCacheLookup {
  translated_text: string;
  metadata?: Record<string, any>;
  max_entries?: number;
}
