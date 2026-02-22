import { Router, type Request, type Response } from "express";
import multer from "multer";
import config from "../../../config";
import type { AuthMiddleware } from "../middleware/authMiddleware";
import type { ChatMessageCreate, MarkReadPayload } from "../models/chat";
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
    const fileRoute = (
      apiPaths.chat.getFile || "/api/v1/chat/files/{bucket_name}/{object_name}"
    )
      .replace("{bucket_name}", ":bucketName")
      .replace("{object_name}", ":objectName");

    // Chat file stream endpoint (supports query token fallback for <img> src).
    this.router.get(
      fileRoute,
      this.attachQueryToken.bind(this),
      this.authMiddleware.authenticateToken,
      this.getChatFile.bind(this),
    );

    this.router.use(this.authMiddleware.authenticateToken);

    this.router.get(apiPaths.chat.getChatList, this.getChatList.bind(this));
    this.router.post(
      apiPaths.chat.createPrivateChat,
      this.createPrivateChat.bind(this),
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
    this.router.post(apiPaths.chat.markRead, this.markAsRead.bind(this));
    this.router.delete(
      apiPaths.chat.deleteMessage.replace("{id}", ":messageId"),
      this.deleteMessage.bind(this),
    );
    this.router.delete(
      apiPaths.chat.deleteChat.replace("{chat_id}", ":chatId"),
      this.deleteChat.bind(this),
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

  private async getMessages(req: Request, res: Response) {
    try {
      const userId = this.getUserId(req);
      const chatId = req.params.chatId;
      const chatType =
        (req.query.chat_type as string) === "group" ? "group" : "private";
      const result = await this.chatService.getMessages(
        userId,
        chatId,
        chatType,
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
      const uploadedFile = req.file;
      if (!uploadedFile) {
        return res.status(400).json({ error: "文件不能为空" });
      }

      const fileInfo = await this.chatService.storeUploadedFile(uploadedFile);
      const mimeType = fileInfo.file_type;

      const payload: ChatMessageCreate = {
        receiver_id: req.body?.receiver_id,
        group_id: req.body?.group_id,
        content:
          req.body?.content ||
          `发送了文件: ${uploadedFile.originalname || "未命名文件"}`,
        message_type: mimeType.startsWith("image/")
          ? "image"
          : mimeType.startsWith("audio/")
            ? "audio"
            : mimeType.startsWith("video/")
              ? "video"
              : "file",
        file_url: fileInfo.file_url,
        file_name: fileInfo.file_name,
        file_size: fileInfo.file_size,
        file_type: fileInfo.file_type,
      };

      const data = await this.chatService.createMessage(userId, payload);
      res.json(data);
    } catch (error: any) {
      if (error.message === "unauthorized") {
        return res.status(401).json({ error: "未认证" });
      }
      res.status(400).json({ error: error.message || "发送文件消息失败" });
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
        `inline; filename="${file.fileName.replace(/"/g, "")}"`,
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
