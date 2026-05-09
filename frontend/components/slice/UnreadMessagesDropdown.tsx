import { useState, useEffect, memo } from "react";
import { Dropdown, Badge, List, Avatar, Typography, Empty, Spin } from "antd";
import { MessageOutlined } from "@ant-design/icons";
import { useChatStore } from "../../stores";
import { useNavigate } from "react-router-dom";

const { Text } = Typography;

interface UnreadMessagesDropdownProps {
  isDarkMode: boolean;
}

export const UnreadMessagesDropdown = memo<UnreadMessagesDropdownProps>(
  ({ isDarkMode }) => {
    const [open, setOpen] = useState(false);
    const [isBlinking, setIsBlinking] = useState(false);
    const { chats, isLoading, setCurrentChat } = useChatStore();
    const navigate = useNavigate();

    // 获取未读消息聊天列表
    const unreadChats = chats.filter((chat) => chat.unreadCount > 0);
    const totalUnreadCount = unreadChats.reduce(
      (total, chat) => total + chat.unreadCount,
      0,
    );

    // 控制闪烁效果
    useEffect(() => {
      if (totalUnreadCount > 0) {
        setIsBlinking(true);
        const interval = setInterval(() => {
          setIsBlinking((prev) => !prev);
        }, 1000);
        return () => clearInterval(interval);
      } else {
        setIsBlinking(false);
      }
    }, [totalUnreadCount]);

    // 点击聊天项跳转
    const handleChatClick = (chatId: string) => {
      setOpen(false);
      setCurrentChat(chatId);
      navigate("/my-chat/chat");
    };

    // 格式化时间显示
    const formatTime = (timeString: string) => {
      const time = new Date(timeString);
      const now = new Date();
      const diffMs = now.getTime() - time.getTime();
      const diffMins = Math.floor(diffMs / (1000 * 60));
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

      if (diffMins < 1) return "刚刚";
      if (diffMins < 60) return `${diffMins}分钟前`;
      if (diffHours < 24) return `${diffHours}小时前`;
      if (diffDays < 7) return `${diffDays}天前`;
      return time.toLocaleDateString("zh-CN");
    };

    // 下拉框内容
    const dropdownContent = (
      <div
        style={{
          width: 320,
          maxHeight: 400,
          background: isDarkMode ? "#1f1f1f" : "#ffffff",
          borderRadius: 8,
          boxShadow: "0 4px 12px rgba(0, 0, 0, 0.15)",
          border: `1px solid ${isDarkMode ? "#333" : "#e8e8e8"}`,
        }}
      >
        {/* 头部 */}
        <div
          style={{
            padding: "12px 16px",
            borderBottom: `1px solid ${isDarkMode ? "#333" : "#f0f0f0"}`,
            background: isDarkMode ? "#262626" : "#fafafa",
          }}
        >
          <Text
            strong
            style={{
              color: isDarkMode ? "#fff" : "#333",
              fontSize: 14,
            }}
          >
            未读消息
            {totalUnreadCount > 0 && (
              <span style={{ color: "#ff4d4f", marginLeft: 8 }}>
                ({totalUnreadCount > 99 ? "99+" : totalUnreadCount})
              </span>
            )}
          </Text>
        </div>

        {/* 内容区域 */}
        <div style={{ maxHeight: 320, overflow: "auto" }}>
          <Spin spinning={isLoading}>
            {unreadChats.length === 0 ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  <Text
                    type="secondary"
                    style={{ color: isDarkMode ? "#999" : undefined }}
                  >
                    暂无未读消息
                  </Text>
                }
                style={{ padding: "20px 0" }}
              />
            ) : (
              <List
                dataSource={unreadChats}
                renderItem={(chat) => (
                  <List.Item
                    key={chat.id}
                    style={{
                      padding: "12px 16px",
                      cursor: "pointer",
                      borderBottom: `1px solid ${isDarkMode ? "#333" : "#f7f7f7"}`,
                      background: isDarkMode ? "#1f1f1f" : "#ffffff",
                    }}
                    onClick={() => handleChatClick(chat.id)}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = isDarkMode
                        ? "#333"
                        : "#f7f7f7";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = isDarkMode
                        ? "#1f1f1f"
                        : "#ffffff";
                    }}
                  >
                    <List.Item.Meta
                      avatar={
                        <Badge
                          count={
                            chat.unreadCount > 99 ? "99+" : chat.unreadCount
                          }
                        >
                          <Avatar
                            size={40}
                            src={chat.avatar}
                            style={{
                              backgroundColor: chat.avatar
                                ? "transparent"
                                : chat.type === "group"
                                  ? "#ff7a45"
                                  : "#1890ff",
                              fontSize: 14,
                              color: "#ffffff",
                            }}
                          >
                            {!chat.avatar && chat.name.charAt(0)}
                          </Avatar>
                        </Badge>
                      }
                      title={
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "flex-start",
                          }}
                        >
                          <Text
                            strong
                            style={{
                              color: isDarkMode ? "#fff" : "#333",
                              fontSize: 14,
                              maxWidth: 160,
                            }}
                            ellipsis
                          >
                            {chat.name}
                          </Text>
                          <Text
                            type="secondary"
                            style={{
                              fontSize: 11,
                              color: isDarkMode ? "#999" : "#999",
                            }}
                          >
                            {formatTime(chat.lastMessageTime)}
                          </Text>
                        </div>
                      }
                      description={
                        <Text
                          type="secondary"
                          style={{
                            fontSize: 12,
                            color: isDarkMode ? "#999" : "#666",
                            maxWidth: 200,
                          }}
                          ellipsis
                        >
                          {chat.lastMessage || "暂无消息"}
                        </Text>
                      }
                    />
                  </List.Item>
                )}
              />
            )}
          </Spin>
        </div>
      </div>
    );

    return (
      <Dropdown
        popupRender={() => dropdownContent}
        trigger={["hover"]}
        placement="bottomRight"
        open={open}
        onOpenChange={setOpen}
        overlayStyle={{ zIndex: 12000 }}
        getPopupContainer={() => document.body}
      >
        <div
          style={{
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            padding: "4px 8px",
            borderRadius: 4,
            transition: "all 0.2s",
            animation: isBlinking ? "pulse 1s infinite" : "none",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = isDarkMode ? "#333" : "#f5f5f5";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = "transparent";
          }}
        >
          <Badge
            count={totalUnreadCount > 99 ? "99+" : totalUnreadCount}
            size="small"
            styles={{
              indicator: {
                backgroundColor: "#ff4d4f",
                color: "#fff",
                fontWeight: "bold",
                fontSize: 10,
                minWidth: 16,
                height: 16,
                lineHeight: "16px",
                borderRadius: 8,
                border: `1px solid ${isDarkMode ? "#1f1f1f" : "#ffffff"}`,
                boxShadow: "0 0 0 1px #ff4d4f",
              },
            }}
          >
            <MessageOutlined
              style={{
                fontSize: 16,
                color: isDarkMode ? "#fff" : "#666",
                transition: "color 0.2s",
              }}
            />
          </Badge>
        </div>
      </Dropdown>
    );
  },
);
