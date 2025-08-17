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
} from "@ant-design/icons";
import { useChatStore, useAuthStore } from "../../../stores";
import { userService } from "../../../api/slice/user";
import { authApi } from "../../../api";
import { useChatSocket } from "../../../hooks/slice/useChatSocket";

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
        return (
          <div style={{ maxWidth: 200 }}>
            <Image
              src={msg.imageUrl}
              alt="图片"
              style={{ borderRadius: 8 }}
              preview={{
                mask: false,
              }}
            />
          </div>
        );
      case "file":
        return (
          <div
            style={{
              padding: "12px",
              borderRadius: 8,
              backgroundColor: "#ffffff",
              border: "1px solid #e8e8e8",
              display: "flex",
              alignItems: "center",
              maxWidth: 300,
            }}
          >
            <FileOutlined
              style={{ fontSize: 24, color: "#1890ff", marginRight: 12 }}
            />
            <div>
              <Text strong style={{ fontSize: 14, display: "block" }}>
                {msg.fileName}
              </Text>
              <Text type="secondary" style={{ fontSize: 12 }}>
                {msg.fileSize}
              </Text>
            </div>
          </div>
        );
      default:
        return null;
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
            <Button
              type="text"
              icon={<PictureOutlined />}
              style={{ color: "#999" }}
            />
            <Button
              type="text"
              icon={<FileOutlined />}
              style={{ color: "#999" }}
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
