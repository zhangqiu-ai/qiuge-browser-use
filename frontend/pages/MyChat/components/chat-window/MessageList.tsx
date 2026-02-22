import { memo, useRef, useEffect, useCallback } from "react";
import { Typography } from "antd";
import { MessageItem } from "./MessageItem";
import type { Message } from "../../../../stores/slice/useChatStore";

const { Text } = Typography;

interface MessageListProps {
  messages: Message[];
  currentUserAvatarUrl: string;
  chatType?: "private" | "group";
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
    const messageNodeMapRef = useRef<Map<string, HTMLDivElement>>(new Map());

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

    useEffect(() => {
      if (messages.length === 0) return;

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
        return;
      }

      // Subsequent updates: only auto-scroll when user is near the bottom.
      if (isNearBottom()) {
        scrollToBottom("smooth");
      }
    }, [messages]);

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

    return (
      <div
        ref={scrollContainerRef}
        style={{
          flex: 1,
          overflow: "auto",
          padding: "16px 20px",
        }}
      >
        {groupedMessages.map((group, groupIndex) => {
          const firstMsg = group[0];
          const showDate =
            groupIndex === 0 ||
            formatMessageDate(firstMsg.timestamp) !==
              formatMessageDate(groupedMessages[groupIndex - 1][0].timestamp);
          const isMyMessage = checkIsCurrentUser(firstMsg.sender.id);

          return (
            <div key={`group-${firstMsg.localId || firstMsg.id}`}>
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
                onReply={onReplyMessage}
                onJumpToMessage={handleJumpToMessage}
                registerMessageNode={registerMessageNode}
              />
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>
    );
  },
);
