import type {
  AiConversationCreate,
  AiConversationUpdate,
} from "../../models/ai";

const DEFAULT_CONVERSATION_TITLE = "新对话";
const MAX_TITLE_LENGTH = 80;

export class AiConversationRepository {
  constructor(private prisma: any) {}

  async listByUser(userId: string, includeArchived = false) {
    const where: Record<string, any> = { user_id: userId };
    if (!includeArchived) {
      where.is_archived = false;
    }

    const items = await this.prisma.ai_conversation.findMany({
      where,
      orderBy: { updated_at: "desc" },
      include: {
        messages: {
          orderBy: { created_at: "desc" },
          take: 1,
        },
      },
    });

    return { data: items, count: items.length };
  }

  async getByUser(userId: string, conversationId: string) {
    const conversation = await this.prisma.ai_conversation.findFirst({
      where: { id: conversationId, user_id: userId },
      include: {
        messages: {
          orderBy: { created_at: "asc" },
          include: { assets: true },
        },
        assets: {
          orderBy: { created_at: "asc" },
        },
      },
    });
    if (!conversation) {
      throw new Error("conversation not found");
    }
    return conversation;
  }

  async create(userId: string, data: AiConversationCreate) {
    const title = (data.title || DEFAULT_CONVERSATION_TITLE)
      .trim()
      .slice(0, MAX_TITLE_LENGTH);

    return await this.prisma.ai_conversation.create({
      data: {
        user_id: userId,
        title: title || DEFAULT_CONVERSATION_TITLE,
        provider_id: data.provider_id || null,
        model: data.model || null,
        mode: data.mode || "chat",
        metadata: data.metadata || {},
      },
    });
  }

  async update(
    userId: string,
    conversationId: string,
    data: AiConversationUpdate,
  ) {
    await this.assertOwner(userId, conversationId);

    const updateData: Record<string, any> = {};
    if (data.title !== undefined) {
      updateData.title =
        data.title.trim().slice(0, MAX_TITLE_LENGTH) ||
        DEFAULT_CONVERSATION_TITLE;
    }
    if (data.is_archived !== undefined)
      updateData.is_archived = data.is_archived;
    if (data.provider_id !== undefined)
      updateData.provider_id = data.provider_id;
    if (data.model !== undefined) updateData.model = data.model;
    if (data.mode !== undefined) updateData.mode = data.mode;
    if (data.status !== undefined) updateData.status = data.status;
    if (data.metadata !== undefined) updateData.metadata = data.metadata;

    return await this.prisma.ai_conversation.update({
      where: { id: conversationId },
      data: updateData,
    });
  }

  async delete(userId: string, conversationId: string) {
    await this.assertOwner(userId, conversationId);
    await this.prisma.ai_conversation.delete({ where: { id: conversationId } });
    return { message: "conversation deleted" };
  }

  async assertOwner(userId: string, conversationId: string) {
    const conversation = await this.prisma.ai_conversation.findFirst({
      where: { id: conversationId, user_id: userId },
      select: { id: true },
    });
    if (!conversation) {
      throw new Error("conversation not found");
    }
  }

  async touch(conversationId: string) {
    await this.prisma.ai_conversation.update({
      where: { id: conversationId },
      data: { updated_at: new Date() },
    });
  }
}
