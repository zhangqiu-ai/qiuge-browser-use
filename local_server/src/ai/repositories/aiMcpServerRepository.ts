export class AiMcpServerRepository {
  constructor(private prisma: any) {}

  async listByUser(userId: string) {
    return await this.prisma.ai_mcp_server.findMany({
      where: { user_id: userId },
      orderBy: { updated_at: "desc" },
    });
  }
}
