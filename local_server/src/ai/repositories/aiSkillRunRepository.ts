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
        metadata: input.metadata || {},
      },
    });
  }
}
