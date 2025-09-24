import { create } from "zustand";
import { message } from "antd";

export interface FavoriteItem {
  id: string;
  title: string;
  content: string;
  type: "text" | "image" | "link" | "video" | "audio" | "file" | "note";
  tags: string[];
  source: string; // 来源，如 "张秋" 或 "哈喽英语"
  createdAt: string;
  updatedAt?: string;

  // 不同类型的特殊字段
  imageUrl?: string;
  linkTitle?: string;
  linkDescription?: string;
  linkDomain?: string;
  linkImage?: string;
  duration?: string; // 视频/音频时长
  fileSize?: string;
  fileName?: string;
  noteContent?: string;
}

interface FavoriteState {
  favorites: FavoriteItem[];
  isLoading: boolean;
  error: string | null;

  // Actions
  fetchFavorites: () => Promise<void>;
  addFavorite: (item: Omit<FavoriteItem, "id" | "createdAt">) => Promise<void>;
  updateFavorite: (id: string, updates: Partial<FavoriteItem>) => Promise<void>;
  deleteFavorite: (id: string) => Promise<void>;
  addTag: (id: string, tag: string) => Promise<void>;
  removeTag: (id: string, tag: string) => Promise<void>;
  searchFavorites: (query: string) => FavoriteItem[];
}

// 模拟数据
const mockFavorites: FavoriteItem[] = [
  {
    id: "1",
    title: "哈喽英语",
    content: "每日英语学习打卡",
    type: "text",
    tags: [],
    source: "张秋",
    createdAt: "2024-10-08T00:00:00Z",
  },
  {
    id: "2",
    title: "哈喽英语",
    content: "English learning tips and tricks",
    type: "text",
    tags: [],
    source: "张秋",
    createdAt: "2024-10-02T00:00:00Z",
  },
  {
    id: "3",
    title: "会议文档",
    content: "项目进度讨论会议纪要",
    type: "image",
    tags: [],
    source: "张秋",
    imageUrl: "https://via.placeholder.com/300x200",
    createdAt: "2023-07-12T00:00:00Z",
  },
  {
    id: "4",
    title:
      "#荔枝一班阿哦服日 🍑 🚣 dragon 🚣 boat 🎋 festival 🎋 一同聊一千岁🎋 日 子到师阿 💖 悠您艾叶香💕💕结结侃意💕 【初儿园】荔枝一班圣见...",
    content: "#荔枝节祝福活动分享",
    type: "link",
    tags: ["dragon", "boat", "festival", "一节聊子岁"],
    source: "腾讯养0233",
    linkTitle: "荔枝节活动",
    linkDescription: "端午节特别活动分享",
    linkDomain: "mp.weixin.qq.com",
    linkImage: "https://via.placeholder.com/60x60",
    createdAt: "2023-06-26T00:00:00Z",
  },
  {
    id: "5",
    title: "张秋",
    content: "分享的精彩内容",
    type: "text",
    tags: [],
    source: "张秋",
    createdAt: "2023-06-09T00:00:00Z",
  },
  {
    id: "6",
    title: "8D 方法应用内部教材",
    content: "质量管理培训资料",
    type: "file",
    tags: ["培训", "质量管理"],
    source: "张秋",
    fileName: "8D方法应用.pdf",
    fileSize: "2.5MB",
    createdAt: "2023-05-15T00:00:00Z",
  },
  {
    id: "7",
    title: "团队建设视频",
    content: "公司团队建设活动录像",
    type: "video",
    tags: ["团队", "活动"],
    source: "HR部门",
    duration: "15:30",
    createdAt: "2023-04-20T00:00:00Z",
  },
  {
    id: "8",
    title: "工作笔记",
    content: "今日工作总结和明日计划",
    type: "note",
    tags: ["工作", "计划"],
    source: "我的笔记",
    noteContent:
      "今天完成了三个重要任务：\n1. 完成项目需求分析\n2. 与客户沟通确认方案\n3. 准备明天的演示材料\n\n明天计划：\n1. 进行项目演示\n2. 收集客户反馈\n3. 优化方案",
    createdAt: "2023-04-10T00:00:00Z",
  },
  {
    id: "9",
    title: "音频备忘录",
    content: "会议录音摘要",
    type: "audio",
    tags: ["会议", "录音"],
    source: "会议室A",
    duration: "45:20",
    createdAt: "2023-03-25T00:00:00Z",
  },
  {
    id: "10",
    title: "产品设计图",
    content: "新产品外观设计方案",
    type: "image",
    tags: ["设计", "产品"],
    source: "设计部",
    imageUrl: "https://via.placeholder.com/400x300",
    createdAt: "2023-03-10T00:00:00Z",
  },
];

