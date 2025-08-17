import { useState, useEffect, memo } from "react";
import { message } from "antd";
import { useChatStore, useAuthStore } from "../../../stores";
import { authApi } from "../../../api";
import { useChatSocket } from "../../../hooks/slice/useChatSocket";
import {
  ChatHeader,
  MessageList,
  FilePreview,
  Toolbar,
  MessageInput,
} from "./chat-window";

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

  const { currentChat, messages, fetchMessages } = useChatStore();
  const { userInfo, isLoggedIn } = useAuthStore();

  // 初始化WebSocket连接（仅用于接收消息）
  useChatSocket();

  useEffect(() => {
    if (chatId) {
      fetchMessages(chatId, "private");
    }
  }, [chatId, fetchMessages]);

  // 组件卸载时清理资源
  useEffect(() => {
    return () => {
      clearPendingFiles();
    };
  }, []);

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
      return;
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

    setPendingFiles((prev) => [
      ...prev,
      {
        file,
        preview: previewUrl,
        type: fileType,
        id: fileId,
      },
    ]);

    console.log("📎 添加待发送文件:", file.name, fileType);
  };

  // 移除待发送文件
  const removePendingFile = (fileId: string) => {
    setPendingFiles((prev) => {
      const fileToRemove = prev.find((f) => f.id === fileId);
      if (fileToRemove && fileToRemove.preview) {
        URL.revokeObjectURL(fileToRemove.preview);
      }
      return prev.filter((f) => f.id !== fileId);
    });
  };

  // 清空所有待发送文件
  const clearPendingFiles = () => {
    pendingFiles.forEach((file) => {
      if (file.preview) {
        URL.revokeObjectURL(file.preview);
      }
    });
    setPendingFiles([]);
  };

  const handleSend = async () => {
    const hasText = messageText.trim();
    const hasFiles = pendingFiles.length > 0;

    if (!hasText && !hasFiles) return;

    try {
      const { sendMessage, sendFileMessage } = useChatStore.getState();

      // 发送文件消息
      if (hasFiles) {
        for (let i = 0; i < pendingFiles.length; i++) {
          const pendingFile = pendingFiles[i];

          const { chatApi } = await import("../../../api/slice/chat");
          const uploadResponse = await chatApi.messages.uploadFile(
            pendingFile.file,
          );

          await sendFileMessage(uploadResponse.data, chatId, "private");
        }
      }

      // 发送文字消息
      if (hasText) {
        await sendMessage(chatId, "private", {
          type: "text",
          content: messageText.trim(),
        });
      }

      setMessageText("");
      clearPendingFiles();
      console.log("✅ 消息发送成功");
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

          await addPendingFile(newFile);
          message.success("图片已添加，可以继续输入文字后发送");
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

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      console.log("📁 检测到拖拽文件:", file.name, file.type, file.size);
      await addPendingFile(file);
    }

    if (files.length === 1) {
      message.success("文件已添加，可以继续输入文字后发送");
    } else {
      message.success(`${files.length} 个文件已添加，可以继续输入文字后发送`);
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

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        await addPendingFile(file);
      }

      if (files.length === 1) {
        message.success("文件已添加到预览区域");
      } else {
        message.success(`${files.length} 个文件已添加到预览区域`);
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

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        await addPendingFile(file);
      }

      if (files.length === 1) {
        message.success("图片已添加到预览区域");
      } else {
        message.success(`${files.length} 张图片已添加到预览区域`);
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
        display: "flex",
        flexDirection: "column",
        backgroundColor: "#f7f7f7",
        position: "relative",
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

        {/* 工具栏 */}
        <Toolbar
          handleImageButtonClick={handleImageButtonClick}
          handleFileButtonClick={handleFileButtonClick}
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
        />
      </div>
    </div>
  );
});
