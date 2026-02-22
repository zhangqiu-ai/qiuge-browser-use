export type ChatType = "private" | "group";

export interface ChatMessageCreate {
  receiver_id?: string;
  group_id?: string;
  content?: string;
  message_type?:
    | "text"
    | "image"
    | "file"
    | "audio"
    | "video"
    | "folder"
    | "task"
    | "reference";
  task_id?: string;
  file_url?: string;
  file_name?: string;
  file_size?: number;
  file_type?: string;
  reference_type?: string;
  reference_id?: string;
  reference_data?: Record<string, unknown>;
  local_id?: string;
}

export interface FolderUploadEntry {
  file: Express.Multer.File;
  relativePath: string;
}

export interface ChatListItem {
  chat_id: string;
  chat_type: ChatType;
  name: string;
  avatar?: string;
  last_message?: string;
  last_message_time?: string;
  unread_count: number;
  is_pinned: boolean;
  is_muted: boolean;
  member_count?: number;
}

export interface MarkReadPayload {
  message_ids: string[];
}

export interface ChatWsHelper {
  sendToChatUser: (userId: string, message: unknown) => void;
  getConnectedUserIds: () => string[];
}
