import { memo, useMemo, useState } from "react";
import {
  Avatar,
  Button,
  Dropdown,
  Empty,
  Input,
  type MenuProps,
  Modal,
  Typography,
} from "antd";
import {
  EditOutlined,
  PlusOutlined,
  PushpinOutlined,
  SearchOutlined,
  TeamOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { useChatStore } from "../../../stores";
import { CreateGroupChatModal } from "./CreateGroupChatModal";

const { Text } = Typography;

type ChatFilter = "all" | "unread" | "flagged";

interface ChatListProps {
  onSelectChat: (chatId: string, chatType: "private" | "group") => void;
  selectedChatId: string | null;
}

export const ChatList = memo<ChatListProps>(
  ({ onSelectChat, selectedChatId }) => {
    const { t } = useTranslation();
    const [searchText, setSearchText] = useState("");
    const [activeFilter, setActiveFilter] = useState<ChatFilter>("all");
    const [showCreateGroupModal, setShowCreateGroupModal] = useState(false);
    const { chats, deleteChat, muteChat, pinChat } = useChatStore();

    const formatTime = (timestamp: string) => {
      if (!timestamp) return "";
      const date = new Date(timestamp);
      const now = new Date();
      const diff = now.getTime() - date.getTime();
      const hours = Math.floor(diff / (1000 * 60 * 60));

      if (hours < 24) {
        return date.toLocaleTimeString("zh-CN", {
          hour: "2-digit",
          minute: "2-digit",
        });
      }

      if (hours < 24 * 7) {
        const days = ["日", "一", "二", "三", "四", "五", "六"];
        return `周${days[date.getDay()]}`;
      }

      return date.toLocaleDateString("zh-CN", {
        month: "numeric",
        day: "numeric",
      });
    };

    const visibleChats = useMemo(() => {
      const normalized = searchText.trim().toLowerCase();
      const filtered = chats.filter((chat) => {
        if (!normalized) return true;
        return (
          chat.name.toLowerCase().includes(normalized) ||
          chat.lastMessage.toLowerCase().includes(normalized)
        );
      });

      const filterMatched = filtered.filter((chat) => {
        if (activeFilter === "unread") return chat.unreadCount > 0;
        if (activeFilter === "flagged") return chat.isPinned;
        return true;
      });

      const pinned = filterMatched.filter((chat) => chat.isPinned);
      const regular = filterMatched.filter((chat) => !chat.isPinned);
      return [...pinned, ...regular];
    }, [activeFilter, chats, searchText]);

    const handleDeleteChat = (chat: (typeof chats)[0]) => {
      Modal.confirm({
        title: t("myChat.confirm.deleteChatTitle"),
        content: t("myChat.confirm.deleteChatContent", { name: chat.name }),
        okText: t("common.actions.delete"),
        cancelText: t("common.actions.cancel"),
        okButtonProps: { danger: true },
        onOk: async () => {
          await deleteChat(chat.id, chat.type);
        },
      });
    };

    const getContextMenu = (chat: (typeof chats)[0]): MenuProps => ({
      items: [
        {
          key: "pin",
          label: chat.isPinned
            ? t("myChat.actions.unpin")
            : t("myChat.actions.pin"),
        },
        {
          key: "mute",
          label: chat.muted
            ? t("myChat.actions.unmute")
            : t("myChat.actions.mute"),
        },
        {
          key: "delete",
          label: t("common.actions.delete"),
          danger: true,
        },
      ],
      onClick: async (e) => {
        e.domEvent.stopPropagation();
        if (e.key === "pin") {
          await pinChat(chat.id);
          return;
        }
        if (e.key === "mute") {
          await muteChat(chat.id, !chat.muted);
          return;
        }
        if (e.key === "delete") {
          handleDeleteChat(chat);
        }
      },
    });

    const createMenu = {
      items: [
        {
          key: "group-chat",
          label: t("myChat.create.groupChat"),
          icon: <TeamOutlined />,
        },
        {
          key: "note",
          label: t("myChat.create.note"),
          icon: <EditOutlined />,
        },
      ],
      onClick: (e: { key: string }) => {
        if (e.key === "group-chat") {
          setShowCreateGroupModal(true);
        }
      },
    };

    return (
      <div className="my-chat-list">
        <div className="my-chat-list__top">
          <div className="my-chat-list__search-row">
            <Input
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              prefix={<SearchOutlined />}
              suffix={<span className="my-chat-list__shortcut">⌘K</span>}
              placeholder={t("myChat.searchPlaceholder")}
              className="my-chat-list__search"
              allowClear
            />
            <Dropdown menu={createMenu} trigger={["click"]}>
              <Button
                type="text"
                icon={<PlusOutlined />}
                className="my-chat-list__create"
                title={t("common.actions.create")}
              />
            </Dropdown>
          </div>

          <div className="my-chat-list__filters">
            {(
              [
                ["all", t("myChat.filters.all")],
                ["unread", t("myChat.filters.unread")],
                ["flagged", t("myChat.filters.flagged")],
              ] as [ChatFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`my-chat-list__filter${activeFilter === key ? " is-active" : ""}`}
                onClick={() => setActiveFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="my-chat-list__body">
          {visibleChats.length === 0 ? (
            <div className="my-chat-list__empty">
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={t("common.empty.noResults")}
              />
            </div>
          ) : (
            <div className="my-chat-list__items">
              {visibleChats.map((chat) => (
                <Dropdown
                  key={chat.id}
                  menu={getContextMenu(chat)}
                  trigger={["contextMenu"]}
                >
                  <button
                    type="button"
                    className={`my-chat-list__item${selectedChatId === chat.id ? " is-selected" : ""}`}
                    onClick={() => onSelectChat(chat.id, chat.type)}
                  >
                    <Avatar
                      size={52}
                      src={chat.avatar}
                      className="my-chat-list__avatar"
                    >
                      {!chat.avatar && chat.name.charAt(0)}
                    </Avatar>

                    <div className="my-chat-list__meta">
                      <div className="my-chat-list__title-row">
                        <div className="my-chat-list__name">
                          <span>{chat.name}</span>
                          {chat.isPinned ? (
                            <PushpinOutlined className="my-chat-list__pin" />
                          ) : null}
                        </div>
                        <span className="my-chat-list__time">
                          {formatTime(chat.lastMessageTime)}
                        </span>
                      </div>

                      <div className="my-chat-list__preview-row">
                        <Text className="my-chat-list__preview">
                          {chat.lastMessage || t("common.empty.noData")}
                        </Text>
                        {chat.unreadCount > 0 ? (
                          <span className="my-chat-list__unread">
                            {chat.unreadCount > 99 ? "99+" : chat.unreadCount}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </button>
                </Dropdown>
              ))}
            </div>
          )}
        </div>

        <CreateGroupChatModal
          open={showCreateGroupModal}
          onCancel={() => setShowCreateGroupModal(false)}
          onSuccess={(groupId: string) => {
            setShowCreateGroupModal(false);
            onSelectChat(groupId, "group");
          }}
        />
      </div>
    );
  },
);
