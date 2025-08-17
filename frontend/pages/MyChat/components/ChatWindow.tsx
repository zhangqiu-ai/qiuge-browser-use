import { useState, useRef, useEffect, memo } from "react";
import {
  Input,
  Button,
  Avatar,
  Typography,
  Space,
  Dropdown,
  Image,
  message,
} from "antd";
import {
  SendOutlined,
  SmileOutlined,
  PictureOutlined,
  FileOutlined,
  AudioOutlined,
  VideoCameraOutlined,
  PhoneOutlined,
  MoreOutlined,
  StarOutlined,
  UserOutlined,
  EyeOutlined,
  DownloadOutlined,
} from "@ant-design/icons";
import { useChatStore, useAuthStore } from "../../../stores";
import { userService } from "../../../api/slice/user";
import { authApi } from "../../../api";
import { useChatSocket } from "../../../hooks/slice/useChatSocket";
import {
  downloadFile,
  previewFile,
  isPreviewableFile,
} from "../../../common/utils/slice/fileDownload";

const { Text } = Typography;
const { TextArea } = Input;

interface ChatWindowProps {
  chatId: string;
}

export const ChatWindow = memo<ChatWindowProps>(({ chatId }) => {
  const [messageText, setMessageText] = useState("");
  const [isComposing, setIsComposing] = useState(false);
  const [currentUserAvatarUrl, setCurrentUserAvatarUrl] = useState<string>("");
  const [isDragOver, setIsDragOver] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<
    Array<{
      file: File;
      preview: string;
      type: "image" | "file" | "audio" | "video";
      id: string;
    }>
  >([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { currentChat, messages, fetchMessages } = useChatStore();
  const { userInfo, isLoggedIn } = useAuthStore();
  // 初始化WebSocket连接（仅用于接收消息）
  useChatSocket();

  useEffect(() => {
    if (chatId) {
      fetchMessages(chatId, "private");
    }
  }, [chatId, fetchMessages]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // 组件卸载时清理资源
  useEffect(() => {
    return () => {
      clearPendingFiles();
    };
  }, []);

  // 获取当前用户头像 - 复制自MainLayout的逻辑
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

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  // 添加待发送文件
  const addPendingFile = async (file: File) => {
    // 检查文件大小
    if (file.size > 100 * 1024 * 1024) {
      message.error("文件大小不能超过 100MB");
      return;
    }

    // 确定文件类型
    let fileType: "image" | "file" | "audio" | "video" = "file";
    if (file.type.startsWith("image/")) {
      fileType = "image";
    } else if (file.type.startsWith("audio/")) {
      fileType = "audio";
    } else if (file.type.startsWith("video/")) {
      fileType = "video";
    }

    // 生成预览URL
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

          // 上传文件
          const { chatApi } = await import("../../../api/slice/chat");
          const uploadResponse = await chatApi.messages.uploadFile(
            pendingFile.file,
          );

          // 发送文件消息
          await sendFileMessage(uploadResponse.data, chatId, "private");
        }
      }

      // 发送文字消息
      if (hasText) {
        // 如果有文字，无论是否有文件都发送文字消息
        await sendMessage(chatId, "private", {
          type: "text",
          content: messageText.trim(),
        });
      }

      // 清空输入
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

    // 检查是否有图片文件
    for (let i = 0; i < items.length; i++) {
      const item = items[i];

      // 如果是图片类型
      if (item.type.indexOf("image") !== -1) {
        e.preventDefault(); // 阻止默认粘贴行为

        const file = item.getAsFile();
        if (file) {
          console.log("🖼️ 检测到粘贴图片:", file.name, file.type, file.size);

          // 创建一个新的File对象，确保有文件名
          const timestamp = Date.now();
          const fileName = file.name || `pasted-image-${timestamp}.png`;
          const newFile = new File([file], fileName, { type: file.type });

          // 添加到待发送文件列表
          await addPendingFile(newFile);
          message.success("图片已添加，可以继续输入文字后发送");
        }
        return; // 处理完图片就返回，不继续处理文本
      }
    }

    // 如果没有图片，让文本正常粘贴（不阻止默认行为）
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

    // 处理所有拖拽的文件
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      console.log("📁 检测到拖拽文件:", file.name, file.type, file.size);

      // 添加到待发送文件列表
      await addPendingFile(file);
    }

    if (files.length === 1) {
      message.success("文件已添加，可以继续输入文字后发送");
    } else {
      message.success(`${files.length} 个文件已添加，可以继续输入文字后发送`);
    }
  };

  const formatMessageTime = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString("zh-CN", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatMessageDate = (timestamp: string) => {
    const date = new Date(timestamp);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) {
      return "";
    } else if (date.toDateString() === yesterday.toDateString()) {
      return "昨天";
    } else {
      return date.toLocaleDateString("zh-CN", {
        month: "numeric",
        day: "numeric",
      });
    }
  };

  // 工具栏菜单
  const toolbarMenu = {
    items: [
      {
        key: "clear",
        label: "清空聊天记录",
      },
      {
        key: "export",
        label: "导出聊天记录",
      },
      {
        key: "mute",
        label: "消息免打扰",
      },
    ],
  };

  // 消息右键菜单
  const getMessageMenu = (messageId: string) => ({
    items: [
      {
        key: "copy",
        label: "复制",
      },
      {
        key: "favorite",
        label: "收藏",
        icon: <StarOutlined />,
      },
      {
        key: "forward",
        label: "转发",
      },
      {
        key: "delete",
        label: "删除",
        danger: true,
      },
    ],
    onClick: (e: any) => {
      console.log("Message menu clicked:", e.key, messageId);
    },
  });

  // 检查是否为当前用户
  const isCurrentUser = (senderId: string): boolean => {
    return Boolean(userInfo && senderId === userInfo.id);
  };

  // 处理文件选择按钮点击
  const handleFileButtonClick = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*,video/*,audio/*,application/*";
    input.multiple = true; // 支持多选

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
    input.multiple = true; // 支持多选图片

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

  // 渲染消息内容
  const renderMessageContent = (msg: any, isMyMessage: boolean) => {
    switch (msg.type) {
      case "text":
        return (
          <div
            style={{
              padding: "8px 12px",
              borderRadius: 8,
              backgroundColor: isMyMessage ? "#95ec69" : "#ffffff",
              border: isMyMessage ? "none" : "1px solid #e8e8e8",
              maxWidth: 400,
              wordBreak: "break-word",
              lineHeight: "20px",
            }}
          >
            <Text style={{ fontSize: 14 }}>{msg.content}</Text>
          </div>
        );
      case "image":
        // 添加调试日志
        console.log("🖼️ 渲染图片消息:");
        console.log("  - imageUrl:", msg.imageUrl);
        console.log("  - fileName:", msg.fileName);
        console.log("  - fileSize:", msg.fileSize);

        return (
          <div style={{ maxWidth: 200 }}>
            <Image
              src={msg.imageUrl} // 使用imageUrl字段（实际存储file_url）
              alt="图片"
              style={{ borderRadius: 8, maxWidth: 200, maxHeight: 200 }}
              preview={{
                mask: false,
              }}
              fallback="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAMIAAADDCAYAAADQvc6UAAABRWlDQ1BJQ0MgUHJvZmlsZQAAKJFjYGASSSwoyGFhYGDIzSspCnJ3UoiIjFJgf8LAwSDCIMogwMCcmFxc4BgQ4ANUwgCjUcG3awyMIPqyLsis7PPOq3QdDFcvjV3jOD1boQVTPQrgSkktTgbSf4A4LbmgqISBgTEFyFYuLykAsTuAbJEioKOA7DkgdjqEvQHEToKwj4DVhAQ5A9k3gGyB5IxEoBmML4BsnSQk8XQkNtReEOBxcfXxUQg1Mjc0dyHgXNJBSWpFCYh2zi+oLMpMzyhRcASGUqqCZ16yno6CkYGRAQMDKMwhqj/fAIcloxgHQqxAjIHBEugw5sUIsSQpBobtQPdLciLEVJYzMPBHMDBsayhILEqEO4DxG0txmrERhM29nYGBddr//5/DGRjYNRkY/l7////39v///y4Dmn+LgeHANwDrkl1AuO+pmgAAADhlWElmTU0AKgAAAAgAAYdpAAQAAAABAAAAGgAAAAAAAqACAAQAAAABAAAAwqADAAQAAAABAAAAwwAAAAD9b/HnAAAHlklEQVR4Ae3dP3Ik1xkE8A9ZLohCBhKF..."
              onError={() => {
                console.error("❌ 图片加载失败:", msg.imageUrl);
              }}
              onLoad={() => {
                console.log("✅ 图片加载成功:", msg.imageUrl);
              }}
            />
            {/* 显示图片文件名 */}
            {msg.fileName && (
              <Text
                type="secondary"
                style={{ fontSize: 12, display: "block", marginTop: 4 }}
              >
                {msg.fileName}
              </Text>
            )}
          </div>
        );
      case "file": {
        const canPreview = isPreviewableFile(undefined, msg.fileName);

        return (
          <div
            style={{
              padding: "12px",
              borderRadius: 8,
              backgroundColor: isMyMessage ? "#95ec69" : "#ffffff",
              border: isMyMessage ? "none" : "1px solid #e8e8e8",
              maxWidth: 320,
            }}
          >
            <div
              style={{ display: "flex", alignItems: "center", marginBottom: 8 }}
            >
              <FileOutlined
                style={{ fontSize: 24, color: "#1890ff", marginRight: 12 }}
              />
              <div style={{ flex: 1 }}>
                <Text strong style={{ fontSize: 14, display: "block" }}>
                  {msg.fileName || "未知文件"}
                </Text>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {msg.fileSize
                    ? `${(parseInt(msg.fileSize) / 1024 / 1024).toFixed(2)} MB`
                    : ""}
                </Text>
              </div>
            </div>

            {/* 文件操作按钮 */}
            <div style={{ display: "flex", gap: 8 }}>
              {canPreview && (
                <Button
                  size="small"
                  icon={<EyeOutlined />}
                  onClick={async () => {
                    if (msg.imageUrl) {
                      try {
                        await previewFile(msg.imageUrl, msg.fileName);
                      } catch (error) {
                        message.error("文件预览失败");
                      }
                    }
                  }}
                >
                  预览
                </Button>
              )}
              <Button
                size="small"
                icon={<DownloadOutlined />}
                onClick={async () => {
                  if (msg.imageUrl) {
                    try {
                      await downloadFile(msg.imageUrl, {
                        filename: msg.fileName || "文件",
                      });
                    } catch (error) {
                      message.error("文件下载失败");
                    }
                  }
                }}
              >
                下载
              </Button>
            </div>
          </div>
        );
      }
      case "audio":
        return (
          <div
            style={{
              padding: "12px",
              borderRadius: 8,
              backgroundColor: isMyMessage ? "#95ec69" : "#ffffff",
              border: isMyMessage ? "none" : "1px solid #e8e8e8",
              maxWidth: 320,
            }}
          >
            <div
              style={{ display: "flex", alignItems: "center", marginBottom: 8 }}
            >
              <AudioOutlined
                style={{ fontSize: 24, color: "#52c41a", marginRight: 12 }}
              />
              <div style={{ flex: 1 }}>
                <Text strong style={{ fontSize: 14, display: "block" }}>
                  {msg.fileName || "音频文件"}
                </Text>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {msg.fileSize
                    ? `${(parseInt(msg.fileSize) / 1024 / 1024).toFixed(2)} MB`
                    : ""}
                </Text>
              </div>
            </div>

            {/* 音频控件 */}
            {msg.imageUrl && (
              <audio
                controls
                style={{ width: "100%", marginBottom: 8 }}
                preload="metadata"
              >
                <source src={msg.imageUrl} />
                您的浏览器不支持音频播放
              </audio>
            )}

            {/* 下载按钮 */}
            <div style={{ display: "flex", gap: 8 }}>
              <Button
                size="small"
                icon={<DownloadOutlined />}
                onClick={async () => {
                  if (msg.imageUrl) {
                    try {
                      await downloadFile(msg.imageUrl, {
                        filename: msg.fileName || "音频文件",
                      });
                    } catch (error) {
                      message.error("文件下载失败");
                    }
                  }
                }}
              >
                下载
              </Button>
            </div>
          </div>
        );
      case "video":
        return (
          <div
            style={{
              padding: "12px",
              borderRadius: 8,
              backgroundColor: isMyMessage ? "#95ec69" : "#ffffff",
              border: isMyMessage ? "none" : "1px solid #e8e8e8",
              maxWidth: 360,
            }}
          >
            <div
              style={{ display: "flex", alignItems: "center", marginBottom: 8 }}
            >
              <VideoCameraOutlined
                style={{ fontSize: 24, color: "#fa8c16", marginRight: 12 }}
              />
              <div style={{ flex: 1 }}>
                <Text strong style={{ fontSize: 14, display: "block" }}>
                  {msg.fileName || "视频文件"}
                </Text>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {msg.fileSize
                    ? `${(parseInt(msg.fileSize) / 1024 / 1024).toFixed(2)} MB`
                    : ""}
                </Text>
              </div>
            </div>

            {/* 视频控件 */}
            {msg.imageUrl && (
              <video
                controls
                style={{ width: "100%", maxHeight: 200, marginBottom: 8 }}
                preload="metadata"
              >
                <source src={msg.imageUrl} />
                您的浏览器不支持视频播放
              </video>
            )}

            {/* 操作按钮 */}
            <div style={{ display: "flex", gap: 8 }}>
              <Button
                size="small"
                icon={<EyeOutlined />}
                onClick={async () => {
                  if (msg.imageUrl) {
                    try {
                      await previewFile(msg.imageUrl, msg.fileName);
                    } catch (error) {
                      message.error("视频预览失败");
                    }
                  }
                }}
              >
                全屏
              </Button>
              <Button
                size="small"
                icon={<DownloadOutlined />}
                onClick={async () => {
                  if (msg.imageUrl) {
                    try {
                      await downloadFile(msg.imageUrl, {
                        filename: msg.fileName || "视频文件",
                      });
                    } catch (error) {
                      message.error("文件下载失败");
                    }
                  }
                }}
              >
                下载
              </Button>
            </div>
          </div>
        );
      default:
        return (
          <div
            style={{
              padding: "8px 12px",
              borderRadius: 8,
              backgroundColor: isMyMessage ? "#95ec69" : "#ffffff",
              border: isMyMessage ? "none" : "1px solid #e8e8e8",
              maxWidth: 400,
              wordBreak: "break-word",
              lineHeight: "20px",
            }}
          >
            <Text style={{ fontSize: 14 }}>
              {msg.content || "未知消息类型"}
            </Text>
          </div>
        );
    }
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
      <div
        style={{
          padding: "12px 20px",
          backgroundColor: "#ffffff",
          borderBottom: "1px solid #e8e8e8",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", alignItems: "center" }}>
          <Avatar
            size={36}
            src={currentChat.avatar}
            style={{
              marginRight: 12,
              backgroundColor: currentChat.avatar ? "transparent" : "#1890ff",
              color: "#ffffff",
            }}
          >
            {!currentChat.avatar && currentChat.name.charAt(0)}
          </Avatar>
          <div>
            <Text strong style={{ fontSize: 16, display: "block" }}>
              {currentChat.name}
            </Text>
            <Text type="secondary" style={{ fontSize: 12 }}>
              在线
            </Text>
          </div>
        </div>

        <Space size={16}>
          <Button
            type="text"
            icon={<PhoneOutlined />}
            size="large"
            style={{ color: "#999" }}
          />
          <Button
            type="text"
            icon={<VideoCameraOutlined />}
            size="large"
            style={{ color: "#999" }}
          />
          <Button
            type="text"
            icon={<UserOutlined />}
            size="large"
            style={{ color: "#999" }}
          />
          <Dropdown menu={toolbarMenu} trigger={["click"]}>
            <Button
              type="text"
              icon={<MoreOutlined />}
              size="large"
              style={{ color: "#999" }}
            />
          </Dropdown>
        </Space>
      </div>

      {/* 消息区域 */}
      <div
        style={{
          flex: 1,
          overflow: "auto",
          padding: "16px 20px",
        }}
      >
        {messages.map((msg, index) => {
          const showDate =
            index === 0 ||
            formatMessageDate(msg.timestamp) !==
              formatMessageDate(messages[index - 1]?.timestamp);
          const isMyMessage = isCurrentUser(msg.sender.id);

          return (
            <div key={msg.id}>
              {/* 日期分隔符 */}
              {showDate && formatMessageDate(msg.timestamp) && (
                <div
                  style={{
                    textAlign: "center",
                    margin: "16px 0",
                  }}
                >
                  <Text
                    type="secondary"
                    style={{
                      fontSize: 12,
                      backgroundColor: "#ffffff",
                      padding: "4px 12px",
                      borderRadius: 12,
                      border: "1px solid #e8e8e8",
                    }}
                  >
                    {formatMessageDate(msg.timestamp)}
                  </Text>
                </div>
              )}

              {/* 消息 */}
              <Dropdown trigger={["contextMenu"]} menu={getMessageMenu(msg.id)}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: isMyMessage ? "flex-end" : "flex-start",
                    alignItems: "flex-start",
                    marginBottom: 16,
                  }}
                >
                  {!isMyMessage && (
                    <Avatar
                      size={32}
                      src={
                        msg.sender.avatar ||
                        (msg.sender.id
                          ? userService.getUserAvatarUrl(msg.sender.id)
                          : undefined)
                      }
                      style={{
                        marginRight: 8,
                        backgroundColor: msg.sender.avatar
                          ? "transparent"
                          : "#52c41a",
                        color: "#ffffff",
                      }}
                    >
                      {!msg.sender.avatar && msg.sender.name.charAt(0)}
                    </Avatar>
                  )}

                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: isMyMessage ? "flex-end" : "flex-start",
                    }}
                  >
                    {/* 发送者信息 */}
                    {!isMyMessage && (
                      <Text
                        type="secondary"
                        style={{ fontSize: 12, marginBottom: 4 }}
                      >
                        {msg.sender.name} {formatMessageTime(msg.timestamp)}
                      </Text>
                    )}

                    {/* 消息内容 */}
                    <div
                      style={{
                        position: "relative",
                      }}
                    >
                      {renderMessageContent(msg, isMyMessage)}

                      {/* 时间 (当前用户) */}
                      {isMyMessage && (
                        <Text
                          type="secondary"
                          style={{
                            fontSize: 11,
                            marginTop: 4,
                            display: "block",
                            textAlign: "right",
                          }}
                        >
                          {formatMessageTime(msg.timestamp)}
                        </Text>
                      )}
                    </div>
                  </div>

                  {isMyMessage && (
                    <Avatar
                      size={32}
                      src={currentUserAvatarUrl}
                      style={{
                        marginLeft: 8,
                        backgroundColor: currentUserAvatarUrl
                          ? "transparent"
                          : "#1890ff",
                        color: "#ffffff",
                      }}
                    >
                      {!currentUserAvatarUrl &&
                        (
                          userInfo?.nickname ||
                          userInfo?.username ||
                          "我"
                        ).charAt(0)}
                    </Avatar>
                  )}
                </div>
              </Dropdown>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* 输入区域 */}
      <div
        style={{
          backgroundColor: "#ffffff",
          borderTop: "1px solid #e8e8e8",
        }}
      >
        {/* 文件预览区域 */}
        {pendingFiles.length > 0 && (
          <div
            style={{
              padding: "12px 20px",
              borderBottom: "1px solid #f0f0f0",
              backgroundColor: "#fafafa",
            }}
          >
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {pendingFiles.map((file) => (
                <div
                  key={file.id}
                  style={{
                    position: "relative",
                    border: "1px solid #d9d9d9",
                    borderRadius: 6,
                    padding: 8,
                    backgroundColor: "#ffffff",
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    maxWidth: 200,
                  }}
                >
                  {file.type === "image" && file.preview ? (
                    <div
                      style={{
                        width: 40,
                        height: 40,
                        cursor: "pointer",
                        borderRadius: 4,
                        overflow: "hidden",
                      }}
                    >
                      <Image
                        src={file.preview}
                        alt={file.file.name}
                        width={40}
                        height={40}
                        style={{
                          objectFit: "cover",
                        }}
                        preview={{
                          mask: (
                            <div
                              style={{
                                fontSize: 12,
                                color: "white",
                                textAlign: "center",
                                background: "rgba(0,0,0,0.5)",
                                padding: "2px",
                                borderRadius: 2,
                              }}
                            >
                              预览
                            </div>
                          ),
                        }}
                      />
                    </div>
                  ) : (
                    <div
                      style={{
                        width: 40,
                        height: 40,
                        backgroundColor: "#f0f0f0",
                        borderRadius: 4,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 20,
                      }}
                    >
                      {file.type === "audio"
                        ? "🎵"
                        : file.type === "video"
                          ? "🎬"
                          : "📄"}
                    </div>
                  )}

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: "500",
                        color: "#262626",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {file.file.name}
                    </div>
                    <div
                      style={{
                        fontSize: 11,
                        color: "#8c8c8c",
                      }}
                    >
                      {(file.file.size / 1024 / 1024).toFixed(2)} MB
                    </div>
                  </div>

                  <Button
                    type="text"
                    size="small"
                    style={{ padding: 2, minWidth: "auto" }}
                    onClick={() => removePendingFile(file.id)}
                  >
                    ✕
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}
        {/* 工具栏 */}
        <div
          style={{
            padding: "8px 20px",
            borderBottom: "1px solid #f0f0f0",
            display: "flex",
            alignItems: "center",
          }}
        >
          <Space size={16}>
            <Button
              type="text"
              icon={<SmileOutlined />}
              style={{ color: "#999" }}
            />
            <Button
              type="text"
              icon={<PictureOutlined />}
              onClick={handleImageButtonClick}
              style={{ color: "#999" }}
              title="选择图片（支持多选）"
            />
            <Button
              type="text"
              icon={<FileOutlined />}
              onClick={handleFileButtonClick}
              style={{ color: "#999" }}
              title="选择文件（支持多选）"
            />
            <Button
              type="text"
              icon={<AudioOutlined />}
              style={{ color: "#999" }}
            />
          </Space>
        </div>

        {/* 输入框 */}
        <div style={{ padding: "12px 20px" }}>
          <div style={{ display: "flex", alignItems: "flex-end" }}>
            <TextArea
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              onKeyPress={handleKeyPress}
              onPaste={handlePaste}
              onCompositionStart={() => setIsComposing(true)}
              onCompositionEnd={() => setIsComposing(false)}
              placeholder="按 Enter 发送消息，Shift + Enter 换行，Ctrl + V 粘贴图片"
              autoSize={{ minRows: 3, maxRows: 6 }}
              style={{
                flex: 1,
                resize: "none",
                border: "none",
                boxShadow: "none",
                fontSize: 14,
              }}
            />
            <Button
              type="primary"
              icon={<SendOutlined />}
              onClick={handleSend}
              disabled={!messageText.trim() && pendingFiles.length === 0}
              style={{
                marginLeft: 12,
                marginBottom: 4,
                backgroundColor:
                  messageText.trim() || pendingFiles.length > 0
                    ? "#07c160"
                    : undefined,
                borderColor:
                  messageText.trim() || pendingFiles.length > 0
                    ? "#07c160"
                    : undefined,
              }}
            >
              发送
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
});
