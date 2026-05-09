export class AiUsageRepository {
  constructor(private prisma: any) {}

  async create(userId: string, input: Record<string, any>) {
    return await this.prisma.ai_usage.create({
      data: {
        user_id: userId,
        execution_mode: input.execution_mode || "byok-local",
        capability: input.capability || "chat",
        provider_id: input.provider_id || null,
        model: input.model || null,
        status: input.status || "reserved",
        error: input.error || null,
        metadata: input.metadata || {},
      },
    });
  }

  async createReserved(userId: string, input: Record<string, any>) {
    return await this.create(userId, { ...input, status: "reserved" });
  }

  async updateByUser(userId: string, id: string, input: Record<string, any>) {
    const result = await this.prisma.ai_usage.updateMany({
      where: {
        id,
        user_id: userId,
      },
      data: {
        status: input.status,
        input_tokens: input.input_tokens ?? undefined,
        output_tokens: input.output_tokens ?? undefined,
        cost_micros: input.cost_micros ?? undefined,
        error: input.error ?? null,
        metadata: input.metadata ?? undefined,
      },
    });
    if (!result.count) {
      throw new Error("usage record not found");
    }
    return await this.prisma.ai_usage.findFirst({
      where: {
        id,
        user_id: userId,
      },
    });
  }
}