export const useFavoriteStore = create<FavoriteState>((set, get) => ({
  favorites: [],
  isLoading: false,
  error: null,

  fetchFavorites: async () => {
    try {
      set({ isLoading: true, error: null });

      // 模拟 API 调用
      await new Promise((resolve) => setTimeout(resolve, 500));

      set({ favorites: mockFavorites, isLoading: false });
    } catch (error) {
      console.error("Error fetching favorites:", error);
      set({ error: "获取收藏失败", isLoading: false });
      message.error("获取收藏失败");
    }
  },

  addFavorite: async (itemData: Omit<FavoriteItem, "id" | "createdAt">) => {
    try {
      const newItem: FavoriteItem = {
        id: Date.now().toString(),
        createdAt: new Date().toISOString(),
        ...itemData,
      };

      const { favorites } = get();
      set({ favorites: [newItem, ...favorites] });

      // 模拟 API 调用
      await new Promise((resolve) => setTimeout(resolve, 200));

      message.success("添加收藏成功");
    } catch (error) {
      console.error("Error adding favorite:", error);
      message.error("添加收藏失败");
      throw error;
    }
  },

  updateFavorite: async (id: string, updates: Partial<FavoriteItem>) => {
    try {
      const { favorites } = get();
      const updatedFavorites = favorites.map((item) =>
        item.id === id
          ? { ...item, ...updates, updatedAt: new Date().toISOString() }
          : item,
      );
      set({ favorites: updatedFavorites });

      // 模拟 API 调用
      await new Promise((resolve) => setTimeout(resolve, 200));

      message.success("更新收藏成功");
    } catch (error) {
      console.error("Error updating favorite:", error);
      message.error("更新收藏失败");
      throw error;
    }
  },

  deleteFavorite: async (id: string) => {
    try {
      const { favorites } = get();
      const updatedFavorites = favorites.filter((item) => item.id !== id);
      set({ favorites: updatedFavorites });

      // 模拟 API 调用
      await new Promise((resolve) => setTimeout(resolve, 200));

      message.success("删除收藏成功");
    } catch (error) {
      console.error("Error deleting favorite:", error);
      message.error("删除收藏失败");
      throw error;
    }
  },

  addTag: async (id: string, tag: string) => {
    try {
      const { favorites } = get();
      const updatedFavorites = favorites.map((item) =>
        item.id === id ? { ...item, tags: [...item.tags, tag] } : item,
      );
      set({ favorites: updatedFavorites });

      // 模拟 API 调用
      await new Promise((resolve) => setTimeout(resolve, 100));

      message.success("添加标签成功");
    } catch (error) {
      console.error("Error adding tag:", error);
      message.error("添加标签失败");
    }
  },

  removeTag: async (id: string, tag: string) => {
    try {
      const { favorites } = get();
      const updatedFavorites = favorites.map((item) =>
        item.id === id
          ? { ...item, tags: item.tags.filter((t) => t !== tag) }
          : item,
      );
      set({ favorites: updatedFavorites });

      // 模拟 API 调用
      await new Promise((resolve) => setTimeout(resolve, 100));

      message.success("移除标签成功");
    } catch (error) {
      console.error("Error removing tag:", error);
      message.error("移除标签失败");
    }
  },

  searchFavorites: (query: string) => {
    const { favorites } = get();
    if (!query.trim()) return favorites;

    const lowercaseQuery = query.toLowerCase();
    return favorites.filter(
      (item) =>
        item.title.toLowerCase().includes(lowercaseQuery) ||
        item.content.toLowerCase().includes(lowercaseQuery) ||
        item.tags.some((tag) => tag.toLowerCase().includes(lowercaseQuery)) ||
        item.source.toLowerCase().includes(lowercaseQuery),
    );
  },
}));
