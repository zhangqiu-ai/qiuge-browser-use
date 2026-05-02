import fs from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import type {
  AiAssetCreate,
  AiConversationCreate,
  AiConversationUpdate,
  AiMessageCreate,
  AiMessageUpdate,
} from "../models/ai";
import { getStorageLayout } from "../utils/storagePaths";

const DEFAULT_CONVERSATION_TITLE = "新对话";
const MAX_TITLE_LENGTH = 80;

const sanitizeFileName = (name: string): string =>
  name
    .split("")
    .map((char) => (char.charCodeAt(0) < 32 ? "_" : char))
    .join("")
    .replace(/[<>:"/\\|?*]/g, "_")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120) || "ai-image.png";

const resolveExtension = (mimeType: string): string => {
  if (mimeType.includes("jpeg")) return ".jpg";
  if (mimeType.includes("webp")) return ".webp";
  if (mimeType.includes("gif")) return ".gif";
  return ".png";
};

export class AiService {
  private prisma: any;

  constructor(prisma: any) {
    this.prisma = prisma;
  }

  async listConversations(userId: string, includeArchived = false) {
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

  async getConversation(userId: string, conversationId: string) {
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

  async createConversation(userId: string, data: AiConversationCreate) {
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

  async updateConversation(
    userId: string,
    conversationId: string,
    data: AiConversationUpdate,
  ) {
    await this.assertConversationOwner(userId, conversationId);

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

  async deleteConversation(userId: string, conversationId: string) {
    await this.assertConversationOwner(userId, conversationId);
    await this.prisma.ai_conversation.delete({ where: { id: conversationId } });
    return { message: "conversation deleted" };
  }

  async createMessage(userId: string, data: AiMessageCreate) {
    await this.assertConversationOwner(userId, data.conversation_id);
    const message = await this.prisma.ai_message.create({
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
    await this.touchConversation(data.conversation_id);
    return message;
  }

  async updateMessage(
    userId: string,
    messageId: string,
    data: AiMessageUpdate,
  ) {
    const existing = await this.prisma.ai_message.findUnique({
      where: { id: messageId },
      include: { conversation: true },
    });
    if (!existing || existing.conversation.user_id !== userId) {
      throw new Error("message not found");
    }

    const updateData: Record<string, any> = {};
    if (data.content !== undefined) updateData.content = data.content;
    if (data.status !== undefined) updateData.status = data.status;
    if (data.provider_id !== undefined)
      updateData.provider_id = data.provider_id;
    if (data.model !== undefined) updateData.model = data.model;
    if (data.metadata !== undefined) updateData.metadata = data.metadata;

    if (data.truncate_after) {
      await this.prisma.ai_message.deleteMany({
        where: {
          conversation_id: existing.conversation_id,
          id: { not: existing.id },
          created_at: { gt: existing.created_at },
        },
      });
    }

    const message = await this.prisma.ai_message.update({
      where: { id: messageId },
      data: updateData,
    });
    await this.touchConversation(existing.conversation_id);
    return message;
  }

  async storeGeneratedAsset(
    userId: string,
    input: Omit<AiAssetCreate, "file_name" | "mime_type" | "relative_path"> & {
      file?: Express.Multer.File;
      file_name?: string;
      mime_type?: string;
    },
  ) {
    await this.assertConversationOwner(userId, input.conversation_id);
    if (input.message_id) {
      await this.assertMessageOwner(userId, input.message_id);
    }
    if (!input.file) {
      throw new Error("asset file is required");
    }

    const mimeType = input.mime_type || input.file.mimetype || "image/png";
    const extension =
      path.extname(input.file.originalname || "") || resolveExtension(mimeType);
    const safeName = sanitizeFileName(
      input.file_name || `ai-image-${Date.now()}${extension}`,
    );
    const date = new Date();
    const datePath = [
      String(date.getFullYear()),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("/");
    const relativePath = path.posix.join(
      datePath,
      `${randomUUID()}-${safeName}`,
    );
    const storageRoot = getStorageLayout().aiAssets;
    const absolutePath = path.resolve(storageRoot, relativePath);
    if (!absolutePath.startsWith(path.resolve(storageRoot))) {
      throw new Error("invalid asset path");
    }

    await fs.mkdir(path.dirname(absolutePath), { recursive: true });
    await fs.writeFile(absolutePath, input.file.buffer);

    const asset = await this.prisma.ai_asset.create({
      data: {
        conversation_id: input.conversation_id,
        message_id: input.message_id || null,
        user_id: userId,
        asset_type: input.asset_type || "image",
        mime_type: mimeType,
        file_name: safeName,
        relative_path: relativePath,
        prompt: input.prompt || null,
        provider_id: input.provider_id || null,
        model: input.model || null,
        metadata: input.metadata || {},
      },
    });
    await this.touchConversation(input.conversation_id);
    return asset;
  }

  async getAsset(userId: string, assetId: string) {
    const asset = await this.prisma.ai_asset.findFirst({
      where: { id: assetId, user_id: userId },
    });
    if (!asset) {
      throw new Error("asset not found");
    }
    return asset;
  }

  async resolveAssetPath(userId: string, assetId: string) {
    const asset = await this.getAsset(userId, assetId);
    const storageRoot = path.resolve(getStorageLayout().aiAssets);
    const absolutePath = path.resolve(storageRoot, asset.relative_path);
    if (!absolutePath.startsWith(storageRoot)) {
      throw new Error("invalid asset path");
    }
    return { asset, absolutePath };
  }

  private async assertConversationOwner(
    userId: string,
    conversationId: string,
  ) {
    const conversation = await this.prisma.ai_conversation.findFirst({
      where: { id: conversationId, user_id: userId },
      select: { id: true },
    });
    if (!conversation) {
      throw new Error("conversation not found");
    }
  }

  private async assertMessageOwner(userId: string, messageId: string) {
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

  private async touchConversation(conversationId: string) {
    await this.prisma.ai_conversation.update({
      where: { id: conversationId },
      data: { updated_at: new Date() },
    });
  }
}
