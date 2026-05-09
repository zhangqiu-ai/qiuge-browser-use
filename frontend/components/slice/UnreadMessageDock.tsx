import { Avatar, Badge, Typography } from "antd";
import { MessageOutlined } from "@ant-design/icons";
import { memo, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { rendererIpc } from "../../ipc";
import { useChatStore, useGlobalStore } from "../../stores";

const { Text } = Typography;

const formatTime = (value?: string) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
  });
};

export const UnreadMessageDock = memo(() => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { chats, setCurrentChat } = useChatStore();
  const isElectronEnv = useGlobalStore((state) => state.runtimeEnv.isElectron);
  const [open, setOpen] = useState(false);
  const previousMutedUnreadRef = useRef(0);

  const unreadChats = chats.filter((chat) => chat.unreadCount > 0);
  const mutedUnreadChats = unreadChats.filter((chat) => chat.muted);
  const mutedUnreadCount = mutedUnreadChats.reduce(
    (total, chat) => total + chat.unreadCount,
    0,
  );
  const totalUnreadCount = unreadChats.reduce(
    (total, chat) => total + chat.unreadCount,
    0,
  );

  useEffect(() => {
    if (
      mutedUnreadCount > 0 &&
      mutedUnreadCount > previousMutedUnreadRef.current
    ) {
      setOpen(true);
    }
    previousMutedUnreadRef.current = mutedUnreadCount;
  }, [mutedUnreadCount]);

  useEffect(() => {
    if (
      !isElectronEnv ||
      typeof rendererIpc.syncChatUnreadState !== "function"
    ) {
      return;
    }

    void rendererIpc.syncChatUnreadState({
      totalUnreadCount,
      mutedUnreadCount,
    });
  }, [isElectronEnv, mutedUnreadCount, totalUnreadCount]);

  if (mutedUnreadChats.length === 0) {
    return null;
  }

  const handleChatClick = (chatId: string) => {
    setCurrentChat(chatId);
    navigate("/my-chat/chat");
    setOpen(false);
  };

  return (
    <div className="unread-dock">
      {open ? (
        <div className="unread-dock__panel">
          <div className="unread-dock__header">
            {t("myChat.filters.unread")}
          </div>
          <div className="unread-dock__list">
            {mutedUnreadChats.map((chat) => (
              <button
                key={chat.id}
                type="button"
                className="unread-dock__item"
                onClick={() => handleChatClick(chat.id)}
              >
                <Badge
                  count={chat.unreadCount > 99 ? "99+" : chat.unreadCount}
                  size="small"
                >
                  <Avatar size={38} src={chat.avatar}>
                    {chat.name.charAt(0)}
                  </Avatar>
                </Badge>
                <div className="unread-dock__meta">
                  <div className="unread-dock__headline">
                    <Text className="unread-dock__title">{chat.name}</Text>
                    <span className="unread-dock__time">
                      {formatTime(chat.lastMessageTime)}
                    </span>
                  </div>
                  <Text className="unread-dock__desc">
                    {chat.lastMessage || t("common.empty.noData")}
                  </Text>
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <button
        type="button"
        className={`unread-dock__trigger ${mutedUnreadCount > 0 ? "is-blinking" : ""}`}
        onClick={() => setOpen((current) => !current)}
        aria-label={t("myChat.filters.unread")}
      >
        <Badge count={mutedUnreadCount > 99 ? "99+" : mutedUnreadCount}>
          <span className="unread-dock__trigger-icon">
            <MessageOutlined />
          </span>
        </Badge>
      </button>
    </div>
  );
});
