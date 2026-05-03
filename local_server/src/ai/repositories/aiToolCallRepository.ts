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
}
