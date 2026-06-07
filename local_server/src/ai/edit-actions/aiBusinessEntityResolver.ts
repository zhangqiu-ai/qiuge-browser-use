import type { AiBusinessEntityCandidate } from "../../../../shared/ai";
import {
  AiBusinessEditRegistry,
  type AiBusinessEditEntityConfig,
} from "./aiBusinessEditRegistry";
import {
  searchIndexedEntityIds,
  sortRowsBySearchIds,
  type SearchEntityType,
} from "../../services/searchIndexService";

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

const asString = (value: unknown): string | undefined =>
  typeof value === "string" && value.trim() ? value.trim() : undefined;

const toIso = (value: unknown): string | null =>
  value instanceof Date ? value.toISOString() : null;

const preview = (value: unknown, maxLength = 160): string | null => {
  if (value === null || value === undefined) return null;
  const text =
    typeof value === "string" ? value.trim() : JSON.stringify(value).trim();
  if (!text) return null;
  return text.length > maxLength ? `${text.slice(0, maxLength)}...` : text;
};

export class AiBusinessEntityResolver {
  private registry = new AiBusinessEditRegistry();

  constructor(private prisma: any) {}

  private model(config: AiBusinessEditEntityConfig) {
    const model = this.prisma[config.prismaModel];
    if (!model)
      throw new Error(`unsupported business entity: ${config.entityType}`);
    return model;
  }

  private displayName(config: AiBusinessEditEntityConfig, record: any) {
    const parts = config.displayFields
      .map((field) => record?.[field])
      .filter(
        (value) =>
          value !== null && value !== undefined && String(value).trim(),
      )
      .map(String);
    return parts.join(" / ") || String(record?.id || "");
  }

  private toCandidate(
    config: AiBusinessEditEntityConfig,
    record: any,
    confidence = 0.8,
  ): AiBusinessEntityCandidate {
    return {
      entityType: config.entityType,
      id: String(record.id),
      displayName: this.displayName(config, record),
      confidence,
      summary: {
        id: record.id,
        displayName: this.displayName(config, record),
        status: record.status ?? null,
        isActive: record.is_active ?? null,
        updatedAt: toIso(record.updated_at),
      },
    };
  }

  async findById(entityType: string, id?: string | null) {
    if (!id) return null;
    const config = this.registry.getEntityConfig(entityType);
    if (!config) throw new Error(`unsupported business entity: ${entityType}`);
    return await this.model(config).findUnique({ where: { id } });
  }

  async findCandidateById(entityType: string, id?: string | null) {
    const record = await this.findById(entityType, id);
    if (!record) return null;
    const config = this.registry.getEntityConfig(entityType);
    if (!config) throw new Error(`unsupported business entity: ${entityType}`);
    return this.toCandidate(config, record, 1);
  }

  async resolve(input: {
    entityType: string;
    entityId?: string | null;
    keyword?: string | null;
    fields?: Record<string, unknown>;
    limit?: number;
    includeInactive?: boolean;
  }) {
    const config = this.registry.getEntityConfig(input.entityType);
    if (!config) {
      throw new Error(`unsupported business entity: ${input.entityType}`);
    }
    const model = this.model(config);
    const limit = Math.min(Math.max(Number(input.limit || 8), 1), 20);
    const fields = asRecord(input.fields);
    const keyword =
      asString(input.keyword) ||
      config.searchFields.map((field) => asString(fields[field])).find(Boolean);

    if (input.entityId) {
      const record = await model.findUnique({ where: { id: input.entityId } });
      return {
        entityType: input.entityType,
        candidates: record ? [this.toCandidate(config, record, 1)] : [],
        count: record ? 1 : 0,
        ambiguous: false,
        notFound: !record,
      };
    }

    const and: any[] = [];
    if (!input.includeInactive && config.activeField) {
      and.push({ [config.activeField]: true });
    }
    if (keyword) {
      const searchIds = await searchIndexedEntityIds(
        this.prisma,
        input.entityType as SearchEntityType,
        keyword,
        { includeInactive: Boolean(input.includeInactive) },
      );
      if (searchIds) {
        if (searchIds.length === 0) {
          return {
            entityType: input.entityType,
            candidates: [],
            count: 0,
            ambiguous: false,
            notFound: true,
            querySummary: preview(keyword || fields),
          };
        }
        and.push({ id: { in: searchIds } });
      } else {
        and.push({
          OR: config.searchFields.map((field) => ({
            [field]: { contains: keyword },
          })),
        });
      }
    }

    const where = and.length ? { AND: and } : {};
    const rawRows = await model.findMany({
      where,
      ...(keyword ? {} : { take: limit }),
      orderBy: config.defaultOrderBy || { updated_at: "desc" },
    });
    const searchIds = keyword
      ? await searchIndexedEntityIds(
          this.prisma,
          input.entityType as SearchEntityType,
          keyword,
          { includeInactive: Boolean(input.includeInactive) },
        )
      : null;
    const rows = searchIds
      ? sortRowsBySearchIds(rawRows, searchIds).slice(0, limit)
      : rawRows;
    const candidates = rows.map((record: any, index: number) =>
      this.toCandidate(
        config,
        record,
        index === 0 && rows.length === 1 ? 0.9 : 0.65,
      ),
    );
    return {
      entityType: input.entityType,
      candidates,
      count: candidates.length,
      ambiguous: candidates.length > 1,
      notFound: candidates.length === 0,
      querySummary: preview(keyword || fields),
    };
  }

  async findDuplicates(entityType: string, fields: Record<string, unknown>) {
    const config = this.registry.getEntityConfig(entityType);
    if (!config) return [];
    const checks = config.duplicateFields
      .map((field) => [field, asString(fields[field])] as const)
      .filter(([, value]) => Boolean(value));
    if (!checks.length) return [];
    const model = this.model(config);
    const rows = await model.findMany({
      where: {
        OR: checks.map(([field, value]) => ({ [field]: { contains: value } })),
      },
      take: 8,
      orderBy: config.defaultOrderBy || { updated_at: "desc" },
    });
    return rows.map((record: any) => this.toCandidate(config, record, 0.7));
  }
}
