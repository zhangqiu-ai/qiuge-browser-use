import { create } from "zustand";
import { message } from "antd";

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
  members?: ChatMember[];
}

export interface ChatMember {
  id: string;
  name: string;
  avatar?: string;
  role?: "admin" | "member";
}

export interface Message {
  id: string;
  chatId: string;
  type: "text" | "image" | "file" | "audio" | "video";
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
}

export interface SendMessageRequest {
  type: "text" | "image" | "file" | "audio" | "video";
  content: string;
  imageUrl?: string;
  fileName?: string;
  fileSize?: string;
}

export interface CreateGroupChatRequest {
  members: string[]; // 成员ID列表
  name: string; // 群聊名称
}

interface ChatState {
  chats: Chat[];
  currentChat: Chat | null;
  messages: Message[];
  isLoading: boolean;
  error: string | null;

  // Actions
  fetchChats: () => Promise<void>;
  fetchMessages: (chatId: string) => Promise<void>;
  sendMessage: (
    chatId: string,
    messageData: SendMessageRequest,
  ) => Promise<void>;
  createGroupChat: (groupData: CreateGroupChatRequest) => Promise<string>;
  markAsRead: (chatId: string) => Promise<void>;
  pinChat: (chatId: string) => Promise<void>;
  muteChat: (chatId: string, muted: boolean) => Promise<void>;
  deleteChat: (chatId: string) => Promise<void>;
  setCurrentChat: (chatId: string) => void;
}

// 模拟数据
const mockChats: Chat[] = [
  {
    id: "1",
    name: "暖暖🌸大大三...",
    avatar: "",
    lastMessage: "[2条] 田效闯的客客: [...]",
    lastMessageTime: "2024-12-10T16:30:00Z",
    unreadCount: 2,
    isPinned: true,
    muted: false,
    type: "group",
  },
  {
    id: "2",
    name: "公众号",
    avatar: "",
    lastMessage: "[11条] 来县发布: 四川江...",
    lastMessageTime: "2024-12-10T23:21:00Z",
    unreadCount: 11,
    isPinned: false,
    muted: false,
    type: "private",
  },
  {
    id: "3",
    name: "渠县政法委五...",
    avatar: "",
    lastMessage: "*家学* joined the gr...",
    lastMessageTime: "2024-12-10T23:19:00Z",
    unreadCount: 0,
    isPinned: false,
    muted: false,
    type: "group",
  },
  {
    id: "4",
    name: "微信支付",
    avatar: "",
    lastMessage: "[5条] ¥158.00 paid",
    lastMessageTime: "2024-12-10T23:14:00Z",
    unreadCount: 5,
    isPinned: false,
    muted: false,
    type: "private",
  },
  {
    id: "5",
    name: "AI 咨询 & LLM...",
    avatar: "",
    lastMessage: "[486条] 长大后: 你这...",
    lastMessageTime: "2024-12-10T23:08:00Z",
    unreadCount: 486,
    isPinned: false,
    muted: true,
    type: "group",
  },
  {
    id: "6",
    name: "我们的大家族in",
    avatar: "",
    lastMessage: "[46条] ying: [视频号]...",
    lastMessageTime: "2024-12-10T22:44:00Z",
    unreadCount: 46,
    isPinned: false,
    muted: false,
    type: "group",
  },
  {
    id: "7",
    name: "张天国",
    avatar: "",
    lastMessage: "[视频通话]",
    lastMessageTime: "2024-12-10T21:42:00Z",
    unreadCount: 0,
    isPinned: false,
    muted: false,
    type: "private",
  },
  {
    id: "8",
    name: "横行天下",
    avatar: "",
    lastMessage: "[16条] 哦哦",
    lastMessageTime: "2024-12-10T21:40:00Z",
    unreadCount: 16,
    isPinned: false,
    muted: false,
    type: "private",
  },
  {
    id: "9",
    name: "三剑客",
    avatar: "",
    lastMessage: "[快到飞起]",
    lastMessageTime: "2024-12-10T20:11:00Z",
    unreadCount: 0,
    isPinned: false,
    muted: false,
    type: "group",
  },
  {
    id: "10",
    name: "吐大信成都日...",
    avatar: "",
    lastMessage: "[6条新] 上川: [Ah]...",
    lastMessageTime: "2024-12-10T19:40:00Z",
    unreadCount: 6,
    isPinned: false,
    muted: false,
    type: "group",
  },
];

