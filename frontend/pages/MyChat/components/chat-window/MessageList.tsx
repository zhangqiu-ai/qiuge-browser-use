import { memo, useRef, useEffect, useCallback, useState, useMemo } from "react";
import { Typography, Button } from "antd";
import { DownOutlined } from "@ant-design/icons";
import { MessageItem } from "./MessageItem";
import { ForwardModal } from "./ForwardModal";
import type { Message } from "../../../../stores/slice/useChatStore";

const { Text } = Typography;

interface MessageListProps {
  messages: Message[];
  currentUserAvatarUrl: string;
  chatType?: "private" | "group";
  showGroupMemberNickname?: boolean;
  senderAvatarFallbackMap?: Record<string, string>;
  privatePeerAvatar?: string;
  messageMap?: Record<string, Message>;
  userInfo?: any;
  isCurrentUser?: (senderId: string) => boolean;
  onReplyMessage?: (msg: Message) => void;
  onExposeJumpToMessage?: (jumpFn: (messageId: string) => void) => void;
}

export const MessageList = memo<MessageListProps>(
  ({
    messages,
    currentUserAvatarUrl,
    chatType = "private",
    showGroupMemberNickname = true,
    senderAvatarFallbackMap = {},
    privatePeerAvatar,
    messageMap,
    userInfo,
    isCurrentUser,
    onReplyMessage,
    onExposeJumpToMessage,
  }) => {
    // 默认的判断当前用户函数
    const defaultIsCurrentUser = (senderId: string) => {
      // 这里可以从 useAuthStore 获取当前用户信息
      return userInfo?.id === senderId;
    };

    const checkIsCurrentUser = isCurrentUser || defaultIsCurrentUser;
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const hasScrolledToInitial = useRef(false);
    const previousMessagesTailRef = useRef<{
      length: number;
      lastId: string | null;
    }>({
      length: 0,
      lastId: null,
    });
    const messageNodeMapRef = useRef<Map<string, HTMLDivElement>>(new Map());
    const [showScrollToBottom, setShowScrollToBottom] = useState(false);
    const [multiForwardMode, setMultiForwardMode] = useState(false);
    const [selectedForwardMessageIds, setSelectedForwardMessageIds] = useState<
      string[]
    >([]);
    const [forwardModalOpen, setForwardModalOpen] = useState(false);
    const [forwardMode, setForwardMode] = useState<"single" | "multi">(
      "single",
    );
    const [forwardMessages, setForwardMessages] = useState<Message[]>([]);

    // 格式化时间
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

    const scrollToBottom = (behavior: ScrollBehavior = "smooth") => {
      messagesEndRef.current?.scrollIntoView({ behavior });
    };

    const isNearBottom = () => {
      const el = scrollContainerRef.current;
      if (!el) return true;
      return el.scrollHeight - el.scrollTop - el.clientHeight < 150;
    };

    const syncBottomButtonVisibility = useCallback(() => {
      setShowScrollToBottom(!isNearBottom());
    }, []);

    useEffect(() => {
      if (messages.length === 0) {
        previousMessagesTailRef.current = { length: 0, lastId: null };
        return;
      }

      const lastMessage = messages[messages.length - 1];
      const previousTail = previousMessagesTailRef.current;
      const hasNewTailMessage =
        messages.length > previousTail.length ||
        lastMessage.id !== previousTail.lastId;
      const isLastMessageFromCurrentUser = isCurrentUser
        ? isCurrentUser(lastMessage.sender.id)
        : userInfo?.id === lastMessage.sender.id;

      if (!hasScrolledToInitial.current) {
        // Initial load: jump to first unread message or bottom, no animation.
        hasScrolledToInitial.current = true;
        const firstUnread = messages.find((m) => !m.isRead);
        if (firstUnread) {
          const node = messageNodeMapRef.current.get(firstUnread.id);
          if (node) {
            node.scrollIntoView({ behavior: "instant", block: "start" });
          } else {
            scrollToBottom("instant");
          }
        } else {
          scrollToBottom("instant");
        }
        syncBottomButtonVisibility();
        previousMessagesTailRef.current = {
          length: messages.length,
          lastId: lastMessage.id,
        };
        return;
      }

      // Subsequent updates:
      // - always auto-scroll when I send a new tail message;
      // - otherwise only auto-scroll when user is near the bottom.
      if (
        (hasNewTailMessage && isLastMessageFromCurrentUser) ||
        isNearBottom()
      ) {
        scrollToBottom("smooth");
      }
      syncBottomButtonVisibility();
      previousMessagesTailRef.current = {
        length: messages.length,
        lastId: lastMessage.id,
      };
    }, [messages, syncBottomButtonVisibility, isCurrentUser, userInfo?.id]);

    const handleJumpToMessage = useCallback((messageId: string) => {
      const node = messageNodeMapRef.current.get(messageId);
      if (!node) return;

      node.scrollIntoView({ behavior: "smooth", block: "center" });
      node.classList.remove("chat-message-jump-highlight");
      // Force reflow so the animation can restart for repeated jumps.
      void node.offsetWidth;
      node.classList.add("chat-message-jump-highlight");
      setTimeout(() => {
        node.classList.remove("chat-message-jump-highlight");
      }, 2600);
    }, []);

    const registerMessageNode = (
      messageId: string,
      node: HTMLDivElement | null,
    ) => {
      if (!node) {
        messageNodeMapRef.current.delete(messageId);
        return;
      }
      messageNodeMapRef.current.set(messageId, node);
    };

    useEffect(() => {
      if (!onExposeJumpToMessage) return;
      onExposeJumpToMessage(handleJumpToMessage);
    }, [onExposeJumpToMessage, handleJumpToMessage]);

    useEffect(() => {
      syncBottomButtonVisibility();
    }, [syncBottomButtonVisibility]);

    useEffect(() => {
      const styleId = "chat-message-jump-highlight-style";
      if (document.getElementById(styleId)) return;

      const style = document.createElement("style");
      style.id = styleId;
      style.textContent = `
        @keyframes chatMessageJumpFlash {
          0% { background-color: rgba(24, 144, 255, 0); box-shadow: 0 0 0 0 rgba(24, 144, 255, 0); }
          10% { background-color: rgba(24, 144, 255, 0.34); box-shadow: 0 0 0 2px rgba(24, 144, 255, 0.9); }
          20% { background-color: rgba(24, 144, 255, 0.08); box-shadow: 0 0 0 0 rgba(24, 144, 255, 0); }
          30% { background-color: rgba(24, 144, 255, 0.30); box-shadow: 0 0 0 2px rgba(24, 144, 255, 0.75); }
          40% { background-color: rgba(24, 144, 255, 0.08); box-shadow: 0 0 0 0 rgba(24, 144, 255, 0); }
          50% { background-color: rgba(24, 144, 255, 0.24); box-shadow: 0 0 0 2px rgba(24, 144, 255, 0.6); }
          65% { background-color: rgba(24, 144, 255, 0.12); box-shadow: 0 0 0 1px rgba(24, 144, 255, 0.45); }
          100% { background-color: rgba(24, 144, 255, 0); box-shadow: 0 0 0 0 rgba(24, 144, 255, 0); }
        }
        .chat-message-jump-highlight {
          border-radius: 10px;
          animation: chatMessageJumpFlash 2.4s ease-out;
        }
      `;
      document.head.appendChild(style);
    }, []);

    // 消息分组逻辑
    const groupedMessages: Message[][] = [];
    let currentGroup: Message[] = [];

    messages.forEach((msg) => {
      if (currentGroup.length === 0) {
        currentGroup.push(msg);
      } else {
        const prevMsg = currentGroup[currentGroup.length - 1];
        const isSameSender = prevMsg.sender.id === msg.sender.id;

        let isSameBatch = false;
        if (msg.localId && prevMsg.localId && msg.localId === prevMsg.localId) {
          isSameBatch = true;
        } else if (!msg.localId && !prevMsg.localId) {
          // fallback heuristic: 时间差2秒内认为是同一批
          const timeDiff = Math.abs(
            new Date(msg.timestamp).getTime() -
              new Date(prevMsg.timestamp).getTime(),
          );
          isSameBatch = timeDiff < 2000;
        }

        if (isSameSender && isSameBatch) {
          currentGroup.push(msg);
        } else {
          groupedMessages.push(currentGroup);
          currentGroup = [msg];
        }
      }
    });
    if (currentGroup.length > 0) {
      groupedMessages.push(currentGroup);
    }

    const selectedForwardMessages = useMemo(
      () => messages.filter((m) => selectedForwardMessageIds.includes(m.id)),
      [messages, selectedForwardMessageIds],
    );
    const resolvedMessageMap = useMemo(() => {
      if (messageMap) return messageMap;
      return messages.reduce(
        (acc, msg) => {
          acc[msg.id] = msg;
          return acc;
        },
        {} as Record<string, Message>,
      );
    }, [messageMap, messages]);

    const toggleForwardMessage = (msg: Message) => {
      setSelectedForwardMessageIds((prev) =>
        prev.includes(msg.id)
          ? prev.filter((id) => id !== msg.id)
          : [...prev, msg.id],
      );
    };

    const handleSingleForward = (msg: Message) => {
      setForwardMode("single");
      setForwardMessages([msg]);
      setForwardModalOpen(true);
    };

    const handleStartMultiForward = (seedMsgs: Message[]) => {
      setMultiForwardMode(true);
      setForwardMode("multi");
      setSelectedForwardMessageIds(seedMsgs.map((m) => m.id));
    };

    const handleOpenMultiForwardModal = () => {
      if (selectedForwardMessages.length === 0) return;
      setForwardMode("multi");
      setForwardMessages(selectedForwardMessages);
      setForwardModalOpen(true);
    };

    return (
      <>
        <div style={{ flex: 1, position: "relative", minHeight: 0 }}>
          <div
            ref={scrollContainerRef}
            onScroll={syncBottomButtonVisibility}
            style={{
              height: "100%",
              overflow: "auto",
              padding: "16px 20px",
            }}
          >
            {groupedMessages.map((group, groupIndex) => {
              const firstMsg = group[0];
              const showDate =
                groupIndex === 0 ||
                formatMessageDate(firstMsg.timestamp) !==
                  formatMessageDate(
                    groupedMessages[groupIndex - 1][0].timestamp,
                  );
              const isMyMessage = checkIsCurrentUser(firstMsg.sender.id);

              return (
                <div
                  key={`group-${firstMsg.localId || "nolocal"}-${firstMsg.id}`}
                >
                  {/* 日期分隔符 */}
                  {showDate && formatMessageDate(firstMsg.timestamp) && (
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
                        {formatMessageDate(firstMsg.timestamp)}
                      </Text>
                    </div>
                  )}

                  {/* 消息 */}
                  <MessageItem
                    messages={group}
                    isMyMessage={isMyMessage}
                    currentUserAvatarUrl={currentUserAvatarUrl}
                    userInfo={userInfo}
                    formatMessageTime={formatMessageTime}
                    chatType={chatType}
                    showGroupMemberNickname={showGroupMemberNickname}
                    senderAvatarFallbackMap={senderAvatarFallbackMap}
                    privatePeerAvatar={privatePeerAvatar}
                    messageMap={resolvedMessageMap}
                    onReply={onReplyMessage}
                    onJumpToMessage={handleJumpToMessage}
                    multiForwardMode={multiForwardMode}
                    selectedForwardMessageIds={selectedForwardMessageIds}
                    onSingleForward={handleSingleForward}
                    onStartMultiForward={handleStartMultiForward}
                    onToggleForwardMessage={toggleForwardMessage}
                    registerMessageNode={registerMessageNode}
                  />
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>

          {showScrollToBottom && (
            <Button
              type="primary"
              shape="circle"
              icon={<DownOutlined />}
              title="回到底部"
              onClick={() => {
                scrollToBottom("smooth");
                setShowScrollToBottom(false);
              }}
              style={{
                position: "absolute",
                right: 20,
                bottom: 20,
                zIndex: 20,
                boxShadow: "0 4px 12px rgba(0, 0, 0, 0.2)",
              }}
            />
          )}
        </div>

        {multiForwardMode && (
          <div
            style={{
              borderTop: "1px solid #f0f0f0",
              background: "#fff",
              padding: "10px 16px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <Text>已选 {selectedForwardMessageIds.length} 条消息</Text>
            <div style={{ display: "flex", gap: 8 }}>
              <Button
                onClick={() => {
                  setMultiForwardMode(false);
                  setSelectedForwardMessageIds([]);
                }}
              >
                取消多选
              </Button>
              <Button
                type="primary"
                disabled={selectedForwardMessageIds.length === 0}
                onClick={handleOpenMultiForwardModal}
              >
                转发
              </Button>
            </div>
          </div>
        )}

        <ForwardModal
          open={forwardModalOpen}
          mode={forwardMode}
          forwardMessages={forwardMessages}
          onClose={() => {
            setForwardModalOpen(false);
            if (forwardMode === "multi") {
              setMultiForwardMode(false);
              setSelectedForwardMessageIds([]);
            }
            setForwardMessages([]);
            setForwardMode("single");
          }}
        />
      </>
    );
  },
);
