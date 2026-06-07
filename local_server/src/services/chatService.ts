import fs from "fs/promises";
import { createHash } from "crypto";
import path from "path";
import config from "../../../config";
import { matchSearchValues } from "../../../shared/search";
import type { ExtendedPrismaClient } from "../lib/prisma";
import {
  removeSearchIndexForEntity,
  searchIndexedEntityIds,
  sortRowsBySearchIds,
  syncSearchIndexForRow,
} from "./searchIndexService";
import { getStorageLayout } from "../utils/storagePaths";
import type {
  ChatAttachmentMeta,
  ChatDeliveryAckPayload,
  ChatListItem,
  ChatSearchResponse,
  ChatMessageCreate,
  ChatType,
  ChatWsHelper,
} from "../models/chat";

type DbMessage = {
  id: string;
  conversation_id: string;
  sender_id: string;
  receiver_id: string | null;
  group_id: string | null;
  content: string | null;
  message_type: string;
  file_url: string | null;
  file_name: string | null;
  file_size: number | null;
  file_type: string | null;
  task_id: string | null;
  reference_type: string | null;
  reference_id: string | null;
  reference_data: string | null;
  read_by: string;
  is_deleted: boolean;
  is_recalled: boolean;
  local_id: string | null;
  created_at: Date;
  updated_at: Date;
};

type AttachmentRefRecord = {
  message_id: string;
  display_name: string;
  mime_type: string;
  size_bytes: number;
  blob: {
    hash_sha256: string;
    storage_status: string;
  };
};

export class ChatService {
  private static readonly RELAY_TTL_MS = 30 * 24 * 60 * 60 * 1000;
  private prisma: ExtendedPrismaClient;
  private wsHelper: ChatWsHelper | null = null;

  constructor(prisma: ExtendedPrismaClient) {
    this.prisma = prisma;
  }

  setWsHelper(wsHelper: ChatWsHelper): void {
    this.wsHelper = wsHelper;
  }

  getConnectedUserIds(): string[] {
    return this.wsHelper?.getConnectedUserIds() || [];
  }

  async createBlobFromUpload(file: Express.Multer.File): Promise<{
    hash_sha256: string;
    file_name: string;
    file_size: number;
    file_type: string;
  }> {
    if (!file) {
      throw new Error("file is required");
    }

    const uploadMeta = this.resolveUploadedFileMeta(file);
    const hashSha256 = createHash("sha256").update(file.buffer).digest("hex");
    const existing = await this.prisma.chat_blob.findUnique({
      where: { hash_sha256: hashSha256 },
    });

    if (!existing || existing.storage_status === "deleted") {
      const relayStorageRoot = await this.getRelayBlobStoragePath();
      const objectPath = this.buildRelayBlobObjectPath(hashSha256);
      const absolutePath = path.join(relayStorageRoot, objectPath);
      await fs.mkdir(path.dirname(absolutePath), { recursive: true });
      await fs.writeFile(absolutePath, file.buffer);
      const now = new Date();
      const ttlAt = new Date(now.getTime() + ChatService.RELAY_TTL_MS);
      await this.prisma.chat_blob.upsert({
        where: { hash_sha256: hashSha256 },
        update: {
          size_bytes: file.size,
          mime_type: uploadMeta.mimeType,
          canonical_name: uploadMeta.fileName,
          storage_path: objectPath,
          storage_status: "available",
          available_until: ttlAt,
          cleanup_after: ttlAt,
          source_mode: "relay_frozen",
        },
        create: {
          hash_sha256: hashSha256,
          size_bytes: file.size,
          mime_type: uploadMeta.mimeType,
          canonical_name: uploadMeta.fileName,
          storage_path: objectPath,
          storage_status: "available",
          source_mode: "relay_frozen",
          available_until: ttlAt,
          cleanup_after: ttlAt,
          ref_count: 0,
        },
      });
    }

    return {
      hash_sha256: hashSha256,
      file_name: uploadMeta.fileName,
      file_size: file.size,
      file_type: uploadMeta.mimeType,
    };
  }

