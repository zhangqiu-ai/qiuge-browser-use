import { useState, useEffect, memo, useRef, useCallback } from "react";
import { message } from "antd";
import { useChatStore, useAuthStore } from "../../../../stores";
import type { Message } from "../../../../stores/slice/useChatStore";
import { authApi } from "../../../../api";
import { useChatSocket } from "../../../../hooks/slice/useChatSocket";
import {
  MessageList,
  FilePreview,
  Toolbar,
  MessageInput,
} from "../chat-window";
import { UnifiedChatHeader } from "./UnifiedChatHeader";
import { ReferenceCard } from "../ReferenceCard";
import { ReferenceSelectModal } from "../ReferenceSelectModal";

interface UnifiedChatWindowProps {
  chatId: string;
  chatType: "private" | "group";
}

interface PendingFile {
  file: File;
  preview: string;
  type: "image" | "file" | "audio" | "video";
  id: string;
}

export const UnifiedChatWindow = memo<UnifiedChatWindowProps>(
  ({ chatId, chatType }) => {
    const [messageText, setMessageText] = useState("");
    const [isComposing, setIsComposing] = useState(false);
    const [currentUserAvatarUrl, setCurrentUserAvatarUrl] =
      useState<string>("");
    const [isDragOver, setIsDragOver] = useState(false);
    const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([]);
    const [pendingReferences, setPendingReferences] = useState<
      Partial<Message>[]
    >([]);
    const [showReferenceModal, setShowReferenceModal] = useState(false);
    const pendingFilesRef = useRef<PendingFile[]>([]);

    const { messages, fetchMessages } = useChatStore();
    const { userInfo, isLoggedIn } = useAuthStore();

    // 初始化WebSocket连接（仅用于接收消息）
    useChatSocket();

    // 根据聊天类型获取当前聊天
    const getCurrentChat = () => {
      const { chats } = useChatStore.getState();
      return chats.find((chat) => chat.id === chatId && chat.type === chatType);
    };

    // 获取当前聊天的消息
    const getChatMessages = () => {
      return messages.filter((msg) => msg.chatId === chatId);
    };

    // 标记当前聊天的消息为已读的通用函数
    const markCurrentChatMessagesAsRead = useCallback(async () => {
      try {
        const { messages, markAsRead } = useChatStore.getState();

        console.log(
          `🔍 开始标记已读 - 聊天ID: ${chatId}, 聊天类型: ${chatType}`,
        );
        console.log(`📝 总消息数: ${messages.length}`);
        console.log(`📝 所有消息:`, messages);

        // 根据聊天类型过滤消息
        let chatMessages;
        if (chatType === "private") {
          // 私聊：过滤出与当前聊天ID相关的消息
          chatMessages = messages.filter((msg) => {
            const isCurrentChat = msg.chatId === chatId;
            return isCurrentChat;
          });
        } else {
          // 群聊：过滤出群组消息
          chatMessages = messages.filter((msg) => msg.chatId === chatId);
        }

        // 过滤出未读消息
        const unreadMessages = chatMessages.filter((msg) => {
          const isUnread = !msg.isRead;
          return isUnread;
        });

        if (unreadMessages.length > 0) {
          const messageIds = unreadMessages.map((msg) => msg.id);

          // 调用标记已读，让后端处理并发送未读计数更新通知
          await markAsRead(messageIds);
        }
      } catch (error) {
        console.error("标记消息已读失败:", error);
      }
    }, [chatId, chatType]);

    // 获取用户头像URL
    useEffect(() => {
      const fetchUserAvatar = async () => {
        if (userInfo?.id && isLoggedIn) {
          try {
            const avatarUrl = await authApi.getAvatarApi();
            setCurrentUserAvatarUrl(avatarUrl);
          } catch (error) {
            console.error("获取用户头像失败:", error);
          }
        }
      };

      fetchUserAvatar();
    }, [userInfo?.id, isLoggedIn]);

    // 初始化聊天消息
    useEffect(() => {
      if (chatId) {
        fetchMessages(chatId, chatType);
        markCurrentChatMessagesAsRead();
      }
    }, [chatId, chatType, fetchMessages, markCurrentChatMessagesAsRead]);

    // 当聊天ID改变时，标记消息为已读
    useEffect(() => {
      if (chatId) {
        const timer = setTimeout(() => {
          markCurrentChatMessagesAsRead();
        }, 500);

        return () => clearTimeout(timer);
      }
    }, [chatId, markCurrentChatMessagesAsRead]);

    // 当聊天消息变化时，标记消息为已读
    useEffect(() => {
      if (messages.length > 0) {
        markCurrentChatMessagesAsRead();
      }
    }, [messages, markCurrentChatMessagesAsRead]);

    // 处理发送消息
    const handleSendMessage = async (
      content: string,
      type: "text" | "file" | "reference" = "text",
      referenceData?: any,
    ) => {
      if (!content.trim() && type === "text") return;

      try {
        const { sendMessage } = useChatStore.getState();

        const messageData: any = {
          type,
          content: content.trim(),
        };

        // 如果是引用类型，添加引用相关字段
        if (type === "reference" && referenceData) {
          messageData.referenceType = referenceData.referenceType;
          messageData.referenceId = referenceData.referenceId;
          messageData.referenceSnapshot = referenceData.referenceSnapshot;
        }

        await sendMessage(chatId, chatType, messageData);

        // 清空输入框
        if (type === "text") {
          setMessageText("");
        }
      } catch (error) {
        console.error("发送消息失败:", error);
        message.error("发送失败");
      }
    };

    // 处理文件发送
    const handleSendFile = async (fileInfo: any) => {
      try {
        const { sendFileMessage } = useChatStore.getState();

        await sendFileMessage(fileInfo, chatId, chatType);
      } catch (error) {
        console.error("发送文件失败:", error);
        message.error("文件发送失败");
      }
    };

    // 处理文件拖拽
    const handleDrop = (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragOver(false);

      const files = Array.from(e.dataTransfer.files);
      if (files.length > 0) {
        handleFileSelect(files);
      }
    };

    const handleDragOver = (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragOver(true);
    };

    const handleDragLeave = (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragOver(false);
    };

    // 处理文件选择
    const handleFileSelect = (files: File[]) => {
      const newPendingFiles: PendingFile[] = files.map((file, index) => {
        const id = Date.now() + index;
        let type: "image" | "file" | "audio" | "video" = "file";

        if (file.type.startsWith("image/")) {
          type = "image";
        } else if (file.type.startsWith("audio/")) {
          type = "audio";
        } else if (file.type.startsWith("video/")) {
          type = "video";
        }

        return {
          file,
          preview: type === "image" ? URL.createObjectURL(file) : "",
          type,
          id: id.toString(),
        };
      });

      setPendingFiles((prev) => [...prev, ...newPendingFiles]);
      pendingFilesRef.current = [
        ...pendingFilesRef.current,
        ...newPendingFiles,
      ];
    };

    // 移除待发送文件
    const handleRemoveFile = (fileId: string) => {
      setPendingFiles((prev) => prev.filter((f) => f.id !== fileId));
      pendingFilesRef.current = pendingFilesRef.current.filter(
        (f) => f.id !== fileId,
      );
    };

    // 发送待发送文件
    const handleSendPendingFiles = async () => {
      const filesToSend = [...pendingFilesRef.current];
      setPendingFiles([]);
      pendingFilesRef.current = [];

      for (const pendingFile of filesToSend) {
        try {
          const { uploadFile } = useChatStore.getState();
          const fileUrl = await uploadFile(pendingFile.file);

          await handleSendFile({
            file_url: fileUrl,
            file_name: pendingFile.file.name,
            file_size: pendingFile.file.size,
            file_type: pendingFile.file.type,
          });
        } catch (error) {
          console.error("发送文件失败:", error);
          message.error(`发送文件 ${pendingFile.file.name} 失败`);
        }
      }
    };

    // 处理数据引用
    const handleAddReference = () => {
      setShowReferenceModal(true);
    };

    const handleReferenceSelect = (referenceData: any) => {
      setPendingReferences((prev) => [...prev, referenceData]);
      setShowReferenceModal(false);
    };

    const handleRemoveReference = (index: number) => {
      setPendingReferences((prev) => prev.filter((_, i) => i !== index));
    };

    const handleSendReferences = async () => {
      const referencesToSend = [...pendingReferences];
      setPendingReferences([]);

      for (const ref of referencesToSend) {
        try {
          await handleSendMessage(
            ref.content ||
              `引用了${ref.referenceSnapshot?.modelName}: ${ref.referenceSnapshot?.title}`,
            "reference",
            ref,
          );
        } catch (error) {
          console.error("发送引用失败:", error);
          message.error("发送引用失败");
        }
      }
    };

    const currentChatInfo = getCurrentChat();
    const chatMessages = getChatMessages();

    if (!currentChatInfo) {
      return (
        <div
          style={{
            flex: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#999",
          }}
        >
          {chatType === "group" ? "群聊不存在" : "聊天不存在"}
        </div>
      );
    }

    return (
      <div
        style={{
          height: "100%",
          display: "flex",
          flexDirection: "column",
          backgroundColor: "#f7f7f7",
        }}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
      >
        {/* 拖拽上传遮罩 */}
        {isDragOver && (
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: "rgba(24, 144, 255, 0.1)",
              border: "2px dashed #1890ff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 10,
              fontSize: 18,
              color: "#1890ff",
            }}
          >
            松开鼠标上传文件
          </div>
        )}

        {/* 聊天头部 */}
        <UnifiedChatHeader currentChat={currentChatInfo} chatType={chatType} />

        {/* 消息列表 */}
        <MessageList
          messages={chatMessages}
          currentUserAvatarUrl={currentUserAvatarUrl}
          chatType={chatType}
          userInfo={userInfo}
          isCurrentUser={(senderId) => senderId === userInfo?.id}
        />

        {/* 待发送引用预览 */}
        {pendingReferences.length > 0 && (
          <div style={{ padding: "8px 16px", backgroundColor: "#fff" }}>
            {pendingReferences.map((ref, index) => (
              <div key={index} style={{ position: "relative" }}>
                <ReferenceCard message={ref as Message} />
                <button
                  onClick={() => handleRemoveReference(index)}
                  style={{
                    position: "absolute",
                    top: 4,
                    right: 4,
                    background: "#ff4d4f",
                    color: "white",
                    border: "none",
                    borderRadius: "50%",
                    width: 20,
                    height: 20,
                    cursor: "pointer",
                    fontSize: 12,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  ×
                </button>
              </div>
            ))}
            <div style={{ marginTop: 8, textAlign: "right" }}>
              <button
                onClick={handleSendReferences}
                style={{
                  padding: "4px 12px",
                  backgroundColor: "#1890ff",
                  color: "white",
                  border: "none",
                  borderRadius: 4,
                  cursor: "pointer",
                }}
              >
                发送引用
              </button>
            </div>
          </div>
        )}

        {/* 待发送文件预览 */}
        {pendingFiles.length > 0 && (
          <div>
            <FilePreview
              pendingFiles={pendingFiles}
              removePendingFile={handleRemoveFile}
            />
            <div
              style={{
                padding: "8px 16px",
                backgroundColor: "#fff",
                textAlign: "right",
              }}
            >
              <button
                onClick={handleSendPendingFiles}
                style={{
                  padding: "4px 12px",
                  backgroundColor: "#1890ff",
                  color: "white",
                  border: "none",
                  borderRadius: 4,
                  cursor: "pointer",
                }}
              >
                发送文件
              </button>
            </div>
          </div>
        )}

        {/* 工具栏 */}
        <Toolbar
          onFileSelect={handleFileSelect}
          onAddReference={handleAddReference}
        />

        {/* 消息输入框 */}
        <MessageInput
          value={messageText}
          onChange={setMessageText}
          onSend={(content) => handleSendMessage(content, "text")}
          placeholder={chatType === "group" ? "输入群聊消息..." : "输入消息..."}
          isComposing={isComposing}
          onComposingChange={setIsComposing}
        />

        {/* 数据引用选择弹窗 */}
        <ReferenceSelectModal
          visible={showReferenceModal}
          onCancel={() => setShowReferenceModal(false)}
          onConfirm={handleReferenceSelect}
        />
      </div>
    );
  },
);
