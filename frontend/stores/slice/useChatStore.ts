import { create } from "zustand";
import { message } from "antd";
import { chatApi } from "../../api/slice/chat";
import { getEnvironment } from "../../common/utils/slice/getEnvironment";
import {
  getWebSocketManager,
  initWebSocketManager,
} from "../../common/utils/slice/websocket";
import type {
  ChatMessage as ApiChatMessage,
  ChatListItem as ApiChatListItem,
  ChatGroup as ApiChatGroup,
  GroupMySettings as ApiGroupMySettings,
  MessageCreate,
  TaskUpdateNotification,
  UserTypingStatus,
} from "../../api/slice/chat/types";
import { userService } from "../../api/slice/user";
import { rendererIpc } from "../../ipc";
import { useAuthStore } from "./useAuthStore";
import { idbManager } from "../../db";
import { getActiveServerProfileIdFromStorage } from "../../common/utils/slice/serverSession";

const resolveStoredToken = (): string => {
  const tokenFromStore = useAuthStore.getState().token;
  if (tokenFromStore) return tokenFromStore;
  try {
    const raw = localStorage.getItem("auth-storage");
    if (!raw) return "";
    const parsed = JSON.parse(raw);
    return parsed?.state?.token || "";
  } catch {
    return "";
  }
};

const toDisplayFileUrl = (rawUrl?: string): string | undefined => {
  if (!rawUrl) return undefined;
  if (rawUrl.startsWith("data:")) return rawUrl;

  const token = resolveStoredToken();
  const appendToken = (url: string) => {
    if (!token || /[?&]token=/.test(url)) return url;
    const sep = url.includes("?") ? "&" : "?";
    return `${url}${sep}token=${encodeURIComponent(token)}`;
  };

  if (rawUrl.startsWith("http://") || rawUrl.startsWith("https://")) {
    return appendToken(rawUrl);
  }

  const baseUrl = (getEnvironment.getUrl() || "").replace(/\/$/, "");
  const normalized = baseUrl ? `${baseUrl}${rawUrl}` : rawUrl;
  return appendToken(normalized);
};

const normalizeMimeType = (mimeType?: string): string =>
  String(mimeType || "")
    .split(";")[0]
    .trim()
    .toLowerCase();

