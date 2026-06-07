import {
  buildSearchableDocument,
  matchSearchValues,
  splitSearchTokens,
  type SearchField,
} from "../../../shared/search";

export const SEARCH_INDEX_VERSION = "2026-06-07-pinyin-v1";

export type SearchEntityType =
  | "customer"
  | "mold"
  | "product"
  | "quotation"
  | "job_task"
  | "supplier"
  | "steel"
  | "plastic"
  | "project"
  | "mold_development"
  | "mold_modification"
  | "task_template"
  | "recurring_task"
  | "favorite"
  | "chat_message";

interface SearchEntityConfig {
  delegate: string;
  moduleKey?: string;
  primaryFields: string[];
  secondaryFields?: string[];
  contentFields?: string[];
  activeField?: string;
  ownerField?: string;
  titleField?: string;
  subtitleField?: string;
  baseWhere?: Record<string, unknown>;
}

const SEARCH_ENTITY_CONFIGS: Record<SearchEntityType, SearchEntityConfig> = {
  customer: {
    delegate: "customer",
    moduleKey: "customers_management",
    primaryFields: ["name", "tax_id"],
    secondaryFields: ["contact_name", "phone", "email", "address"],
    contentFields: ["notes"],
    activeField: "is_active",
    titleField: "name",
    subtitleField: "contact_name",
  },
  mold: {
    delegate: "mold",
    moduleKey: "molds_management",
    primaryFields: ["mold_number", "mold_name"],
    secondaryFields: ["mold_type", "location", "requirement_level", "status"],
    contentFields: ["technical_requirements", "shared_info", "notes"],
    activeField: "is_active",
    titleField: "mold_name",
    subtitleField: "mold_number",
  },
  product: {
    delegate: "product",
    moduleKey: "products_management",
    primaryFields: ["product_number", "product_name"],
    secondaryFields: ["product_type", "status"],
    contentFields: ["quality_requirements", "notes"],
    activeField: "is_active",
    titleField: "product_name",
    subtitleField: "product_number",
  },
  quotation: {
    delegate: "quotation",
    moduleKey: "quotations_management",
    primaryFields: ["quotation_number", "title"],
    secondaryFields: ["quotation_type", "status", "currency"],
    contentFields: ["notes", "terms_and_conditions"],
    titleField: "title",
    subtitleField: "quotation_number",
  },
  job_task: {
    delegate: "job_task",
    moduleKey: "regular_tasks",
    primaryFields: ["title"],
    secondaryFields: ["task_type", "priority", "status"],
    contentFields: ["task_content", "notes"],
    ownerField: "created_by_id",
    titleField: "title",
    subtitleField: "task_type",
  },
  supplier: {
    delegate: "supplier",
    moduleKey: "suppliers_management",
    primaryFields: ["name", "tax_id"],
    secondaryFields: ["contact_name", "phone", "email", "address"],
    contentFields: ["notes"],
    activeField: "is_active",
    titleField: "name",
    subtitleField: "contact_name",
  },
  steel: {
    delegate: "steel",
    moduleKey: "steels_management",
    primaryFields: ["material_code", "material_name"],
    secondaryFields: ["steel_type", "material_standard", "surface_treatment"],
    contentFields: ["notes"],
    activeField: "is_active",
    titleField: "material_name",
    subtitleField: "material_code",
  },
  plastic: {
    delegate: "plastic",
    moduleKey: "plastics_management",
    primaryFields: ["material_code", "material_name"],
    secondaryFields: ["plastic_type", "material_standard", "color"],
    contentFields: ["notes"],
    activeField: "is_active",
    titleField: "material_name",
    subtitleField: "material_code",
  },
  project: {
    delegate: "project",
    moduleKey: "projects_management",
    primaryFields: ["project_number", "name"],
    secondaryFields: ["project_type", "status"],
    contentFields: ["description"],
    titleField: "name",
    subtitleField: "project_number",
  },
  mold_development: {
    delegate: "mold_development",
    moduleKey: "mold_development",
    primaryFields: ["development_number", "stage"],
    secondaryFields: ["status"],
    contentFields: ["notes"],
    titleField: "development_number",
    subtitleField: "stage",
  },
  mold_modification: {
    delegate: "mold_modification",
    moduleKey: "mold_modification",
    primaryFields: ["modification_number", "reason_type"],
    secondaryFields: ["status", "verification_method"],
    contentFields: [
      "reason_description",
      "notes",
      "technical_requirements",
      "quality_standards",
    ],
    titleField: "modification_number",
    subtitleField: "reason_type",
  },
  task_template: {
    delegate: "task_template",
    moduleKey: "regular_tasks",
    primaryFields: ["name"],
    secondaryFields: ["category", "module_type"],
    contentFields: ["description", "template_data"],
    activeField: "is_active",
    ownerField: "created_by_id",
    titleField: "name",
    subtitleField: "category",
  },
  recurring_task: {
    delegate: "recurring_task",
    moduleKey: "recurring_tasks",
    primaryFields: ["title"],
    secondaryFields: ["task_type", "status", "recurrence_type"],
    contentFields: ["description", "task_content", "notes"],
    ownerField: "created_by_id",
    titleField: "title",
    subtitleField: "task_type",
  },
  favorite: {
    delegate: "favorite",
    moduleKey: "chat",
    primaryFields: ["title", "file_name"],
    secondaryFields: ["type"],
    contentFields: ["content"],
    ownerField: "user_id",
    titleField: "title",
    subtitleField: "file_name",
  },
  chat_message: {
    delegate: "chat_message",
    moduleKey: "chat",
    primaryFields: ["content", "file_name"],
    secondaryFields: ["message_type", "reference_type"],
    contentFields: ["reference_data"],
    titleField: "content",
    subtitleField: "file_name",
    baseWhere: { is_deleted: false, is_recalled: false },
  },
};

