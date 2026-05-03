import type { AiMessageCreate, AiMessageUpdate } from "../../models/ai";

export class AiMessageRepository {
  constructor(private prisma: any) {}

  async create(data: AiMessageCreate) {
    return await this.prisma.ai_message.create({
      data: {
        conversation_id: data.conversation_id,
        role: data.role,
        content: data.content,
        status: data.status || "completed",
        provider_id: data.provider_id || null,
        model: data.model || null,
        metadata: data.metadata || {},
      },
    });
  }

  async findWithConversation(messageId: string) {
    return await this.prisma.ai_message.findUnique({
      where: { id: messageId },
      include: { conversation: true },
    });
  }

  async update(messageId: string, data: Record<string, any>) {
    return await this.prisma.ai_message.update({
      where: { id: messageId },
      data,
    });
  }

  async deleteAfter(existingMessage: any) {
    await this.prisma.ai_message.deleteMany({
      where: {
        conversation_id: existingMessage.conversation_id,
        id: { not: existingMessage.id },
        created_at: { gt: existingMessage.created_at },
      },
    });
  }

  async assertOwner(userId: string, messageId: string) {
    const message = await this.prisma.ai_message.findFirst({
      where: {
        id: messageId,
        conversation: { user_id: userId },
      },
      select: { id: true },
    });
    if (!message) {
      throw new Error("message not found");
    }
  }

  buildUpdateData(data: AiMessageUpdate): Record<string, any> {
    const updateData: Record<string, any> = {};
    if (data.content !== undefined) updateData.content = data.content;
    if (data.status !== undefined) updateData.status = data.status;
    if (data.provider_id !== undefined)
      updateData.provider_id = data.provider_id;
    if (data.model !== undefined) updateData.model = data.model;
    if (data.metadata !== undefined) updateData.metadata = data.metadata;
    return updateData;
  }
}
