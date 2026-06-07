import type { ExtendedPrismaClient } from "../lib/prisma";
import config from "../../../config";
import {
  removeSearchIndexForEntity,
  searchIndexedEntityIds,
  sortRowsBySearchIds,
  syncSearchIndexForRow,
} from "./searchIndexService";

export interface FavoriteListQuery {
  page?: number;
  pageSize?: number;
  keyword?: string;
  type?: string;
}

export class FavoriteService {
  private prisma: any;

  constructor(prisma: ExtendedPrismaClient) {
    this.prisma = prisma as any;
  }

  async createFromMessage(userId: string, messageId: string) {
    const existing = await this.prisma.favorite.findUnique({
      where: {
        user_id_message_id: {
          user_id: userId,
          message_id: messageId,
        },
      },
    });
    if (existing) {
      return existing;
    }

    const message = await this.prisma.chat_message.findFirst({
      where: {
        id: messageId,
        is_deleted: false,
      },
      select: {
        id: true,
        conversation_id: true,
        message_type: true,
        content: true,
        file_url: true,
        file_name: true,
      },
    });
    if (!message) {
      throw new Error("message not found");
    }

    const membership = await this.prisma.chat_conversation_member.findFirst({
      where: {
        conversation_id: message.conversation_id,
        user_id: userId,
        left_at: null,
      },
      select: { id: true },
    });
    if (!membership) {
      throw new Error("forbidden");
    }

    const created = await this.prisma.favorite.create({
      data: {
        user_id: userId,
        message_id: message.id,
        conversation_id: message.conversation_id,
        type: message.message_type || "text",
        title: this.resolveFavoriteTitle(message),
        content: message.content,
        file_url: message.file_url,
        file_name: message.file_name,
      },
    });
    await syncSearchIndexForRow(this.prisma, "favorite", created);
    return created;
  }

  async list(userId: string, query: FavoriteListQuery) {
    const page = Math.max(1, Number(query.page || 1));
    const pageSize = Math.min(100, Math.max(1, Number(query.pageSize || 20)));
    const keyword = String(query.keyword || "").trim();
    const type = String(query.type || "").trim();

    const where: any = {
      user_id: userId,
    };

    if (type) {
      where.type = type;
    }

    const searchIds = await searchIndexedEntityIds(
      this.prisma,
      "favorite",
      keyword,
      { ownerUserId: userId },
    );

    if (searchIds) {
      if (searchIds.length === 0) {
        return { data: [], count: 0, page, pageSize };
      }
      where.id = { in: searchIds };
    } else if (keyword) {
      where.OR = [
        { title: { contains: keyword } },
        { content: { contains: keyword } },
        { file_name: { contains: keyword } },
      ];
    }

    const [rawData, count] = await Promise.all([
      this.prisma.favorite.findMany({
        where,
        orderBy: { created_at: "desc" },
        ...(searchIds
          ? {}
          : { skip: (page - 1) * pageSize, take: pageSize }),
      }),
      this.prisma.favorite.count({ where }),
    ]);
    const data = searchIds
      ? sortRowsBySearchIds(rawData, searchIds).slice(
          (page - 1) * pageSize,
          page * pageSize,
        )
      : rawData;

    const messageIds = data.map(
      (item: { message_id: string }) => item.message_id,
    );
    const messageMap = new Map<string, any>();
    const senderMap = new Map<
      string,
      { name: string; avatar?: string; avatar_url?: string }
    >();

    if (messageIds.length > 0) {
      const messages = await this.prisma.chat_message.findMany({
        where: { id: { in: messageIds } },
        select: {
          id: true,
          sender_id: true,
          created_at: true,
        },
      });
      messages.forEach((msg: any) => {
        messageMap.set(msg.id, msg);
      });

      const senderIds = [
        ...new Set(
          messages
            .map((msg: any) => String(msg.sender_id || ""))
            .filter(Boolean),
        ),
      ];
      if (senderIds.length > 0) {
        const users = await this.prisma.user.findMany({
          where: { id: { in: senderIds } },
          select: {
            id: true,
            nickname: true,
            username: true,
            email: true,
            avatar: true,
          },
        });
        users.forEach((user: any) => {
          const senderName =
            user.nickname || user.username || user.email || "未知用户";
          senderMap.set(user.id, {
            name: senderName,
            avatar: this.toAvatarSrc(user.avatar),
            avatar_url: this.buildUserAvatarUrl(user.id, user.avatar),
          });
        });
      }
    }

    const enriched = data.map((item: any) => {
      const message = messageMap.get(item.message_id);
      const senderId = message?.sender_id ? String(message.sender_id) : "";
      const senderInfo = senderMap.get(senderId);
      return {
        ...item,
        sender_id: senderId || undefined,
        sender_name: senderInfo?.name || undefined,
        sender_avatar: senderInfo?.avatar,
        sender_avatar_url: senderInfo?.avatar_url,
        message_created_at: message?.created_at
          ? new Date(message.created_at).toISOString()
          : undefined,
      };
    });

    return {
      data: enriched,
      count,
      page,
      pageSize,
    };
  }

  async delete(userId: string, favoriteId: string) {
    const result = await this.prisma.favorite.deleteMany({
      where: {
        id: favoriteId,
        user_id: userId,
      },
    });
    if (result.count === 0) {
      throw new Error("favorite not found");
    }
    await removeSearchIndexForEntity(this.prisma, "favorite", favoriteId);
    return { message: "success" };
  }

  private resolveFavoriteTitle(message: {
    message_type: string | null;
    content: string | null;
    file_name: string | null;
  }): string {
    const type = message.message_type || "text";
    const content = (message.content || "").trim();
    const fileName = (message.file_name || "").trim();

    if (type === "text" && content) {
      return content.length > 80 ? `${content.slice(0, 80)}...` : content;
    }
    if (type === "image") return fileName || "图片";
    if (type === "video") return fileName || "视频";
    if (type === "audio") return fileName || "音频";
    if (type === "folder") return fileName || "文件夹";
    if (type === "file") return fileName || "文件";
    return content || fileName || "收藏消息";
  }

  private toAvatarSrc(avatar: string | null | undefined): string | undefined {
    if (!avatar) return undefined;
    if (avatar.startsWith("data:")) return avatar;
    if (avatar.startsWith("http://") || avatar.startsWith("https://")) {
      return avatar;
    }
    return `data:image/png;base64,${avatar}`;
  }

  private buildUserAvatarUrl(
    userId: string | null | undefined,
    avatar: string | null | undefined,
  ): string | undefined {
    if (!userId || !avatar) return undefined;
    return config.apiPaths.user.getUserAvatar.replace("{id}", userId);
  }
}