  async getPendingDeliveries(currentUserId: string): Promise<{
    data: unknown[];
    count: number;
  }> {
    const deliveries = await this.prisma.chat_delivery.findMany({
      where: {
        recipient_user_id: currentUserId,
        status: { in: ["pending", "failed", "in_progress"] },
      },
      include: {
        message: true,
      },
      orderBy: { created_at: "asc" },
    });
    if (!deliveries.length) {
      return { data: [], count: 0 };
    }

    const messageIds = deliveries.map((delivery) => delivery.message_id);
    const attachmentMap = await this.getAttachmentMap(messageIds);
    const deliveryMap = new Map(
      deliveries.map((item) => [item.message_id, item]),
    );
    const senderIds = [
      ...new Set(deliveries.map((delivery) => delivery.message.sender_id)),
    ];
    const senders = senderIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: senderIds } },
          select: {
            id: true,
            username: true,
            nickname: true,
            email: true,
            avatar: true,
          },
        })
      : [];
    const senderMap = new Map(senders.map((sender) => [sender.id, sender]));
    const data = deliveries.map((delivery) =>
      this.toApiMessage(
        delivery.message as unknown as DbMessage,
        senderMap.get(delivery.message.sender_id),
        attachmentMap.get(delivery.message_id),
        deliveryMap.get(delivery.message_id),
      ),
    );
    return { data, count: data.length };
  }

  async acknowledgeDelivery(
    currentUserId: string,
    messageId: string,
    payload: ChatDeliveryAckPayload,
  ): Promise<{ message: string }> {
    const delivery = await this.prisma.chat_delivery.findUnique({
      where: {
        message_id_recipient_user_id: {
          message_id: messageId,
          recipient_user_id: currentUserId,
        },
      },
      include: {
        message: {
          include: {
            attachment_refs: true,
            deliveries: true,
          },
        },
      },
    });

    if (!delivery) {
      throw new Error("delivery not found");
    }

    const nextStatus = payload.status;
    const now = new Date();
    await this.prisma.chat_delivery.update({
      where: { id: delivery.id },
      data: {
        status: nextStatus,
        delivered_at: nextStatus === "received" ? now : null,
        last_attempt_at: now,
        failure_reason:
          nextStatus === "failed" ? payload.failure_reason || "接收失败" : null,
      },
    });

    if (nextStatus === "received" && delivery.message.attachment_refs[0]) {
      const refreshedDeliveries = await this.prisma.chat_delivery.findMany({
        where: { message_id: messageId },
      });
      const allReceived = refreshedDeliveries.every(
        (item) => item.status === "received",
      );
      if (allReceived) {
        const cleanupAfter = new Date(now.getTime() + ChatService.RELAY_TTL_MS);
        await this.prisma.chat_blob.update({
          where: {
            hash_sha256: delivery.message.attachment_refs[0].blob_hash_sha256,
          },
          data: {
            cleanup_after: cleanupAfter,
            available_until: cleanupAfter,
            storage_status: "available",
          },
        });
      }
    }

    return { message: "success" };
  }

  async getBlobForMessage(
    currentUserId: string,
    messageId: string,
  ): Promise<{ buffer: Buffer; mimeType: string; fileName: string } | null> {
    const message = await this.prisma.chat_message.findFirst({
      where: {
        id: messageId,
        is_deleted: false,
        OR: [
          { sender_id: currentUserId },
          { receiver_id: currentUserId },
          {
            conversation: {
              members: {
                some: {
                  user_id: currentUserId,
                  left_at: null,
                },
              },
            },
          },
        ],
      },
      include: {
        attachment_refs: {
          include: { blob: true },
          take: 1,
        },
      },
    });

    const attachment = message?.attachment_refs?.[0];
    const blob = attachment?.blob;
    if (!message || !attachment || !blob) {
      return null;
    }
    if (
      blob.storage_status === "deleted" ||
      blob.storage_status === "expired"
    ) {
      return null;
    }

    try {
      if (message.sender_id !== currentUserId) {
        await this.prisma.chat_delivery.updateMany({
          where: {
            message_id: messageId,
            recipient_user_id: currentUserId,
            status: { in: ["pending", "failed"] },
          },
          data: {
            status: "in_progress",
            last_attempt_at: new Date(),
          },
        });
      }
      const relayStorageRoot = await this.getRelayBlobStoragePath();
      const filePath = path.resolve(
        path.join(relayStorageRoot, blob.storage_path),
      );
      if (!filePath.startsWith(path.resolve(relayStorageRoot))) {
        return null;
      }
      const buffer = await fs.readFile(filePath);
      const detectedMimeType = this.detectMimeTypeFromBuffer(buffer);
      return {
        buffer,
        mimeType: detectedMimeType || attachment.mime_type || blob.mime_type,
        fileName: attachment.display_name || blob.canonical_name,
      };
    } catch {
      return null;
    }
  }

  async storeUploadedFile(file: Express.Multer.File): Promise<{
    file_url: string;
    file_name: string;
    file_size: number;
    file_type: string;
  }> {
    if (!file) {
      throw new Error("file is required");
    }

    const storageRoot = await this.getFileStoragePath();
    const datePath = this.getDateFolderPath(new Date());
    const datedFolder = path.join(storageRoot, datePath);
    await fs.mkdir(datedFolder, { recursive: true });

    const uploadMeta = this.resolveUploadedFileMeta(file);
    const storedFileName = await this.resolveNonConflictingFileName(
      datedFolder,
      uploadMeta.fileName,
      uploadMeta.mimeType,
    );
    const outputPath = path.join(datedFolder, storedFileName);
    await fs.writeFile(outputPath, file.buffer);
    const objectPath = path.posix.join(datePath, storedFileName);

    return {
      file_url: this.buildChatFileUrl(objectPath),
      file_name: storedFileName,
      file_size: file.size,
      file_type: uploadMeta.mimeType,
    };
  }

  async storeUploadedFolder(
    files: Express.Multer.File[],
    relativePaths: string[],
    preferredFolderName?: string,
  ): Promise<{
    folder_name: string;
    root_path: string;
    total_files: number;
    total_size: number;
    files: Array<{
      relative_path: string;
      file_url: string;
      file_name: string;
      file_size: number;
      file_type: string;
    }>;
  }> {
    if (!files.length) {
      throw new Error("folder files are required");
    }
    if (files.length !== relativePaths.length) {
      throw new Error("folder relative paths mismatch");
    }

    const storageRoot = await this.getFileStoragePath();
    const datePath = this.getDateFolderPath(new Date());
    const datedFolder = path.join(storageRoot, datePath);
    await fs.mkdir(datedFolder, { recursive: true });

    const fallbackFromRelative =
      (relativePaths[0] || "").replace(/\\/g, "/").split("/")[0] || "文件夹";
    const normalizedPreferred = this.normalizeIncomingFileName(
      preferredFolderName || fallbackFromRelative,
    );
    const folderBaseName = this.sanitizeFileBaseName(normalizedPreferred);
    const folderName = await this.resolveNonConflictingFolderName(
      datedFolder,
      folderBaseName,
    );
    const folderAbsPath = path.join(datedFolder, folderName);
    await fs.mkdir(folderAbsPath, { recursive: true });

    const storedFiles: Array<{
      relative_path: string;
      file_url: string;
      file_name: string;
      file_size: number;
      file_type: string;
    }> = [];
    let totalSize = 0;

    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      const normalizedRelative = this.normalizeFolderRelativePath(
        relativePaths[i],
      );
      const rawSegments = normalizedRelative.split("/").filter(Boolean);
      const innerSegments =
        rawSegments.length > 1 ? rawSegments.slice(1) : [rawSegments[0] || ""];
      const rawFileName =
        innerSegments.pop() || file.originalname || "未命名文件";
      const safeDirSegments = innerSegments.map((seg) =>
        this.sanitizeFileBaseName(this.normalizeIncomingFileName(seg)),
      );
      const fileDirAbs = path.join(folderAbsPath, ...safeDirSegments);
      await fs.mkdir(fileDirAbs, { recursive: true });
      const uploadMeta = this.resolveUploadedFileMeta(file, rawFileName);
      const storedFileName = await this.resolveNonConflictingFileName(
        fileDirAbs,
        uploadMeta.fileName,
        uploadMeta.mimeType,
      );
      const outputPath = path.join(fileDirAbs, storedFileName);
      await fs.writeFile(outputPath, file.buffer);
      const relativePath = path.posix.join(...safeDirSegments, storedFileName);
      const objectPath = path.posix.join(datePath, folderName, relativePath);
      storedFiles.push({
        relative_path: relativePath,
        file_url: this.buildChatFileUrl(objectPath),
        file_name: storedFileName,
        file_size: file.size,
        file_type: uploadMeta.mimeType,
      });
      totalSize += file.size;
    }

    return {
      folder_name: folderName,
      root_path: path.posix.join(datePath, folderName),
      total_files: storedFiles.length,
      total_size: totalSize,
      files: storedFiles,
    };
  }

  async getStoredFile(
    currentUserId: string,
    objectName: string,
  ): Promise<{ buffer: Buffer; mimeType: string; fileName: string } | null> {
    const safeObjectPath = this.normalizeSafeObjectPath(objectName);
    if (!safeObjectPath) {
      return null;
    }

    const accessInfo = await this.findReadableFileMessage(
      currentUserId,
      safeObjectPath,
    );
    if (!accessInfo) {
      return null;
    }

    try {
      const storageRoot = await this.getFileStoragePath();
      const filePath = path.resolve(path.join(storageRoot, safeObjectPath));
      if (!filePath.startsWith(path.resolve(storageRoot))) {
        return null;
      }
      const buffer = await fs.readFile(filePath);
      const detectedMimeType = this.detectMimeTypeFromBuffer(buffer);
      return {
        buffer,
        mimeType:
          detectedMimeType ||
          accessInfo.file_type ||
          this.resolveMimeTypeFromName(safeObjectPath),
        fileName: accessInfo.file_name || path.basename(safeObjectPath),
      };
    } catch {
      return null;
    }
  }

  async createOrGetPrivateChat(
    currentUserId: string,
    contactId: string,
  ): Promise<ChatListItem> {
    if (!contactId) throw new Error("contact_id is required");

    const contact = await this.prisma.user.findUnique({
      where: { id: contactId },
      select: {
        id: true,
        nickname: true,
        username: true,
        email: true,
        avatar: true,
      },
    });

    if (!contact) throw new Error("contact not found");

    const conversation = await this.ensurePrivateConversation(
      currentUserId,
      contactId,
    );
    const membership = await this.prisma.chat_conversation_member.findFirst({
      where: {
        conversation_id: conversation.id,
        user_id: currentUserId,
        left_at: null,
      },
      select: { is_pinned: true, is_muted: true },
    });

    const latestMessage = await this.prisma.chat_message.findFirst({
      where: { conversation_id: conversation.id, is_deleted: false },
      orderBy: { created_at: "desc" },
    });

    const unreadCount = await this.getUnreadCount(
      conversation.id,
      currentUserId,
    );

    return {
      chat_id: contact.id,
      chat_type: "private",
      name: contact.nickname || contact.username || contact.email || "用户",
      avatar: this.toAvatarSrc(contact.avatar),
      last_message: this.formatLastMessage(latestMessage),
      last_message_time: latestMessage?.created_at.toISOString(),
      unread_count: unreadCount,
      is_pinned: membership?.is_pinned || false,
      is_muted: membership?.is_muted || false,
    };
  }

  async getChatList(
    currentUserId: string,
  ): Promise<{ data: ChatListItem[]; count: number }> {
    const memberships = await this.prisma.chat_conversation_member.findMany({
      where: { user_id: currentUserId, left_at: null },
      include: {
        conversation: {
          include: {
            members: { where: { left_at: null } },
            messages: {
              where: { is_deleted: false },
              orderBy: { created_at: "desc" },
              take: 1,
            },
          },
        },
      },
      orderBy: [{ is_pinned: "desc" }, { updated_at: "desc" }],
    });

    const privatePeerIds = memberships
      .filter((item) => item.conversation.chat_type === "private")
      .map((item) => {
        const peer = item.conversation.members.find(
          (m) => m.user_id !== currentUserId,
        );
        return peer?.user_id || currentUserId;
      })
      .filter(Boolean);

    const peerUsers = privatePeerIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: privatePeerIds } },
          select: {
            id: true,
            nickname: true,
            username: true,
            email: true,
            avatar: true,
          },
        })
      : [];

    const peerMap = new Map(peerUsers.map((u) => [u.id, u]));

    const data: ChatListItem[] = [];
    for (const item of memberships) {
      const conversation = item.conversation;
      const latestMessage = conversation.messages[0] || null;
      const unreadCount = await this.getUnreadCount(
        conversation.id,
        currentUserId,
      );

      if (conversation.chat_type === "private") {
        const peerMember = conversation.members.find(
          (m) => m.user_id !== currentUserId,
        );
        const peerUserId = peerMember?.user_id || currentUserId;
        const peer = peerMap.get(peerUserId);
        if (!peer) continue;
        data.push({
          chat_id: peerUserId,
          chat_type: "private",
          name: peer.nickname || peer.username || peer.email || "用户",
          avatar: this.toAvatarSrc(peer.avatar),
          last_message: this.formatLastMessage(latestMessage),
          last_message_time: latestMessage?.created_at.toISOString(),
          unread_count: unreadCount,
          is_pinned: item.is_pinned,
          is_muted: item.is_muted,
        });
        continue;
      }

      data.push({
        chat_id: conversation.id,
        chat_type: "group",
        name: conversation.name || "群聊",
        avatar: this.toAvatarSrc(conversation.avatar),
        last_message: this.formatLastMessage(latestMessage),
        last_message_time: latestMessage?.created_at.toISOString(),
        unread_count: unreadCount,
        is_pinned: item.is_pinned,
        is_muted: item.is_muted,
        is_dissolved: !!conversation.is_dissolved,
        dissolved_at: conversation.dissolved_at?.toISOString(),
        member_count: conversation.members.length,
      });
    }

    return { data, count: data.length };
  }

  async search(
    currentUserId: string,
    query: string,
    options?: {
      limit?: number;
      chatId?: string;
      chatType?: ChatType;
    },
  ): Promise<ChatSearchResponse> {
    const normalizedQuery = this.normalizeSearchQuery(query);
    if (!normalizedQuery) {
      return {
        conversations: [],
        contacts: [],
        groups: [],
        messages: [],
      };
    }

    const limit = Math.min(Math.max(options?.limit || 6, 1), 20);
    const scopedChatId = options?.chatId;
    const scopedChatType =
      options?.chatType === "group" || options?.chatType === "private"
        ? options.chatType
        : undefined;
    const isScopedSearch = Boolean(scopedChatId && scopedChatType);

    const conversationsPromise = isScopedSearch
      ? Promise.resolve<{ data: ChatListItem[]; count: number }>({
          data: [],
          count: 0,
        })
      : this.getChatList(currentUserId);

    const contactsPromise = isScopedSearch
      ? Promise.resolve([])
      : this.prisma.user.findMany({
          where: {
            is_active: true,
            id: { not: currentUserId },
          },
          select: {
            id: true,
            nickname: true,
            username: true,
            avatar: true,
            employee_id: true,
          },
          take: 100,
          orderBy: { created_at: "desc" },
        });

    const groupsPromise = isScopedSearch
      ? Promise.resolve([])
      : this.prisma.chat_conversation.findMany({
          where: {
            chat_type: "group",
            is_deleted: false,
            members: {
              some: {
                user_id: currentUserId,
                left_at: null,
              },
            },
          },
          select: {
            id: true,
            name: true,
            avatar: true,
            announcement: true,
            members: {
              where: { left_at: null },
              select: { id: true },
            },
          },
          take: 100,
          orderBy: { updated_at: "desc" },
        });

    const messageSearchPredicates: Record<string, unknown>[] = [
      { content: { contains: query } },
      { file_name: { contains: query } },
      { reference_data: { contains: query } },
    ];
    const searchDateRange = this.parseSearchDateRange(query);
    if (searchDateRange) {
      messageSearchPredicates.push({
        created_at: {
          gte: searchDateRange.start,
          lt: searchDateRange.end,
        },
      });
    }

    const messageWhere: Record<string, unknown> = {
      is_deleted: false,
      is_recalled: false,
      OR: messageSearchPredicates,
    };

    if (isScopedSearch && scopedChatId && scopedChatType) {
      if (scopedChatType === "group") {
        messageWhere.conversation_id = scopedChatId;
        messageWhere.conversation = {
          members: {
            some: {
              user_id: currentUserId,
              left_at: null,
            },
          },
        };
      } else {
        messageWhere.sender_id = { in: [currentUserId, scopedChatId] };
        messageWhere.receiver_id = { in: [currentUserId, scopedChatId] };
      }
    } else {
      messageWhere.conversation = {
        members: {
          some: {
            user_id: currentUserId,
            left_at: null,
          },
        },
      };
    }

    const indexedMessageIds = searchDateRange
      ? null
      : await searchIndexedEntityIds(
          this.prisma,
          "chat_message",
          normalizedQuery,
        );

    const messageSelect = {
      id: true,
      conversation_id: true,
      sender_id: true,
      receiver_id: true,
      group_id: true,
      content: true,
      message_type: true,
      file_url: true,
      file_name: true,
      file_size: true,
      file_type: true,
      task_id: true,
      reference_type: true,
      reference_id: true,
      reference_data: true,
      read_by: true,
      is_deleted: true,
      is_recalled: true,
      local_id: true,
      created_at: true,
      updated_at: true,
    };

    const messageRowsPromise = this.prisma.chat_message.findMany({
      where: messageWhere,
      select: messageSelect,
      orderBy: { created_at: "desc" },
      take: limit * 3,
    }) as Promise<DbMessage[]>;

    const broadMessageWhere = { ...messageWhere } as Record<string, unknown>;
    delete broadMessageWhere.OR;
    const indexedMessageRowsPromise = indexedMessageIds?.length
      ? (this.prisma.chat_message.findMany({
          where: {
            ...broadMessageWhere,
            id: { in: indexedMessageIds },
          },
          select: messageSelect,
          take: Math.min(indexedMessageIds.length, 500),
        }) as Promise<DbMessage[]>)
      : Promise.resolve([] as DbMessage[]);
    const broadMessageRowsPromise = searchDateRange
      ? Promise.resolve([] as DbMessage[])
      : (this.prisma.chat_message.findMany({
          where: broadMessageWhere,
          select: messageSelect,
          orderBy: { created_at: "desc" },
          take: 200,
        }) as Promise<DbMessage[]>);

    const [
      conversationResult,
      contactUsers,
      groups,
      exactMessageRows,
      indexedMessageRows,
      broadMessageRows,
    ] =
      await Promise.all([
        conversationsPromise,
        contactsPromise,
        groupsPromise,
        messageRowsPromise,
        indexedMessageRowsPromise,
        broadMessageRowsPromise,
      ]);
    const messageRows = [
      ...new Map(
        [
          ...exactMessageRows,
          ...sortRowsBySearchIds(indexedMessageRows, indexedMessageIds),
          ...broadMessageRows,
        ].map((item) => [item.id, item]),
      ).values(),
    ];

    const conversations = conversationResult.data
      .filter((item) =>
        this.matchesSearchText(
          normalizedQuery,
          item.name,
          item.last_message,
          item.chat_type,
        ),
      )
      .slice(0, limit);

    const contactResults = contactUsers
      .filter((user: any) =>
        this.matchesSearchText(
          normalizedQuery,
          user.nickname,
          user.username,
          user.employee_id,
        ),
      )
      .slice(0, limit)
      .map((user: any) => ({
        user_id: user.id,
        name: user.nickname || user.username || "用户",
        avatar: this.toAvatarSrc(user.avatar),
        username: user.username || undefined,
        employee_id: user.employee_id || undefined,
      }));

    const groupResults = groups
      .filter((group: any) =>
        this.matchesSearchText(normalizedQuery, group.name, group.announcement),
      )
      .slice(0, limit)
      .map((group: any) => ({
        group_id: group.id,
        name: group.name || "群聊",
        avatar: this.toAvatarSrc(group.avatar),
        member_count: Array.isArray(group.members) ? group.members.length : 0,
        announcement: group.announcement || undefined,
      }));

    const conversationIds = [
      ...new Set(messageRows.map((item) => item.conversation_id)),
    ];
    const userIds = [
      ...new Set(
        messageRows.flatMap(
          (item) =>
            [item.sender_id, item.receiver_id].filter(Boolean) as string[],
        ),
      ),
    ];

    const [conversationRecords, users] = await Promise.all([
      conversationIds.length
        ? this.prisma.chat_conversation.findMany({
            where: {
              id: { in: conversationIds },
            },
            select: {
              id: true,
              chat_type: true,
              name: true,
              avatar: true,
              members: {
                where: { left_at: null },
                select: { user_id: true },
              },
            },
          })
        : Promise.resolve([]),
      userIds.length
        ? this.prisma.user.findMany({
            where: { id: { in: userIds } },
            select: {
              id: true,
              nickname: true,
              username: true,
              email: true,
              avatar: true,
            },
          })
        : Promise.resolve([]),
    ]);

    const userMap = new Map(users.map((user: any) => [user.id, user]));
    const conversationMap = new Map(
      conversationRecords.map((conversation: any) => [
        conversation.id,
        conversation,
      ]),
    );

    const messageResults = messageRows
      .map((messageRow) => {
        const conversation = conversationMap.get(messageRow.conversation_id);
        if (!conversation) return null;

        const sender = userMap.get(messageRow.sender_id);
        const privatePeerId =
          conversation.chat_type === "private"
            ? conversation.members.find(
                (member: { user_id: string }) =>
                  member.user_id !== currentUserId,
              )?.user_id || currentUserId
            : null;
        const privatePeer = privatePeerId ? userMap.get(privatePeerId) : null;
        const preview = this.formatMessageSearchPreview(messageRow);
        const referenceSearchText =
          messageRow.reference_data &&
          this.safeJsonObject(messageRow.reference_data)
            ? this.flattenSearchableReferenceData(
                this.safeJsonObject(messageRow.reference_data),
              )
            : "";
        if (
          !searchDateRange &&
          !this.matchesSearchText(
            normalizedQuery,
            messageRow.content,
            messageRow.file_name,
            referenceSearchText,
            preview,
          )
        ) {
          return null;
        }

        const matchedText = this.extractSearchMatch(
          normalizedQuery,
          messageRow.content,
          messageRow.file_name,
          referenceSearchText,
          preview,
        );

        return {
          message_id: messageRow.id,
          chat_id:
            conversation.chat_type === "private"
              ? privatePeerId || messageRow.conversation_id
              : messageRow.conversation_id,
          chat_type: conversation.chat_type === "group" ? "group" : "private",
          chat_name:
            conversation.chat_type === "group"
              ? conversation.name || "群聊"
              : privatePeer?.nickname ||
                privatePeer?.username ||
                privatePeer?.email ||
                "用户",
          chat_avatar:
            conversation.chat_type === "group"
              ? this.toAvatarSrc(conversation.avatar)
              : this.toAvatarSrc(privatePeer?.avatar),
          sender_name:
            sender?.nickname || sender?.username || sender?.email || "用户",
          sender_avatar: this.toAvatarSrc(sender?.avatar),
          content: preview,
          created_at: messageRow.created_at.toISOString(),
          matched_text: matchedText,
          message_type: messageRow.message_type,
          file_url: messageRow.file_url || undefined,
          file_name: messageRow.file_name || undefined,
          file_size: messageRow.file_size || undefined,
          file_type: messageRow.file_type || undefined,
          reference_type: messageRow.reference_type || undefined,
        };
      })
      .filter(Boolean)
      .slice(0, limit) as ChatSearchResponse["messages"];

    return {
      conversations,
      contacts: contactResults,
      groups: groupResults,
      messages: messageResults,
    };
  }

  async getMessages(
    currentUserId: string,
    chatId: string,
    chatType: ChatType,
    options?: {
      limit?: number;
      before?: string;
    },
  ): Promise<{
    data: unknown[];
    count: number;
    has_more: boolean;
    next_before?: string;
  }> {
    const normalizedChatType: ChatType =
      chatType === "group" ? "group" : "private";
    const requestedLimit =
      typeof options?.limit === "number" && Number.isFinite(options.limit)
        ? Math.floor(options.limit)
        : 0;
    const pageLimit =
      requestedLimit > 0 ? Math.min(Math.max(requestedLimit, 1), 200) : 0;
    const beforeDate = options?.before ? new Date(options.before) : null;
    const isBeforeValid = !!beforeDate && !Number.isNaN(beforeDate.getTime());

    const whereClause: any =
      normalizedChatType === "group"
        ? {
            is_deleted: false,
            conversation_id: chatId,
          }
        : {
            is_deleted: false,
            sender_id: { in: [currentUserId, chatId] },
            receiver_id: { in: [currentUserId, chatId] },
          };
    if (isBeforeValid) {
      whereClause.created_at = { lt: beforeDate };
    }

    let messages: DbMessage[] = [];
    let hasMore = false;
    if (pageLimit > 0) {
      const pageRows = await this.prisma.chat_message.findMany({
        where: whereClause,
        orderBy: { created_at: "desc" },
        take: pageLimit + 1,
      });
      hasMore = pageRows.length > pageLimit;
      const normalizedRows = hasMore ? pageRows.slice(0, pageLimit) : pageRows;
      messages = normalizedRows.reverse();
    } else {
      messages = await this.prisma.chat_message.findMany({
        where: whereClause,
        orderBy: { created_at: "asc" },
      });
      hasMore = false;
    }

    const senderIds = [...new Set(messages.map((m) => m.sender_id))];
    const attachmentMap = await this.getAttachmentMap(
      messages.map((m) => m.id),
    );
    const deliveryMap = await this.getDeliveryMap(
      messages.map((m) => m.id),
      currentUserId,
    );
    const senders = senderIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: senderIds } },
          select: {
            id: true,
            nickname: true,
            username: true,
            email: true,
            avatar: true,
          },
        })
      : [];
    const senderMap = new Map(senders.map((s) => [s.id, s]));

    const data = messages.map((msg) =>
      this.toApiMessage(
        msg,
        senderMap.get(msg.sender_id),
        attachmentMap.get(msg.id),
        deliveryMap.get(msg.id),
      ),
    );
    return {
      data,
      count: data.length,
      has_more: hasMore,
      next_before:
        hasMore && data.length > 0
          ? messages[0].created_at.toISOString()
          : undefined,
    };
  }

  async sendUploadedFileMessage(
    currentUserId: string,
    uploadedFile: Express.Multer.File,
    payload: {
      receiver_id?: string;
      group_id?: string;
      content?: string;
      local_id?: string;
    },
  ): Promise<unknown> {
    const blobInfo = await this.createBlobFromUpload(uploadedFile);
    const messageType = this.resolveMediaMessageType(blobInfo.file_type);
    const defaultContent = `发送了${messageType === "image" ? "图片" : messageType === "audio" ? "音频" : messageType === "video" ? "视频" : "文件"}: ${blobInfo.file_name}`;
    const createdMessage = await this.createMessage(
      currentUserId,
      {
        receiver_id: payload.receiver_id,
        group_id: payload.group_id,
        content: payload.content || defaultContent,
        message_type: messageType,
        file_name: blobInfo.file_name,
        file_size: blobInfo.file_size,
        file_type: blobInfo.file_type,
        local_id: payload.local_id,
      },
      { skipDispatch: true },
    );
    const messageId = (createdMessage as any).id as string;

    await this.attachBlobToMessage(messageId, blobInfo.hash_sha256, {
      display_name: blobInfo.file_name,
      mime_type: blobInfo.file_type,
      size_bytes: blobInfo.file_size,
    });
    await this.updateMessageFileUrlToBlob(messageId);

    const enriched = await this.getMessageByIdForUser(currentUserId, messageId);
    if (!enriched) {
      return createdMessage;
    }
    await this.createDeliveryRecords(enriched as any);
    await this.dispatchFileDeliveryEvents(enriched as any);
    return enriched;
  }

  async createMessage(
    currentUserId: string,
    payload: ChatMessageCreate,
    options?: {
      skipDispatch?: boolean;
    },
  ): Promise<unknown> {
    const chatType: ChatType = payload.group_id ? "group" : "private";
    if (chatType === "private" && !payload.receiver_id) {
      throw new Error("receiver_id is required");
    }
    if (chatType === "group" && !payload.group_id)
      throw new Error("group_id is required");

    const conversationId =
      chatType === "private"
        ? (
            await this.ensurePrivateConversation(
              currentUserId,
              payload.receiver_id as string,
            )
          ).id
        : (payload.group_id as string);

    if (chatType === "group") {
      const targetGroup = await this.prisma.chat_conversation.findFirst({
        where: {
          id: conversationId,
          chat_type: "group",
          is_deleted: false,
          members: {
            some: { user_id: currentUserId, left_at: null },
          },
        },
        select: { id: true, is_dissolved: true },
      });
      if (!targetGroup) {
        throw new Error("group not found");
      }
      if (targetGroup.is_dissolved) {
        throw new Error("group dissolved");
      }
    }

    const now = new Date();
    const created = await this.prisma.chat_message.create({
      data: {
        conversation_id: conversationId,
        sender_id: currentUserId,
        receiver_id: payload.receiver_id || null,
        group_id: chatType === "group" ? payload.group_id || null : null,
        content: payload.content || null,
        message_type: payload.message_type || "text",
        file_url: this.normalizeFileUrl(payload.file_url) || null,
        file_name: payload.file_name || null,
        file_size: payload.file_size || null,
        file_type: payload.file_type || null,
        task_id: payload.task_id || null,
        reference_type: payload.reference_type || null,
        reference_id: payload.reference_id || null,
        reference_data: payload.reference_data
          ? JSON.stringify(payload.reference_data)
          : null,
        read_by: JSON.stringify([currentUserId]),
        local_id: payload.local_id || null,
        created_at: now,
        updated_at: now,
      },
    });

    await this.prisma.chat_conversation_member.updateMany({
      where: {
        conversation_id: conversationId,
        user_id: currentUserId,
        left_at: null,
      },
      data: { last_read_at: now, updated_at: now },
    });

    const sender = await this.prisma.user.findUnique({
      where: { id: currentUserId },
      select: {
        id: true,
        nickname: true,
        username: true,
        email: true,
        avatar: true,
      },
    });

    const apiMessage = this.toApiMessage(created, sender || undefined);
    await syncSearchIndexForRow(this.prisma, "chat_message", created);

    if (
      !options?.skipDispatch &&
      chatType === "private" &&
      payload.receiver_id
    ) {
      const unreadCountForReceiver = await this.getUnreadCount(
        conversationId,
        payload.receiver_id,
      );
      this.wsHelper?.sendToChatUser(payload.receiver_id, {
        type: "new_message",
        data: apiMessage,
      });
      this.wsHelper?.sendToChatUser(payload.receiver_id, {
        type: "unread_count_update",
        data: {
          chat_id: currentUserId,
          unread_count: unreadCountForReceiver,
        },
      });
    }
    if (!options?.skipDispatch && chatType === "group" && payload.group_id) {
      const groupMembers = await this.prisma.chat_conversation_member.findMany({
        where: {
          conversation_id: conversationId,
          left_at: null,
          user_id: { not: currentUserId },
        },
        select: { user_id: true },
      });

      for (const member of groupMembers) {
        const unreadCountForMember = await this.getUnreadCount(
          conversationId,
          member.user_id,
        );
        this.wsHelper?.sendToChatUser(member.user_id, {
          type: "new_message",
          data: apiMessage,
        });
        this.wsHelper?.sendToChatUser(member.user_id, {
          type: "unread_count_update",
          data: {
            chat_id: conversationId,
            unread_count: unreadCountForMember,
          },
        });
      }
    }
    if (!options?.skipDispatch) {
      this.wsHelper?.sendToChatUser(currentUserId, {
        type: "message_sent",
        data: {
          local_id: payload.local_id,
          id: created.id,
          timestamp: created.created_at.toISOString(),
        },
      });
    }

    return apiMessage;
  }

  async markAsRead(
    currentUserId: string,
    messageIds: string[],
  ): Promise<{ message: string }> {
    if (!Array.isArray(messageIds) || messageIds.length === 0) {
      return { message: "ok" };
    }

    const messages = await this.prisma.chat_message.findMany({
      where: { id: { in: messageIds }, is_deleted: false },
      select: { id: true, read_by: true, conversation_id: true },
    });

    if (!messages.length) return { message: "ok" };

    await this.prisma.$transaction(
      messages.map((msg) => {
        const readBy = this.safeJsonArray(msg.read_by);
        if (!readBy.includes(currentUserId)) readBy.push(currentUserId);
        return this.prisma.chat_message.update({
          where: { id: msg.id },
          data: { read_by: JSON.stringify(readBy) },
        });
      }),
    );

    const conversationIds = [
      ...new Set(messages.map((m) => m.conversation_id)),
    ];
    await this.prisma.chat_conversation_member.updateMany({
      where: {
        conversation_id: { in: conversationIds },
        user_id: currentUserId,
        left_at: null,
      },
      data: { last_read_at: new Date() },
    });

    for (const conversationId of conversationIds) {
      const conversation = await this.prisma.chat_conversation.findUnique({
        where: { id: conversationId },
        include: {
          members: {
            where: { left_at: null },
            select: { user_id: true },
          },
        },
      });
      if (!conversation) continue;
      const unreadCount = await this.getUnreadCount(
        conversationId,
        currentUserId,
      );
      const chatId =
        conversation.chat_type === "private"
          ? conversation.members.find((m) => m.user_id !== currentUserId)
              ?.user_id || conversationId
          : conversationId;
      this.wsHelper?.sendToChatUser(currentUserId, {
        type: "unread_count_update",
        data: {
          chat_id: chatId,
          unread_count: unreadCount,
        },
      });
    }

    return { message: "success" };
  }

  async deleteMessage(
    currentUserId: string,
    messageId: string,
  ): Promise<{ message: string }> {
    const msg = await this.prisma.chat_message.findFirst({
      where: { id: messageId, is_deleted: false },
      include: {
        attachment_refs: true,
      },
    });
    if (!msg) throw new Error("消息不存在");
    if (msg.sender_id !== currentUserId) throw new Error("无权删除他人消息");
    await this.prisma.$transaction(async (tx) => {
      await tx.chat_message.update({
        where: { id: messageId },
        data: { is_deleted: true },
      });
      const attachment = msg.attachment_refs[0];
      if (attachment) {
        await tx.chat_blob.update({
          where: { hash_sha256: attachment.blob_hash_sha256 },
          data: { ref_count: { decrement: 1 } },
        });
      }
    });
    await removeSearchIndexForEntity(this.prisma, "chat_message", messageId);
    return { message: "success" };
  }

  async deleteChat(
    currentUserId: string,
    chatId: string,
    chatType: ChatType,
  ): Promise<{ message: string }> {
    const conversationId = await this.resolveConversationId(
      currentUserId,
      chatId,
      chatType,
    );
    if (!conversationId) return { message: "success" };

    await this.prisma.chat_conversation_member.updateMany({
      where: {
        conversation_id: conversationId,
        user_id: currentUserId,
        left_at: null,
      },
      data: { left_at: new Date() },
    });

    return { message: "success" };
  }

  async pinChat(
    currentUserId: string,
    chatId: string,
    chatType: ChatType,
    isPinned: boolean,
  ): Promise<{ message: string }> {
    const conversationId = await this.resolveConversationId(
      currentUserId,
      chatId,
      chatType,
    );
    if (!conversationId) {
      throw new Error("chat not found");
    }
    await this.prisma.chat_conversation_member.updateMany({
      where: {
        conversation_id: conversationId,
        user_id: currentUserId,
        left_at: null,
      },
      data: {
        is_pinned: isPinned,
        updated_at: new Date(),
      },
    });
    return { message: "success" };
  }

  async createGroup(
    currentUserId: string,
    payload: { name: string; member_ids: string[] },
  ) {
    const groupName = (payload.name || "").trim() || "群聊";
    const uniqueMembers = [
      ...new Set([
        currentUserId,
        ...((payload.member_ids || []).filter(Boolean) as string[]),
      ]),
    ];
    if (uniqueMembers.length < 2) {
      throw new Error("群聊至少需要2个成员");
    }
    const conversation = await this.prisma.$transaction(async (tx) => {
      const created = await tx.chat_conversation.create({
        data: {
          chat_type: "group",
          name: groupName,
          created_by_id: currentUserId,
        },
      });
      await tx.chat_conversation_member.createMany({
        data: uniqueMembers.map((userId) => ({
          conversation_id: created.id,
          user_id: userId,
        })),
      });
      return created;
    });
    for (const memberId of uniqueMembers) {
      this.wsHelper?.sendToChatUser(memberId, {
        type: "chat_list_refresh",
        data: {
          reason: "group_created",
          group_id: conversation.id,
          group_name: groupName,
          operator_id: currentUserId,
        },
      });
    }
    return this.getGroup(currentUserId, conversation.id);
  }

  async getUserGroups(currentUserId: string) {
    const memberships = await this.prisma.chat_conversation_member.findMany({
      where: {
        user_id: currentUserId,
        left_at: null,
        conversation: {
          chat_type: "group",
          is_deleted: false,
        },
      },
      include: {
        conversation: {
          include: {
            members: {
              where: { left_at: null },
              select: {
                user_id: true,
                created_at: true,
                is_pinned: true,
                is_muted: true,
                group_nickname: true,
                show_member_nickname: true,
              },
            },
          },
        },
      },
      orderBy: { updated_at: "desc" },
    });
    const data = await Promise.all(
      memberships.map((m) =>
        this.toGroupResponse(
          m.conversation,
          m.conversation.members,
          currentUserId,
        ),
      ),
    );
    return { data, count: data.length };
  }

  async getGroup(currentUserId: string, groupId: string) {
    const group = await this.prisma.chat_conversation.findFirst({
      where: {
        id: groupId,
        chat_type: "group",
        is_deleted: false,
        members: {
          some: { user_id: currentUserId, left_at: null },
        },
      },
      include: {
        members: {
          where: { left_at: null },
          select: {
            user_id: true,
            created_at: true,
            is_pinned: true,
            is_muted: true,
            group_nickname: true,
            show_member_nickname: true,
          },
        },
      },
    });
    if (!group) {
      throw new Error("group not found");
    }
    return this.toGroupResponse(group, group.members, currentUserId);
  }

  async updateGroup(
    currentUserId: string,
    groupId: string,
    payload: { name?: string; avatar?: string; announcement?: string },
  ) {
    const group = await this.prisma.chat_conversation.findFirst({
      where: {
        id: groupId,
        chat_type: "group",
        is_deleted: false,
      },
      include: {
        members: {
          where: { left_at: null },
          select: {
            user_id: true,
            created_at: true,
            is_pinned: true,
            is_muted: true,
            group_nickname: true,
            show_member_nickname: true,
          },
        },
      },
    });
    if (!group) throw new Error("group not found");
    if (group.is_dissolved) throw new Error("group dissolved");
    const canManage = await this.canManageGroup(
      currentUserId,
      group.created_by_id || undefined,
    );
    if (!canManage) throw new Error("no permission");

    const updated = await this.prisma.chat_conversation.update({
      where: { id: groupId },
      data: {
        name: payload.name?.trim() || group.name,
        avatar: payload.avatar ?? group.avatar,
        announcement:
          payload.announcement !== undefined
            ? payload.announcement.trim()
            : group.announcement,
      },
      include: {
        members: {
          where: { left_at: null },
          select: {
            user_id: true,
            created_at: true,
            is_pinned: true,
            is_muted: true,
            group_nickname: true,
            show_member_nickname: true,
          },
        },
      },
    });
    return this.toGroupResponse(updated, updated.members, currentUserId);
  }

  async dissolveGroup(
    currentUserId: string,
    groupId: string,
  ): Promise<{ message: string }> {
    const group = await this.prisma.chat_conversation.findFirst({
      where: {
        id: groupId,
        chat_type: "group",
        is_deleted: false,
      },
      include: {
        members: {
          where: { left_at: null },
          select: { user_id: true },
        },
      },
    });
    if (!group) throw new Error("group not found");
    if (group.is_dissolved) return { message: "success" };

    const canManage = await this.canManageGroup(
      currentUserId,
      group.created_by_id || undefined,
    );
    if (!canManage) throw new Error("no permission");

    await this.prisma.chat_conversation.update({
      where: { id: groupId },
      data: {
        is_dissolved: true,
        dissolved_at: new Date(),
        dissolved_by_id: currentUserId,
      },
    });

    for (const member of group.members) {
      this.wsHelper?.sendToChatUser(member.user_id, {
        type: "chat_list_refresh",
        data: {
          reason: "group_dissolved",
          group_id: groupId,
          group_name: group.name || "群聊",
          operator_id: currentUserId,
        },
      });
    }

    return { message: "success" };
  }

  async addGroupMembers(
    currentUserId: string,
    groupId: string,
    userIds: string[],
  ): Promise<{ message: string }> {
    const group = await this.prisma.chat_conversation.findFirst({
      where: { id: groupId, chat_type: "group", is_deleted: false },
      select: { id: true, created_by_id: true, name: true, is_dissolved: true },
    });
    if (!group) throw new Error("group not found");
    if (group.is_dissolved) throw new Error("group dissolved");
    const canManage = await this.canManageGroup(
      currentUserId,
      group.created_by_id || undefined,
    );
    if (!canManage) throw new Error("no permission");

    const ids = [...new Set((userIds || []).filter(Boolean))];
    for (const userId of ids) {
      await this.prisma.chat_conversation_member.upsert({
        where: {
          conversation_id_user_id: {
            conversation_id: groupId,
            user_id: userId,
          },
        },
        update: {
          left_at: null,
          updated_at: new Date(),
        },
        create: {
          conversation_id: groupId,
          user_id: userId,
        },
      });
    }
    for (const userId of ids) {
      this.wsHelper?.sendToChatUser(userId, {
        type: "chat_list_refresh",
        data: {
          reason: "group_members_added",
          group_id: groupId,
          group_name: group.name || "群聊",
          operator_id: currentUserId,
        },
      });
    }
    return { message: "success" };
  }

  async removeGroupMembers(
    currentUserId: string,
    groupId: string,
    userIds: string[],
  ): Promise<{ message: string }> {
    const group = await this.prisma.chat_conversation.findFirst({
      where: { id: groupId, chat_type: "group", is_deleted: false },
      select: { id: true, created_by_id: true, name: true, is_dissolved: true },
    });
    if (!group) throw new Error("group not found");
    if (group.is_dissolved) throw new Error("group dissolved");
    const canManage = await this.canManageGroup(
      currentUserId,
      group.created_by_id || undefined,
    );
    if (!canManage) throw new Error("no permission");

    const ids = [...new Set((userIds || []).filter(Boolean))].filter(
      (id) => id !== group.created_by_id,
    );
    if (!ids.length) return { message: "success" };

    await this.prisma.chat_conversation_member.updateMany({
      where: {
        conversation_id: groupId,
        user_id: { in: ids },
        left_at: null,
      },
      data: {
        left_at: new Date(),
        updated_at: new Date(),
      },
    });
    for (const userId of ids) {
      this.wsHelper?.sendToChatUser(userId, {
        type: "chat_list_refresh",
        data: {
          reason: "group_members_removed",
          group_id: groupId,
          group_name: group.name || "群聊",
          operator_id: currentUserId,
        },
      });
    }
    return { message: "success" };
  }

  async updateMyGroupSettings(
    currentUserId: string,
    groupId: string,
    payload: {
      group_nickname?: string;
      show_member_nickname?: boolean;
      is_muted?: boolean;
    },
  ) {
    const membership = await this.prisma.chat_conversation_member.findFirst({
      where: {
        conversation_id: groupId,
        user_id: currentUserId,
        left_at: null,
        conversation: {
          chat_type: "group",
          is_deleted: false,
        },
      },
      select: { id: true },
    });
    if (!membership) throw new Error("group not found");

    await this.prisma.chat_conversation_member.update({
      where: { id: membership.id },
      data: {
        group_nickname:
          payload.group_nickname !== undefined
            ? payload.group_nickname.trim()
            : undefined,
        show_member_nickname: payload.show_member_nickname,
        is_muted: payload.is_muted,
      },
    });

    return this.getGroup(currentUserId, groupId);
  }

  private async resolveConversationId(
    currentUserId: string,
    chatId: string,
    chatType: ChatType,
  ): Promise<string | null> {
    if (chatType === "group") return chatId;
    if (chatId === currentUserId) {
      const selfMembership =
        await this.prisma.chat_conversation_member.findFirst({
          where: {
            user_id: currentUserId,
            left_at: null,
            conversation: {
              chat_type: "private",
              members: {
                every: {
                  user_id: currentUserId,
                },
              },
            },
          },
          select: { conversation_id: true },
          orderBy: { updated_at: "desc" },
        });
      if (selfMembership) {
        return selfMembership.conversation_id;
      }
    }
    const membership = await this.prisma.chat_conversation_member.findFirst({
      where: {
        user_id: currentUserId,
        left_at: null,
        conversation: {
          chat_type: "private",
          members: {
            some: {
              user_id: chatId,
              left_at: null,
            },
          },
        },
      },
      select: {
        conversation_id: true,
      },
      orderBy: { updated_at: "desc" },
    });

    if (membership) {
      return membership.conversation_id;
    }

    const privateConversation = await this.findPrivateConversation(
      currentUserId,
      chatId,
    );
    return privateConversation?.id || null;
  }

  private async ensurePrivateConversation(userA: string, userB: string) {
    const existing = await this.findPrivateConversation(userA, userB);
    if (existing) return existing;
    const isSelfChat = userA === userB;

    return this.prisma.$transaction(async (tx) => {
      const conversation = await tx.chat_conversation.create({
        data: { chat_type: "private", created_by_id: userA },
      });
      await tx.chat_conversation_member.createMany({
        data: isSelfChat
          ? [{ conversation_id: conversation.id, user_id: userA }]
          : [
              { conversation_id: conversation.id, user_id: userA },
              { conversation_id: conversation.id, user_id: userB },
            ],
      });
      return conversation;
    });
  }

  private async findPrivateConversation(userA: string, userB: string) {
    const isSelfChat = userA === userB;
    const candidates = await this.prisma.chat_conversation.findMany({
      where: {
        chat_type: "private",
        is_deleted: false,
        members: {
          some: { user_id: userA, left_at: null },
        },
        ...(isSelfChat
          ? {}
          : {
              AND: [{ members: { some: { user_id: userB, left_at: null } } }],
            }),
      },
      include: {
        members: {
          where: { left_at: null },
          select: { user_id: true },
        },
        messages: {
          where: { is_deleted: false },
          orderBy: { created_at: "desc" },
          take: 1,
        },
      },
      orderBy: { created_at: "desc" },
    });

    const matched = candidates.filter((c) => {
      const memberIds = [...new Set(c.members.map((m) => m.user_id))];
      if (isSelfChat) {
        return memberIds.length === 1 && memberIds[0] === userA;
      }
      return (
        memberIds.length === 2 &&
        memberIds.includes(userA) &&
        memberIds.includes(userB)
      );
    });

    if (!matched.length) return null;

    matched.sort((a, b) => {
      const aTime =
        a.messages[0]?.created_at?.getTime() || a.created_at.getTime();
      const bTime =
        b.messages[0]?.created_at?.getTime() || b.created_at.getTime();
      return bTime - aTime;
    });

    return (
      matched.find((c) => {
        const memberIds = [...new Set(c.members.map((m) => m.user_id))];
        if (isSelfChat) {
          return memberIds.length === 1 && memberIds[0] === userA;
        }
        return (
          memberIds.length === 2 &&
          memberIds.includes(userA) &&
          memberIds.includes(userB)
        );
      }) || matched[0]
    );
  }

  private async canManageGroup(
    currentUserId: string,
    ownerId?: string,
  ): Promise<boolean> {
    if (ownerId && ownerId === currentUserId) return true;
    const user = await this.prisma.user.findUnique({
      where: { id: currentUserId },
      select: { is_admin: true, is_superuser: true },
    });
    return !!(user?.is_admin || user?.is_superuser);
  }

  private async getUnreadCount(
    conversationId: string,
    userId: string,
  ): Promise<number> {
    const membership = await this.prisma.chat_conversation_member.findFirst({
      where: {
        conversation_id: conversationId,
        user_id: userId,
        left_at: null,
      },
      select: { last_read_at: true },
    });
    const after = membership?.last_read_at || new Date(0);
    return this.prisma.chat_message.count({
      where: {
        conversation_id: conversationId,
        is_deleted: false,
        sender_id: { not: userId },
        created_at: { gt: after },
      },
    });
  }

  private async getAttachmentMap(
    messageIds: string[],
  ): Promise<Map<string, AttachmentRefRecord>> {
    if (!messageIds.length) return new Map();
    const attachments = await this.prisma.chat_attachment_ref.findMany({
      where: { message_id: { in: messageIds } },
      include: {
        blob: {
          select: {
            hash_sha256: true,
            storage_status: true,
          },
        },
      },
    });
    return new Map(
      attachments.map((attachment) => [attachment.message_id, attachment]),
    );
  }

  private async getDeliveryMap(messageIds: string[], currentUserId: string) {
    if (!messageIds.length) return new Map();
    const deliveries = await this.prisma.chat_delivery.findMany({
      where: {
        message_id: { in: messageIds },
        recipient_user_id: currentUserId,
      },
    });
    return new Map(
      deliveries.map((delivery) => [delivery.message_id, delivery]),
    );
  }

  private async attachBlobToMessage(
    messageId: string,
    hashSha256: string,
    input: {
      display_name: string;
      mime_type: string;
      size_bytes: number;
    },
  ) {
    await this.prisma.$transaction(async (tx) => {
      await tx.chat_attachment_ref.upsert({
        where: { message_id: messageId },
        update: {
          blob_hash_sha256: hashSha256,
          display_name: input.display_name,
          mime_type: input.mime_type,
          size_bytes: input.size_bytes,
          updated_at: new Date(),
        },
        create: {
          message_id: messageId,
          blob_hash_sha256: hashSha256,
          display_name: input.display_name,
          mime_type: input.mime_type,
          size_bytes: input.size_bytes,
        },
      });
      await tx.chat_blob.update({
        where: { hash_sha256: hashSha256 },
        data: {
          storage_status: "available",
          ref_count: { increment: 1 },
        },
      });
    });
  }

  private async updateMessageFileUrlToBlob(messageId: string) {
    const blobUrl = this.buildChatBlobUrl(messageId);
    await this.prisma.chat_message.update({
      where: { id: messageId },
      data: {
        file_url: blobUrl,
      },
    });
  }

  private async createDeliveryRecords(message: {
    id: string;
    conversation_id: string;
    sender_id: string;
    receiver_id?: string | null;
    group_id?: string | null;
  }) {
    const recipients = await this.resolveDeliveryRecipients(
      message.sender_id,
      message.receiver_id || null,
      message.group_id || null,
      message.conversation_id,
    );
    if (!recipients.length) return;

    await this.prisma.$transaction(
      recipients.map((recipientId) =>
        this.prisma.chat_delivery.upsert({
          where: {
            message_id_recipient_user_id: {
              message_id: message.id,
              recipient_user_id: recipientId,
            },
          },
          update: {
            status: "pending",
            failure_reason: null,
            updated_at: new Date(),
          },
          create: {
            message_id: message.id,
            recipient_user_id: recipientId,
            status: "pending",
          },
        }),
      ),
    );
  }

  private async resolveDeliveryRecipients(
    senderId: string,
    receiverId: string | null,
    groupId: string | null,
    conversationId: string,
  ): Promise<string[]> {
    if (receiverId) return [receiverId];
    if (!groupId) return [];
    const members = await this.prisma.chat_conversation_member.findMany({
      where: {
        conversation_id: conversationId,
        left_at: null,
        user_id: { not: senderId },
      },
      select: { user_id: true },
    });
    return members.map((member) => member.user_id);
  }

  private async getMessageByIdForUser(
    currentUserId: string,
    messageId: string,
  ) {
    const message = await this.prisma.chat_message.findFirst({
      where: { id: messageId, is_deleted: false },
    });
    if (!message) return null;
    const attachmentMap = await this.getAttachmentMap([messageId]);
    const deliveryMap = await this.getDeliveryMap([messageId], currentUserId);
    const sender = await this.prisma.user.findUnique({
      where: { id: message.sender_id },
      select: {
        id: true,
        username: true,
        nickname: true,
        email: true,
        avatar: true,
      },
    });
    return this.toApiMessage(
      message as unknown as DbMessage,
      sender || undefined,
      attachmentMap.get(messageId),
      deliveryMap.get(messageId),
    );
  }

  private async dispatchFileDeliveryEvents(message: any) {
    const senderId = String(message.sender_id || "");
    const receiverId = String(message.receiver_id || "");
    const groupId = String(message.group_id || "");
    const conversationId = groupId || receiverId;
    const attachment = message.attachment;
    const recipients = await this.resolveDeliveryRecipients(
      senderId,
      receiverId || null,
      groupId || null,
      message.group_id || message.conversation_id || conversationId,
    );

    for (const recipientId of recipients) {
      const unreadCountForRecipient = await this.getUnreadCount(
        message.group_id || message.conversation_id || conversationId,
        recipientId,
      );
      this.wsHelper?.sendToChatUser(recipientId, {
        type: "new_message",
        data: {
          ...message,
          attachment: attachment
            ? {
                ...attachment,
                delivery_status: "pending",
              }
            : undefined,
        },
      });
      this.wsHelper?.sendToChatUser(recipientId, {
        type: "file_delivery_pending",
        data: {
          message_id: message.id,
          attachment,
        },
      });
      this.wsHelper?.sendToChatUser(recipientId, {
        type: "file_delivery_ready",
        data: {
          message_id: message.id,
          attachment,
        },
      });
      this.wsHelper?.sendToChatUser(recipientId, {
        type: "unread_count_update",
        data: {
          chat_id: message.group_id ? message.group_id : senderId,
          unread_count: unreadCountForRecipient,
        },
      });
    }

    this.wsHelper?.sendToChatUser(senderId, {
      type: "message_sent",
      data: {
        local_id: message.local_id,
        id: message.id,
        timestamp: message.created_at,
      },
    });
  }

  private buildAttachmentMeta(
    attachment: AttachmentRefRecord | undefined,
    delivery?: { status: string } | null,
  ): ChatAttachmentMeta | undefined {
    if (!attachment) return undefined;
    return {
      hash_sha256: attachment.blob.hash_sha256,
      display_name: attachment.display_name,
      mime_type: attachment.mime_type,
      size_bytes: attachment.size_bytes,
      storage_status:
        (attachment.blob.storage_status as
          | "pending"
          | "available"
          | "expired"
          | "deleted") || "pending",
      download_url: this.buildChatBlobUrl(attachment.message_id),
      auto_receive: this.shouldAutoReceiveMimeType(attachment.mime_type),
      delivery_status: delivery?.status as any,
    };
  }

  private toApiMessage(
    message: DbMessage,
    sender?: any,
    attachment?: AttachmentRefRecord,
    delivery?: { status: string } | null,
  ): Record<string, unknown> {
    const attachmentMeta = this.buildAttachmentMeta(attachment, delivery);
    return {
      id: message.id,
      conversation_id: message.conversation_id,
      sender_id: message.sender_id,
      receiver_id: message.receiver_id || undefined,
      group_id: message.group_id || undefined,
      content: message.content || undefined,
      message_type: message.message_type,
      file_url:
        attachmentMeta?.download_url ||
        this.normalizeFileUrl(message.file_url) ||
        undefined,
      file_name: attachmentMeta?.display_name || message.file_name || undefined,
      file_size: attachmentMeta?.size_bytes || message.file_size || undefined,
      file_type: attachmentMeta?.mime_type || message.file_type || undefined,
      task_id: message.task_id || undefined,
      read_by: this.safeJsonArray(message.read_by),
      is_deleted: message.is_deleted,
      is_recalled: message.is_recalled,
      local_id: message.local_id || undefined,
      created_at: message.created_at.toISOString(),
      updated_at: message.updated_at.toISOString(),
      reference_type: message.reference_type || undefined,
      reference_id: message.reference_id || undefined,
      reference_data: message.reference_data
        ? this.safeJsonObject(message.reference_data)
        : undefined,
      sender: sender
        ? {
            id: sender.id,
            username: sender.username || undefined,
            nickname: sender.nickname || undefined,
            email: sender.email,
            avatar: this.toAvatarSrc(sender.avatar),
            avatar_url: this.buildUserAvatarUrl(sender.id, sender.avatar),
          }
        : undefined,
      attachment: attachmentMeta,
    };
  }

  private formatLastMessage(message: DbMessage | null): string | undefined {
    if (!message) return undefined;
    if (message.content) return message.content;
    if (message.file_name) return `[文件] ${message.file_name}`;
    return `[${message.message_type}]`;
  }

  private normalizeSearchQuery(query: string): string {
    return query.trim().toLowerCase();
  }

  private parseSearchDateRange(
    query: string,
  ): { start: Date; end: Date } | null {
    const normalized = query.trim();
    if (!normalized) return null;

    const currentYear = new Date().getFullYear();
    const patterns = [
      /^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})(?:日)?$/,
      /^(\d{1,2})[-/.月](\d{1,2})(?:日)?$/,
    ];
    const fullDateMatch = normalized.match(patterns[0]);
    const shortDateMatch = normalized.match(patterns[1]);
    const year = fullDateMatch
      ? Number.parseInt(fullDateMatch[1], 10)
      : currentYear;
    const month = Number.parseInt(
      (fullDateMatch || shortDateMatch)?.[fullDateMatch ? 2 : 1] || "",
      10,
    );
    const day = Number.parseInt(
      (fullDateMatch || shortDateMatch)?.[fullDateMatch ? 3 : 2] || "",
      10,
    );

    if (
      !Number.isInteger(year) ||
      !Number.isInteger(month) ||
      !Number.isInteger(day)
    ) {
      return null;
    }
    const start = new Date(year, month - 1, day);
    if (
      start.getFullYear() !== year ||
      start.getMonth() !== month - 1 ||
      start.getDate() !== day
    ) {
      return null;
    }
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    return { start, end };
  }

  private matchesSearchText(
    normalizedQuery: string,
    ...values: Array<string | null | undefined>
  ): boolean {
    return matchSearchValues(
      values.map((value) => ({ value: value || "" })),
      normalizedQuery,
    ).matched;
  }

  private formatMessageSearchPreview(message: DbMessage): string {
    if (message.content?.trim()) {
      return message.content.trim();
    }
    if (message.file_name?.trim()) {
      return `[文件] ${message.file_name.trim()}`;
    }
    if (message.reference_data) {
      const referenceData = this.safeJsonObject(message.reference_data);
      const title = String(referenceData.title || "").trim();
      const modelName = String(referenceData.model_name || "").trim();
      if (title && modelName) {
        return `[${modelName}] ${title}`;
      }
      if (title) {
        return title;
      }
    }
    return `[${message.message_type}]`;
  }

  private flattenSearchableReferenceData(
    value: Record<string, unknown>,
  ): string {
    const parts: string[] = [];
    const visit = (item: unknown) => {
      if (item === null || item === undefined) return;
      if (
        typeof item === "string" ||
        typeof item === "number" ||
        typeof item === "boolean"
      ) {
        parts.push(String(item));
        return;
      }
      if (Array.isArray(item)) {
        item.forEach(visit);
        return;
      }
      if (typeof item === "object") {
        Object.values(item as Record<string, unknown>).forEach(visit);
      }
    };

    visit(value);
    return parts.join(" ");
  }

  private extractSearchMatch(
    normalizedQuery: string,
    ...values: Array<string | null | undefined>
  ): string {
    const matchedValue =
      values.find((value) =>
        this.matchesSearchText(normalizedQuery, value),
      ) ||
      values.find(Boolean) ||
      "";
    return String(matchedValue).trim();
  }

  private safeJsonArray(value: string | null | undefined): string[] {
    if (!value) return [];
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed.map((item) => String(item)) : [];
    } catch {
      return [];
    }
  }

  private safeJsonObject(value: string): Record<string, unknown> {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }

  private toAvatarSrc(avatar: string | null | undefined): string | undefined {
    if (!avatar) return undefined;
    if (avatar.startsWith("data:")) return avatar;
    if (avatar.startsWith("http://") || avatar.startsWith("https://"))
      return avatar;
    return `data:image/png;base64,${avatar}`;
  }

  private buildUserAvatarUrl(
    userId: string | null | undefined,
    avatar: string | null | undefined,
  ): string | undefined {
    if (!userId || !avatar) return undefined;
    return config.apiPaths.user.getUserAvatar.replace("{id}", userId);
  }

  private async getRelayBlobStoragePath(): Promise<string> {
    const storagePath = getStorageLayout().chatRelayBlobs;
    await fs.mkdir(storagePath, { recursive: true });
    return storagePath;
  }

  private buildRelayBlobObjectPath(hashSha256: string): string {
    const first = hashSha256.slice(0, 2) || "00";
    const second = hashSha256.slice(2, 4) || "00";
    return path.posix.join(first, second, `${hashSha256}.blob`);
  }

  private async getFileStoragePath(): Promise<string> {
    const storagePath = getStorageLayout().chatFiles;
    await fs.mkdir(storagePath, { recursive: true });
    return storagePath;
  }

  private getDateFolderPath(date: Date): string {
    const year = String(date.getFullYear());
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  private normalizeIncomingFileName(originalName: string): string {
    const source = (originalName || "").trim();
    if (!source) return "未命名文件";
    const decoded = Buffer.from(source, "latin1").toString("utf8");
    if (
      this.looksLikeMojibake(source) &&
      this.containsCjk(decoded) &&
      !this.looksLikeMojibake(decoded)
    ) {
      return decoded.trim() || "未命名文件";
    }
    return source;
  }

  private looksLikeMojibake(value: string): boolean {
    // Typical UTF-8-as-latin1 mojibake markers.
    return /[ÃÂÐÑØÞæçåäöü]/.test(value);
  }

  private containsCjk(value: string): boolean {
    return /[\u3400-\u9FFF]/.test(value);
  }

  private sanitizeFileBaseName(name: string): string {
    const noPathIllegal = (name || "").replace(/[\\/:*?"<>|]+/g, "_");
    const noControlChars = Array.from(noPathIllegal)
      .map((char) => (char.charCodeAt(0) < 32 ? "_" : char))
      .join("");
    const base = noControlChars
      .replace(/\s+/g, " ")
      .trim()
      .replace(/[. ]+$/g, "");
    return base || "未命名文件";
  }

  private normalizeFolderRelativePath(relativePath: string): string {
    const normalized = (relativePath || "")
      .replace(/\\/g, "/")
      .replace(/^\/+/, "")
      .replace(/\/+/g, "/")
      .trim();
    return normalized || "文件夹/未命名文件";
  }

  private resolveUploadedFileMeta(
    file: Express.Multer.File,
    preferredName?: string,
  ): { fileName: string; mimeType: string } {
    const sourceName = preferredName || file.originalname || "未命名文件";
    const detectedMimeType = this.detectMimeTypeFromBuffer(file.buffer);
    const mimeType =
      detectedMimeType ||
      file.mimetype ||
      this.resolveMimeTypeFromName(sourceName);
    const normalizedName = this.normalizeIncomingFileName(sourceName);

    return {
      fileName: this.normalizeFileNameForMimeType(normalizedName, mimeType),
      mimeType,
    };
  }

  private normalizeFileNameForMimeType(
    fileName: string,
    mimeType: string,
  ): string {
    const preferredExtensions = this.resolveFileExtensions(mimeType);
    if (!preferredExtensions.length) return fileName;

    const ext = path.extname(fileName || "").toLowerCase();
    if (ext && preferredExtensions.includes(ext)) return fileName;

    const mimeFromName = ext ? this.resolveMimeTypeFromName(fileName) : "";
    const shouldRewrite =
      !ext ||
      this.isInlineTransferMimeType(mimeType) ||
      this.isInlineTransferMimeType(mimeFromName);
    if (!shouldRewrite) return fileName;

    const rawBase = ext ? fileName.slice(0, -ext.length) : fileName;
    const baseName = this.sanitizeFileBaseName(rawBase || "未命名文件");
    return `${baseName}${preferredExtensions[0]}`;
  }

  private detectMimeTypeFromBuffer(
    buffer?: Buffer | Uint8Array,
  ): string | null {
    if (!buffer || buffer.length < 4) return null;
    const header = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
    if (header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) {
      return "image/jpeg";
    }
    if (
      header.length >= 8 &&
      header[0] === 0x89 &&
      header[1] === 0x50 &&
      header[2] === 0x4e &&
      header[3] === 0x47 &&
      header[4] === 0x0d &&
      header[5] === 0x0a &&
      header[6] === 0x1a &&
      header[7] === 0x0a
    ) {
      return "image/png";
    }
    const firstFour = header.subarray(0, 4).toString("ascii");
    const firstSix = header.subarray(0, 6).toString("ascii");
    if (firstSix === "GIF87a" || firstSix === "GIF89a") return "image/gif";
    if (
      header.length >= 12 &&
      firstFour === "RIFF" &&
      header.subarray(8, 12).toString("ascii") === "WEBP"
    ) {
      return "image/webp";
    }
    if (header[0] === 0x42 && header[1] === 0x4d) return "image/bmp";
    if (firstFour === "%PDF") return "application/pdf";
    if (header.subarray(0, 3).toString("ascii") === "ID3") {
      return "audio/mpeg";
    }
    if (header[0] === 0xff && (header[1] & 0xe0) === 0xe0) {
      return "audio/mpeg";
    }
    if (
      header.length >= 12 &&
      firstFour === "RIFF" &&
      header.subarray(8, 12).toString("ascii") === "WAVE"
    ) {
      return "audio/wav";
    }
    if (firstFour === "OggS") return "audio/ogg";
    if (
      header.length >= 12 &&
      header.subarray(4, 8).toString("ascii") === "ftyp"
    ) {
      return "video/mp4";
    }
    if (
      header[0] === 0x1a &&
      header[1] === 0x45 &&
      header[2] === 0xdf &&
      header[3] === 0xa3
    ) {
      return "video/webm";
    }
    return null;
  }

  private async resolveNonConflictingFileName(
    folderPath: string,
    originalName: string,
    mimeType: string | null | undefined,
  ): Promise<string> {
    const originalExt = path.extname(originalName || "");
    const ext =
      originalExt || this.resolveFileExtension(originalName, mimeType);
    const rawBase = originalExt
      ? path.basename(originalName, originalExt)
      : path.basename(originalName || "", ext);
    const baseName = this.sanitizeFileBaseName(rawBase || "未命名文件");

    let index = 0;
    while (index < 10000) {
      const candidate =
        index === 0 ? `${baseName}${ext}` : `${baseName}(${index})${ext}`;
      const absPath = path.join(folderPath, candidate);
      try {
        await fs.access(absPath);
        index += 1;
      } catch {
        return candidate;
      }
    }
    throw new Error("file name conflict limit reached");
  }

  private async resolveNonConflictingFolderName(
    parentFolder: string,
    preferredFolderName: string,
  ): Promise<string> {
    const baseName = this.sanitizeFileBaseName(preferredFolderName || "文件夹");
    let index = 0;
    while (index < 10000) {
      const candidate = index === 0 ? baseName : `${baseName}(${index})`;
      const absPath = path.join(parentFolder, candidate);
      try {
        await fs.access(absPath);
        index += 1;
      } catch {
        return candidate;
      }
    }
    throw new Error("folder name conflict limit reached");
  }

  private normalizeSafeObjectPath(objectPath: string): string | null {
    if (!objectPath) return null;
    try {
      const normalized = path
        .normalize(objectPath.replace(/\\/g, "/"))
        .replace(/^[/\\]+/, "");
      if (!normalized || path.isAbsolute(normalized)) return null;
      if (normalized.split(path.sep).includes("..")) return null;
      return normalized;
    } catch {
      return null;
    }
  }

  private buildChatFileUrl(objectPath: string): string {
    const pathTemplate =
      config.apiPaths.chat.getFile ||
      "/api/v1/chat/files/{bucket_name}/{object_name}";
    const encodedObjectPath = encodeURIComponent(objectPath);
    return pathTemplate
      .replace("{bucket_name}", "messages")
      .replace("{object_name}", encodedObjectPath);
  }

  private buildChatBlobUrl(messageId: string): string {
    return (
      config.apiPaths.chat.getBlob || "/api/v1/chat/files/blob/{message_id}"
    ).replace("{message_id}", encodeURIComponent(messageId));
  }

  private shouldAutoReceiveMimeType(
    mimeType: string | null | undefined,
  ): boolean {
    const normalized = String(mimeType || "");
    return (
      normalized.startsWith("image/") ||
      normalized.startsWith("audio/") ||
      normalized.startsWith("video/") ||
      normalized === "application/pdf"
    );
  }

  private resolveMediaMessageType(
    mimeType: string,
  ): "image" | "file" | "audio" | "video" {
    if (mimeType.startsWith("image/")) return "image";
    if (mimeType.startsWith("audio/")) return "audio";
    if (mimeType.startsWith("video/")) return "video";
    return "file";
  }

  private resolveFileExtension(
    originalName: string,
    mimeType: string | null | undefined,
  ): string {
    const originalExt = path
      .extname(originalName || "")
      .trim()
      .toLowerCase();
    if (originalExt && /^[a-z0-9.]+$/i.test(originalExt)) {
      return originalExt;
    }

    return this.resolveFileExtensions(mimeType)[0] || "";
  }

  private resolveFileExtensions(mimeType: string | null | undefined): string[] {
    const fallbackMap: Record<string, string[]> = {
      "image/jpeg": [".jpg", ".jpeg"],
      "image/png": [".png"],
      "image/gif": [".gif"],
      "image/webp": [".webp"],
      "image/bmp": [".bmp"],
      "image/svg+xml": [".svg"],
      "audio/mpeg": [".mp3"],
      "audio/wav": [".wav"],
      "audio/ogg": [".ogg"],
      "video/mp4": [".mp4", ".m4v", ".mov"],
      "video/webm": [".webm"],
      "application/pdf": [".pdf"],
    };
    return fallbackMap[mimeType || ""] || [];
  }

  private isInlineTransferMimeType(
    mimeType: string | null | undefined,
  ): boolean {
    const normalized = String(mimeType || "");
    return (
      normalized.startsWith("image/") ||
      normalized.startsWith("audio/") ||
      normalized.startsWith("video/") ||
      normalized === "application/pdf"
    );
  }

  private resolveMimeTypeFromName(fileName: string): string {
    const ext = path.extname(fileName).toLowerCase();
    const mimeMap: Record<string, string> = {
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".png": "image/png",
      ".gif": "image/gif",
      ".webp": "image/webp",
      ".bmp": "image/bmp",
      ".svg": "image/svg+xml",
      ".pdf": "application/pdf",
      ".mp3": "audio/mpeg",
      ".wav": "audio/wav",
      ".ogg": "audio/ogg",
      ".mp4": "video/mp4",
      ".m4v": "video/mp4",
      ".mov": "video/mp4",
      ".webm": "video/webm",
    };
    return mimeMap[ext] || "application/octet-stream";
  }

  private normalizeFileUrl(fileUrl?: string | null): string | undefined {
    if (!fileUrl) return undefined;
    if (fileUrl.startsWith("data:")) return fileUrl;
    if (fileUrl.startsWith("/api/")) {
      return fileUrl.split("?")[0];
    }
    if (fileUrl.startsWith("http://") || fileUrl.startsWith("https://")) {
      try {
        const parsed = new URL(fileUrl);
        if (parsed.pathname.startsWith("/api/")) {
          return parsed.pathname;
        }
      } catch {
        return fileUrl;
      }
      return fileUrl;
    }

    // Backward compatibility: raw file name stored in DB.
    if (!fileUrl.includes("/")) {
      return this.buildChatFileUrl(fileUrl);
    }
    return fileUrl;
  }

  private async toGroupResponse(
    group: {
      id: string;
      name: string | null;
      avatar: string | null;
      announcement?: string | null;
      created_by_id: string | null;
      is_dissolved?: boolean;
      dissolved_at?: Date | null;
      dissolved_by_id?: string | null;
      created_at: Date;
      updated_at: Date;
    },
    members: Array<{
      user_id: string;
      created_at?: Date;
      is_pinned?: boolean;
      is_muted?: boolean;
      group_nickname?: string | null;
      show_member_nickname?: boolean;
    }>,
    currentUserId?: string,
  ) {
    const memberIds = members.map((m) => m.user_id);
    const users = memberIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: memberIds } },
          select: {
            id: true,
            username: true,
            nickname: true,
            email: true,
            avatar: true,
          },
        })
      : [];
    const userMap = new Map(users.map((u) => [u.id, u]));

    return {
      id: group.id,
      name: group.name || "群聊",
      announcement: group.announcement || "",
      description: group.announcement || "",
      avatar: this.toAvatarSrc(group.avatar),
      owner_id: group.created_by_id || "",
      is_dissolved: !!group.is_dissolved,
      dissolved_at: group.dissolved_at?.toISOString(),
      dissolved_by_id: group.dissolved_by_id || "",
      max_members: 500,
      is_public: false,
      allow_invite: true,
      is_active: true,
      created_at: group.created_at.toISOString(),
      updated_at: group.updated_at.toISOString(),
      members: members.map((m) => {
        const profile = userMap.get(m.user_id);
        return {
          id: m.user_id,
          username: profile?.username || "",
          nickname: profile?.nickname || "",
          email: profile?.email || "",
          avatar: this.toAvatarSrc(profile?.avatar),
          role: m.user_id === group.created_by_id ? "owner" : "member",
          joined_at: m.created_at?.toISOString?.(),
          group_nickname: m.group_nickname || "",
        };
      }),
      member_count: members.length,
      current_user_settings: (() => {
        const currentMember = members.find((m) => m.user_id === currentUserId);
        return {
          is_pinned: !!currentMember?.is_pinned,
          is_muted: !!currentMember?.is_muted,
          group_nickname: currentMember?.group_nickname || "",
          show_member_nickname:
            currentMember?.show_member_nickname !== undefined
              ? !!currentMember.show_member_nickname
              : true,
        };
      })(),
    };
  }

  private async findReadableFileMessage(
    currentUserId: string,
    objectPath: string,
  ) {
    const expectedPath = this.buildChatFileUrl(objectPath);
    const legacyPath = this.buildChatFileUrl(objectPath.replace(/\\/g, "/"));
    const baseName = path.basename(objectPath);
    const directFileMessage = await this.prisma.chat_message.findFirst({
      where: {
        is_deleted: false,
        OR: [
          { file_url: expectedPath },
          { file_url: legacyPath },
          { file_url: { endsWith: `/${baseName}` } },
        ],
        AND: [
          {
            OR: [
              { sender_id: currentUserId },
              { receiver_id: currentUserId },
              {
                conversation: {
                  members: {
                    some: {
                      user_id: currentUserId,
                      left_at: null,
                    },
                  },
                },
              },
            ],
          },
        ],
      },
      select: {
        id: true,
        file_name: true,
        file_type: true,
      },
      orderBy: { created_at: "desc" },
    });
    if (directFileMessage) return directFileMessage;

    // Folder message compatibility: file entries are stored in reference_data.
    const pathNeedle = objectPath.replace(/\\/g, "/");
    const folderMessage = await this.prisma.chat_message.findFirst({
      where: {
        is_deleted: false,
        reference_type: "folder_attachment",
        OR: [
          { reference_data: { contains: pathNeedle } },
          { reference_data: { contains: baseName } },
        ],
        AND: [
          {
            OR: [
              { sender_id: currentUserId },
              { receiver_id: currentUserId },
              {
                conversation: {
                  members: {
                    some: {
                      user_id: currentUserId,
                      left_at: null,
                    },
                  },
                },
              },
            ],
          },
        ],
      },
      select: {
        id: true,
        file_name: true,
        file_type: true,
      },
      orderBy: { created_at: "desc" },
    });
    return folderMessage;
  }
}