const toSearchText = (value: unknown): string => {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) return value.map(toSearchText).join(" ");
  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return "";
    }
  }
  return String(value);
};

const readField = (row: Record<string, unknown>, field: string): unknown =>
  row[field];

const collectFields = (
  row: Record<string, unknown>,
  fields: string[] = [],
): string[] => fields.map((field) => toSearchText(readField(row, field)));

const buildBucket = (values: string[]) => {
  const doc = buildSearchableDocument(values);
  return {
    text: doc.text,
    pinyin: doc.compactPinyinText,
    initials: doc.initialsText,
  };
};

const getDelegate = (prisma: any, delegateName: string) => prisma?.[delegateName];

const getSearchIndexDelegate = (prisma: any) =>
  prisma?.searchIndex || prisma?.search_index;

const getSearchIndexMetaDelegate = (prisma: any) =>
  prisma?.searchIndexMeta || prisma?.search_index_meta;

export const getSearchEntityConfig = (entityType: SearchEntityType) =>
  SEARCH_ENTITY_CONFIGS[entityType];

export const buildSearchIndexData = (
  entityType: SearchEntityType,
  row: Record<string, unknown>,
) => {
  const config = SEARCH_ENTITY_CONFIGS[entityType];
  const primary = buildBucket(collectFields(row, config.primaryFields));
  const secondary = buildBucket(collectFields(row, config.secondaryFields));
  const content = buildBucket(collectFields(row, config.contentFields));
  const isActive = config.activeField
    ? row[config.activeField] !== false
    : true;

  return {
    entity_type: entityType,
    entity_id: String(row.id || ""),
    module_key: config.moduleKey || null,
    owner_user_id: config.ownerField
      ? toSearchText(row[config.ownerField]) || null
      : null,
    title: config.titleField ? toSearchText(row[config.titleField]) : null,
    subtitle: config.subtitleField
      ? toSearchText(row[config.subtitleField])
      : null,
    primary_text: primary.text,
    primary_pinyin: primary.pinyin,
    primary_initials: primary.initials,
    secondary_text: secondary.text,
    secondary_pinyin: secondary.pinyin,
    secondary_initials: secondary.initials,
    content_text: content.text,
    content_pinyin: content.pinyin,
    content_initials: content.initials,
    is_active: isActive,
    source_updated_at:
      row.updated_at instanceof Date ? row.updated_at : new Date(),
  };
};

