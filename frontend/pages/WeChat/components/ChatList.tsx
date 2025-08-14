import { useState, memo } from "react";
import { Input, List, Avatar, Badge, Typography, Dropdown } from "antd";
import { SearchOutlined } from "@ant-design/icons";
import { useChatStore } from "../../../stores";

const { Text } = Typography;

interface ChatListProps {
  onSelectChat: (chatId: string) => void;
  selectedChatId: string | null;
}

export const ChatList = memo<ChatListProps>(
  ({ onSelectChat, selectedChatId }) => {
    const [searchText, setSearchText] = useState("");
    const { chats } = useChatStore();

    // 过滤聊天列表
    const filteredChats = chats.filter((chat) =>
      chat.name.toLowerCase().includes(searchText.toLowerCase()),
    );

    // 格式化时间显示
    const formatTime = (timestamp: string) => {
      const date = new Date(timestamp);
      const now = new Date();
      const diff = now.getTime() - date.getTime();
      const hours = Math.floor(diff / (1000 * 60 * 60));

      if (hours < 24) {
        return date.toLocaleTimeString("zh-CN", {
          hour: "2-digit",
          minute: "2-digit",
        });
      } else if (hours < 24 * 7) {
        const days = ["日", "一", "二", "三", "四", "五", "六"];
        return `周${days[date.getDay()]}`;
      } else {
        return date.toLocaleDateString("zh-CN", {
          month: "numeric",
          day: "numeric",
        });
      }
    };

    // 右键菜单
    const getContextMenu = (chatId: string) => ({
      items: [
        {
          key: "pin",
          label: "置顶聊天",
        },
        {
          key: "mute",
          label: "消息免打扰",
        },
        {
          key: "delete",
          label: "删除聊天",
          danger: true,
        },
      ],
      onClick: (e: any) => {
        e.domEvent.stopPropagation();
        console.log("Context menu clicked:", e.key, chatId);
      },
    });

    return (
      <div style={{ height: "100%", display: "flex", flexDirection: "column" }}>
        {/* 搜索栏 */}
        <div
          style={{ padding: "12px 16px", borderBottom: "1px solid #f0f0f0" }}
        >
          <Input
            placeholder="搜索"
            prefix={<SearchOutlined style={{ color: "#999" }} />}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            style={{
              borderRadius: 4,
              backgroundColor: "#f7f7f7",
              border: "none",
            }}
          />
        </div>

        {/* 置顶聊天区域 */}
        <div style={{ padding: "8px 0" }}>
          <Text
            type="secondary"
            style={{
              fontSize: 12,
              padding: "0 16px",
              color: "#999",
            }}
          >
            43个置顶聊天
          </Text>
        </div>

        {/* 聊天列表 */}
        <div style={{ flex: 1, overflow: "auto" }}>
          <List
            dataSource={filteredChats}
            renderItem={(chat) => (
              <Dropdown
                trigger={["contextMenu"]}
                menu={getContextMenu(chat.id)}
                key={chat.id}
              >
                <List.Item
                  style={{
                    padding: "12px 16px",
                    cursor: "pointer",
                    backgroundColor:
                      selectedChatId === chat.id ? "#e7f4ff" : "transparent",
                    borderLeft:
                      selectedChatId === chat.id
                        ? "3px solid #1890ff"
                        : "3px solid transparent",
                  }}
                  onClick={() => onSelectChat(chat.id)}
                  onMouseEnter={(e) => {
                    if (selectedChatId !== chat.id) {
                      e.currentTarget.style.backgroundColor = "#f7f7f7";
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (selectedChatId !== chat.id) {
                      e.currentTarget.style.backgroundColor = "transparent";
                    }
                  }}
                >
                  <List.Item.Meta
                    avatar={
                      <Badge count={chat.unreadCount} size="small">
                        <Avatar
                          size={48}
                          src={chat.avatar}
                          style={{
                            backgroundColor: chat.avatar
                              ? "transparent"
                              : "#87d068",
                            fontSize: 16,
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
                          alignItems: "center",
                          marginBottom: 4,
                        }}
                      >
                        <Text
                          strong={chat.unreadCount > 0}
                          style={{
                            fontSize: 16,
                            color: chat.unreadCount > 0 ? "#262626" : "#595959",
                          }}
                        >
                          {chat.name}
                        </Text>
                        <Text
                          type="secondary"
                          style={{
                            fontSize: 12,
                            color: "#999",
                          }}
                        >
                          {formatTime(chat.lastMessageTime)}
                        </Text>
                      </div>
                    }
                    description={
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                        }}
                      >
                        <Text
                          type="secondary"
                          ellipsis
                          style={{
                            fontSize: 13,
                            color: "#999",
                            maxWidth: "200px",
                          }}
                        >
                          {chat.lastMessage}
                        </Text>
                        {chat.muted && (
                          <div
                            style={{
                              width: 16,
                              height: 16,
                              borderRadius: "50%",
                              backgroundColor: "#d9d9d9",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              marginLeft: 8,
                            }}
                          >
                            <Text style={{ fontSize: 10, color: "#fff" }}>
                              🔇
                            </Text>
                          </div>
                        )}
                      </div>
                    }
                  />
                </List.Item>
              </Dropdown>
            )}
          />
        </div>
      </div>
    );
  },
);
