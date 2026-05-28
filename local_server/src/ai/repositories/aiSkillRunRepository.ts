export class AiSkillRunRepository {
  constructor(private prisma: any) {}

  async createReserved(userId: string, input: Record<string, any>) {
    return await this.prisma.ai_skill_run.create({
      data: {
        user_id: userId,
        skill_id: input.skill_id,
        execution_mode: input.execution_mode || "byok-local",
        status: input.status || "reserved",
        input: input.input || {},
        output: input.output || {},
        error: input.error ?? null,
        metadata: input.metadata || {},
      },
    });
  }

  async updateByUser(userId: string, id: string, input: Record<string, any>) {
    const result = await this.prisma.ai_skill_run.updateMany({
      where: { id, user_id: userId },
      data: {
        status: input.status,
        output: input.output ?? undefined,
        error: input.error ?? null,
        metadata: input.metadata ?? undefined,
      },
    });
    if (!result.count) throw new Error("skill run not found");
    return await this.prisma.ai_skill_run.findFirst({
      where: { id, user_id: userId },
    });
  }
}
