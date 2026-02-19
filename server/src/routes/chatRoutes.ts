import { Router, type Request, type Response } from "express";
import config from "../../../config";
import type { AuthMiddleware } from "../middleware/authMiddleware";
import type { ChatMessageCreate, MarkReadPayload } from "../models/chat";
import { ChatService } from "../services/chatService";

const apiPaths = config.apiPaths;

export class ChatRoutes {
  private router: Router;
  private chatService: ChatService;
  private authMiddleware: AuthMiddleware;

  constructor(chatService: ChatService, authMiddleware: AuthMiddleware) {
    this.router = Router();
    this.chatService = chatService;
    this.authMiddleware = authMiddleware;
    this.setupRoutes();
  }

  private setupRoutes(): void {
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
    this.router.post(apiPaths.chat.markRead, this.markAsRead.bind(this));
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

  getRouter(): Router {
    return this.router;
  }
}