const mockMessages: Message[] = [
  {
    id: "1",
    chatId: "1",
    type: "text",
    content: "大家好，今天的会议安排在下午2点",
    timestamp: "2024-12-10T14:00:00Z",
    sender: {
      id: "user1",
      name: "田效闯",
      avatar: "",
    },
    isRead: true,
  },
  {
    id: "2",
    chatId: "1",
    type: "text",
    content: "收到，我会准时参加",
    timestamp: "2024-12-10T14:05:00Z",
    sender: {
      id: "current-user",
      name: "我",
      avatar: "",
    },
    isRead: true,
  },
  {
    id: "3",
    chatId: "1",
    type: "text",
    content: "好的，那我们下午见",
    timestamp: "2024-12-10T16:30:00Z",
    sender: {
      id: "user2",
      name: "李明",
      avatar: "",
    },
    isRead: false,
  },
  // 群聊消息示例
  {
    id: "group-1",
    chatId: "1",
    type: "text",
    content: "群聊已创建",
    timestamp: "2024-12-10T17:00:00Z",
    sender: {
      id: "system",
      name: "系统",
      avatar: "",
    },
    isRead: true,
  },
  {
    id: "group-2",
    chatId: "1",
    type: "text",
    content: "大家好！",
    timestamp: "2024-12-10T17:01:00Z",
    sender: {
      id: "user3",
      name: "王五",
      avatar: "",
    },
    isRead: true,
  },
  {
    id: "group-3",
    chatId: "1",
    type: "text",
    content: "欢迎加入群聊",
    timestamp: "2024-12-10T17:02:00Z",
    sender: {
      id: "current-user",
      name: "我",
      avatar: "",
    },
    isRead: true,
  },
];

