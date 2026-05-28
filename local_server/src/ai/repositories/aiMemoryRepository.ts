import {
  normalizeJsonFields,
  normalizeJsonRecords,
  toDate,
} from "./jsonRecordHelpers";

const MEMORY_JSON_FIELDS = ["structured_value", "tags", "metadata"];

const normalizeMemory = (record: any) =>
  normalizeJsonFields(record, MEMORY_JSON_FIELDS);

const buildMemoryData = (userId: string, input: Record<string, any>) => ({
  user_id: userId,
  workspace_id: input.workspace_id ?? null,
  server_profile_id: input.server_profile_id ?? null,
  scope: input.scope || "user",
  category: input.category,
  status: input.status || "candidate",
  content_text: input.content_text,
  structured_value: input.structured_value || {},
  source_type: input.source_type ?? null,
  source_id: input.source_id ?? null,
  conversation_id: input.conversation_id ?? null,
  message_id: input.message_id ?? null,
  sensitivity: input.sensitivity || "normal",
  tags: input.tags || [],
  confirmed_at: toDate(input.confirmed_at),
  last_used_at: toDate(input.last_used_at),
  expires_at: toDate(input.expires_at),
  metadata: input.metadata || {},
});

const buildMemoryUpdateData = (input: Record<string, any>) => {
  const data: Record<string, any> = {};
  for (const key of [
    "workspace_id",
    "server_profile_id",
    "scope",
    "category",
    "status",
    "content_text",
    "structured_value",
    "source_type",
    "source_id",
    "conversation_id",
    "message_id",
    "sensitivity",
    "tags",
    "metadata",
  ]) {
    if (input[key] !== undefined) data[key] = input[key];
  }
  for (const key of ["confirmed_at", "last_used_at", "expires_at"]) {
    if (input[key] !== undefined) data[key] = toDate(input[key]);
  }
  return data;
};

export class AiMemoryRepository {
  constructor(private prisma: any) {}

  async listByUser(
    userId: string,
    filters: {
      status?: string;
      category?: string;
      workspace_id?: string;
      server_profile_id?: string;
      limit?: number;
    } = {},
  ) {
    const limit = Math.min(Math.max(Number(filters.limit || 50), 1), 200);
    const records = await this.prisma.ai_memory_entry.findMany({
      where: {
        user_id: userId,
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.category ? { category: filters.category } : {}),
        ...(filters.workspace_id ? { workspace_id: filters.workspace_id } : {}),
        ...(filters.server_profile_id
          ? { server_profile_id: filters.server_profile_id }
          : {}),
      },
      orderBy: { updated_at: "desc" },
      take: limit,
    });
    return normalizeJsonRecords(records, MEMORY_JSON_FIELDS);
  }

  async getByUser(userId: string, memoryId: string) {
    const record = await this.prisma.ai_memory_entry.findFirst({
      where: { id: memoryId, user_id: userId },
    });
    if (!record) throw new Error("memory entry not found");
    return normalizeMemory(record);
  }

  async create(userId: string, input: Record<string, any>) {
    const record = await this.prisma.ai_memory_entry.create({
      data: buildMemoryData(userId, input),
    });
    return normalizeMemory(record);
  }

  async updateByUser(
    userId: string,
    memoryId: string,
    input: Record<string, any>,
  ) {
    const result = await this.prisma.ai_memory_entry.updateMany({
      where: { id: memoryId, user_id: userId },
      data: buildMemoryUpdateData(input),
    });
    if (!result.count) throw new Error("memory entry not found");
    return await this.getByUser(userId, memoryId);
  }

  async confirmByUser(userId: string, memoryId: string) {
    return await this.updateByUser(userId, memoryId, {
      status: "active",
      confirmed_at: new Date(),
    });
  }

  async markUsed(userId: string, memoryId: string) {
    return await this.updateByUser(userId, memoryId, {
      last_used_at: new Date(),
    });
  }

  async deleteByUser(userId: string, memoryId: string) {
    return await this.updateByUser(userId, memoryId, {
      status: "deleted",
    });
  }
}
