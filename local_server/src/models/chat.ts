export type ChatType = "private" | "group";
export type ChatDeliveryStatus =
  | "pending"
  | "in_progress"
  | "received"
  | "expired"
  | "failed";

export interface ChatAttachmentMeta {
  hash_sha256: string;
  display_name: string;
  mime_type: string;
  size_bytes: number;
  storage_status: "pending" | "available" | "expired" | "deleted";
  download_url: string;
  auto_receive: boolean;
  delivery_status?: ChatDeliveryStatus;
  local_path?: string;
}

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
  is_dissolved?: boolean;
  dissolved_at?: string;
  member_count?: number;
}

export interface ChatSearchConversationResult extends ChatListItem {}

export interface ChatSearchContactResult {
  user_id: string;
  name: string;
  avatar?: string;
  username?: string;
  employee_id?: string;
}

export interface ChatSearchGroupResult {
  group_id: string;
  name: string;
  avatar?: string;
  member_count: number;
  announcement?: string;
}

export interface ChatSearchMessageResult {
  message_id: string;
  chat_id: string;
  chat_type: ChatType;
  chat_name: string;
  chat_avatar?: string;
  sender_name: string;
  sender_avatar?: string;
  content: string;
  created_at: string;
  matched_text: string;
  message_type?: string;
  file_url?: string;
  file_name?: string;
  file_size?: number;
  file_type?: string;
  reference_type?: string;
}

export interface ChatSearchResponse {
  conversations: ChatSearchConversationResult[];
  contacts: ChatSearchContactResult[];
  groups: ChatSearchGroupResult[];
  messages: ChatSearchMessageResult[];
}

export interface ChatGroupMember {
  id: string;
  username?: string;
  nickname?: string;
  email?: string;
  avatar?: string;
  role: "owner" | "member";
  joined_at?: string;
  group_nickname?: string;
}

export interface ChatGroupMySettings {
  is_pinned: boolean;
  is_muted: boolean;
  group_nickname: string;
  show_member_nickname: boolean;
}

export interface ChatGroupResponse {
  id: string;
  name: string;
  announcement?: string;
  avatar?: string;
  owner_id: string;
  is_dissolved: boolean;
  dissolved_at?: string;
  dissolved_by_id?: string;
  members: ChatGroupMember[];
  member_count: number;
  current_user_settings: ChatGroupMySettings;
}

export interface MarkReadPayload {
  message_ids: string[];
}

export interface ChatDeliveryAckPayload {
  status: Extract<ChatDeliveryStatus, "received" | "failed">;
  failure_reason?: string;
}

export interface ChatWsHelper {
  sendToChatUser: (userId: string, message: unknown) => void;
  getConnectedUserIds: () => string[];
}
