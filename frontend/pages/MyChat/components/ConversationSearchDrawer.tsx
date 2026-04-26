import { Avatar, Drawer, Empty, Input, Spin, Typography } from "antd";
import { SearchOutlined } from "@ant-design/icons";
import {
  memo,
  startTransition,
  useDeferredValue,
  useEffect,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { chatApi } from "../../../api/slice/chat";
import type { ChatSearchMessageResult } from "../../../api/slice/chat/types";

const { Text } = Typography;

interface ConversationSearchDrawerProps {
  open: boolean;
  chatId: string;
  chatType: "private" | "group";
  onClose: () => void;
  onSelectMessage: (messageId: string) => void | Promise<void>;
}

const formatResultTime = (value?: string) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export const ConversationSearchDrawer = memo<ConversationSearchDrawerProps>(
  ({ open, chatId, chatType, onClose, onSelectMessage }) => {
    const { t } = useTranslation();
    const [query, setQuery] = useState("");
    const [results, setResults] = useState<ChatSearchMessageResult[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const deferredQuery = useDeferredValue(query);

    useEffect(() => {
      if (!open) {
        setQuery("");
        setResults([]);
      }
    }, [open]);

    useEffect(() => {
      const trimmed = deferredQuery.trim();
      if (!open || !trimmed) {
        setResults([]);
        setIsSearching(false);
        return;
      }

      let cancelled = false;
      const timer = window.setTimeout(async () => {
        try {
          setIsSearching(true);
          const response = await chatApi.messages.search({
            query: trimmed,
            limit: 20,
            chat_id: chatId,
            chat_type: chatType,
          });
          if (cancelled) return;
          startTransition(() => {
            setResults(response.data.messages || []);
          });
        } catch {
          if (!cancelled) {
            setResults([]);
          }
        } finally {
          if (!cancelled) {
            setIsSearching(false);
          }
        }
      }, 220);

      return () => {
        cancelled = true;
        window.clearTimeout(timer);
      };
    }, [chatId, chatType, deferredQuery, open]);

    return (
      <Drawer
        title={t("myChat.header.search")}
        placement="right"
        width={360}
        open={open}
        onClose={onClose}
        getContainer={false}
        rootStyle={{ position: "absolute" }}
        styles={{
          body: {
            padding: 16,
          },
        }}
      >
        <div className="my-chat-conversation-search">
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            prefix={<SearchOutlined />}
            placeholder={t("myChat.searchConversationPlaceholder")}
            allowClear
            className="my-chat-conversation-search__input"
          />

          <div className="my-chat-conversation-search__results">
            {isSearching ? (
              <div className="my-chat-search-panel__loading">
                <Spin size="small" />
                <span>{t("myChat.searching")}</span>
              </div>
            ) : results.length > 0 ? (
              results.map((item) => (
                <button
                  key={item.message_id}
                  type="button"
                  className="my-chat-search-panel__item"
                  onClick={() => {
                    void onSelectMessage(item.message_id);
                    onClose();
                  }}
                >
                  <Avatar size={38} src={item.sender_avatar}>
                    {item.sender_name.charAt(0)}
                  </Avatar>
                  <div className="my-chat-search-panel__meta">
                    <div className="my-chat-search-panel__headline">
                      <Text className="my-chat-search-panel__title">
                        {item.sender_name}
                      </Text>
                      <span className="my-chat-search-panel__time">
                        {formatResultTime(item.created_at)}
                      </span>
                    </div>
                    <Text className="my-chat-search-panel__desc">
                      {item.matched_text || item.content}
                    </Text>
                  </div>
                </button>
              ))
            ) : (
              <div className="my-chat-search-panel__empty">
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={
                    query.trim()
                      ? t("common.empty.noResults")
                      : t("myChat.searchConversationEmpty")
                  }
                />
              </div>
            )}
          </div>
        </div>
      </Drawer>
    );
  },
);