export const useChatStore = create<ChatState>((set, get) => ({
  chats: [],
  currentChat: null,
  messages: [],
  isLoading: false,
  error: null,

  fetchChats: async () => {
    try {
      set({ isLoading: true, error: null });

      // 模拟 API 调用
      await new Promise((resolve) => setTimeout(resolve, 500));

      set({ chats: mockChats, isLoading: false });
    } catch (error) {
      console.error("Error fetching chats:", error);
      set({ error: "获取聊天列表失败", isLoading: false });
      message.error("获取聊天列表失败");
    }
  },

  fetchMessages: async (chatId: string) => {
    try {
      set({ isLoading: true, error: null });

      // 模拟 API 调用
      await new Promise((resolve) => setTimeout(resolve, 300));

      const chatMessages = mockMessages.filter((msg) => msg.chatId === chatId);
      const chat = mockChats.find((c) => c.id === chatId);

      set({
        messages: chatMessages,
        currentChat: chat || null,
        isLoading: false,
      });
    } catch (error) {
      console.error("Error fetching messages:", error);
      set({ error: "获取消息失败", isLoading: false });
      message.error("获取消息失败");
    }
  },

  sendMessage: async (chatId: string, messageData: SendMessageRequest) => {
    try {
      const newMessage: Message = {
        id: Date.now().toString(),
        chatId,
        type: messageData.type,
        content: messageData.content,
        imageUrl: messageData.imageUrl,
        fileName: messageData.fileName,
        fileSize: messageData.fileSize,
        timestamp: new Date().toISOString(),
        sender: {
          id: "current-user",
          name: "我",
          avatar: "",
        },
        isRead: true,
      };

      // 更新消息列表
      const { messages } = get();
      set({ messages: [...messages, newMessage] });

      // 更新聊天列表中的最后消息
      const { chats } = get();
      const updatedChats = chats.map((chat) =>
        chat.id === chatId
          ? {
              ...chat,
              lastMessage: messageData.content,
              lastMessageTime: newMessage.timestamp,
            }
          : chat,
      );
      set({ chats: updatedChats });

      // 模拟 API 调用
      await new Promise((resolve) => setTimeout(resolve, 200));
    } catch (error) {
      console.error("Error sending message:", error);
      message.error("发送消息失败");
      throw error;
    }
  },

  createGroupChat: async (groupData: CreateGroupChatRequest) => {
    try {
      set({ isLoading: true, error: null });

      // 模拟 API 调用
      await new Promise((resolve) => setTimeout(resolve, 500));

      // 创建新的群聊
      const newGroupChat: Chat = {
        id: Date.now().toString(),
        name: groupData.name,
        avatar: "",
        lastMessage: "群聊已创建",
        lastMessageTime: new Date().toISOString(),
        unreadCount: 0,
        isPinned: false,
        muted: false,
        type: "group",
        members: groupData.members.map((memberId) => ({
          id: memberId,
          name: `用户${memberId}`,
          avatar: "",
        })),
      };

      // 添加到聊天列表
      const { chats } = get();
      set({ chats: [newGroupChat, ...chats], isLoading: false });

      return newGroupChat.id;
    } catch (error) {
      console.error("Error creating group chat:", error);
      set({ error: "创建群聊失败", isLoading: false });
      message.error("创建群聊失败");
      throw error;
    }
  },

  markAsRead: async (chatId: string) => {
    try {
      const { chats } = get();
      const updatedChats = chats.map((chat) =>
        chat.id === chatId ? { ...chat, unreadCount: 0 } : chat,
      );
      set({ chats: updatedChats });

      // 模拟 API 调用
      await new Promise((resolve) => setTimeout(resolve, 100));
    } catch (error) {
      console.error("Error marking as read:", error);
    }
  },

  pinChat: async (chatId: string) => {
    try {
      const { chats } = get();
      const updatedChats = chats.map((chat) =>
        chat.id === chatId ? { ...chat, isPinned: !chat.isPinned } : chat,
      );
      set({ chats: updatedChats });

      // 模拟 API 调用
      await new Promise((resolve) => setTimeout(resolve, 100));
    } catch (error) {
      console.error("Error pinning chat:", error);
      message.error("置顶操作失败");
    }
  },

  muteChat: async (chatId: string, muted: boolean) => {
    try {
      const { chats } = get();
      const updatedChats = chats.map((chat) =>
        chat.id === chatId ? { ...chat, muted } : chat,
      );
      set({ chats: updatedChats });

      // 模拟 API 调用
      await new Promise((resolve) => setTimeout(resolve, 100));
    } catch (error) {
      console.error("Error muting chat:", error);
      message.error("免打扰设置失败");
    }
  },

  deleteChat: async (chatId: string) => {
    try {
      const { chats } = get();
      const updatedChats = chats.filter((chat) => chat.id !== chatId);
      set({ chats: updatedChats });

      // 如果删除的是当前聊天，清空当前聊天
      const { currentChat } = get();
      if (currentChat?.id === chatId) {
        set({ currentChat: null, messages: [] });
      }

      // 模拟 API 调用
      await new Promise((resolve) => setTimeout(resolve, 100));
    } catch (error) {
      console.error("Error deleting chat:", error);
      message.error("删除聊天失败");
    }
  },

  setCurrentChat: (chatId: string) => {
    const { chats } = get();
    const chat = chats.find((c) => c.id === chatId);
    if (chat) {
      set({ currentChat: chat });
    }
  },
}));
