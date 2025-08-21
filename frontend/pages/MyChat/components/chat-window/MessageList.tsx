import { memo, useRef, useEffect } from "react";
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
}

export const MessageList = memo<MessageListProps>(
  ({
    messages,
    currentUserAvatarUrl,
    chatType = "private",
    userInfo,
    isCurrentUser,
  }) => {
    // 默认的判断当前用户函数
    const defaultIsCurrentUser = (senderId: string) => {
      // 这里可以从 useAuthStore 获取当前用户信息
      return userInfo?.id === senderId;
    };

    const checkIsCurrentUser = isCurrentUser || defaultIsCurrentUser;
    const messagesEndRef = useRef<HTMLDivElement>(null);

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

    // 滚动到底部
    const scrollToBottom = () => {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
      scrollToBottom();
    }, [messages]);

    return (
      <div
        style={{
          flex: 1,
          overflow: "auto",
          padding: "16px 20px",
        }}
      >
        {messages.map((msg, index) => {
          const showDate =
            index === 0 ||
            formatMessageDate(msg.timestamp) !==
              formatMessageDate(messages[index - 1]?.timestamp);
          const isMyMessage = checkIsCurrentUser(msg.sender.id);

          return (
            <div key={msg.id}>
              {/* 日期分隔符 */}
              {showDate && formatMessageDate(msg.timestamp) && (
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
                    {formatMessageDate(msg.timestamp)}
                  </Text>
                </div>
              )}

              {/* 消息 */}
              <MessageItem
                message={msg}
                isMyMessage={isMyMessage}
                currentUserAvatarUrl={currentUserAvatarUrl}
                userInfo={userInfo}
                formatMessageTime={formatMessageTime}
                chatType={chatType}
              />
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>
    );
  },
);