export const syncSearchIndexForRow = async (
  prisma: any,
  entityType: SearchEntityType,
  row: Record<string, unknown> | null | undefined,
) => {
  const searchIndex = getSearchIndexDelegate(prisma);
  if (!searchIndex || !row?.id) return;

  const data = buildSearchIndexData(entityType, row);
  await searchIndex.upsert({
    where: {
      entity_type_entity_id: {
        entity_type: data.entity_type,
        entity_id: data.entity_id,
      },
    },
    create: data,
    update: data,
  });
};

export const removeSearchIndexForEntity = async (
  prisma: any,
  entityType: SearchEntityType,
  entityId: string,
) => {
  const searchIndex = getSearchIndexDelegate(prisma);
  if (!searchIndex || !entityId) return;

  await searchIndex.deleteMany({
    where: { entity_type: entityType, entity_id: entityId },
  });
};

const indexFieldsForScore = (row: Record<string, unknown>): SearchField[] => [
  { value: row.primary_text, weight: 4 },
  { value: row.primary_pinyin, weight: 3 },
  { value: row.primary_initials, weight: 2.8 },
  { value: row.secondary_text, weight: 2 },
  { value: row.secondary_pinyin, weight: 1.6 },
  { value: row.secondary_initials, weight: 1.4 },
  { value: row.content_text, weight: 1 },
  { value: row.content_pinyin, weight: 0.8 },
  { value: row.content_initials, weight: 0.7 },
];

export const searchIndexedEntityIds = async (
  prisma: any,
  entityType: SearchEntityType,
  query: unknown,
  options: { ownerUserId?: string | null; includeInactive?: boolean } = {},
): Promise<string[] | null> => {
  if (splitSearchTokens(query).length === 0) return null;
  const searchIndex = getSearchIndexDelegate(prisma);
  if (!searchIndex) return null;

  const rows = await searchIndex.findMany({
    where: {
      entity_type: entityType,
      ...(options.includeInactive ? {} : { is_active: true }),
      ...(options.ownerUserId ? { owner_user_id: options.ownerUserId } : {}),
    },
    take: 10000,
  });

  if (!rows.length) return null;

  return rows
    .map((row: Record<string, unknown>, index: number) => ({
      id: String(row.entity_id || ""),
      index,
      result: matchSearchValues(indexFieldsForScore(row), query),
    }))
    .filter((item: { id: string; result: { matched: boolean } }) =>
      Boolean(item.id && item.result.matched),
    )
    .sort(
      (
        a: { result: { score: number }; index: number },
        b: { result: { score: number }; index: number },
      ) => b.result.score - a.result.score || a.index - b.index,
    )
    .map((item: { id: string }) => item.id);
};

export const sortRowsBySearchIds = <T extends { id?: string }>(
  rows: T[],
  ids: string[] | null,
): T[] => {
  if (!ids?.length) return rows;
  const order = new Map(ids.map((id, index) => [id, index]));
  return [...rows].sort((a, b) => {
    const left = order.get(String(a.id || "")) ?? Number.MAX_SAFE_INTEGER;
    const right = order.get(String(b.id || "")) ?? Number.MAX_SAFE_INTEGER;
    return left - right;
  });
};

export const rebuildSearchIndexes = async (prisma: any) => {
  const searchIndex = getSearchIndexDelegate(prisma);
  const meta = getSearchIndexMetaDelegate(prisma);
  if (!searchIndex || !meta) return;

  await searchIndex.deleteMany({});

  for (const [entityType, config] of Object.entries(
    SEARCH_ENTITY_CONFIGS,
  ) as Array<[SearchEntityType, SearchEntityConfig]>) {
    const delegate = getDelegate(prisma, config.delegate);
    if (!delegate?.findMany) continue;
    const rows = await delegate.findMany({ where: config.baseWhere || {} });
    for (const row of rows) {
      await syncSearchIndexForRow(prisma, entityType, row);
    }
  }

  await meta.upsert({
    where: { key: "search_index_version" },
    create: { key: "search_index_version", value: SEARCH_INDEX_VERSION },
    update: { value: SEARCH_INDEX_VERSION },
  });
};

export const ensureSearchIndexReady = async (prisma: any) => {
  const meta = getSearchIndexMetaDelegate(prisma);
  if (!meta) return;
  const row = await meta.findUnique({ where: { key: "search_index_version" } });
  if (row?.value === SEARCH_INDEX_VERSION) return;
  await rebuildSearchIndexes(prisma);
};
