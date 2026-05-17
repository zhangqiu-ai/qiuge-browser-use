import fs from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import type {
  AiAssetCreate,
  AiConversationCreate,
  AiConversationUpdate,
  AiMessageCreate,
  AiMessageUpdate,
  AiUsageCreate,
  AiUsageUpdate,
} from "../models/ai";
import {
  AiAssetRepository,
  AiConversationRepository,
  AiMessageRepository,
  AiUsageRepository,
} from "../ai/repositories";
import { getStorageLayout } from "../utils/storagePaths";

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
  private conversations: AiConversationRepository;
  private messages: AiMessageRepository;
  private assets: AiAssetRepository;
  private usage: AiUsageRepository;

  constructor(prisma: any) {
    this.prisma = prisma;
    this.conversations = new AiConversationRepository(prisma);
    this.messages = new AiMessageRepository(prisma);
    this.assets = new AiAssetRepository(prisma);
    this.usage = new AiUsageRepository(prisma);
  }

  getClient(): any {
    return this.prisma;
  }

  async listConversations(userId: string, includeArchived = false) {
    return await this.conversations.listByUser(userId, includeArchived);
  }

  async getConversation(userId: string, conversationId: string) {
    return await this.conversations.getByUser(userId, conversationId);
  }

  async createConversation(userId: string, data: AiConversationCreate) {
    return await this.conversations.create(userId, data);
  }

  async updateConversation(
    userId: string,
    conversationId: string,
    data: AiConversationUpdate,
  ) {
    return await this.conversations.update(userId, conversationId, data);
  }

  async deleteConversation(userId: string, conversationId: string) {
    return await this.conversations.delete(userId, conversationId);
  }

  async createUsageRecord(userId: string, data: AiUsageCreate) {
    return await this.usage.create(userId, {
      ...data,
      status: data.status || "started",
    });
  }

  async updateUsageRecord(userId: string, id: string, data: AiUsageUpdate) {
    return await this.usage.updateByUser(userId, id, data);
  }

  async createMessage(userId: string, data: AiMessageCreate) {
    await this.conversations.assertOwner(userId, data.conversation_id);
    const message = await this.messages.create(data);
    await this.conversations.touch(data.conversation_id);
    return message;
  }

  async updateMessage(
    userId: string,
    messageId: string,
    data: AiMessageUpdate,
  ) {
    const existing = await this.messages.findWithConversation(messageId);
    if (!existing || existing.conversation.user_id !== userId) {
      throw new Error("message not found");
    }

    if (data.truncate_after) {
      await this.messages.deleteAfter(existing);
    }

    const message = await this.messages.update(
      messageId,
      this.messages.buildUpdateData(data),
    );
    await this.conversations.touch(existing.conversation_id);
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
    await this.conversations.assertOwner(userId, input.conversation_id);
    if (input.message_id) {
      await this.messages.assertOwner(userId, input.message_id);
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

    const asset = await this.assets.create(userId, {
      conversation_id: input.conversation_id,
      message_id: input.message_id || null,
      asset_type: input.asset_type || "image",
      mime_type: mimeType,
      file_name: safeName,
      relative_path: relativePath,
      prompt: input.prompt || null,
      provider_id: input.provider_id || null,
      model: input.model || null,
      metadata: input.metadata || {},
    });
    await this.conversations.touch(input.conversation_id);
    return asset;
  }

  async listAssets(
    userId: string,
    options: {
      assetType?: string;
      source?: "generated" | "uploaded";
      limit?: number;
    } = {},
  ) {
    return await this.assets.listByUser(userId, options);
  }

  async getAsset(userId: string, assetId: string) {
    return await this.assets.getByUser(userId, assetId);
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

  async deleteAsset(userId: string, assetId: string) {
    const asset = await this.getAsset(userId, assetId);
    const storageRoot = path.resolve(getStorageLayout().aiAssets);
    const absolutePath = path.resolve(storageRoot, asset.relative_path);
    if (!absolutePath.startsWith(storageRoot)) {
      throw new Error("invalid asset path");
    }

    await this.assets.deleteById(asset.id);
    await fs.unlink(absolutePath).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== "ENOENT") {
        console.warn("Failed to delete AI asset file", {
          assetId,
          path: absolutePath,
          error: error.message,
        });
      }
    });
    await this.conversations.touch(asset.conversation_id);
    return { message: "asset deleted" };
  }
}
