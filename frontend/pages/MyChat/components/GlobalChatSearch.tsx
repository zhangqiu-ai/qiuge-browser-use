import { Avatar, Empty, Input, type InputRef, Spin, Typography } from "antd";
import { SearchOutlined } from "@ant-design/icons";
import {
  memo,
  startTransition,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { chatApi } from "../../../api/slice/chat";
import type { ChatSearchResponse } from "../../../api/slice/chat/types";
import { useChatStore } from "../../../stores";
import {
  emptyChatSearchResults,
  formatChatSearchTime,
  getSearchResultSnippet,
  renderHighlightedSearchText,
  unwrapChatSearchResponse,
} from "./chatSearchPresentation";

interface GlobalChatSearchProps {
  onSelectChat: (chatId: string, chatType: "private" | "group") => void;
}

const { Text } = Typography;

export const GlobalChatSearch = memo<GlobalChatSearchProps>(
  ({ onSelectChat }) => {
    const { t } = useTranslation();
    const inputRef = useRef<InputRef | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const [query, setQuery] = useState("");
    const [results, setResults] = useState<ChatSearchResponse>(
      emptyChatSearchResults,
    );
    const [open, setOpen] = useState(false);
    const [isSearching, setIsSearching] = useState(false);
    const deferredValue = useDeferredValue(query);
    const { createPrivateChat, setPendingFocusMessage } = useChatStore();

    useEffect(() => {
      const handleHotkey = (event: KeyboardEvent) => {
        if (
          (event.metaKey || event.ctrlKey) &&
          event.key.toLowerCase() === "k"
        ) {
          event.preventDefault();
          inputRef.current?.focus();
          setOpen(true);
        }
      };

      const handlePointerDown = (event: MouseEvent) => {
        if (!containerRef.current?.contains(event.target as Node)) {
          setOpen(false);
        }
      };

      window.addEventListener("keydown", handleHotkey);
      window.addEventListener("mousedown", handlePointerDown);
      return () => {
        window.removeEventListener("keydown", handleHotkey);
        window.removeEventListener("mousedown", handlePointerDown);
      };
    }, []);

    useEffect(() => {
      const trimmed = deferredValue.trim();
      if (!trimmed) {
        setResults(emptyChatSearchResults);
        setIsSearching(false);
        return;
      }

      let cancelled = false;
      const timer = window.setTimeout(async () => {
        try {
          setIsSearching(true);
          const response = await chatApi.messages.search({
            query: trimmed,
            limit: 6,
          });
          if (cancelled) return;
          startTransition(() => {
            setResults(unwrapChatSearchResponse(response));
            setOpen(true);
          });
        } catch {
          if (!cancelled) {
            startTransition(() => {
              setResults(emptyChatSearchResults);
            });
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
    }, [deferredValue]);

    const hasResults = useMemo(
      () =>
        results.conversations.length > 0 ||
        results.contacts.length > 0 ||
        results.groups.length > 0 ||
        results.messages.length > 0,
      [results],
    );

    const closeSearch = () => {
      setOpen(false);
    };

    const handleSelectConversation = (
      chatId: string,
      chatType: "private" | "group",
    ) => {
      closeSearch();
      onSelectChat(chatId, chatType);
    };

    const handleSelectContact = async (contactId: string) => {
      const chatId = await createPrivateChat(contactId);
      closeSearch();
      onSelectChat(chatId, "private");
    };

    const handleSelectMessage = (
      chatId: string,
      chatType: "private" | "group",
      messageId: string,
    ) => {
      setPendingFocusMessage(chatId, messageId);
      closeSearch();
      onSelectChat(chatId, chatType);
    };

    const renderSectionTitle = (label: string) => (
      <div className="my-chat-search-panel__section-title">{label}</div>
    );

    return (
      <div ref={containerRef} className="my-chat-list__search-surface">
        <Input
          ref={inputRef}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => {
            if (query.trim()) {
              setOpen(true);
            }
          }}
          prefix={<SearchOutlined />}
          placeholder={t("myChat.searchPlaceholder")}
          className="my-chat-list__search"
          allowClear
        />

        {open && query.trim() ? (
          <div className="my-chat-search-panel">
            <div className="my-chat-search-panel__body">
              {isSearching ? (
                <div className="my-chat-search-panel__loading">
                  <Spin size="small" />
                  <span>{t("myChat.searching")}</span>
                </div>
              ) : hasResults ? (
                <>
                  {results.conversations.length > 0 ? (
                    <div className="my-chat-search-panel__section">
                      {renderSectionTitle(
                        t("myChat.searchSections.conversations"),
                      )}
                      {results.conversations.map((item) => (
                        <button
                          key={`${item.chat_type}:${item.chat_id}`}
                          type="button"
                          className="my-chat-search-panel__item"
                          onClick={() =>
                            handleSelectConversation(
                              item.chat_id,
                              item.chat_type,
                            )
                          }
                        >
                          <Avatar size={38} src={item.avatar}>
                            {item.name.charAt(0)}
                          </Avatar>
                          <div className="my-chat-search-panel__meta">
                            <div className="my-chat-search-panel__headline">
                              <Text className="my-chat-search-panel__title">
                                {renderHighlightedSearchText(item.name, query)}
                              </Text>
                              <span className="my-chat-search-panel__time">
                                {formatChatSearchTime(item.last_message_time)}
                              </span>
                            </div>
                            <Text className="my-chat-search-panel__desc">
                              {renderHighlightedSearchText(
                                item.last_message || t("common.empty.noData"),
                                query,
                              )}
                            </Text>
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : null}

                  {results.contacts.length > 0 ? (
                    <div className="my-chat-search-panel__section">
                      {renderSectionTitle(t("myChat.searchSections.contacts"))}
                      {results.contacts.map((item) => (
                        <button
                          key={item.user_id}
                          type="button"
                          className="my-chat-search-panel__item"
                          onClick={() => void handleSelectContact(item.user_id)}
                        >
                          <Avatar size={38} src={item.avatar}>
                            {item.name.charAt(0)}
                          </Avatar>
                          <div className="my-chat-search-panel__meta">
                            <Text className="my-chat-search-panel__title">
                              {renderHighlightedSearchText(item.name, query)}
                            </Text>
                            <Text className="my-chat-search-panel__desc">
                              {renderHighlightedSearchText(
                                item.username ||
                                  item.employee_id ||
                                  t("common.empty.noData"),
                                query,
                              )}
                            </Text>
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : null}

                  {results.groups.length > 0 ? (
                    <div className="my-chat-search-panel__section">
                      {renderSectionTitle(t("myChat.searchSections.groups"))}
                      {results.groups.map((item) => (
                        <button
                          key={item.group_id}
                          type="button"
                          className="my-chat-search-panel__item"
                          onClick={() =>
                            handleSelectConversation(item.group_id, "group")
                          }
                        >
                          <Avatar size={38} src={item.avatar}>
                            {item.name.charAt(0)}
                          </Avatar>
                          <div className="my-chat-search-panel__meta">
                            <Text className="my-chat-search-panel__title">
                              {renderHighlightedSearchText(item.name, query)}
                            </Text>
                            <Text className="my-chat-search-panel__desc">
                              {t("myChat.memberCount", {
                                count: item.member_count,
                              })}
                            </Text>
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : null}

                  {results.messages.length > 0 ? (
                    <div className="my-chat-search-panel__section">
                      {renderSectionTitle(t("myChat.searchSections.messages"))}
                      {results.messages.map((item) => (
                        <button
                          key={item.message_id}
                          type="button"
                          className="my-chat-search-panel__item"
                          onClick={() =>
                            handleSelectMessage(
                              item.chat_id,
                              item.chat_type,
                              item.message_id,
                            )
                          }
                        >
                          <Avatar size={38} src={item.chat_avatar}>
                            {item.chat_name.charAt(0)}
                          </Avatar>
                          <div className="my-chat-search-panel__meta">
                            <div className="my-chat-search-panel__headline">
                              <Text className="my-chat-search-panel__title">
                                {renderHighlightedSearchText(
                                  item.chat_name,
                                  query,
                                )}
                              </Text>
                              <span className="my-chat-search-panel__time">
                                {formatChatSearchTime(item.created_at)}
                              </span>
                            </div>
                            <Text className="my-chat-search-panel__desc">
                              {renderHighlightedSearchText(
                                getSearchResultSnippet(item),
                                query,
                              )}
                            </Text>
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : null}
                </>
              ) : (
                <div className="my-chat-search-panel__empty">
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description={t("common.empty.noResults")}
                  />
                </div>
              )}
            </div>
          </div>
        ) : null}
      </div>
    );
  },
);
