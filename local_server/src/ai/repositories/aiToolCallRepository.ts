export class AiToolCallRepository {
  constructor(private prisma: any) {}

  async createReserved(userId: string, input: Record<string, any>) {
    return await this.prisma.ai_tool_call.create({
      data: {
        user_id: userId,
        tool_id: input.tool_id,
        execution_mode: input.execution_mode || "byok-local",
        status: input.status || "reserved",
        input: input.input || {},
        output: input.output || {},
        requires_confirmation: Boolean(input.requires_confirmation),
        metadata: input.metadata || {},
      },
    });
  }

  async updateByUser(userId: string, id: string, input: Record<string, any>) {
    const result = await this.prisma.ai_tool_call.updateMany({
      where: {
        id,
        user_id: userId,
      },
      data: {
        status: input.status,
        output: input.output ?? undefined,
        error: input.error ?? null,
        confirmed_at: input.confirmed_at ?? undefined,
        metadata: input.metadata ?? undefined,
      },
    });
    if (!result.count) {
      throw new Error("tool call not found");
    }
    return await this.prisma.ai_tool_call.findFirst({
      where: {
        id,
        user_id: userId,
      },
    });
  }
}
