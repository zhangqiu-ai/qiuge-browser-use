import { createHash } from "crypto";
import type {
  TranslationCacheLookup,
  TranslationCacheUpsert,
  TranslationRecordCreate,
} from "../models/translation";

const DEFAULT_CACHE_LIMIT = 5000;
const MAX_TEXT_LENGTH = 12000;

const normalizeText = (value: string): string =>
  value
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .trim();

const truncateText = (value: string): string =>
  value.length > MAX_TEXT_LENGTH ? value.slice(0, MAX_TEXT_LENGTH) : value;

const createCacheKey = (
  userId: string,
  input: TranslationCacheLookup,
): string =>
  createHash("sha256")
    .update(
      JSON.stringify({
        userId,
        providerId: input.provider_id,
        model: input.model,
        sourceLanguage: input.source_language || "auto",
        targetLanguage: input.target_language,
        promptVersion: input.prompt_version,
        sourceText: normalizeText(input.source_text),
      }),
    )
    .digest("hex");

export class TranslationService {
  private prisma: any;

  constructor(prisma: any) {
    this.prisma = prisma;
  }

  async listHistory(userId: string, query?: string, limit = 80) {
    const safeLimit = Math.min(Math.max(Number(limit) || 80, 1), 200);
    const keyword = query?.trim();
    const where: Record<string, any> = { user_id: userId };
    if (keyword) {
      where.OR = [
        { source_text: { contains: keyword } },
        { translated_text: { contains: keyword } },
      ];
    }

    const data = await this.prisma.translation_record.findMany({
      where,
      orderBy: { created_at: "desc" },
      take: safeLimit,
    });
    return { data, count: data.length };
  }

  async createRecord(userId: string, data: TranslationRecordCreate) {
    const sourceText = truncateText(normalizeText(data.source_text || ""));
    const translatedText = truncateText(
      normalizeText(data.translated_text || ""),
    );
    if (!sourceText || !translatedText) {
      throw new Error("translation text is required");
    }

    return await this.prisma.translation_record.create({
      data: {
        user_id: userId,
        source_text: sourceText,
        translated_text: translatedText,
        source_language: data.source_language || null,
        target_language: data.target_language,
        provider_id: data.provider_id || null,
        model: data.model || null,
        from_cache: Boolean(data.from_cache),
        metadata: data.metadata || {},
      },
    });
  }

  async deleteRecord(userId: string, id: string) {
    const existing = await this.prisma.translation_record.findFirst({
      where: { id, user_id: userId },
    });
    if (!existing) {
      throw new Error("translation record not found");
    }
    await this.prisma.translation_record.delete({ where: { id } });
    return { message: "translation record deleted" };
  }

  async clearHistory(userId: string) {
    const result = await this.prisma.translation_record.deleteMany({
      where: { user_id: userId },
    });
    return { deleted: result.count };
  }

  async lookupCache(userId: string, input: TranslationCacheLookup) {
    const cacheKey = createCacheKey(userId, input);
    const entry = await this.prisma.translation_cache.findUnique({
      where: {
        user_id_cache_key: {
          user_id: userId,
          cache_key: cacheKey,
        },
      },
    });
    if (!entry) {
      return { hit: false, cache_key: cacheKey, data: null };
    }

    const data = await this.prisma.translation_cache.update({
      where: { id: entry.id },
      data: {
        hit_count: entry.hit_count + 1,
        last_used_at: new Date(),
      },
    });
    return { hit: true, cache_key: cacheKey, data };
  }

  async upsertCache(userId: string, input: TranslationCacheUpsert) {
    const sourceText = truncateText(normalizeText(input.source_text || ""));
    const translatedText = truncateText(
      normalizeText(input.translated_text || ""),
    );
    if (!sourceText || !translatedText) {
      throw new Error("translation cache text is required");
    }

    const cacheKey = createCacheKey(userId, input);
    const data = await this.prisma.translation_cache.upsert({
      where: {
        user_id_cache_key: {
          user_id: userId,
          cache_key: cacheKey,
        },
      },
      create: {
        user_id: userId,
        cache_key: cacheKey,
        source_text: sourceText,
        translated_text: translatedText,
        source_language: input.source_language || null,
        target_language: input.target_language,
        provider_id: input.provider_id,
        model: input.model,
        prompt_version: input.prompt_version,
        metadata: input.metadata || {},
        last_used_at: new Date(),
      },
      update: {
        translated_text: translatedText,
        source_language: input.source_language || null,
        target_language: input.target_language,
        provider_id: input.provider_id,
        model: input.model,
        prompt_version: input.prompt_version,
        metadata: input.metadata || {},
        last_used_at: new Date(),
      },
    });
    await this.enforceCacheLimit(userId, input.max_entries);
    return data;
  }

  private async enforceCacheLimit(userId: string, maxEntries?: number) {
    const limit = Math.min(
      Math.max(Number(maxEntries) || DEFAULT_CACHE_LIMIT, 100),
      20000,
    );
    const count = await this.prisma.translation_cache.count({
      where: { user_id: userId },
    });
    if (count <= limit) return;

    const stale = await this.prisma.translation_cache.findMany({
      where: { user_id: userId },
      orderBy: { last_used_at: "asc" },
      take: count - limit,
      select: { id: true },
    });
    if (stale.length === 0) return;

    await this.prisma.translation_cache.deleteMany({
      where: { id: { in: stale.map((item: { id: string }) => item.id) } },
    });
  }
}
