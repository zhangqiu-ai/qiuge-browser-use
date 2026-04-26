import config from "../../../../config";
import { myAxios } from "../../../common/utils";
import type {
  ChatMessage,
  ChatMessagesResponse,
  ChatGroup,
  ChatListItem,
  MessageCreate,
  GroupCreate,
  GroupMySettingsUpdate,
  FileUploadResponse,
  FolderSendResponse,
  ApiResponse,
  PaginationParams,
  DeliveryAckPayload,
  ChatSearchParams,
  ChatSearchResponse,
} from "./types";

// 聊天消息API
export const chatMessageApi = {
  // 创建消息
  create: (data: MessageCreate): Promise<ApiResponse<ChatMessage>> =>
    myAxios.post(config.apiPaths.chat.createMessage, data),

  // 获取聊天消息
  getMessages: (
    chatId: string,
    chatType: "private" | "group",
    params?: PaginationParams,
  ): Promise<ApiResponse<ChatMessagesResponse>> =>
    myAxios.get(`${config.apiPaths.chat.getMessages}/${chatId}`, {
      params: { chat_type: chatType, ...params },
    }),

  search: (
    params: ChatSearchParams,
  ): Promise<ApiResponse<ChatSearchResponse>> =>
    myAxios.get(config.apiPaths.chat.search, {
      params,
    }),

  // 标记消息已读
  markAsRead: (
    messageIds: string[],
  ): Promise<ApiResponse<{ message: string }>> =>
    myAxios.post(config.apiPaths.chat.markRead, { message_ids: messageIds }),

  // 撤回消息
  recall: (messageId: string): Promise<ApiResponse<{ message: string }>> =>
    myAxios.post(`${config.apiPaths.chat.recall}/${messageId}`),

  // 删除消息
  deleteMessage: (
    messageId: string,
  ): Promise<ApiResponse<{ message: string }>> =>
    myAxios.delete(
      config.apiPaths.chat.deleteMessage.replace("{id}", messageId),
    ),

  // 上传文件
  uploadFile: (file: File): Promise<ApiResponse<FileUploadResponse>> => {
    const formData = new FormData();
    formData.append("file", file);
    return myAxios.post(config.apiPaths.chat.uploadFile, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },

  // 发送文件消息
  sendFileMessage: (
    file: File,
    receiverId?: string,
    groupId?: string,
    content?: string,
    localId?: string,
  ): Promise<ApiResponse<ChatMessage>> => {
    const formData = new FormData();
    formData.append("file", file);
    if (receiverId) formData.append("receiver_id", receiverId);
    if (groupId) formData.append("group_id", groupId);
    if (content) formData.append("content", content);
    if (localId) formData.append("local_id", localId);

    return myAxios.post(config.apiPaths.chat.sendFile, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },

  getPendingDeliveries: (): Promise<
    ApiResponse<{ data: ChatMessage[]; count: number }>
  > => myAxios.get(config.apiPaths.chat.getPendingDeliveries),

  acknowledgeDelivery: (
    messageId: string,
    payload: DeliveryAckPayload,
  ): Promise<ApiResponse<{ message: string }>> =>
    myAxios.post(
      config.apiPaths.chat.ackDelivery.replace("{message_id}", messageId),
      payload,
    ),

  downloadBlob: (messageId: string) =>
    myAxios.get(
      config.apiPaths.chat.getBlob.replace("{message_id}", messageId),
      {
        responseType: "arraybuffer",
      },
    ),

  // 发送文件夹消息（单条消息）
  sendFolderMessage: (
    files: File[],
    relativePaths: string[],
    folderName: string,
    receiverId?: string,
    groupId?: string,
    localId?: string,
  ): Promise<ApiResponse<FolderSendResponse>> => {
    const formData = new FormData();
    files.forEach((file) => formData.append("files", file));
    formData.append("relative_paths", JSON.stringify(relativePaths));
    formData.append("folder_name", folderName);
    if (receiverId) formData.append("receiver_id", receiverId);
    if (groupId) formData.append("group_id", groupId);
    if (localId) formData.append("local_id", localId);
    return myAxios.post(config.apiPaths.chat.sendFolder, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },

  // 发送任务引用消息
  sendTaskReference: (data: {
    task_id: string;
    content?: string;
    receiver_id?: string;
    group_id?: string;
  }): Promise<ApiResponse<ChatMessage>> =>
    myAxios.post(config.apiPaths.chat.sendTaskReference, data),
};

// 群组API
export const chatGroupApi = {
  // 创建群组
  create: (data: GroupCreate): Promise<ApiResponse<ChatGroup>> =>
    myAxios.post(config.apiPaths.chat.createGroup, data),

  // 获取用户群组
  getUserGroups: (
    params?: PaginationParams,
  ): Promise<ApiResponse<{ data: ChatGroup[]; count: number }>> =>
    myAxios.get(config.apiPaths.chat.getUserGroups, { params }),

  // 获取群组详情
  getGroup: (groupId: string): Promise<ApiResponse<ChatGroup>> =>
    myAxios.get(config.apiPaths.chat.getGroup.replace("{group_id}", groupId)),

  // 更新群组信息
  update: (
    groupId: string,
    data: { name?: string; announcement?: string; avatar?: string },
  ): Promise<ApiResponse<ChatGroup>> =>
    myAxios.put(
      config.apiPaths.chat.updateGroup.replace("{group_id}", groupId),
      data,
    ),

  // 解散群聊
  dissolve: (groupId: string): Promise<ApiResponse<{ message: string }>> =>
    myAxios.put(
      config.apiPaths.chat.dissolveGroup.replace("{group_id}", groupId),
    ),

  // 更新当前用户在群内的个人设置
  updateMySettings: (
    groupId: string,
    data: GroupMySettingsUpdate,
  ): Promise<ApiResponse<ChatGroup>> =>
    myAxios.put(
      config.apiPaths.chat.updateMyGroupSettings.replace("{group_id}", groupId),
      data,
    ),

  // 添加群组成员
  addMembers: (
    groupId: string,
    userIds: string[],
  ): Promise<ApiResponse<{ message: string }>> =>
    myAxios.post(
      config.apiPaths.chat.addMembers.replace("{group_id}", groupId),
      {
        user_ids: userIds,
      },
    ),

  // 移除群组成员
  removeMembers: (
    groupId: string,
    userIds: string[],
  ): Promise<ApiResponse<{ message: string }>> =>
    myAxios.delete(
      config.apiPaths.chat.removeMembers.replace("{group_id}", groupId),
      {
        data: { user_ids: userIds },
      },
    ),
};

// 聊天列表API
export const chatListApi = {
  // 获取聊天列表
  getChatList: (): Promise<
    ApiResponse<{ data: ChatListItem[]; count: number }>
  > => myAxios.get(config.apiPaths.chat.getChatList),

  // 创建私聊
  createPrivateChat: (contactId: string): Promise<ApiResponse<ChatListItem>> =>
    myAxios.post(config.apiPaths.chat.createPrivateChat, {
      contact_id: contactId,
    }),

  // 删除聊天
  deleteChat: (
    chatId: string,
    chatType: "private" | "group",
  ): Promise<ApiResponse<{ message: string }>> =>
    myAxios.delete(
      config.apiPaths.chat.deleteChat.replace("{chat_id}", chatId),
      {
        params: { chat_type: chatType },
      },
    ),

  // 置顶/取消置顶
  pinChat: (
    chatId: string,
    chatType: "private" | "group",
    isPinned: boolean,
  ): Promise<ApiResponse<{ message: string }>> =>
    myAxios.put(
      config.apiPaths.chat.pinChat.replace("{chat_id}", chatId),
      { is_pinned: isPinned },
      { params: { chat_type: chatType } },
    ),
};

// WebSocket状态API
export const chatWebSocketApi = {
  // 获取在线用户
  getOnlineUsers: (): Promise<
    ApiResponse<{ online_users: string[]; count: number }>
  > => myAxios.get(config.apiPaths.chat.getOnlineUsers),

  // 获取群组在线用户
  getGroupOnlineUsers: (
    groupId: string,
  ): Promise<ApiResponse<{ online_users: string[]; count: number }>> =>
    myAxios.get(`${config.apiPaths.chat.getGroupOnlineUsers}/${groupId}`),
};

// 文件服务API
export const chatFileApi = {
  // 获取文件
  getFile: (bucketName: string, objectName: string): string =>
    `${config.apiPaths.chat.getFile}/${bucketName}/${objectName}`,

  // 删除文件
  deleteFile: (
    bucketName: string,
    objectName: string,
  ): Promise<ApiResponse<{ message: string }>> =>
    myAxios.delete(
      `${config.apiPaths.chat.deleteFile}/${bucketName}/${objectName}`,
    ),
};

// 导出所有API
export const chatApi = {
  messages: chatMessageApi,
  groups: chatGroupApi,
  chatList: chatListApi,
  webSocket: chatWebSocketApi,
  files: chatFileApi,
};
