import { create } from "zustand";
import { message } from "antd";
import { favoriteApi } from "../../api/slice/favorite";
import type {
  FavoriteItemDto,
  FavoriteQuery,
  FavoriteType,
} from "../../api/slice/favorite";

export interface FavoriteItem {
  id: string;
  messageId: string;
  conversationId?: string;
  type: FavoriteType | string;
  title: string;
  content: string;
  fileUrl?: string;
  fileName?: string;
  senderId?: string;
  senderName?: string;
  senderAvatar?: string;
  senderAvatarUrl?: string;
  messageCreatedAt?: string;
  createdAt: string;
  updatedAt: string;
}

interface FavoriteState {
  favorites: FavoriteItem[];
  isLoading: boolean;
  error: string | null;
  count: number;
  page: number;
  pageSize: number;
  keyword: string;
  type: string;
  fetchFavorites: (params?: Partial<FavoriteQuery>) => Promise<void>;
  addFavoriteFromMessage: (messageId: string) => Promise<void>;
  deleteFavorite: (id: string) => Promise<void>;
  setKeyword: (keyword: string) => void;
  setType: (type: string) => void;
  setPage: (page: number) => void;
  hasFavoritedMessage: (messageId: string) => boolean;
}

const toFavoriteItem = (item: FavoriteItemDto): FavoriteItem => ({
  id: item.id,
  messageId: item.message_id,
  conversationId: item.conversation_id || undefined,
  type: item.type,
  title: item.title || "收藏消息",
  content: item.content || "",
  fileUrl: item.file_url || undefined,
  fileName: item.file_name || undefined,
  senderId: item.sender_id || undefined,
  senderName: item.sender_name || undefined,
  senderAvatar: item.sender_avatar || undefined,
  senderAvatarUrl: item.sender_avatar_url || undefined,
  messageCreatedAt: item.message_created_at || undefined,
  createdAt: item.created_at,
  updatedAt: item.updated_at,
});

export const useFavoriteStore = create<FavoriteState>((set, get) => ({
  favorites: [],
  isLoading: false,
  error: null,
  count: 0,
  page: 1,
  pageSize: 20,
  keyword: "",
  type: "",

  fetchFavorites: async (params) => {
    const state = get();
    const page = params?.page ?? state.page;
    const pageSize = params?.pageSize ?? state.pageSize;
    const keyword = params?.keyword ?? state.keyword;
    const type = params?.type ?? state.type;

    set({
      isLoading: true,
      error: null,
      page,
      pageSize,
      keyword,
      type,
    });

    try {
      const response = await favoriteApi.getList({
        page,
        pageSize,
        keyword: keyword || undefined,
        type: type || undefined,
      });
      set({
        favorites: response.data.map(toFavoriteItem),
        count: response.count,
        page: response.page,
        pageSize: response.pageSize,
        isLoading: false,
      });
    } catch (error) {
      console.error("Error fetching favorites:", error);
      set({ error: "获取收藏失败", isLoading: false });
      message.error("获取收藏失败");
    }
  },

  addFavoriteFromMessage: async (messageId: string) => {
    try {
      await favoriteApi.createFromMessage(messageId);
      message.success("收藏成功");
      const { fetchFavorites } = get();
      await fetchFavorites({ page: 1 });
    } catch (error: any) {
      const errorMessage = error?.response?.data?.error || "收藏失败";
      message.error(errorMessage);
      throw error;
    }
  },

  deleteFavorite: async (id: string) => {
    try {
      await favoriteApi.delete(id);
      message.success("取消收藏成功");
      const { page, pageSize, keyword, type, fetchFavorites } = get();
      await fetchFavorites({ page, pageSize, keyword, type });
    } catch (error: any) {
      const errorMessage = error?.response?.data?.error || "取消收藏失败";
      message.error(errorMessage);
      throw error;
    }
  },

  setKeyword: (keyword: string) => set({ keyword }),
  setType: (type: string) => set({ type }),
  setPage: (page: number) => set({ page }),

  hasFavoritedMessage: (messageId: string) => {
    return get().favorites.some((item) => item.messageId === messageId);
  },
}));
