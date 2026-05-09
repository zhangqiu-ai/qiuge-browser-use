import { Avatar, Drawer, Empty, Input, Spin, Tabs, Typography } from "antd";
import {
  FileOutlined,
  LinkOutlined,
  PictureOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import {
  memo,
  startTransition,
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { chatApi } from "../../../api/slice/chat";
import type { ChatSearchMessageResult } from "../../../api/slice/chat/types";
import {
  type ConversationSearchCategory,
  formatChatSearchTime,
  getSearchResultSnippet,
  matchesSearchResultCategory,
  renderHighlightedSearchText,
  resolveChatSearchFileUrl,
  toConversationSearchResult,
  unwrapChatSearchResponse,
} from "./chatSearchPresentation";

const { Text } = Typography;

interface ConversationSearchDrawerProps {
  open: boolean;
  chatId: string;
  chatType: "private" | "group";
  onClose: () => void;
  onSelectMessage: (messageId: string) => void | Promise<void>;
}

const conversationSearchCategories: ConversationSearchCategory[] = [
  "all",
  "files",
  "media",
  "links",
  "music",
  "miniPrograms",
  "channels",
  "date",
];

export const ConversationSearchDrawer = memo<ConversationSearchDrawerProps>(
  ({ open, chatId, chatType, onClose, onSelectMessage }) => {
    const { t } = useTranslation();
    const [query, setQuery] = useState("");
    const [historyResults, setHistoryResults] = useState<
      ChatSearchMessageResult[]
    >([]);
    const [searchResults, setSearchResults] = useState<
      ChatSearchMessageResult[]
    >([]);
    const [activeCategory, setActiveCategory] =
      useState<ConversationSearchCategory>("all");
    const [isSearching, setIsSearching] = useState(false);
    const [isLoadingHistory, setIsLoadingHistory] = useState(false);
    const deferredQuery = useDeferredValue(query);

    useEffect(() => {
      if (!open) {
        setQuery("");
        setHistoryResults([]);
        setSearchResults([]);
        setActiveCategory("all");
      }
    }, [open]);

    useEffect(() => {
      if (!open) return;

      let cancelled = false;
      const loadHistory = async () => {
        try {
          setIsLoadingHistory(true);
          const response = await chatApi.messages.getMessages(
            chatId,
            chatType,
            {
              limit: 80,
            },
          );
          if (cancelled) return;
          const historyResults = response.data.data.map((message) =>
            toConversationSearchResult(message, chatId, chatType),
          );
          startTransition(() => {
            setHistoryResults(historyResults.reverse());
          });
        } catch {
          if (!cancelled) {
            setHistoryResults([]);
          }
        } finally {
          if (!cancelled) {
            setIsLoadingHistory(false);
          }
        }
      };

      void loadHistory();

      return () => {
        cancelled = true;
      };
    }, [chatId, chatType, open]);

    useEffect(() => {
      const trimmed = deferredQuery.trim();
      if (!open || !trimmed) {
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
            setSearchResults(unwrapChatSearchResponse(response).messages);
          });
        } catch {
          if (!cancelled) {
            setSearchResults([]);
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

    const trimmedQuery = query.trim();
    const visibleResults = trimmedQuery ? searchResults : historyResults;

    const filteredResults = useMemo(() => {
      const categoryResults = visibleResults.filter((item) =>
        matchesSearchResultCategory(item, activeCategory, query),
      );
      if (!trimmedQuery) return categoryResults;
      if (activeCategory !== "all") return categoryResults;
      const normalizedQuery = trimmedQuery.toLowerCase();
      return categoryResults.filter((item) =>
        getSearchResultSnippet(item).toLowerCase().includes(normalizedQuery),
      );
    }, [activeCategory, query, trimmedQuery, visibleResults]);

    const categoryCounts = useMemo(
      () =>
        conversationSearchCategories.reduce(
          (acc, category) => {
            acc[category] = visibleResults.filter((item) =>
              matchesSearchResultCategory(item, category, query),
            ).length;
            return acc;
          },
          {} as Record<ConversationSearchCategory, number>,
        ),
      [query, visibleResults],
    );

    const renderSearchPreview = (item: ChatSearchMessageResult) => {
      const fileUrl = resolveChatSearchFileUrl(item.file_url);
      if (item.message_type === "image" && fileUrl) {
        return (
          <div className="my-chat-conversation-search__thumb">
            <img src={fileUrl} alt={item.file_name || item.content} />
          </div>
        );
      }

      if (item.message_type === "video") {
        return (
          <div className="my-chat-conversation-search__thumb my-chat-conversation-search__thumb--icon">
            <PictureOutlined />
          </div>
        );
      }

      if (item.message_type === "file" || item.message_type === "folder") {
        return (
          <div className="my-chat-conversation-search__thumb my-chat-conversation-search__thumb--icon">
            <FileOutlined />
          </div>
        );
      }

      if (/https?:\/\/|www\./i.test(getSearchResultSnippet(item))) {
        return (
          <div className="my-chat-conversation-search__thumb my-chat-conversation-search__thumb--icon">
            <LinkOutlined />
          </div>
        );
      }

      return null;
    };

    return (
      <Drawer
        title={t("myChat.header.search")}
        placement="right"
        width={440}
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

          <Tabs
            activeKey={activeCategory}
            onChange={(key) =>
              setActiveCategory(key as ConversationSearchCategory)
            }
            className="my-chat-conversation-search__tabs"
            items={conversationSearchCategories.map((category) => ({
              key: category,
              label: (
                <span>
                  {t(`myChat.searchCategories.${category}`)}
                  {categoryCounts[category] > 0
                    ? ` ${categoryCounts[category]}`
                    : ""}
                </span>
              ),
            }))}
          />

          <div className="my-chat-conversation-search__results">
            {isSearching || isLoadingHistory ? (
              <div className="my-chat-search-panel__loading">
                <Spin size="small" />
                <span>
                  {isSearching
                    ? t("myChat.searching")
                    : t("myChat.loadingHistory")}
                </span>
              </div>
            ) : filteredResults.length > 0 ? (
              filteredResults.map((item) => (
                <button
                  key={item.message_id}
                  type="button"
                  className="my-chat-conversation-search__item"
                  onClick={() => {
                    void onSelectMessage(item.message_id);
                    onClose();
                  }}
                >
                  <Avatar size={38} src={item.sender_avatar}>
                    {item.sender_name.charAt(0)}
                  </Avatar>
                  <div className="my-chat-conversation-search__meta">
                    <div className="my-chat-conversation-search__headline">
                      <Text className="my-chat-conversation-search__sender">
                        {item.sender_name}
                      </Text>
                      <span className="my-chat-conversation-search__time">
                        {formatChatSearchTime(item.created_at)}
                      </span>
                    </div>
                    <div className="my-chat-conversation-search__content">
                      <Text className="my-chat-conversation-search__desc">
                        {renderHighlightedSearchText(
                          getSearchResultSnippet(item),
                          query,
                        )}
                      </Text>
                      {renderSearchPreview(item)}
                    </div>
                    <span className="my-chat-conversation-search__jump">
                      {t("myChat.searchFindInChat")}
                    </span>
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
                      : t("myChat.searchConversationNoHistory")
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