const mimeTypeExtensions: Record<string, string[]> = {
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

const extensionMimeTypes: Record<string, string> = Object.entries(
  mimeTypeExtensions,
).reduce(
  (acc, [mimeType, extensions]) => {
    extensions.forEach((extension) => {
      acc[extension] = mimeType;
    });
    return acc;
  },
  {} as Record<string, string>,
);

const isInlineAttachmentMimeType = (mimeType?: string): boolean => {
  const normalized = normalizeMimeType(mimeType);
  return (
    normalized.startsWith("image/") ||
    normalized.startsWith("audio/") ||
    normalized.startsWith("video/") ||
    normalized === "application/pdf"
  );
};

const getFileExtension = (fileName: string): string => {
  const normalized = String(fileName || "");
  const lastSegment = normalized.split(/[\\/]/).pop() || normalized;
  const dotIndex = lastSegment.lastIndexOf(".");
  if (dotIndex <= 0 || dotIndex === lastSegment.length - 1) return "";
  return lastSegment.slice(dotIndex).toLowerCase();
};

const normalizeAttachmentFileNameForMimeType = (
  fileName: string,
  mimeType?: string,
): string => {
  const normalizedMimeType = normalizeMimeType(mimeType);
  const preferredExtensions = mimeTypeExtensions[normalizedMimeType] || [];
  if (!preferredExtensions.length) return fileName;

  const ext = getFileExtension(fileName);
  if (ext && preferredExtensions.includes(ext)) return fileName;

  const mimeTypeFromExtension = ext ? extensionMimeTypes[ext] : "";
  const shouldRewrite =
    !ext ||
    isInlineAttachmentMimeType(normalizedMimeType) ||
    isInlineAttachmentMimeType(mimeTypeFromExtension);
  if (!shouldRewrite) return fileName;

  const baseName = ext ? fileName.slice(0, -ext.length) : fileName;
  return `${baseName || "附件"}${preferredExtensions[0]}`;
};

const resolveUserAvatarUrl = (
  senderId?: string,
  rawAvatar?: string,
): string | undefined => {
  if (rawAvatar) return toDisplayFileUrl(rawAvatar);
  if (!senderId) return undefined;
  return userService.getUserAvatarUrl(senderId);
};

const extractGroupSettings = (
  group?: Pick<ApiChatGroup, "current_user_settings"> | null,
): GroupSettingsState => {
  const settings = group?.current_user_settings as
    | ApiGroupMySettings
    | undefined;
  return {
    is_pinned: !!settings?.is_pinned,
    is_muted: !!settings?.is_muted,
    group_nickname: settings?.group_nickname || "",
    show_member_nickname:
      settings?.show_member_nickname !== undefined
        ? !!settings.show_member_nickname
        : true,
  };
};

export interface Chat {
  id: string;
  name: string;
  avatar?: string;
  lastMessage: string;
  lastMessageTime: string;
  unreadCount: number;
  isPinned: boolean;
  muted: boolean;
  type: "private" | "group";
  isDissolved?: boolean;
  dissolvedAt?: string;
  memberCount?: number;
  members?: ChatMember[];
}

export interface ChatMember {
  id: string;
  name: string;
  avatar?: string;
}

export interface Message {
  id: string;
  conversationId?: string;
  chatId: string;
  type:
    | "text"
    | "image"
    | "file"
    | "audio"
    | "video"
    | "folder"
    | "task"
    | "reference";
  content: string;
  imageUrl?: string;
  fileName?: string;
  fileSize?: string;
  timestamp: string;
  sender: {
    id: string;
    name: string;
    avatar?: string;
  };
  isRead: boolean;
  taskId?: string;
  isRecalled?: boolean;
  localId?: string;
  // 上传状态相关
  uploadStatus?: "uploading" | "success" | "failed";
  uploadProgress?: number;
  localFile?: File; // 用于预览本地文件
  attachmentHash?: string;
  attachmentStorageStatus?: "pending" | "available" | "expired" | "deleted";
  deliveryStatus?:
    | "pending"
    | "in_progress"
    | "received"
    | "expired"
    | "failed";
  autoReceive?: boolean;
  localPath?: string;

  // 数据引用字段
  referenceType?: string; // 引用类型 (customer, mold, project, etc.)
  referenceId?: string; // 引用的数据 ID
  referenceSnapshot?: {
    // 引用时的数据快照
    modelName: string; // 模型名称 (客户, 模具, 项目, etc.)
    title: string; // 标题/主要字段值
    data: Record<string, any>; // 选中的字段数据
    displayFields: string[]; // 显示的字段列表
    timestamp: string; // 引用时间
  };
}

export interface SendMessageRequest {
  type:
    | "text"
    | "image"
    | "file"
    | "audio"
    | "video"
    | "folder"
    | "task"
    | "reference";
  content: string;
  imageUrl?: string;
  fileName?: string;
  fileSize?: string;
  taskId?: string;
  localId?: string;

  // 数据引用字段
  referenceType?: string;
  referenceId?: string;
  referenceSnapshot?: {
    modelName: string;
    title: string;
    data: Record<string, any>;
    displayFields: string[];
    timestamp: string;
  };
}

export interface CreateGroupChatRequest {
  members: string[];
  name: string;
}

interface GroupSettingsState {
  is_pinned: boolean;
  is_muted: boolean;
  group_nickname: string;
  show_member_nickname: boolean;
}

interface ChatState {
  // 状态
  chats: Chat[];
  currentChat: Chat | null;
  pendingFocusMessage: {
    chatId: string;
    messageId: string;
  } | null;
  messages: Message[];
  chatList: ApiChatListItem[];
  isLoading: boolean;
  isLoadingMoreMessages: boolean;
  hasMoreMessages: boolean;
  currentMessagesChatKey: string | null;
  historyBeforeCursor: string | null;
  error: string | null;
  isConnected: boolean;
  typingUsers: Map<string, UserTypingStatus[]>;
  onlineUsers: string[];
  groupSettingsMap: Record<string, GroupSettingsState>;

  // WebSocket相关
  initWebSocket: (token: string) => Promise<void>;
  disconnectWebSocket: () => void;

  // 聊天列表
  fetchChatList: () => Promise<void>;
  fetchChats: () => Promise<void>;

  // 消息相关
  fetchMessages: (
    chatId: string,
    chatType: "private" | "group",
  ) => Promise<void>;
  loadMoreMessages: (
    chatId: string,
    chatType: "private" | "group",
  ) => Promise<void>;
  sendMessage: (
    chatId: string,
    chatType: "private" | "group",
    messageData: SendMessageRequest,
  ) => Promise<void>;
  sendMessageViaWebSocket: (
    chatId: string,
    chatType: "private" | "group",
    messageData: SendMessageRequest,
  ) => void;
  markAsRead: (messageIds: string[]) => Promise<void>;
  recallMessage: (messageId: string) => Promise<void>;
  deleteMessage: (messageId: string) => Promise<void>;

  // 文件上传
  uploadFile: (file: File) => Promise<string>;
  sendFileMessage: (
    file: File,
    chatId: string,
    chatType: "private" | "group",
    localId?: string,
  ) => Promise<void>;
  syncPendingDeliveries: () => Promise<void>;
  receiveAttachment: (
    messageOrId: Message | string,
    options?: { openAfterSave?: boolean; force?: boolean },
  ) => Promise<string | null>;

  // 群组管理
  createGroupChat: (groupData: CreateGroupChatRequest) => Promise<string>;
  getGroupDetail: (groupId: string) => Promise<any>;
  updateGroupChat: (
    groupId: string,
    payload: { name?: string; avatar?: string; announcement?: string },
  ) => Promise<void>;
  updateMyGroupSettings: (
    groupId: string,
    payload: {
      group_nickname?: string;
      show_member_nickname?: boolean;
      is_muted?: boolean;
    },
  ) => Promise<void>;
  dissolveGroupChat: (groupId: string) => Promise<void>;
  addGroupMembers: (groupId: string, userIds: string[]) => Promise<void>;
  removeGroupMembers: (groupId: string, userIds: string[]) => Promise<void>;

  // 私聊管理
  createPrivateChat: (contactId: string) => Promise<string>;

  // 任务引用
  sendTaskReference: (
    taskId: string,
    chatId: string,
    chatType: "private" | "group",
    content?: string,
  ) => Promise<void>;

  // 实时功能
  setTypingStatus: (
    chatId: string,
    chatType: "private" | "group",
    isTyping: boolean,
  ) => void;
  updateTypingUsers: (chatId: string, typingData: UserTypingStatus) => void;
  handleIncomingMessage: (messageData: any) => void;
  handleTaskUpdate: (taskUpdate: TaskUpdateNotification) => void;

  // 聊天管理
  pinChat: (chatId: string) => Promise<void>;
  muteChat: (chatId: string, muted: boolean) => Promise<void>;
  deleteChat: (chatId: string, chatType: "private" | "group") => Promise<void>;
  setCurrentChat: (chatId: string) => void;
  setPendingFocusMessage: (chatId: string, messageId: string) => void;
  clearPendingFocusMessage: () => void;

  // 消息状态管理
  addTemporaryMessage: (message: Message) => void;
  updateMessageUploadStatus: (
    messageId: string,
    status: "uploading" | "success" | "failed",
    progress?: number,
    finalUrl?: string,
    realMessageId?: string,
  ) => void;
  updateUnreadCount: (chatId: string, unreadCount: number) => void;
}

const CHAT_MESSAGE_CACHE_PREFIX = "chat_messages_cache_v1";
const CHAT_ATTACHMENT_LOCAL_PATH_PREFIX = "chat_attachment_local_path_v1";
const CHAT_MESSAGE_CACHE_LIMIT = 150;
const CHAT_MESSAGES_PAGE_SIZE = 80;
let latestFetchMessagesRequestId = 0;
const pendingAttachmentDownloads = new Map<string, Promise<string | null>>();

interface ChatMessageCachePayload {
  version: number;
  chatId: string;
  chatType: "private" | "group";
  updatedAt: string;
  messages: Message[];
}

const getChatMessageCacheKey = (
  chatId: string,
  chatType: "private" | "group",
) =>
  `${CHAT_MESSAGE_CACHE_PREFIX}:${getActiveServerProfileIdFromStorage()}:${chatType}:${chatId}`;

const sanitizeMessageForCache = (msg: Message): Message => ({
  ...msg,
  localFile: undefined,
  uploadProgress: undefined,
  uploadStatus: undefined,
});

const readChatMessageCache = async (
  chatId: string,
  chatType: "private" | "group",
): Promise<Message[] | null> => {
  try {
    await idbManager.initIDB();
    const cacheKey = getChatMessageCacheKey(chatId, chatType);
    const cached = (await idbManager.getData("settings", cacheKey)) as
      | ChatMessageCachePayload
      | undefined;

    if (!cached || !Array.isArray(cached.messages)) return null;
    return cached.messages;
  } catch {
    return null;
  }
};

const getAttachmentLocalPathKey = (messageId: string) =>
  `${CHAT_ATTACHMENT_LOCAL_PATH_PREFIX}:${getActiveServerProfileIdFromStorage()}:${messageId}`;

const readAttachmentLocalPath = async (
  messageId: string,
): Promise<string | null> => {
  try {
    await idbManager.initIDB();
    const value = (await idbManager.getData(
      "settings",
      getAttachmentLocalPathKey(messageId),
    )) as { path?: string } | undefined;
    return value?.path || null;
  } catch {
    return null;
  }
};

const writeAttachmentLocalPath = async (
  messageId: string,
  localPath: string,
): Promise<void> => {
  try {
    await idbManager.initIDB();
    await idbManager.putData("settings", getAttachmentLocalPathKey(messageId), {
      path: localPath,
      updatedAt: new Date().toISOString(),
    });
  } catch {
    // ignore cache write failures
  }
};

const hydrateAttachmentLocalPaths = async (
  messages: Message[],
): Promise<Message[]> => {
  const hydrated = await Promise.all(
    messages.map(async (msg) => {
      if (!msg.attachmentHash) return msg;
      const localPath =
        msg.localPath || (await readAttachmentLocalPath(msg.id));
      return localPath
        ? {
            ...msg,
            localPath,
            deliveryStatus: "received" as const,
          }
        : msg;
    }),
  );
  return hydrated;
};

const getChatReceiveRootPath = async (): Promise<string> => {
  return rendererIpc.getDefaultChatReceiveRootPath();
};

const writeChatMessageCache = async (
  chatId: string,
  chatType: "private" | "group",
  messages: Message[],
): Promise<void> => {
  try {
    await idbManager.initIDB();
    const cacheKey = getChatMessageCacheKey(chatId, chatType);
    const payload: ChatMessageCachePayload = {
      version: 1,
      chatId,
      chatType,
      updatedAt: new Date().toISOString(),
      messages: messages
        .slice(-CHAT_MESSAGE_CACHE_LIMIT)
        .map(sanitizeMessageForCache),
    };
    await idbManager.putData("settings", cacheKey, payload);
  } catch {
    // Ignore cache write failures to avoid影响主流程
  }
};

const mapApiMessageToLocal = (
  msg: ApiChatMessage,
  chatId: string,
  chatType: "private" | "group",
): Message => {
  const { userInfo } = useAuthStore.getState();
  const currentUserId = userInfo?.id || "";
  return {
    id: msg.id,
    conversationId: msg.conversation_id,
    chatId: chatType === "private" ? chatId : msg.group_id || "",
    type: msg.message_type,
    content: msg.content || "",
    timestamp: msg.created_at,
    sender: {
      id: msg.sender_id,
      name:
        msg.sender?.nickname || msg.sender?.username || msg.sender?.email || "",
      avatar: resolveUserAvatarUrl(
        msg.sender_id,
        msg.sender?.avatar || msg.sender?.avatar_url,
      ),
    },
    isRead: msg.read_by.includes(currentUserId || ""),
    imageUrl: toDisplayFileUrl(msg.file_url),
    fileName: msg.attachment?.display_name || msg.file_name,
    fileSize: String(msg.attachment?.size_bytes || msg.file_size || ""),
    taskId: msg.task_id,
    isRecalled: msg.is_recalled,
    localId: msg.local_id,
    attachmentHash: msg.attachment?.hash_sha256,
    attachmentStorageStatus: msg.attachment?.storage_status,
    deliveryStatus: msg.attachment?.delivery_status,
    autoReceive: msg.attachment?.auto_receive,
    localPath: msg.attachment?.local_path,
    referenceType: msg.reference_type,
    referenceId: msg.reference_id,
    referenceSnapshot: msg.reference_data
      ? {
          modelName: msg.reference_data.model_name || "",
          title: msg.reference_data.title || "",
          data: msg.reference_data.data || {},
          displayFields: msg.reference_data.display_fields || [],
          timestamp: msg.reference_data.timestamp || msg.created_at,
        }
      : undefined,
  };
};

export const useChatStore = create<ChatState>((set, get) => ({
  // 初始状态
  chats: [],
  currentChat: null,
  pendingFocusMessage: null,
  messages: [],
  chatList: [],
  isLoading: false,
  isLoadingMoreMessages: false,
  hasMoreMessages: false,
  currentMessagesChatKey: null,
  historyBeforeCursor: null,
  error: null,
  isConnected: false,
  typingUsers: new Map(),
  onlineUsers: [],
  groupSettingsMap: {},

  // WebSocket初始化
  initWebSocket: async (token: string) => {
    try {
      const { userInfo } = useAuthStore.getState();
      if (!userInfo?.id) {
        console.error("❌ 无法初始化WebSocket：用户信息不存在");
        return;
      }

      const wsManager = initWebSocketManager(token, userInfo.id);

      // 注册消息处理器
      wsManager.onMessage("new_message", get().handleIncomingMessage);
      wsManager.onMessage("message_sent", (data) => {
        console.log("✅ 消息发送成功:", data);
      });
      wsManager.onMessage("message_send_failed", (data) => {
        console.error("❌ 消息发送失败:", data);
        message.error(`消息发送失败: ${data.error}`);
      });
      wsManager.onMessage("task_update", get().handleTaskUpdate);
      wsManager.onMessage("user_typing", (data) => {
        get().updateTypingUsers(data.chat_id, data);
      });
      wsManager.onMessage("unread_count_update", (data) => {
        console.log("📬 收到未读消息数更新:", data);
        get().updateUnreadCount(data.chat_id, data.unread_count);
      });
      wsManager.onMessage("file_delivery_pending", () => {
        void get().syncPendingDeliveries();
      });
      wsManager.onMessage("file_delivery_ready", (data) => {
        if (data?.message_id) {
          void get()
            .receiveAttachment(String(data.message_id))
            .catch(() => undefined);
        }
      });
      wsManager.onMessage("chat_list_refresh", (data) => {
        const currentUserId = useAuthStore.getState().userInfo?.id;
        const reason = data?.reason;
        const groupName = data?.group_name || "群聊";
        const groupId = data?.group_id;
        const operatorId = data?.operator_id;
        const jumpToGroupChat = () => {
          if (!groupId) return;
          void (async () => {
            await get().fetchChatList();
            const target = get().chats.find(
              (chat) => chat.id === groupId && chat.type === "group",
            );
            if (!target) return;
            get().setCurrentChat(groupId);
            await get().fetchMessages(groupId, "group");
          })();
        };

        if (reason === "group_created" && operatorId !== currentUserId) {
          message.info({
            content: `你已加入群聊：${groupName}（点击进入）`,
            duration: 4,
            onClick: jumpToGroupChat,
          });
        } else if (
          reason === "group_members_added" &&
          operatorId !== currentUserId
        ) {
          message.info({
            content: `你被邀请加入群聊：${groupName}（点击进入）`,
            duration: 4,
            onClick: jumpToGroupChat,
          });
        } else if (reason === "group_members_removed") {
          message.warning({
            content: `你已被移出群聊：${groupName}`,
            duration: 3,
          });
        } else if (reason === "group_dissolved") {
          message.warning({
            content: `群聊已解散：${groupName}`,
            duration: 4,
          });
        }

        get()
          .fetchChatList()
          .catch((error) => {
            console.error("聊天列表实时刷新失败:", error);
          });
      });
      wsManager.onMessage("mark_read_failed", (data) => {
        console.error("❌ 标记已读失败:", data);
        message.error(`标记已读失败: ${data.error}`);
      });
      wsManager.onMessage("connection_established", (data) => {
        console.log("🔗 WebSocket连接已建立:", data);
        set({ isConnected: true });
        void get().syncPendingDeliveries();
      });
      wsManager.onMessage("error", (data) => {
        console.error("❌ WebSocket服务器错误:", data);
        message.error(data.message || "WebSocket连接错误");
      });

      // 注册连接事件
      wsManager.on("open", () => set({ isConnected: true }));
      wsManager.on("close", () => set({ isConnected: false }));
      wsManager.on("error", () => set({ isConnected: false }));

      await wsManager.connect();
    } catch (error) {
      console.error("WebSocket初始化失败:", error);
      set({ error: "WebSocket连接失败" });
    }
  },

  // 断开WebSocket连接
  disconnectWebSocket: () => {
    const wsManager = getWebSocketManager();
    if (wsManager) {
      wsManager.disconnect();
    }
    set({ isConnected: false });
  },

  // 获取聊天列表
  fetchChatList: async () => {
    try {
      set({ isLoading: true, error: null });
      // console.log("🔄 开始获取聊天列表...");

      const response = await chatApi.chatList.getChatList();
      // console.log("📝 后端返回的聊天列表数据:", response.data);

      // 转换为本地格式
      const chats = response.data.data.map((item: ApiChatListItem) => ({
        id: item.chat_id,
        name: item.name,
        avatar: item.avatar,
        lastMessage: item.last_message || "",
        lastMessageTime: item.last_message_time || new Date().toISOString(),
        unreadCount: item.unread_count,
        isPinned: item.is_pinned,
        muted: item.is_muted,
        type: item.chat_type,
        isDissolved: !!item.is_dissolved,
        dissolvedAt: item.dissolved_at,
        memberCount: item.member_count,
      }));

      // console.log("✅ 转换后的聊天列表:", chats);
      // console.log(`📊 聊天列表数量: ${chats.length}`);

      set({
        chatList: response.data.data,
        chats,
        isLoading: false,
      });
    } catch (error) {
      console.error("获取聊天列表失败:", error);
      set({ error: "获取聊天列表失败", isLoading: false });
      message.error("获取聊天列表失败");
    }
  },

  // 兼容旧的fetchChats方法
  fetchChats: async () => {
    await get().fetchChatList();
  },

  // 获取消息
  fetchMessages: async (chatId: string, chatType: "private" | "group") => {
    const requestId = ++latestFetchMessagesRequestId;
    const targetChatKey = `${chatType}:${chatId}`;
    const { currentMessagesChatKey: activeChatKey, messages: activeMessages } =
      get();
    try {
      set({
        isLoading: true,
        error: null,
        currentMessagesChatKey: targetChatKey,
        isLoadingMoreMessages: false,
        hasMoreMessages: false,
        historyBeforeCursor: null,
        messages: activeChatKey === targetChatKey ? activeMessages : [],
      });

      const cachePromise = readChatMessageCache(chatId, chatType);
      const responsePromise = chatApi.messages.getMessages(chatId, chatType, {
        limit: CHAT_MESSAGES_PAGE_SIZE,
      });

      const cachedMessages = await cachePromise;
      if (
        requestId === latestFetchMessagesRequestId &&
        cachedMessages &&
        cachedMessages.length > 0
      ) {
        // 先渲染最近缓存，降低会话打开等待感
        set({
          messages: cachedMessages,
          isLoading: false,
          currentMessagesChatKey: targetChatKey,
          historyBeforeCursor: cachedMessages[0]?.timestamp || null,
        });
      }

      const response = await responsePromise;

      // 转换API消息格式为本地格式
      const messages = await hydrateAttachmentLocalPaths(
        response.data.data.map((msg: ApiChatMessage) =>
          mapApiMessageToLocal(msg, chatId, chatType),
        ),
      );
      const hasMoreFromServer =
        typeof response.data.has_more === "boolean"
          ? response.data.has_more
          : response.data.data.length >= CHAT_MESSAGES_PAGE_SIZE;

      if (requestId !== latestFetchMessagesRequestId) return;

      set({
        messages,
        isLoading: false,
        hasMoreMessages: hasMoreFromServer,
        historyBeforeCursor: messages[0]?.timestamp || null,
        currentMessagesChatKey: targetChatKey,
      });
      void writeChatMessageCache(chatId, chatType, messages);
      messages
        .filter(
          (msg) => msg.autoReceive && msg.attachmentHash && !msg.localPath,
        )
        .forEach((msg) => {
          void get()
            .receiveAttachment(msg.id)
            .catch(() => undefined);
        });
    } catch (error) {
      if (requestId !== latestFetchMessagesRequestId) return;
      console.error("获取消息失败:", error);
      set({ error: "获取消息失败", isLoading: false });
      message.error("获取消息失败");
    }
  },

  loadMoreMessages: async (chatId: string, chatType: "private" | "group") => {
    const {
      isLoadingMoreMessages,
      hasMoreMessages,
      currentMessagesChatKey,
      historyBeforeCursor,
      messages,
    } = get();
    const targetChatKey = `${chatType}:${chatId}`;
    if (currentMessagesChatKey !== targetChatKey) return;
    if (isLoadingMoreMessages || !hasMoreMessages) return;

    const before = historyBeforeCursor || messages[0]?.timestamp;
    if (!before) {
      set({ hasMoreMessages: false });
      return;
    }

    try {
      set({ isLoadingMoreMessages: true, error: null });
      const response = await chatApi.messages.getMessages(chatId, chatType, {
        limit: CHAT_MESSAGES_PAGE_SIZE,
        before,
      });
      const olderMessages = await hydrateAttachmentLocalPaths(
        response.data.data.map((msg: ApiChatMessage) =>
          mapApiMessageToLocal(msg, chatId, chatType),
        ),
      );

      const latestState = get();
      if (latestState.currentMessagesChatKey !== targetChatKey) {
        set({ isLoadingMoreMessages: false });
        return;
      }

      const existingIds = new Set(latestState.messages.map((msg) => msg.id));
      const dedupedOlderMessages = olderMessages.filter(
        (msg) => !existingIds.has(msg.id),
      );
      if (dedupedOlderMessages.length === 0) {
        set({ isLoadingMoreMessages: false, hasMoreMessages: false });
        return;
      }

      const mergedMessages = [...dedupedOlderMessages, ...latestState.messages];
      const hasMoreFromServer =
        typeof response.data.has_more === "boolean"
          ? response.data.has_more
          : olderMessages.length >= CHAT_MESSAGES_PAGE_SIZE;

      set({
        messages: mergedMessages,
        isLoadingMoreMessages: false,
        hasMoreMessages: hasMoreFromServer,
        historyBeforeCursor: mergedMessages[0]?.timestamp || null,
      });
      void writeChatMessageCache(chatId, chatType, mergedMessages);
    } catch (error) {
      console.error("加载更早消息失败:", error);
      set({ isLoadingMoreMessages: false });
    }
  },

  // HTTP API发送消息
  sendMessage: async (
    chatId: string,
    chatType: "private" | "group",
    messageData: SendMessageRequest,
  ) => {
    try {
      if (chatType === "group") {
        const targetChat = get().chats.find((chat) => chat.id === chatId);
        if (targetChat?.isDissolved) {
          message.warning("该群聊已解散，无法发送消息");
          return;
        }
      }

      const createData: MessageCreate = {
        content: messageData.content,
        message_type: messageData.type,
        task_id: messageData.taskId,
        file_url: messageData.imageUrl, // 复用imageUrl字段作为file_url
        file_name: messageData.fileName,
        file_size: messageData.fileSize
          ? parseInt(messageData.fileSize)
          : undefined,
        file_type: undefined, // 前端暂时不传file_type，让后端从文件推断
        local_id: messageData.localId,

        // 引用字段
        reference_type: messageData.referenceType,
        reference_id: messageData.referenceId,
        reference_data: messageData.referenceSnapshot
          ? {
              model_name: messageData.referenceSnapshot.modelName,
              title: messageData.referenceSnapshot.title,
              data: messageData.referenceSnapshot.data,
              display_fields: messageData.referenceSnapshot.displayFields,
              timestamp: messageData.referenceSnapshot.timestamp,
            }
          : undefined,
      };

      if (chatType === "private") {
        createData.receiver_id = chatId;
      } else {
        createData.group_id = chatId;
      }

      const response = await chatApi.messages.create(createData);

      // 添加到本地消息列表
      const newMessage: Message = {
        id: response.data.id,
        chatId,
        type: response.data.message_type,
        content: response.data.content || "",
        timestamp: response.data.created_at,
        sender: {
          id: response.data.sender_id,
          name: "我",
          avatar: "",
        },
        isRead: true,
        imageUrl: toDisplayFileUrl(response.data.file_url),
        fileName: response.data.file_name,
        fileSize: response.data.file_size?.toString(),
        taskId: response.data.task_id,
        localId: response.data.local_id,

        // 引用字段
        referenceType: response.data.reference_type,
        referenceId: response.data.reference_id,
        referenceSnapshot: response.data.reference_data
          ? {
              modelName: response.data.reference_data.model_name || "",
              title: response.data.reference_data.title || "",
              data: response.data.reference_data.data || {},
              displayFields: response.data.reference_data.display_fields || [],
              timestamp:
                response.data.reference_data.timestamp ||
                response.data.created_at,
            }
          : undefined,
      };

      const { messages } = get();
      const nextMessages = [...messages, newMessage];
      set({ messages: nextMessages });
      void writeChatMessageCache(chatId, chatType, nextMessages);

      // console.log(
      //   "=====================================newMessage: ",
      //   newMessage,
      // );
      // 刷新聊天列表
      await get().fetchChatList();
    } catch (error) {
      console.error("发送消息失败:", error);
      message.error("发送消息失败");
      throw error;
    }
  },

  // WebSocket发送消息
  sendMessageViaWebSocket: (
    chatId: string,
    chatType: "private" | "group",
    messageData: SendMessageRequest,
  ) => {
    if (chatType === "group") {
      const targetChat = get().chats.find((chat) => chat.id === chatId);
      if (targetChat?.isDissolved) {
        message.warning("该群聊已解散，无法发送消息");
        return;
      }
    }

    const wsManager = getWebSocketManager();
    if (!wsManager || !wsManager.isConnected()) {
      console.warn("⚠️ WebSocket未连接，使用HTTP API发送消息");
      // 降级为HTTP API发送
      get().sendMessage(chatId, chatType, messageData);
      return;
    }

    console.log("📤 通过WebSocket发送消息:", { chatId, chatType, messageData });

    const wsData: any = {
      content: messageData.content,
      message_type: messageData.type,
      task_id: messageData.taskId,
      local_id: messageData.localId || Date.now().toString(),
    };

    if (chatType === "private") {
      wsData.receiver_id = chatId;
    } else {
      wsData.group_id = chatId;
    }

    const success = wsManager.sendChatMessage(wsData);
    if (!success) {
      console.error("❌ WebSocket发送失败，降级为HTTP API");
      // 降级为HTTP API发送
      get().sendMessage(chatId, chatType, messageData);
    } else {
      console.log("✅ WebSocket消息发送成功");
    }
  },

  // 标记消息已读
  markAsRead: async (messageIds: string[]) => {
    try {
      await chatApi.messages.markAsRead(messageIds);

      // 同时通过WebSocket通知
      const wsManager = getWebSocketManager();
      if (wsManager && wsManager.isConnected()) {
        wsManager.markMessagesAsRead(messageIds);
      }
    } catch (error) {
      console.error("标记已读失败:", error);
      message.error("标记已读失败");
    }
  },

  // 撤回消息
  recallMessage: async (messageId: string) => {
    try {
      await chatApi.messages.recall(messageId);

      // 更新本地消息
      const { messages } = get();
      const updatedMessages = messages.map((msg) =>
        msg.id === messageId
          ? { ...msg, isRecalled: true, content: "[消息已撤回]" }
          : msg,
      );
      set({ messages: updatedMessages });
    } catch (error) {
      console.error("撤回消息失败:", error);
      message.error("撤回消息失败");
    }
  },

  // 删除消息
  deleteMessage: async (messageId: string) => {
    try {
      await chatApi.messages.deleteMessage(messageId);
      const { messages } = get();
      set({ messages: messages.filter((msg) => msg.id !== messageId) });
    } catch (error) {
      console.error("删除消息失败:", error);
      message.error("删除消息失败");
    }
  },

  // 上传文件
  uploadFile: async (file: File) => {
    try {
      const response = await chatApi.messages.uploadFile(file);
      return response.data.file_url;
    } catch (error) {
      console.error("文件上传失败:", error);
      message.error("文件上传失败");
      throw error;
    }
  },

  syncPendingDeliveries: async () => {
    try {
      const response = await chatApi.messages.getPendingDeliveries();
      const pendingMessages = response.data.data || [];
      for (const pending of pendingMessages) {
        if (pending.attachment?.auto_receive) {
          void get()
            .receiveAttachment(String(pending.id))
            .catch(() => undefined);
        }
      }
    } catch (error) {
      console.error("同步待接收文件失败:", error);
    }
  },

  receiveAttachment: async (
    messageOrId: Message | string,
    options?: { openAfterSave?: boolean; force?: boolean },
  ) => {
    const messageId =
      typeof messageOrId === "string" ? messageOrId : messageOrId.id;
    const currentMessages = get().messages;
    const localMessage =
      typeof messageOrId === "string"
        ? currentMessages.find((item) => item.id === messageId)
        : messageOrId;

    if (!options?.force) {
      const cachedPath =
        localMessage?.localPath || (await readAttachmentLocalPath(messageId));
      if (cachedPath) {
        if (options?.openAfterSave) {
          await rendererIpc.openFile(cachedPath);
        }
        return cachedPath;
      }
    }

    const existingPromise = pendingAttachmentDownloads.get(messageId);
    if (existingPromise) {
      return existingPromise;
    }

    const work = (async () => {
      try {
        const pendingResponse = await chatApi.messages.getPendingDeliveries();
        const apiMessage =
          pendingResponse.data.data.find((item) => item.id === messageId) ||
          null;
        const effectiveMessage =
          apiMessage ||
          (localMessage
            ? {
                id: localMessage.id,
                file_name: localMessage.fileName,
                file_type: localMessage.type,
                attachment: localMessage.attachmentHash
                  ? {
                      display_name: localMessage.fileName || "附件",
                      mime_type:
                        localMessage.type === "image"
                          ? "image/*"
                          : localMessage.type === "audio"
                            ? "audio/*"
                            : localMessage.type === "video"
                              ? "video/*"
                              : "application/octet-stream",
                    }
                  : undefined,
              }
            : null);

        if (!effectiveMessage) {
          return null;
        }

        const response = await chatApi.messages.downloadBlob(messageId);
        const responseMimeType = normalizeMimeType(
          String(response.headers?.["content-type"] || ""),
        );
        const responseData = response.data as ArrayBuffer | ArrayBufferView;
        const bytes =
          responseData instanceof ArrayBuffer
            ? new Uint8Array(responseData)
            : new Uint8Array(
                responseData.buffer,
                responseData.byteOffset,
                responseData.byteLength,
              );
        const rootDir = await getChatReceiveRootPath();
        const rawPreferredName =
          effectiveMessage.attachment?.display_name ||
          effectiveMessage.file_name ||
          "附件";
        const preferredName = normalizeAttachmentFileNameForMimeType(
          rawPreferredName,
          responseMimeType || effectiveMessage.attachment?.mime_type,
        );
        const saveResult = await rendererIpc.saveBinaryFile(
          rootDir,
          preferredName,
          bytes,
        );

        if (!saveResult?.ok || !saveResult.path) {
          await chatApi.messages.acknowledgeDelivery(messageId, {
            status: "failed",
            failure_reason: saveResult?.error || "保存文件失败",
          });
          return null;
        }

        await writeAttachmentLocalPath(messageId, saveResult.path);
        await chatApi.messages.acknowledgeDelivery(messageId, {
          status: "received",
        });

        const nextMessages = get().messages.map((item) =>
          item.id === messageId
            ? {
                ...item,
                localPath: saveResult.path,
                fileName: saveResult.fileName || item.fileName,
                deliveryStatus: "received" as const,
              }
            : item,
        );
        set({ messages: nextMessages });
        const currentChat = get().currentChat;
        if (currentChat) {
          void writeChatMessageCache(
            currentChat.id,
            currentChat.type,
            nextMessages,
          );
        }

        if (options?.openAfterSave) {
          await rendererIpc.openFile(saveResult.path);
        }
        return saveResult.path as string;
      } catch (error) {
        console.error("接收文件失败:", error);
        try {
          await chatApi.messages.acknowledgeDelivery(messageId, {
            status: "failed",
            failure_reason: "接收文件失败",
          });
        } catch {
          // ignore ack failures
        }
        return null;
      } finally {
        pendingAttachmentDownloads.delete(messageId);
      }
    })();

    pendingAttachmentDownloads.set(messageId, work);
    return work;
  },

  // 发送文件消息
  sendFileMessage: async (
    file: File,
    chatId: string,
    chatType: "private" | "group",
    localId?: string,
  ) => {
    const { userInfo } = useAuthStore.getState();
    const tempMessageId = `temp_file_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const inferredType: Message["type"] = file.type.startsWith("image/")
      ? "image"
      : file.type.startsWith("audio/")
        ? "audio"
        : file.type.startsWith("video/")
          ? "video"
          : "file";
    const activeChatKey = get().currentMessagesChatKey;
    const targetChatKey = `${chatType}:${chatId}`;
    const shouldShowTempMessage = activeChatKey === targetChatKey;

    try {
      if (chatType === "group") {
        const targetChat = get().chats.find((chat) => chat.id === chatId);
        if (targetChat?.isDissolved) {
          message.warning("该群聊已解散，无法发送消息");
          return;
        }
      }

      if (shouldShowTempMessage) {
        const tempMessage: Message = {
          id: tempMessageId,
          chatId,
          type: inferredType,
          content:
            inferredType === "image"
              ? `发送图片: ${file.name}`
              : inferredType === "audio"
                ? `发送音频: ${file.name}`
                : inferredType === "video"
                  ? `发送视频: ${file.name}`
                  : `发送文件: ${file.name}`,
          imageUrl:
            inferredType === "image" ? URL.createObjectURL(file) : undefined,
          fileName: file.name,
          fileSize: String(file.size),
          timestamp: new Date().toISOString(),
          sender: {
            id: userInfo?.id || "",
            name:
              userInfo?.nickname ||
              userInfo?.username ||
              userInfo?.email ||
              "我",
            avatar: undefined,
          },
          isRead: true,
          localId,
          uploadStatus: "uploading",
          uploadProgress: 0,
          localFile: file,
        };
        const tempMessages = [...get().messages, tempMessage];
        set({ messages: tempMessages });
        void writeChatMessageCache(chatId, chatType, tempMessages);
      }

      const response = await chatApi.messages.sendFileMessage(
        file,
        chatType === "private" ? chatId : undefined,
        chatType === "group" ? chatId : undefined,
        undefined,
        localId,
      );

      const newMessage = mapApiMessageToLocal(response.data, chatId, chatType);
      newMessage.isRead = true;
      if (["image", "audio", "video"].includes(inferredType)) {
        newMessage.localFile = file;
      }
      const { messages } = get();
      const nextMessages = messages
        .filter((msg) => msg.id !== newMessage.id && msg.id !== tempMessageId)
        .concat(newMessage);
      set({ messages: nextMessages });
      void writeChatMessageCache(chatId, chatType, nextMessages);

      // 刷新聊天列表
      await get().fetchChatList();

      console.log("✅ 文件消息发送成功");
    } catch (error) {
      if (shouldShowTempMessage) {
        const failedMessages = get().messages.map((msg) =>
          msg.id === tempMessageId
            ? {
                ...msg,
                uploadStatus: "failed" as const,
              }
            : msg,
        );
        set({ messages: failedMessages });
        void writeChatMessageCache(chatId, chatType, failedMessages);
      }
      console.error("发送文件消息失败:", error);
      message.error("发送文件消息失败");
      throw error;
    }
  },

  // 创建群聊
  createGroupChat: async (groupData: CreateGroupChatRequest) => {
    try {
      set({ isLoading: true, error: null });

      const response = await chatApi.groups.create({
        name: groupData.name,
        member_ids: groupData.members,
      });

      // 刷新聊天列表
      await get().fetchChatList();

      set({ isLoading: false });
      return response.data.id;
    } catch (error) {
      console.error("创建群聊失败:", error);
      set({ error: "创建群聊失败", isLoading: false });
      message.error("创建群聊失败");
      throw error;
    }
  },

  getGroupDetail: async (groupId: string) => {
    try {
      const response = await chatApi.groups.getGroup(groupId);
      const nextSettings = extractGroupSettings(response.data);
      const chats = get().chats.map((chat) =>
        chat.id === groupId
          ? {
              ...chat,
              muted: nextSettings.is_muted,
              isPinned: nextSettings.is_pinned || chat.isPinned,
              isDissolved: !!response.data.is_dissolved,
              dissolvedAt: response.data.dissolved_at,
            }
          : chat,
      );
      set({
        chats,
        groupSettingsMap: {
          ...get().groupSettingsMap,
          [groupId]: nextSettings,
        },
      });
      return response.data;
    } catch (error) {
      console.error("获取群详情失败:", error);
      message.error("获取群详情失败");
      throw error;
    }
  },

  updateGroupChat: async (groupId: string, payload) => {
    try {
      const response = await chatApi.groups.update(groupId, payload);
      const nextSettings = extractGroupSettings(response.data);
      set({
        chats: get().chats.map((chat) =>
          chat.id === groupId
            ? {
                ...chat,
                isDissolved: !!response.data.is_dissolved,
                dissolvedAt: response.data.dissolved_at,
              }
            : chat,
        ),
        groupSettingsMap: {
          ...get().groupSettingsMap,
          [groupId]: nextSettings,
        },
      });
      await get().fetchChatList();
    } catch (error) {
      console.error("更新群信息失败:", error);
      message.error("更新群信息失败");
      throw error;
    }
  },

  dissolveGroupChat: async (groupId: string) => {
    try {
      await chatApi.groups.dissolve(groupId);
      set({
        chats: get().chats.map((chat) =>
          chat.id === groupId
            ? {
                ...chat,
                isDissolved: true,
                dissolvedAt: new Date().toISOString(),
              }
            : chat,
        ),
      });
      await get().fetchChatList();
      if (get().currentChat?.id === groupId) {
        get().setCurrentChat(groupId);
      }
    } catch (error) {
      console.error("解散群聊失败:", error);
      message.error("解散群聊失败");
      throw error;
    }
  },

  updateMyGroupSettings: async (groupId: string, payload) => {
    try {
      const response = await chatApi.groups.updateMySettings(groupId, payload);
      const nextSettings = extractGroupSettings(response.data);
      const chats = get().chats.map((chat) =>
        chat.id === groupId ? { ...chat, muted: nextSettings.is_muted } : chat,
      );
      set({
        chats,
        groupSettingsMap: {
          ...get().groupSettingsMap,
          [groupId]: nextSettings,
        },
      });
      await get().fetchChatList();
    } catch (error) {
      console.error("更新个人群设置失败:", error);
      message.error("更新个人群设置失败");
      throw error;
    }
  },

  addGroupMembers: async (groupId: string, userIds: string[]) => {
    try {
      await chatApi.groups.addMembers(groupId, userIds);
    } catch (error) {
      console.error("添加群成员失败:", error);
      message.error("添加群成员失败");
      throw error;
    }
  },

  removeGroupMembers: async (groupId: string, userIds: string[]) => {
    try {
      await chatApi.groups.removeMembers(groupId, userIds);
    } catch (error) {
      console.error("移除群成员失败:", error);
      message.error("移除群成员失败");
      throw error;
    }
  },

  // 创建私聊
  createPrivateChat: async (contactId: string) => {
    try {
      set({ isLoading: true, error: null });

      console.log("正在创建与联系人的私聊:", contactId);

      // 调用后端API创建或获取私聊会话
      const response = await chatApi.chatList.createPrivateChat(contactId);
      const chatItem = response.data;

      console.log("后端返回的聊天信息:", chatItem);

      // 转换为本地格式
      const newChat: Chat = {
        id: chatItem.chat_id,
        name: chatItem.name,
        avatar: chatItem.avatar,
        lastMessage: chatItem.last_message || "",
        lastMessageTime: chatItem.last_message_time || new Date().toISOString(),
        unreadCount: chatItem.unread_count,
        isPinned: chatItem.is_pinned,
        muted: chatItem.is_muted,
        type: chatItem.chat_type as "private" | "group",
      };

      // 检查是否已存在聊天
      const { chats: currentChats } = get();
      const existingChatIndex = currentChats.findIndex(
        (chat) => chat.id === newChat.id,
      );

      if (existingChatIndex >= 0) {
        // 更新现有聊天
        const updatedChats = [...currentChats];
        updatedChats[existingChatIndex] = newChat;
        set({
          chats: updatedChats,
          currentChat: newChat,
          isLoading: false,
        });
        console.log("更新了现有聊天");
      } else {
        // 添加新聊天
        set({
          chats: [...currentChats, newChat],
          currentChat: newChat,
          isLoading: false,
        });
        console.log("添加了新聊天到列表");
      }

      // 刷新聊天列表以确保包含新创建的聊天
      await get().fetchChatList();

      // 返回聊天ID而不是联系人ID
      return chatItem.chat_id;
    } catch (error) {
      console.error("创建私聊失败:", error);
      set({ error: "创建私聊失败", isLoading: false });
      message.error("创建私聊失败");
      throw error;
    }
  },

  // 发送任务引用
  sendTaskReference: async (
    taskId: string,
    chatId: string,
    chatType: "private" | "group",
    content?: string,
  ) => {
    try {
      const data: any = {
        task_id: taskId,
        content,
      };

      if (chatType === "private") {
        data.receiver_id = chatId;
      } else {
        data.group_id = chatId;
      }

      await chatApi.messages.sendTaskReference(data);

      // 刷新消息
      await get().fetchMessages(chatId, chatType);
    } catch (error) {
      console.error("发送任务引用失败:", error);
      message.error("发送任务引用失败");
    }
  },

  // 设置输入状态
  setTypingStatus: (
    chatId: string,
    chatType: "private" | "group",
    isTyping: boolean,
  ) => {
    const wsManager = getWebSocketManager();
    if (wsManager && wsManager.isConnected()) {
      wsManager.sendTypingStatus(chatId, chatType, isTyping);
    }
  },

  // 更新输入用户状态
  updateTypingUsers: (chatId: string, typingData: UserTypingStatus) => {
    const { typingUsers } = get();
    const currentTyping = typingUsers.get(chatId) || [];

    if (typingData.is_typing) {
      // 添加输入用户
      const exists = currentTyping.find(
        (u) => u.user_id === typingData.user_id,
      );
      if (!exists) {
        typingUsers.set(chatId, [...currentTyping, typingData]);
      }
    } else {
      // 移除输入用户
      typingUsers.set(
        chatId,
        currentTyping.filter((u) => u.user_id !== typingData.user_id),
      );
    }

    set({ typingUsers: new Map(typingUsers) });
  },

  // 处理接收到的消息
  handleIncomingMessage: (messageData: any) => {
    console.log("📩 收到新消息:", messageData);
    const { userInfo } = useAuthStore.getState();
    const {
      messages: existingMessages,
      currentChat: currentChatSnapshot,
      chats,
    } = get();
    const senderId = messageData.sender_id || "";
    const isMyMessage = !!userInfo && senderId === userInfo.id;

    // 某些 WS 消息不带 sender 对象，这里做多级兜底，避免昵称显示为“用户”
    const peerChatName =
      !messageData.group_id && !isMyMessage
        ? currentChatSnapshot?.type === "private" &&
          currentChatSnapshot.id === senderId
          ? currentChatSnapshot.name
          : chats.find(
              (chat) => chat.type === "private" && chat.id === senderId,
            )?.name
        : undefined;
    const historySenderName = existingMessages
      .slice()
      .reverse()
      .find((msg) => msg.sender.id === senderId)?.sender?.name;
    const senderDisplayName =
      messageData.sender?.name ||
      messageData.sender?.nickname ||
      messageData.sender?.username ||
      messageData.sender?.email ||
      messageData.sender_name ||
      messageData.senderName ||
      (isMyMessage
        ? userInfo?.nickname || userInfo?.username || userInfo?.email
        : peerChatName) ||
      historySenderName ||
      "用户";

    // 构建消息对象
    const newMessage: Message = {
      id: messageData.id,
      conversationId: messageData.conversation_id,
      chatId:
        messageData.group_id ||
        messageData.receiver_id ||
        messageData.sender_id ||
        "",
      type: messageData.message_type || "text",
      content: messageData.content || "",
      timestamp: messageData.created_at || new Date().toISOString(),
      sender: {
        id: senderId,
        name: senderDisplayName,
        avatar: resolveUserAvatarUrl(
          messageData.sender_id,
          messageData.sender?.avatar || messageData.sender?.avatar_url,
        ),
      },
      isRead: false,
      imageUrl: toDisplayFileUrl(messageData.file_url),
      fileName: messageData.attachment?.display_name || messageData.file_name,
      fileSize: String(
        messageData.attachment?.size_bytes || messageData.file_size || "",
      ),
      taskId: messageData.task_id,
      localId: messageData.local_id,
      attachmentHash: messageData.attachment?.hash_sha256,
      attachmentStorageStatus: messageData.attachment?.storage_status,
      deliveryStatus: messageData.attachment?.delivery_status,
      autoReceive: messageData.attachment?.auto_receive,

      // 引用字段
      referenceType: messageData.reference_type,
      referenceId: messageData.reference_id,
      referenceSnapshot: messageData.reference_data
        ? {
            modelName: messageData.reference_data.model_name || "",
            title: messageData.reference_data.title || "",
            data: messageData.reference_data.data || {},
            displayFields: messageData.reference_data.display_fields || [],
            timestamp:
              messageData.reference_data.timestamp || messageData.created_at,
          }
        : undefined,
    };

    // 对于私聊，确定正确的chatId
    if (messageData.receiver_id && messageData.sender_id) {
      const { userInfo } = useAuthStore.getState();
      if (userInfo) {
        // 如果当前用户是接收者，chatId是发送者ID
        // 如果当前用户是发送者，chatId是接收者ID
        newMessage.chatId =
          messageData.sender_id === userInfo.id
            ? messageData.receiver_id
            : messageData.sender_id;
      }
    }

    const { messages, currentChat } = get();

    console.log("新消息ID：", newMessage.id);
    console.log("新消息所属聊天ID：", newMessage.chatId);
    console.log("当前聊天ID：", currentChat?.id);

    // 只有当消息属于当前聊天时才添加到消息列表
    if (currentChat && newMessage.chatId === currentChat.id) {
      // 检查消息是否已存在，避免重复
      const messageExists = messages.some((msg) => msg.id === newMessage.id);

      if (!messageExists) {
        // 检查是否是自己发送的消息（如果是，可能已经有临时消息了）
        const { userInfo: latestUserInfo } = useAuthStore.getState();
        const isMyMessage =
          !!latestUserInfo && messageData.sender_id === latestUserInfo.id;

        // 如果是自己发送的文件/媒体消息，尽量通过 local_id / 文件名 做去重
        if (isMyMessage) {
          if (messageData.local_id) {
            const hasExistingLocalIdMessage = messages.some(
              (msg) =>
                msg.sender.id === latestUserInfo.id &&
                msg.localId === messageData.local_id,
            );
            if (hasExistingLocalIdMessage) {
              console.log("📝 跳过自己发送的重复消息（local_id 去重）");
              return;
            }
          }

          if (messageData.file_name) {
            const hasExistingFileMessage = messages.some((msg) => {
              return (
                msg.fileName === messageData.file_name &&
                msg.sender.id === latestUserInfo.id &&
                Math.abs(
                  new Date(msg.timestamp).getTime() -
                    new Date(messageData.created_at || Date.now()).getTime(),
                ) < 60000
              );
            });

            if (hasExistingFileMessage) {
              console.log("📝 跳过自己发送的文件消息，已有临时消息或已存在");
              return;
            }
          }

          // 某些拖拽上传路径下 WS 事件可能先到且缺失 file_url，直接跳过这类残缺媒体消息
          const mediaTypes = ["image", "audio", "video", "file"];
          if (
            mediaTypes.includes(messageData.message_type || "") &&
            !messageData.file_url
          ) {
            console.log("📝 跳过缺失 file_url 的媒体 WS 消息");
            return;
          }
        }

        const nextMessages = [...messages, newMessage];
        set({ messages: nextMessages });
        void writeChatMessageCache(
          currentChat.id,
          currentChat.type,
          nextMessages,
        );
        console.log("✅ 消息已添加到当前聊天");
      }
    } else {
      console.log("📝 消息不属于当前聊天，只刷新聊天列表");
    }

    // 刷新聊天列表以更新最后消息和未读数
    get().fetchChatList();

    if (!isMyMessage && newMessage.autoReceive && newMessage.attachmentHash) {
      void get()
        .receiveAttachment(newMessage.id)
        .catch(() => undefined);
    }
  },

  // 处理任务更新
  handleTaskUpdate: (taskUpdate: TaskUpdateNotification) => {
    console.log("任务状态更新:", taskUpdate);
    // 这里可以添加任务状态更新的处理逻辑
    // 比如更新相关聊天中的任务卡片状态
  },

  // 置顶聊天
  pinChat: async (chatId: string) => {
    try {
      const chat = get().chats.find((item) => item.id === chatId);
      if (!chat) throw new Error("聊天不存在");
      const nextPinned = !chat.isPinned;

      // optimistic update
      const updatedChats = get().chats.map((item) =>
        item.id === chatId ? { ...item, isPinned: nextPinned } : item,
      );
      set({
        chats: updatedChats,
        groupSettingsMap:
          chat.type === "group"
            ? {
                ...get().groupSettingsMap,
                [chatId]: {
                  ...(get().groupSettingsMap[chatId] || {
                    group_nickname: "",
                    show_member_nickname: true,
                    is_muted: chat.muted,
                    is_pinned: false,
                  }),
                  is_pinned: nextPinned,
                },
              }
            : get().groupSettingsMap,
      });

      await chatApi.chatList.pinChat(chatId, chat.type, nextPinned);
      await get().fetchChatList();
    } catch (error) {
      console.error("置顶聊天失败:", error);
      await get().fetchChatList();
      message.error("置顶聊天失败");
    }
  },

  // 静音聊天
  muteChat: async (chatId: string, muted: boolean) => {
    try {
      const targetChat = get().chats.find((chat) => chat.id === chatId);
      if (targetChat?.type === "group") {
        await get().updateMyGroupSettings(chatId, { is_muted: muted });
        return;
      }

      const { chats } = get();
      const updatedChats = chats.map((chat) =>
        chat.id === chatId ? { ...chat, muted } : chat,
      );
      set({ chats: updatedChats });
    } catch (error) {
      console.error("设置静音失败:", error);
    }
  },

  // 删除聊天
  deleteChat: async (chatId: string, chatType: "private" | "group") => {
    try {
      set({ isLoading: true, error: null });

      console.log(`🗑️ 开始删除聊天: chatId=${chatId}, chatType=${chatType}`);

      // 调用后端API删除聊天
      await chatApi.chatList.deleteChat(chatId, chatType);

      console.log("✅ 后端删除聊天成功，开始更新前端状态");

      // 从本地状态中移除聊天
      const { chats, currentChat } = get();
      const updatedChats = chats.filter((chat) => chat.id !== chatId);

      // 如果删除的是当前聊天，清空当前聊天
      const newCurrentChat = currentChat?.id === chatId ? null : currentChat;

      set({
        chats: updatedChats,
        currentChat: newCurrentChat,
        messages: newCurrentChat ? get().messages : [], // 如果删除当前聊天，清空消息
        hasMoreMessages: newCurrentChat ? get().hasMoreMessages : false,
        isLoadingMoreMessages: false,
        historyBeforeCursor: newCurrentChat ? get().historyBeforeCursor : null,
        currentMessagesChatKey: newCurrentChat
          ? `${newCurrentChat.type}:${newCurrentChat.id}`
          : null,
        isLoading: false,
      });

      console.log("✅ 前端状态更新完成");

      // 重新获取聊天列表以确保数据一致性
      setTimeout(() => {
        console.log("🔄 重新获取聊天列表...");
        get().fetchChatList();
      }, 500);

      message.success(chatType === "group" ? "群聊删除成功" : "聊天删除成功");
    } catch (error) {
      console.error("删除聊天失败:", error);
      set({ error: "删除聊天失败", isLoading: false });
      message.error("删除聊天失败");
      throw error;
    }
  },

  // 设置当前聊天
  setCurrentChat: (chatId: string) => {
    const { chats } = get();
    const chat = chats.find((c) => c.id === chatId);
    set({ currentChat: chat || null });
  },

  setPendingFocusMessage: (chatId: string, messageId: string) => {
    set({
      pendingFocusMessage: {
        chatId,
        messageId,
      },
    });
  },

  clearPendingFocusMessage: () => {
    set({ pendingFocusMessage: null });
  },

  // 添加临时消息（用于立即显示正在上传的文件）
  addTemporaryMessage: (message: Message) => {
    const { messages } = get();
    set({ messages: [...messages, message] });
  },

  // 更新消息上传状态
  updateMessageUploadStatus: (
    messageId: string,
    status: "uploading" | "success" | "failed",
    progress?: number,
    finalUrl?: string,
    realMessageId?: string,
  ) => {
    const { messages } = get();
    const updatedMessages = messages.map((msg) => {
      if (msg.id === messageId) {
        const updatedMsg = {
          ...msg,
          uploadStatus: status,
          uploadProgress: progress,
        };

        // 如果上传成功，更新最终的URL并清除本地文件引用
        if (status === "success" && finalUrl) {
          updatedMsg.imageUrl = toDisplayFileUrl(finalUrl);
          if (updatedMsg.type !== "image") {
            delete updatedMsg.localFile;
          }

          // 如果提供了真实消息ID，更新消息ID
          if (realMessageId) {
            updatedMsg.id = realMessageId;
          }
        }

        return updatedMsg;
      }
      return msg;
    });
    set({ messages: updatedMessages });
  },

  // 更新未读消息数
  updateUnreadCount: (chatId: string, unreadCount: number) => {
    const { chats } = get();
    const updatedChats = chats.map((chat) =>
      chat.id === chatId ? { ...chat, unreadCount } : chat,
    );
    set({ chats: updatedChats });

    console.log(`🔔 更新聊天 ${chatId} 的未读消息数为: ${unreadCount}`);
  },
}));
