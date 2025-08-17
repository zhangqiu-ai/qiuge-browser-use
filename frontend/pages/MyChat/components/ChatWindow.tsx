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
import { QuickFileUpload } from "../../../components/FileUpload";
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

  const handleSend = async () => {
    if (!messageText.trim()) return;

    try {
      // 直接使用store的sendMessage方法（HTTP API）
      const { sendMessage } = useChatStore.getState();
      await sendMessage(chatId, "private", {
        type: "text",
        content: messageText.trim(),
      });
      setMessageText("");
      console.log("✅ 消息通过HTTP API发送成功");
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

  // 处理文件上传成功
  const handleFileUploadSuccess = async (fileInfo: {
    file_url: string;
    file_name: string;
    file_size: number;
    file_type: string;
  }) => {
    try {
      // 直接发送文件消息
      const { sendFileMessage } = useChatStore.getState();
      await sendFileMessage(fileInfo, chatId, "private");
      console.log("✅ 文件消息发送成功");
    } catch (error) {
      console.error("发送文件消息失败:", error);
      message.error("发送文件消息失败");
    }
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
      }}
    >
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
            <QuickFileUpload
              onUploadSuccess={handleFileUploadSuccess}
              accept="image/*"
              icon={<PictureOutlined />}
            />
            <QuickFileUpload
              onUploadSuccess={handleFileUploadSuccess}
              accept="*"
              icon={<FileOutlined />}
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
              onCompositionStart={() => setIsComposing(true)}
              onCompositionEnd={() => setIsComposing(false)}
              placeholder="按 Enter 发送消息，Shift + Enter 换行"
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
              disabled={!messageText.trim()}
              style={{
                marginLeft: 12,
                marginBottom: 4,
                backgroundColor: messageText.trim() ? "#07c160" : undefined,
                borderColor: messageText.trim() ? "#07c160" : undefined,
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
