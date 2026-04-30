// 基础类型
export interface ApiResponse<T = any> {
  data: T;
  message?: string;
  code?: number;
}

export interface PaginationParams {
  skip?: number;
  limit?: number;
  before?: string;
}

export interface ChatSearchParams {
  query: string;
  limit?: number;
  chat_id?: string;
  chat_type?: "private" | "group";
}

// 消息类型枚举
export type MessageType =
  | "text"
  | "image"
  | "file"
  | "audio"
  | "video"
  | "folder"
  | "task"
  | "reference";

// 聊天消息接口
export interface ChatMessage {
  id: string;
  conversation_id?: string;
  sender_id: string;
  receiver_id?: string;
  group_id?: string;
  content?: string;
  message_type: MessageType;
  file_url?: string;
  file_name?: string;
  file_size?: number;
  file_type?: string;
  task_id?: string;
  read_by: string[];
  is_deleted: boolean;
  is_recalled: boolean;
  local_id?: string;
  created_at: string;
  updated_at: string;

  attachment?: {
    hash_sha256: string;
    display_name: string;
    mime_type: string;
    size_bytes: number;
    storage_status: "pending" | "available" | "expired" | "deleted";
    download_url: string;
    auto_receive: boolean;
    delivery_status?:
      | "pending"
      | "in_progress"
      | "received"
      | "expired"
      | "failed";
    local_path?: string;
  };

  // 数据引用字段
  reference_type?: string;
  reference_id?: string;
  reference_data?: {
    model_name: string;
    title: string;
    data: Record<string, any>;
    display_fields: string[];
    timestamp: string;
  };

  // 扩展字段
  sender?: {
    id: string;
    username?: string;
    nickname?: string;
    email: string;
    avatar?: string;
    avatar_url?: string;
  };
  task?: {
    id: string;
    title: string;
    status: string;
    priority: string;
  };
}

export interface ChatMessagesResponse {
  data: ChatMessage[];
  count: number;
  has_more?: boolean;
  next_before?: string;
}

// 创建消息请求
export interface MessageCreate {
  receiver_id?: string;
  group_id?: string;
  content?: string;
  message_type?: MessageType;
  task_id?: string;

  // 文件相关字段
  file_url?: string;
  file_name?: string;
  file_size?: number;
  file_type?: string;
  local_id?: string;

  // 数据引用字段
  reference_type?: string;
  reference_id?: string;
  reference_data?: {
    model_name: string;
    title: string;
    data: Record<string, any>;
    display_fields: string[];
    timestamp: string;
  };
}

// 群组成员
export interface GroupMember {
  id: string;
  username?: string;
  nickname?: string;
  email: string;
  avatar?: string;
  avatar_url?: string;
  group_nickname?: string;
  role?: "owner" | "admin" | "member";
  joined_at?: string;
}

export interface GroupMySettings {
  is_pinned: boolean;
  is_muted: boolean;
  group_nickname: string;
  show_member_nickname: boolean;
}

// 群组接口
export interface ChatGroup {
  id: string;
  name: string;
  announcement?: string;
  description?: string;
  avatar?: string;
  owner_id: string;
  is_dissolved?: boolean;
  dissolved_at?: string;
  dissolved_by_id?: string;
  max_members: number;
  is_public: boolean;
  allow_invite: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;

  // 扩展字段
  members: GroupMember[];
  member_count: number;
  current_user_settings?: GroupMySettings;
}

// 创建群组请求
export interface GroupCreate {
  name: string;
  description?: string;
  member_ids: string[];
}

export interface GroupMySettingsUpdate {
  group_nickname?: string;
  show_member_nickname?: boolean;
  is_muted?: boolean;
}

// 聊天列表项
export interface ChatListItem {
  chat_id: string;
  chat_type: "private" | "group";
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

export interface ChatSearchConversationResult {
  chat_id: string;
  chat_type: "private" | "group";
  name: string;
  avatar?: string;
  last_message?: string;
  last_message_time?: string;
  unread_count: number;
  is_pinned: boolean;
  is_muted: boolean;
  member_count?: number;
}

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
  chat_type: "private" | "group";
  chat_name: string;
  chat_avatar?: string;
  sender_name: string;
  sender_avatar?: string;
  content: string;
  created_at: string;
  matched_text: string;
  message_type?: MessageType;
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

// 文件上传响应
export interface FileUploadResponse {
  file_url: string;
  file_name: string;
  file_size: number;
  file_type: string;
}

export interface DeliveryAckPayload {
  status: "received" | "failed";
  failure_reason?: string;
}

export interface FolderSendResponse {
  message_id: string;
  folder_name: string;
  root_path: string;
  total_files: number;
  total_size: number;
  files: Array<{
    relative_path: string;
    file_url: string;
    file_name: string;
    file_size: number;
    file_type: string;
  }>;
}

// WebSocket消息格式
export interface WebSocketMessage {
  type: string;
  data: any;
  timestamp?: string;
}

// 任务更新通知
export interface TaskUpdateNotification {
  task_id: string;
  old_status: string;
  new_status: string;
  updated_by: string;
  updated_at: string;
  message?: string;
}

// 用户输入状态
export interface UserTypingStatus {
  user_id: string;
  chat_id: string;
  chat_type: "private" | "group";
  is_typing: boolean;
}

// 在线状态
export interface OnlineStatus {
  user_id: string;
  is_online: boolean;
  last_seen?: string;
}
