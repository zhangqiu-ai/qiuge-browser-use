export type FavoriteType =
  | "text"
  | "image"
  | "file"
  | "audio"
  | "video"
  | "folder"
  | "task"
  | "reference";

export interface FavoriteItemDto {
  id: string;
  user_id: string;
  message_id: string;
  conversation_id?: string | null;
  type: FavoriteType | string;
  title: string;
  content?: string | null;
  file_url?: string | null;
  file_name?: string | null;
  sender_id?: string;
  sender_name?: string;
  sender_avatar?: string;
  sender_avatar_url?: string;
  message_created_at?: string;
  created_at: string;
  updated_at: string;
}

export interface FavoriteListResponse {
  data: FavoriteItemDto[];
  count: number;
  page: number;
  pageSize: number;
}

export interface FavoriteQuery {
  page?: number;
  pageSize?: number;
  keyword?: string;
  type?: string;
}
