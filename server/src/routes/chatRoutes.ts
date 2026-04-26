import { Router, type Request, type Response } from "express";
import multer from "multer";
import config from "../../../config";
import type { AuthMiddleware } from "../middleware/authMiddleware";
import type {
  ChatDeliveryAckPayload,
  ChatMessageCreate,
  MarkReadPayload,
} from "../models/chat";
import { ChatService } from "../services/chatService";

const apiPaths = config.apiPaths;

export class ChatRoutes {
  private router: Router;
  private chatService: ChatService;
  private authMiddleware: AuthMiddleware;
  private upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      // Keep in-memory upload within a safe limit.
      fileSize: 100 * 1024 * 1024,
    },
  });

  constructor(chatService: ChatService, authMiddleware: AuthMiddleware) {
    this.router = Router();
    this.chatService = chatService;
    this.authMiddleware = authMiddleware;
    this.setupRoutes();
  }

  private setupRoutes(): void {
    const chatBasePath = "/api/v1/chat";
    const blobRoute = (
      apiPaths.chat.getBlob || "/api/v1/chat/files/blob/{message_id}"
    ).replace("{message_id}", ":messageId");
    const fileRoute = (
      apiPaths.chat.getFile || "/api/v1/chat/files/{bucket_name}/{object_name}"
    )
      .replace("{bucket_name}", ":bucketName")
      .replace("{object_name}", ":objectName+");

    this.router.get(
      blobRoute,
      this.attachQueryToken.bind(this),
      this.authMiddleware.authenticateToken,
      this.authMiddleware.requireLicensedModule("chat"),
      this.getBlobFile.bind(this),
    );

    // Chat file stream endpoint (supports query token fallback for <img> src).
    this.router.get(
      fileRoute,
      this.attachQueryToken.bind(this),
      this.authMiddleware.authenticateToken,
      this.authMiddleware.requireLicensedModule("chat"),
      this.getChatFile.bind(this),
    );

    this.router.use(chatBasePath, this.authMiddleware.authenticateToken);
    this.router.use(
      chatBasePath,
      this.authMiddleware.requireLicensedModule("chat"),
    );

    this.router.get(apiPaths.chat.getChatList, this.getChatList.bind(this));
    this.router.get(apiPaths.chat.search, this.search.bind(this));
    this.router.post(
      apiPaths.chat.createPrivateChat,
      this.createPrivateChat.bind(this),
    );
    this.router.post(apiPaths.chat.createGroup, this.createGroup.bind(this));
    this.router.get(apiPaths.chat.getUserGroups, this.getUserGroups.bind(this));
    this.router.get(
      apiPaths.chat.getGroup.replace("{group_id}", ":groupId"),
      this.getGroup.bind(this),
    );
    this.router.put(
      apiPaths.chat.updateGroup.replace("{group_id}", ":groupId"),
      this.updateGroup.bind(this),
    );
    this.router.put(
      apiPaths.chat.dissolveGroup.replace("{group_id}", ":groupId"),
      this.dissolveGroup.bind(this),
    );
    this.router.put(
      apiPaths.chat.updateMyGroupSettings.replace("{group_id}", ":groupId"),
      this.updateMyGroupSettings.bind(this),
    );
    this.router.post(
      apiPaths.chat.addMembers.replace("{group_id}", ":groupId"),
      this.addMembers.bind(this),
    );
    this.router.delete(
      apiPaths.chat.removeMembers.replace("{group_id}", ":groupId"),
      this.removeMembers.bind(this),
    );
    this.router.get(
      `${apiPaths.chat.getMessages}/:chatId`,
      this.getMessages.bind(this),
    );
    this.router.post(
      apiPaths.chat.createMessage,
      this.createMessage.bind(this),
    );
    this.router.post(
      apiPaths.chat.uploadFile,
      this.upload.single("file"),
      this.uploadFile.bind(this),
    );
    this.router.post(
      apiPaths.chat.sendFile,
      this.upload.single("file"),
      this.sendFileMessage.bind(this),
    );
    this.router.post(
      apiPaths.chat.sendFolder,
      this.upload.array("files"),
      this.sendFolderMessage.bind(this),
    );
    this.router.get(
      apiPaths.chat.getPendingDeliveries,
      this.getPendingDeliveries.bind(this),
    );
    this.router.post(
      apiPaths.chat.ackDelivery.replace("{message_id}", ":messageId"),
      this.acknowledgeDelivery.bind(this),
    );
    this.router.post(apiPaths.chat.markRead, this.markAsRead.bind(this));
    this.router.delete(
      apiPaths.chat.deleteMessage.replace("{id}", ":messageId"),
      this.deleteMessage.bind(this),
    );
    this.router.delete(
      apiPaths.chat.deleteChat.replace("{chat_id}", ":chatId"),
      this.deleteChat.bind(this),
    );
    this.router.put(
      apiPaths.chat.pinChat.replace("{chat_id}", ":chatId"),
      this.pinChat.bind(this),
    );
    this.router.get(
      apiPaths.chat.getOnlineUsers,
      this.getOnlineUsers.bind(this),
    );
  }

  private getUserId(req: Request): string {
    const userId = req.user?.sub;
    if (!userId) throw new Error("unauthorized");
    return userId;
  }

  private async getChatList(req: Request, res: Response) {
    try {
      const userId = this.getUserId(req);
      const result = await this.chatService.getChatList(userId);
      res.json(result);
    } catch (error: any) {
      if (error.message === "unauthorized") {
        return res.status(401).json({ error: "未认证" });
      }
      res.status(500).json({ error: "获取聊天列表失败" });
    }
  }

  private async search(req: Request, res: Response) {
    try {
      const userId = this.getUserId(req);
      const query = String(req.query.query || "").trim();
      const limit = Number.parseInt(String(req.query.limit || "6"), 10) || 6;
      const chatId = req.query.chat_id
        ? String(req.query.chat_id).trim()
        : undefined;
      const rawChatType = String(req.query.chat_type || "").trim();
      const chatType =
        rawChatType === "group" || rawChatType === "private"
          ? rawChatType
          : undefined;

      const result = await this.chatService.search(userId, query, {
        limit,
        chatId,
        chatType,
      });
      res.json({ data: result });
    } catch (error: any) {
      if (error.message === "unauthorized") {
        return res.status(401).json({ error: "未认证" });
      }
      res.status(500).json({ error: "聊天搜索失败" });
    }
  }

  private async createPrivateChat(req: Request, res: Response) {
    try {
      const userId = this.getUserId(req);
      const contactId = req.body?.contact_id as string;
      const chat = await this.chatService.createOrGetPrivateChat(
        userId,
        contactId,
      );
      res.json(chat);
    } catch (error: any) {
      if (error.message === "unauthorized") {
        return res.status(401).json({ error: "未认证" });
      }
      if (error.message === "contact not found") {
        return res.status(404).json({ error: "联系人不存在" });
      }
      res.status(400).json({ error: error.message || "创建私聊失败" });
    }
  }

  private async createGroup(req: Request, res: Response) {
    try {
      const userId = this.getUserId(req);
      const data = await this.chatService.createGroup(userId, req.body || {});
      res.json(data);
    } catch (error: any) {
      if (error.message === "unauthorized") {
        return res.status(401).json({ error: "未认证" });
      }
      res.status(400).json({ error: error.message || "创建群聊失败" });
    }
  }

  private async getUserGroups(req: Request, res: Response) {
    try {
      const userId = this.getUserId(req);
      const data = await this.chatService.getUserGroups(userId);
      res.json(data);
    } catch (error: any) {
      if (error.message === "unauthorized") {
        return res.status(401).json({ error: "未认证" });
      }
      res.status(400).json({ error: error.message || "获取群聊列表失败" });
    }
  }

  private async getGroup(req: Request, res: Response) {
    try {
      const userId = this.getUserId(req);
      const groupId = req.params.groupId;
      const data = await this.chatService.getGroup(userId, groupId);
      res.json(data);
    } catch (error: any) {
      if (error.message === "unauthorized") {
        return res.status(401).json({ error: "未认证" });
      }
      if (error.message === "group not found") {
        return res.status(404).json({ error: "群聊不存在" });
      }
      res.status(400).json({ error: error.message || "获取群聊失败" });
    }
  }

  private async updateGroup(req: Request, res: Response) {
    try {
      const userId = this.getUserId(req);
      const groupId = req.params.groupId;
      const data = await this.chatService.updateGroup(
        userId,
        groupId,
        req.body || {},
      );
      res.json(data);
    } catch (error: any) {
      if (error.message === "unauthorized") {
        return res.status(401).json({ error: "未认证" });
      }
      if (error.message === "group not found") {
        return res.status(404).json({ error: "群聊不存在" });
      }
      if (error.message === "group dissolved") {
        return res.status(400).json({ error: "群聊已解散" });
      }
      if (error.message === "no permission") {
        return res.status(403).json({ error: "无权限修改群聊" });
      }
      res.status(400).json({ error: error.message || "更新群聊失败" });
    }
  }

  private async dissolveGroup(req: Request, res: Response) {
    try {
      const userId = this.getUserId(req);
      const groupId = req.params.groupId;
      const data = await this.chatService.dissolveGroup(userId, groupId);
      res.json(data);
    } catch (error: any) {
      if (error.message === "unauthorized") {
        return res.status(401).json({ error: "未认证" });
      }
      if (error.message === "group not found") {
        return res.status(404).json({ error: "群聊不存在" });
      }
      if (error.message === "no permission") {
        return res.status(403).json({ error: "无权限解散群聊" });
      }
      res.status(400).json({ error: error.message || "解散群聊失败" });
    }
  }

  private async updateMyGroupSettings(req: Request, res: Response) {
    try {
      const userId = this.getUserId(req);
      const groupId = req.params.groupId;
      const data = await this.chatService.updateMyGroupSettings(
        userId,
        groupId,
        req.body || {},
      );
      res.json(data);
    } catch (error: any) {
      if (error.message === "unauthorized") {
        return res.status(401).json({ error: "未认证" });
      }
      if (error.message === "group not found") {
        return res.status(404).json({ error: "群聊不存在" });
      }
      res.status(400).json({ error: error.message || "更新个人群设置失败" });
    }
  }

  private async addMembers(req: Request, res: Response) {
    try {
      const userId = this.getUserId(req);
      const groupId = req.params.groupId;
      const userIds = (req.body?.user_ids || []) as string[];
      const data = await this.chatService.addGroupMembers(
        userId,
        groupId,
        userIds,
      );
      res.json(data);
    } catch (error: any) {
      if (error.message === "unauthorized") {
        return res.status(401).json({ error: "未认证" });
      }
      if (error.message === "group not found") {
        return res.status(404).json({ error: "群聊不存在" });
      }
      if (error.message === "no permission") {
        return res.status(403).json({ error: "无权限修改成员" });
      }
      res.status(400).json({ error: error.message || "添加成员失败" });
    }
  }

  private async removeMembers(req: Request, res: Response) {
    try {
      const userId = this.getUserId(req);
      const groupId = req.params.groupId;
      const userIds = (
        (req.body?.user_ids || req.query?.user_ids || []) as string[] | string
      )
        .toString()
        .split(",")
        .filter(Boolean);
      const data = await this.chatService.removeGroupMembers(
        userId,
        groupId,
        userIds,
      );
      res.json(data);
    } catch (error: any) {
      if (error.message === "unauthorized") {
        return res.status(401).json({ error: "未认证" });
      }
      if (error.message === "group not found") {
        return res.status(404).json({ error: "群聊不存在" });
      }
      if (error.message === "no permission") {
        return res.status(403).json({ error: "无权限修改成员" });
      }
      res.status(400).json({ error: error.message || "移除成员失败" });
    }
  }

  private async getMessages(req: Request, res: Response) {
    try {
      const userId = this.getUserId(req);
      const chatId = req.params.chatId;
      const chatType =
        (req.query.chat_type as string) === "group" ? "group" : "private";
      const parsedLimit = Number(req.query.limit);
      const limit =
        Number.isFinite(parsedLimit) && parsedLimit > 0
          ? Math.floor(parsedLimit)
          : undefined;
      const before =
        typeof req.query.before === "string" ? req.query.before : undefined;
      const result = await this.chatService.getMessages(
        userId,
        chatId,
        chatType,
        {
          limit,
          before,
        },
      );
      res.json(result);
    } catch (error: any) {
      if (error.message === "unauthorized") {
        return res.status(401).json({ error: "未认证" });
      }
      res.status(500).json({ error: "获取消息失败" });
    }
  }

  private async createMessage(req: Request, res: Response) {
    try {
      const userId = this.getUserId(req);
      const payload = req.body as ChatMessageCreate;
      const data = await this.chatService.createMessage(userId, payload);
      res.json(data);
    } catch (error: any) {
      if (error.message === "unauthorized") {
        return res.status(401).json({ error: "未认证" });
      }
      if (error.message === "group dissolved") {
        return res.status(400).json({ error: "群聊已解散，无法发送消息" });
      }
      res.status(400).json({ error: error.message || "发送消息失败" });
    }
  }

  private async uploadFile(req: Request, res: Response) {
    try {
      this.getUserId(req);
      const uploadedFile = req.file;
      if (!uploadedFile) {
        return res.status(400).json({ error: "文件不能为空" });
      }

      const result = await this.chatService.storeUploadedFile(uploadedFile);
      res.json(result);
    } catch (error: any) {
      if (error.message === "unauthorized") {
        return res.status(401).json({ error: "未认证" });
      }
      res.status(400).json({ error: error.message || "文件上传失败" });
    }
  }

  private async sendFileMessage(req: Request, res: Response) {
    try {
      const userId = this.getUserId(req);
      if (req.body?.group_id) {
        const group = await this.chatService.getGroup(
          userId,
          req.body.group_id,
        );
        if ((group as any)?.is_dissolved) {
          return res.status(400).json({ error: "群聊已解散，无法发送消息" });
        }
      }
      const uploadedFile = req.file;
      if (!uploadedFile) {
        return res.status(400).json({ error: "文件不能为空" });
      }

      const data = await this.chatService.sendUploadedFileMessage(
        userId,
        uploadedFile,
        {
          receiver_id: req.body?.receiver_id,
          group_id: req.body?.group_id,
          content: req.body?.content,
          local_id: req.body?.local_id,
        },
      );
      res.json(data);
    } catch (error: any) {
      if (error.message === "unauthorized") {
        return res.status(401).json({ error: "未认证" });
      }
      if (error.message === "group dissolved") {
        return res.status(400).json({ error: "群聊已解散，无法发送消息" });
      }
      res.status(400).json({ error: error.message || "发送文件消息失败" });
    }
  }

  private async getPendingDeliveries(req: Request, res: Response) {
    try {
      const userId = this.getUserId(req);
      const result = await this.chatService.getPendingDeliveries(userId);
      res.json(result);
    } catch (error: any) {
      if (error.message === "unauthorized") {
        return res.status(401).json({ error: "未认证" });
      }
      res.status(400).json({ error: error.message || "获取待接收文件失败" });
    }
  }

  private async acknowledgeDelivery(req: Request, res: Response) {
    try {
      const userId = this.getUserId(req);
      const messageId = req.params.messageId;
      const payload = req.body as ChatDeliveryAckPayload;
      const result = await this.chatService.acknowledgeDelivery(
        userId,
        messageId,
        payload,
      );
      res.json(result);
    } catch (error: any) {
      if (error.message === "unauthorized") {
        return res.status(401).json({ error: "未认证" });
      }
      if (error.message === "delivery not found") {
        return res.status(404).json({ error: "投递记录不存在" });
      }
      res.status(400).json({ error: error.message || "更新接收状态失败" });
    }
  }

  private async sendFolderMessage(req: Request, res: Response) {
    try {
      const userId = this.getUserId(req);
      if (req.body?.group_id) {
        const group = await this.chatService.getGroup(
          userId,
          req.body.group_id,
        );
        if ((group as any)?.is_dissolved) {
          return res.status(400).json({ error: "群聊已解散，无法发送消息" });
        }
      }
      const uploadedFiles = (req.files || []) as Express.Multer.File[];
      if (!uploadedFiles.length) {
        return res.status(400).json({ error: "文件夹不能为空" });
      }
      const relativePathsRaw = req.body?.relative_paths as string;
      const folderName = (req.body?.folder_name as string) || "";
      const localId = req.body?.local_id as string | undefined;

      let relativePaths: string[] = [];
      try {
        const parsed = JSON.parse(relativePathsRaw || "[]");
        relativePaths = Array.isArray(parsed) ? parsed.map(String) : [];
      } catch {
        return res.status(400).json({ error: "relative_paths 格式错误" });
      }

      if (relativePaths.length !== uploadedFiles.length) {
        return res.status(400).json({ error: "文件路径数量与文件数量不一致" });
      }

      const storedFolder = await this.chatService.storeUploadedFolder(
        uploadedFiles,
        relativePaths,
        folderName,
      );

      const payload: ChatMessageCreate = {
        receiver_id: req.body?.receiver_id,
        group_id: req.body?.group_id,
        content: `发送了文件夹: ${storedFolder.folder_name}`,
        message_type: "folder",
        reference_type: "folder_attachment",
        reference_data: {
          model_name: "文件夹",
          title: storedFolder.folder_name,
          timestamp: new Date().toISOString(),
          display_fields: ["folder_name", "total_files", "total_size"],
          data: {
            folder_name: storedFolder.folder_name,
            root_path: storedFolder.root_path,
            total_files: storedFolder.total_files,
            total_size: storedFolder.total_size,
            files: storedFolder.files,
          },
        },
        local_id: localId,
      };

      const data = await this.chatService.createMessage(userId, payload);
      res.json({
        message_id: (data as any).id,
        ...storedFolder,
      });
    } catch (error: any) {
      if (error.message === "unauthorized") {
        return res.status(401).json({ error: "未认证" });
      }
      if (error.message === "group dissolved") {
        return res.status(400).json({ error: "群聊已解散，无法发送消息" });
      }
      res.status(400).json({ error: error.message || "发送文件夹消息失败" });
    }
  }

  private async markAsRead(req: Request, res: Response) {
    try {
      const userId = this.getUserId(req);
      const payload = req.body as MarkReadPayload;
      const result = await this.chatService.markAsRead(
        userId,
        payload.message_ids || [],
      );
      res.json(result);
    } catch (error: any) {
      if (error.message === "unauthorized") {
        return res.status(401).json({ error: "未认证" });
      }
      res.status(400).json({ error: error.message || "标记已读失败" });
    }
  }

  private async deleteMessage(req: Request, res: Response) {
    try {
      const userId = this.getUserId(req);
      const messageId = req.params.messageId;
      const result = await this.chatService.deleteMessage(userId, messageId);
      res.json(result);
    } catch (error: any) {
      if (error.message === "unauthorized") {
        return res.status(401).json({ error: "未认证" });
      }
      if (error.message === "无权删除他人消息") {
        return res.status(403).json({ error: error.message });
      }
      res.status(400).json({ error: error.message || "删除消息失败" });
    }
  }

  private async deleteChat(req: Request, res: Response) {
    try {
      const userId = this.getUserId(req);
      const chatId = req.params.chatId;
      const chatType =
        (req.query.chat_type as string) === "group" ? "group" : "private";
      const result = await this.chatService.deleteChat(
        userId,
        chatId,
        chatType,
      );
      res.json(result);
    } catch (error: any) {
      if (error.message === "unauthorized") {
        return res.status(401).json({ error: "未认证" });
      }
      res.status(400).json({ error: error.message || "删除聊天失败" });
    }
  }

  private async pinChat(req: Request, res: Response) {
    try {
      const userId = this.getUserId(req);
      const chatId = req.params.chatId;
      const chatType =
        (req.query.chat_type as string) === "group" ? "group" : "private";
      const isPinned = !!req.body?.is_pinned;
      const result = await this.chatService.pinChat(
        userId,
        chatId,
        chatType,
        isPinned,
      );
      res.json(result);
    } catch (error: any) {
      if (error.message === "unauthorized") {
        return res.status(401).json({ error: "未认证" });
      }
      res.status(400).json({ error: error.message || "置顶操作失败" });
    }
  }

  private async getOnlineUsers(req: Request, res: Response) {
    try {
      this.getUserId(req);
      const onlineUsers = this.chatService.getConnectedUserIds();
      res.json({ online_users: onlineUsers, count: onlineUsers.length });
    } catch (error: any) {
      if (error.message === "unauthorized") {
        return res.status(401).json({ error: "未认证" });
      }
      res.status(500).json({ error: "获取在线用户失败" });
    }
  }

  private attachQueryToken(req: Request, _: Response, next: () => void) {
    if (!req.headers.authorization && req.query.token) {
      req.headers.authorization = `Bearer ${String(req.query.token)}`;
    }
    next();
  }

  private buildInlineDisposition(fileName: string): string {
    const safeName =
      (fileName || "file")
        .replace(/[^\x20-\x7E]+/g, "_")
        .replace(/["\\]/g, "_")
        .trim() || "file";
    const utf8Name = encodeURIComponent(fileName || "file");
    return `inline; filename="${safeName}"; filename*=UTF-8''${utf8Name}`;
  }

  private async getChatFile(req: Request, res: Response) {
    try {
      const userId = this.getUserId(req);
      const { bucketName, objectName } = req.params;
      if (bucketName !== "messages" || !objectName) {
        return res.status(404).send("File not found");
      }

      const file = await this.chatService.getStoredFile(userId, objectName);
      if (!file) {
        return res.status(404).send("File not found");
      }

      res.setHeader("Content-Type", file.mimeType);
      res.setHeader("Cache-Control", "private, max-age=86400");
      res.setHeader(
        "Content-Disposition",
        this.buildInlineDisposition(file.fileName),
      );
      res.send(file.buffer);
    } catch (error: any) {
      if (error.message === "unauthorized") {
        return res.status(401).json({ error: "未认证" });
      }
      res.status(500).send("failed");
    }
  }

  private async getBlobFile(req: Request, res: Response) {
    try {
      const userId = this.getUserId(req);
      const messageId = req.params.messageId;
      const file = await this.chatService.getBlobForMessage(userId, messageId);
      if (!file) {
        return res.status(404).send("File not found");
      }
      res.setHeader("Content-Type", file.mimeType);
      res.setHeader("Cache-Control", "private, max-age=86400");
      res.setHeader(
        "Content-Disposition",
        this.buildInlineDisposition(file.fileName),
      );
      res.send(file.buffer);
    } catch (error: any) {
      if (error.message === "unauthorized") {
        return res.status(401).json({ error: "未认证" });
      }
      res.status(500).send("failed");
    }
  }

  getRouter(): Router {
    return this.router;
  }
}
