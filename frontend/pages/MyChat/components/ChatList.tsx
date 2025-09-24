import { useState, memo } from "react";
import {
  Input,
  List,
  Avatar,
  Badge,
  Typography,
  Dropdown,
  Button,
  Modal,
} from "antd";
import {
  SearchOutlined,
  PlusOutlined,
  TeamOutlined,
  EditOutlined,
} from "@ant-design/icons";
import { useChatStore } from "../../../stores";
import { CreateGroupChatModal } from "./CreateGroupChatModal";

const { Text } = Typography;

interface ChatListProps {
  onSelectChat: (chatId: string, chatType: "private" | "group") => void;
  selectedChatId: string | null;
}

export const ChatList = memo<ChatListProps>(
  ({ onSelectChat, selectedChatId }) => {
    const [searchText, setSearchText] = useState("");
    const [showCreateGroupModal, setShowCreateGroupModal] = useState(false);
    const { chats, deleteChat, pinChat, muteChat } = useChatStore();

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

    // 处理删除聊天
    const handleDeleteChat = (chat: (typeof chats)[0]) => {
      Modal.confirm({
        title: "删除聊天",
        content: `确定要删除与 "${chat.name}" 的聊天记录吗？此操作不可恢复。`,
        okText: "删除",
        cancelText: "取消",
        okButtonProps: { danger: true },
        onOk: async () => {
          try {
            await deleteChat(chat.id, chat.type);
            // 如果删除的是当前选中的聊天，清空选择
            if (selectedChatId === chat.id) {
              onSelectChat("", "private");
            }
          } catch (error) {
            // 错误已在store中处理
          }
        },
      });
    };

    // 处理置顶聊天
    const handlePinChat = async (chatId: string) => {
      try {
        await pinChat(chatId);
      } catch (error) {
        // 错误已在store中处理
      }
    };

    // 处理静音聊天
    const handleMuteChat = async (chatId: string, chat: (typeof chats)[0]) => {
      try {
        await muteChat(chatId, !chat.muted);
      } catch (error) {
        // 错误已在store中处理
      }
    };

    // 右键菜单
    const getContextMenu = (chat: (typeof chats)[0]) => ({
      items: [
        {
          key: "pin",
          label: chat.isPinned ? "取消置顶" : "置顶聊天",
        },
        {
          key: "mute",
          label: chat.muted ? "取消免打扰" : "消息免打扰",
        },
        {
          key: "delete",
          label: "删除聊天",
          danger: true,
        },
      ],
      onClick: (e: any) => {
        e.domEvent.stopPropagation();
        switch (e.key) {
          case "pin":
            handlePinChat(chat.id);
            break;
          case "mute":
            handleMuteChat(chat.id, chat);
            break;
          case "delete":
            handleDeleteChat(chat);
            break;
        }
      },
    });

    // 新建菜单
    const createMenu = {
      items: [
        {
          key: "group-chat",
          label: "发起群聊",
          icon: <TeamOutlined />,
        },
        {
          key: "note",
          label: "新建笔记",
          icon: <EditOutlined />,
        },
      ],
      onClick: (e: any) => {
        if (e.key === "group-chat") {
          setShowCreateGroupModal(true);
        } else if (e.key === "note") {
          console.log("新建笔记");
          // 这里可以添加新建笔记的逻辑
        }
      },
    };

    // 群聊创建成功回调
    const handleGroupChatSuccess = (groupId: string) => {
      // 自动选择新创建的群聊
      onSelectChat(groupId, "group");
    };

    return (
      <div style={{ height: "100%", display: "flex", flexDirection: "column" }}>
        {/* 搜索栏 */}
        <div
          style={{
            padding: "12px 16px",
            borderBottom: "1px solid #f0f0f0",
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <Input
            placeholder="搜索"
            prefix={<SearchOutlined style={{ color: "#999" }} />}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            style={{
              flex: 1,
              borderRadius: 4,
              backgroundColor: "#f7f7f7",
              border: "none",
            }}
          />
          <Dropdown
            menu={createMenu}
            trigger={["click"]}
            placement="bottomRight"
          >
            <Button
              type="text"
              icon={<PlusOutlined />}
              style={{
                width: 32,
                height: 32,
                borderRadius: 4,
                backgroundColor: "#f7f7f7",
                border: "none",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#999",
              }}
            />
          </Dropdown>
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
            置顶聊天
          </Text>
        </div>

        {/* 聊天列表 */}
        <div style={{ flex: 1, overflow: "auto" }}>
          <List
            dataSource={filteredChats}
            renderItem={(chat) => (
              <Dropdown
                trigger={["contextMenu"]}
                menu={getContextMenu(chat)}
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
                  onClick={() => onSelectChat(chat.id, chat.type)}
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
                      <Badge
                        count={chat.unreadCount}
                        size="small"
                        overflowCount={99}
                        offset={[4, 4]}
                        styles={{
                          indicator: {
                            backgroundColor: "#ff4d4f",
                            color: "#fff",
                            fontSize: "12px",
                            fontWeight: "bold",
                            minWidth: "16px",
                            zIndex: 10,
                            height: "16px",
                            borderRadius: "8px",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            border: "1px solid #fff",
                            boxShadow: "0 0 4px rgba(0,0,0,0.2)",
                          },
                        }}
                      >
                        <Avatar
                          size={48}
                          src={chat.avatar}
                          style={{
                            backgroundColor: chat.avatar
                              ? "transparent"
                              : chat.type === "group"
                                ? "#ff7a45"
                                : "#1890ff",
                            fontSize: 16,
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

        {/* 创建群聊弹窗 */}
        <CreateGroupChatModal
          open={showCreateGroupModal}
          onCancel={() => setShowCreateGroupModal(false)}
          onSuccess={handleGroupChatSuccess}
        />
      </div>
    );
  },
);
