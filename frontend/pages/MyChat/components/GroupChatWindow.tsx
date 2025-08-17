import { useState, memo, useEffect, useRef } from "react";
import {
  Input,
  Button,
  Avatar,
  Typography,
  Space,
  Dropdown,
  message,
  Tooltip,
} from "antd";
import {
  SendOutlined,
  SmileOutlined,
  PaperClipOutlined,
  MoreOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { useChatStore } from "../../../stores";
import type { Message } from "../../../stores/slice/useChatStore";

const { Text } = Typography;
const { TextArea } = Input;

interface GroupChatWindowProps {
  chatId: string;
}

export const GroupChatWindow = memo<GroupChatWindowProps>(({ chatId }) => {
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { chats, messages, fetchMessages } = useChatStore();

  const currentChat = chats.find((chat) => chat.id === chatId);
  const chatMessages = messages.filter((msg) => msg.chatId === chatId);

  // 自动滚动到底部
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [chatMessages]);

  useEffect(() => {
    if (chatId) {
      fetchMessages(chatId, "group");
    }
  }, [chatId, fetchMessages]);

  // 发送消息
  const handleSendMessage = async () => {
    if (!inputValue.trim()) return;

    try {
      setIsLoading(true);
      // 直接使用store的sendMessage方法（HTTP API）
      const { sendMessage } = useChatStore.getState();
      await sendMessage(chatId, "group", {
        type: "text",
        content: inputValue.trim(),
      });
      setInputValue("");
      console.log("✅ 群聊消息通过HTTP API发送成功");
    } catch (error) {
      console.error("发送消息失败:", error);
      message.error("发送失败");
    } finally {
      setIsLoading(false);
    }
  };

  // 处理回车发送
  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  // 渲染消息内容
  const renderMessageContent = (msg: Message) => {
    switch (msg.type) {
      case "text":
        return (
          <Text style={{ fontSize: 14, lineHeight: 1.5 }}>{msg.content}</Text>
        );
      case "image":
        return (
          <img
            src={msg.imageUrl}
            alt="图片"
            style={{
              maxWidth: 200,
              maxHeight: 200,
              borderRadius: 8,
              cursor: "pointer",
            }}
          />
        );
      case "file":
        return (
          <div
            style={{
              padding: 12,
              backgroundColor: "#f5f5f5",
              borderRadius: 8,
              border: "1px solid #e8e8e8",
            }}
          >
            <Text strong style={{ display: "block", marginBottom: 4 }}>
              📎 {msg.fileName}
            </Text>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {msg.fileSize}
            </Text>
          </div>
        );
      default:
        return <Text>{msg.content}</Text>;
    }
  };

  // 格式化时间
  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffInHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60);

    if (diffInHours < 24) {
      return date.toLocaleTimeString("zh-CN", {
        hour: "2-digit",
        minute: "2-digit",
      });
    } else {
      return date.toLocaleDateString("zh-CN", {
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      });
    }
  };

  // 群聊操作菜单
  const groupMenu = {
    items: [
      {
        key: "group-info",
        label: "群聊信息",
        icon: <UserOutlined />,
      },
      {
        key: "group-settings",
        label: "群聊设置",
        icon: <MoreOutlined />,
      },
    ],
    onClick: (e: any) => {
      console.log("Group menu clicked:", e.key);
    },
  };

  if (!currentChat) {
    return (
      <div
        style={{
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#999",
        }}
      >
        请选择一个群聊
      </div>
    );
  }

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column" }}>
      {/* 群聊头部 */}
      <div
        style={{
          padding: "12px 16px",
          borderBottom: "1px solid #f0f0f0",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          backgroundColor: "#fff",
        }}
      >
        <div style={{ display: "flex", alignItems: "center" }}>
          <Avatar
            size={40}
            src={currentChat.avatar}
            style={{
              backgroundColor: currentChat.avatar ? "transparent" : "#87d068",
              fontSize: 16,
              marginRight: 12,
            }}
          >
            {!currentChat.avatar && currentChat.name.charAt(0)}
          </Avatar>
          <div>
            <Text strong style={{ fontSize: 16, display: "block" }}>
              {currentChat.name}
            </Text>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {currentChat.members?.length || 0}人
            </Text>
          </div>
        </div>

        <Dropdown menu={groupMenu} trigger={["click"]} placement="bottomRight">
          <Button
            type="text"
            icon={<MoreOutlined />}
            style={{ width: 32, height: 32 }}
          />
        </Dropdown>
      </div>

      {/* 消息列表 */}
      <div
        style={{
          flex: 1,
          overflow: "auto",
          padding: "16px",
          backgroundColor: "#f7f7f7",
        }}
      >
        {chatMessages.length === 0 ? (
          <div
            style={{
              textAlign: "center",
              color: "#999",
              marginTop: 100,
            }}
          >
            <Text>暂无消息，开始聊天吧</Text>
          </div>
        ) : (
          <Space direction="vertical" size={16} style={{ width: "100%" }}>
            {chatMessages.map((msg) => {
              const isOwnMessage = msg.sender.id === "current-user";

              return (
                <div
                  key={msg.id}
                  style={{
                    display: "flex",
                    justifyContent: isOwnMessage ? "flex-end" : "flex-start",
                    alignItems: "flex-start",
                  }}
                >
                  {!isOwnMessage && (
                    <Tooltip title={msg.sender.name}>
                      <Avatar
                        size={32}
                        src={msg.sender.avatar}
                        style={{
                          backgroundColor: msg.sender.avatar
                            ? "transparent"
                            : "#87d068",
                          fontSize: 12,
                          marginRight: 8,
                          marginTop: 4,
                        }}
                      >
                        {!msg.sender.avatar && msg.sender.name.charAt(0)}
                      </Avatar>
                    </Tooltip>
                  )}

                  <div style={{ maxWidth: "60%" }}>
                    {!isOwnMessage && (
                      <Text
                        type="secondary"
                        style={{
                          fontSize: 12,
                          marginBottom: 4,
                          display: "block",
                          marginLeft: 4,
                        }}
                      >
                        {msg.sender.name}
                      </Text>
                    )}

                    <div
                      style={{
                        padding: "8px 12px",
                        backgroundColor: isOwnMessage ? "#07c160" : "#fff",
                        borderRadius: 16,
                        boxShadow: "0 1px 2px rgba(0,0,0,0.1)",
                        wordBreak: "break-word",
                      }}
                    >
                      {renderMessageContent(msg)}
                    </div>

                    <Text
                      type="secondary"
                      style={{
                        fontSize: 11,
                        marginTop: 4,
                        display: "block",
                        textAlign: isOwnMessage ? "right" : "left",
                        marginLeft: 4,
                      }}
                    >
                      {formatTime(msg.timestamp)}
                    </Text>
                  </div>

                  {isOwnMessage && (
                    <Tooltip title={msg.sender.name}>
                      <Avatar
                        size={32}
                        src={msg.sender.avatar}
                        style={{
                          backgroundColor: msg.sender.avatar
                            ? "transparent"
                            : "#87d068",
                          fontSize: 12,
                          marginLeft: 8,
                          marginTop: 4,
                        }}
                      >
                        {!msg.sender.avatar && msg.sender.name.charAt(0)}
                      </Avatar>
                    </Tooltip>
                  )}
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </Space>
        )}
      </div>

      {/* 输入区域 */}
      <div
        style={{
          padding: "12px 16px",
          borderTop: "1px solid #f0f0f0",
          backgroundColor: "#fff",
        }}
      >
        <div style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
          <Button
            type="text"
            icon={<PaperClipOutlined />}
            style={{ width: 32, height: 32, flexShrink: 0 }}
          />

          <TextArea
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="输入消息..."
            autoSize={{ minRows: 1, maxRows: 4 }}
            style={{
              flex: 1,
              borderRadius: 20,
              resize: "none",
              border: "1px solid #e8e8e8",
            }}
          />

          <Button
            type="text"
            icon={<SmileOutlined />}
            style={{ width: 32, height: 32, flexShrink: 0 }}
          />

          <Button
            type="primary"
            icon={<SendOutlined />}
            onClick={handleSendMessage}
            loading={isLoading}
            disabled={!inputValue.trim()}
            style={{
              width: 32,
              height: 32,
              borderRadius: "50%",
              backgroundColor: "#07c160",
              borderColor: "#07c160",
              flexShrink: 0,
            }}
          />
        </div>
      </div>
    </div>
  );
});
