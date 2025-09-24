import { useState, useEffect, memo, useRef, useCallback } from "react";
import { message } from "antd";
import { useChatStore, useAuthStore } from "../../../stores";
import type { Message } from "../../../stores/slice/useChatStore";
import { authApi } from "../../../api";
import { useChatSocket } from "../../../hooks/slice/useChatSocket";
import {
  ChatHeader,
  MessageList,
  FilePreview,
  Toolbar,
  MessageInput,
} from "./chat-window";
import { ReferenceCardPreview } from "./ReferenceCard";
import { ReferenceSelectModal } from "./ReferenceSelectModal";

interface ChatWindowProps {
  chatId: string;
}

interface PendingFile {
  file: File;
  preview: string;
  type: "image" | "file" | "audio" | "video";
  id: string;
}

export const ChatWindow = memo<ChatWindowProps>(({ chatId }) => {
  const [messageText, setMessageText] = useState("");
  const [isComposing, setIsComposing] = useState(false);
  const [currentUserAvatarUrl, setCurrentUserAvatarUrl] = useState<string>("");
  const [isDragOver, setIsDragOver] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([]);
  const [pendingReferences, setPendingReferences] = useState<
    Partial<Message>[]
  >([]);
  const [showReferenceModal, setShowReferenceModal] = useState(false);
  const pendingFilesRef = useRef<PendingFile[]>([]);

  const { currentChat, messages, fetchMessages } = useChatStore();
  const { userInfo, isLoggedIn } = useAuthStore();

  // 初始化WebSocket连接（仅用于接收消息）
  useChatSocket();

  // 标记当前聊天的消息为已读的通用函数
  const markCurrentChatMessagesAsRead = useCallback(async () => {
    try {
      const { messages, markAsRead, updateUnreadCount } =
        useChatStore.getState();

      // 过滤出当前聊天的消息
      const chatMessages = messages.filter((msg) => msg.chatId === chatId);

      // 标记所有聊天消息为已读
      // - 别人发给我的：表示我看到了
      // - 我发给别人的：表示我在这个设备上确认已发送（多设备同步）
      const messagesToMarkRead = chatMessages;

      console.log(
        `🔍 标记已读 - 当前聊天ID: ${chatId}, 当前用户ID: ${userInfo?.id}`,
      );
      console.log(`📝 找到 ${chatMessages.length} 条聊天消息`);
      console.log(`📤 需要标记已读的消息: ${messagesToMarkRead.length} 条`);

      if (messagesToMarkRead.length > 0) {
        const messageIds = messagesToMarkRead.map((msg) => msg.id);
        console.log(`📤 准备标记消息为已读:`, messageIds);
        await markAsRead(messageIds);
      }
      updateUnreadCount(chatId, 0);
    } catch (error) {
      console.error("标记消息已读失败:", error);
    }
  }, [chatId, userInfo]);

  useEffect(() => {
    if (chatId) {
      fetchMessages(chatId, "private");
      markCurrentChatMessagesAsRead();
      // 进入聊天时标记所有消息为已读并清空未读消息数
      markCurrentChatMessagesAsRead();
    }
  }, [chatId, fetchMessages, markCurrentChatMessagesAsRead, messages]);

  // 监听消息变化，当收到新消息时自动标记为已读
  useEffect(() => {
    if (chatId && messages.length > 0) {
      markCurrentChatMessagesAsRead();
      // 检查是否有属于当前聊天的新消息
      const currentChatMessages = messages.filter(
        (msg) => msg.chatId === chatId,
      );

      if (currentChatMessages.length > 0) {
        // 找出别人发给我的未读消息
        const unreadMessages = currentChatMessages.filter((msg) => {
          return userInfo && msg.sender.id !== userInfo.id && !msg.isRead;
        });

        if (unreadMessages.length > 0) {
          console.log(
            `📨 检测到 ${unreadMessages.length} 条新消息，自动标记为已读`,
          );
          // 延迟标记，确保消息已经完全加载
          setTimeout(() => {
            markCurrentChatMessagesAsRead();
          }, 100);
        }
      }
    }
  }, [messages, chatId, userInfo, markCurrentChatMessagesAsRead]);

  // 获取当前用户头像
  useEffect(() => {
    const fetchCurrentUserAvatar = async () => {
      if (isLoggedIn && userInfo) {
        try {
          const url = await authApi.getAvatarApi();
          setCurrentUserAvatarUrl(url);
        } catch (error) {
          console.error("Failed to load current user avatar:", error);
        }
      }
    };

    fetchCurrentUserAvatar();
  }, [isLoggedIn, userInfo]);

  // 添加待发送文件
  const addPendingFile = async (file: File) => {
    if (file.size > 100 * 1024 * 1024) {
      message.error("文件大小不能超过 100MB");
      return false;
    }

    let fileType: "image" | "file" | "audio" | "video" = "file";
    if (file.type.startsWith("image/")) {
      fileType = "image";
    } else if (file.type.startsWith("audio/")) {
      fileType = "audio";
    } else if (file.type.startsWith("video/")) {
      fileType = "video";
    }

    let previewUrl = "";
    if (fileType === "image") {
      previewUrl = URL.createObjectURL(file);
    }

    const fileId =
      Date.now().toString() + Math.random().toString(36).substr(2, 9);

    const newPendingFile = {
      file,
      preview: previewUrl,
      type: fileType,
      id: fileId,
    };

    console.log("📎 添加待发送文件:", file.name, fileType);
    return newPendingFile;
  };

  // 批量添加文件
  const addMultiplePendingFiles = async (files: FileList | File[]) => {
    const newFiles: PendingFile[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const pendingFile = await addPendingFile(file);
      if (pendingFile) {
        newFiles.push(pendingFile);
      }
    }

    if (newFiles.length > 0) {
      const updatedPendingFiles = [...pendingFiles, ...newFiles];
      setPendingFiles(updatedPendingFiles);
      pendingFilesRef.current = updatedPendingFiles;
    }

    return newFiles.length;
  };

  // 移除待发送文件
  const removePendingFile = (fileId: string) => {
    const fileToRemove = pendingFiles.find((f) => f.id === fileId);
    if (fileToRemove && fileToRemove.preview) {
      URL.revokeObjectURL(fileToRemove.preview);
    }
    const newPendingFiles = pendingFiles.filter((f) => f.id !== fileId);
    setPendingFiles(newPendingFiles);
    pendingFilesRef.current = newPendingFiles;
  };

  // 清空所有待发送文件
  const clearPendingFiles = () => {
    pendingFiles.forEach((file) => {
      if (file.preview) {
        URL.revokeObjectURL(file.preview);
      }
    });
    setPendingFiles([]);
    pendingFilesRef.current = [];
  };

  // 添加待发送引用
  const addPendingReference = (referenceMessage: Partial<Message>) => {
    setPendingReferences((prev) => [...prev, referenceMessage]);
  };

  // 移除待发送引用
  const removePendingReference = (index: number) => {
    setPendingReferences((prev) => prev.filter((_, i) => i !== index));
  };

  // 清空所有待发送引用
  const clearPendingReferences = () => {
    setPendingReferences([]);
  };

  // 处理引用确认
  const handleReferenceConfirm = (referenceMessage: Partial<Message>) => {
    setShowReferenceModal(false);
    addPendingReference(referenceMessage);
  };

  // 组件卸载时清理资源
  useEffect(() => {
    return () => {
      // 使用ref获取最新的文件列表进行清理
      pendingFilesRef.current.forEach((file) => {
        if (file.preview) {
          URL.revokeObjectURL(file.preview);
        }
      });
    };
  }, []); // 移除依赖，只在组件卸载时执行

  const handleSend = async () => {
    const hasText = messageText.trim();
    const hasFiles = pendingFiles.length > 0;
    const hasReferences = pendingReferences.length > 0;

    if (!hasText && !hasFiles && !hasReferences) return;

    // 立即清空输入框，给用户立即反馈
    const textToSend = messageText.trim();
    const filesToSend = [...pendingFiles];
    const referencesToSend = [...pendingReferences];
    setMessageText("");
    clearPendingFiles();
    clearPendingReferences();

    try {
      const { sendMessage, addTemporaryMessage, updateMessageUploadStatus } =
        useChatStore.getState();

      // 1. 立即发送文字消息（如果有）
      if (hasText) {
        await sendMessage(chatId, "private", {
          type: "text",
          content: textToSend,
        });
      }

      // 2. 为每个文件创建临时消息并立即显示
      if (hasFiles) {
        for (let i = 0; i < filesToSend.length; i++) {
          const pendingFile = filesToSend[i];

          // 生成临时消息ID
          const tempMessageId = `temp_${Date.now()}_${i}`;

          // 确定消息类型
          let messageType: "image" | "file" | "audio" | "video" = "file";
          if (pendingFile.type === "image") messageType = "image";
          else if (pendingFile.type === "audio") messageType = "audio";
          else if (pendingFile.type === "video") messageType = "video";

          // 创建临时消息
          const tempMessage: Message = {
            id: tempMessageId,
            chatId,
            type: messageType,
            content: `发送${messageType === "image" ? "图片" : messageType === "audio" ? "音频" : messageType === "video" ? "视频" : "文件"}: ${pendingFile.file.name}`,
            fileName: pendingFile.file.name,
            fileSize: pendingFile.file.size.toString(),
            timestamp: new Date().toISOString(),
            sender: {
              id: userInfo?.id || "",
              name: "我",
              avatar: "",
            },
            isRead: true,
            uploadStatus: "uploading",
            uploadProgress: 0,
            localFile: pendingFile.file,
          };

          // 立即添加到消息列表
          addTemporaryMessage(tempMessage);

          // 异步上传文件
          (async () => {
            try {
              // 模拟上传进度
              const updateProgress = (progress: number) => {
                updateMessageUploadStatus(tempMessageId, "uploading", progress);
              };

              // 模拟进度更新
              updateProgress(10);
              await new Promise((resolve) => setTimeout(resolve, 200));
              updateProgress(30);

              // 实际上传文件
              const { chatApi } = await import("../../../api/slice/chat");
              const uploadResponse = await chatApi.messages.uploadFile(
                pendingFile.file,
              );

              updateProgress(80);
              await new Promise((resolve) => setTimeout(resolve, 100));

              // 创建实际的消息到数据库，但不添加到本地列表（因为临时消息已经在显示）
              const messageData = {
                receiver_id: chatId,
                content: `发送了${messageType === "image" ? "图片" : messageType === "audio" ? "音频" : messageType === "video" ? "视频" : "文件"}: ${pendingFile.file.name}`,
                message_type: messageType,
                file_url: uploadResponse.data.file_url,
                file_name: uploadResponse.data.file_name,
                file_size: uploadResponse.data.file_size,
                file_type: uploadResponse.data.file_type,
              };

              const response = await chatApi.messages.create(messageData);

              // 更新临时消息为成功状态，使用服务器返回的URL和真实ID
              updateProgress(100);
              updateMessageUploadStatus(
                tempMessageId,
                "success",
                100,
                response.data.file_url,
                response.data.id,
              );

              console.log("✅ 文件上传成功:", pendingFile.file.name);
            } catch (error) {
              console.error("❌ 文件上传失败:", error);
              updateMessageUploadStatus(tempMessageId, "failed");
              message.error(`文件 ${pendingFile.file.name} 上传失败`);
            }
          })();
        }
      }

      // 3. 发送引用消息
      if (hasReferences) {
        for (const referenceToSend of referencesToSend) {
          await sendMessage(chatId, "private", {
            type: "reference",
            content: referenceToSend.content || "",
            referenceType: referenceToSend.referenceType,
            referenceId: referenceToSend.referenceId,
            referenceSnapshot: referenceToSend.referenceSnapshot,
          });
        }
      }

      console.log("✅ 消息发送启动成功");

      // 发送消息后，等待一下然后标记当前聊天的所有消息为已读
      // 这样可以确保新发送的消息和收到的消息都被标记为已读
      setTimeout(() => {
        markCurrentChatMessagesAsRead();
      }, 500); // 等待500ms确保消息已经添加到消息列表
    } catch (error) {
      console.error("发送失败:", error);
      message.error("发送失败");
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey && !isComposing) {
      e.preventDefault();
      handleSend();
    }
  };

  // 处理粘贴事件
  const handlePaste = async (e: React.ClipboardEvent) => {
    const clipboardData = e.clipboardData;
    const items = clipboardData.items;

    for (let i = 0; i < items.length; i++) {
      const item = items[i];

      if (item.type.indexOf("image") !== -1) {
        e.preventDefault();

        const file = item.getAsFile();
        if (file) {
          console.log("🖼️ 检测到粘贴图片:", file.name, file.type, file.size);

          const timestamp = Date.now();
          const fileName = file.name || `pasted-image-${timestamp}.png`;
          const newFile = new File([file], fileName, { type: file.type });

          const addedCount = await addMultiplePendingFiles([newFile]);
          if (addedCount > 0) {
            message.success("图片已添加，可以继续输入文字后发送");
          }
        }
        return;
      }
    }
  };

  // 处理拖拽文件
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    const files = e.dataTransfer.files;
    if (files.length === 0) return;

    console.log("📁 检测到拖拽文件:", files.length, "个文件");
    const addedCount = await addMultiplePendingFiles(files);

    if (addedCount === 1) {
      message.success("文件已添加，可以继续输入文字后发送");
    } else if (addedCount > 1) {
      message.success(`${addedCount} 个文件已添加，可以继续输入文字后发送`);
    }
  };

  // 处理文件选择按钮点击
  const handleFileButtonClick = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*,video/*,audio/*,application/*";
    input.multiple = true;

    input.onchange = async (event) => {
      const files = (event.target as HTMLInputElement).files;
      if (!files) return;

      const addedCount = await addMultiplePendingFiles(files);

      if (addedCount === 1) {
        message.success("文件已添加到预览区域");
      } else if (addedCount > 1) {
        message.success(`${addedCount} 个文件已添加到预览区域`);
      }
    };

    input.click();
  };

  // 处理图片选择按钮点击
  const handleImageButtonClick = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.multiple = true;

    input.onchange = async (event) => {
      const files = (event.target as HTMLInputElement).files;
      if (!files) return;

      const addedCount = await addMultiplePendingFiles(files);

      if (addedCount === 1) {
        message.success("图片已添加到预览区域");
      } else if (addedCount > 1) {
        message.success(`${addedCount} 张图片已添加到预览区域`);
      }
    };

    input.click();
  };

  // 检查是否为当前用户
  const isCurrentUser = (senderId: string): boolean => {
    return Boolean(userInfo && senderId === userInfo.id);
  };

  if (!currentChat) {
    return (
      <div
        style={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#999",
          fontSize: 16,
        }}
      >
        请选择一个聊天
      </div>
    );
  }

  return (
    <div
      style={{
        height: "100%",
        maxHeight: "100%",
        display: "flex",
        flexDirection: "column",
        backgroundColor: "#f7f7f7",
        position: "relative",
        overflow: "hidden",
      }}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* 拖拽遮罩层 */}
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
            zIndex: 1000,
            fontSize: 18,
            color: "#1890ff",
            fontWeight: "bold",
          }}
        >
          📸 拖拽图片到此处发送
        </div>
      )}

      {/* 顶部信息栏 */}
      <ChatHeader currentChat={currentChat} />

      {/* 消息区域 */}
      <MessageList
        messages={messages}
        currentUserAvatarUrl={currentUserAvatarUrl}
        userInfo={userInfo}
        isCurrentUser={isCurrentUser}
      />

      {/* 输入区域 */}
      <div
        style={{
          backgroundColor: "#ffffff",
          borderTop: "1px solid #e8e8e8",
        }}
      >
        {/* 文件预览区域 */}
        <FilePreview
          pendingFiles={pendingFiles}
          removePendingFile={removePendingFile}
        />

        {/* 引用预览区域 */}
        {pendingReferences.length > 0 && (
          <div
            style={{ padding: "12px 20px", borderBottom: "1px solid #f0f0f0" }}
          >
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {pendingReferences.map((reference, index) => (
                <div key={index} style={{ position: "relative" }}>
                  <ReferenceCardPreview
                    referenceType={reference.referenceType!}
                    referenceSnapshot={reference.referenceSnapshot!}
                    onRemove={() => removePendingReference(index)}
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 工具栏 */}
        <Toolbar
          handleImageButtonClick={handleImageButtonClick}
          handleFileButtonClick={handleFileButtonClick}
          handleReferenceButtonClick={() => setShowReferenceModal(true)}
        />

        {/* 输入框 */}
        <MessageInput
          messageText={messageText}
          setMessageText={setMessageText}
          handleKeyPress={handleKeyPress}
          handlePaste={handlePaste}
          setIsComposing={setIsComposing}
          handleSend={handleSend}
          pendingFilesLength={pendingFiles.length}
          pendingReferencesLength={pendingReferences.length}
        />
      </div>

      {/* 引用选择模态框 */}
      <ReferenceSelectModal
        visible={showReferenceModal}
        onCancel={() => setShowReferenceModal(false)}
        onConfirm={handleReferenceConfirm}
      />
    </div>
  );
});
