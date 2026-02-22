import { useEffect, useRef, useCallback } from "react";
import { message } from "antd";
import { useAuthStore, useChatStore } from "../../stores";
import config from "../../../config";
import { getEnvironment } from "../../common/utils/index";

interface WebSocketMessage {
  type: string;
  data: any;
}

export const useChatSocket = () => {
  const wsRef = useRef<WebSocket | null>(null);
  const { userInfo, token } = useAuthStore();
  const {
    handleIncomingMessage,
    fetchChatList,
    setCurrentChat,
    fetchMessages,
    updateUnreadCount,
  } = useChatStore();

  const connectWebSocket = useCallback(() => {
    if (!userInfo?.id || !token) {
      console.warn(
        "Chat WebSocket: User ID or token not available, skipping connection.",
      );
      return;
    }

    const wsUrl = getEnvironment.getWebSocketUrl(
      config.apiPaths.chat.chatWs || "",
      {
        user_id: userInfo.id,
        token: token,
      },
    );
    // console.log("Chat WebSocket URL:", wsUrl);

    wsRef.current = new WebSocket(wsUrl);

    wsRef.current.onopen = () => {
      console.log("Chat WebSocket connected for user:", userInfo.id);
      // message.success("聊天服务已连接");
    };

    wsRef.current.onmessage = (event) => {
      try {
        const msg: WebSocketMessage = JSON.parse(event.data);
        // console.log("Received Chat WebSocket message:", msg);

        if (msg.type === "new_message") {
          // 处理新消息
          console.log("开始处理新消息。。。。。。。");
          handleIncomingMessage(msg.data);
        } else if (msg.type === "chat_list_refresh") {
          const reason = msg.data?.reason;
          const groupName = msg.data?.group_name || "群聊";
          const groupId = msg.data?.group_id;
          const operatorId = msg.data?.operator_id;
          const currentUserId = userInfo?.id;

          const jumpToGroupChat = () => {
            if (!groupId) return;
            void (async () => {
              await fetchChatList();
              const target = useChatStore
                .getState()
                .chats.find(
                  (chat) => chat.id === groupId && chat.type === "group",
                );
              if (!target) return;
              setCurrentChat(groupId);
              await fetchMessages(groupId, "group");
            })();
          };

          if (reason === "group_created" && operatorId !== currentUserId) {
            message.info({
              content: `你已加入群聊：${groupName}（点击进入）`,
              duration: 4,
              onClick: jumpToGroupChat,
            });
          } else if (
            reason === "group_members_added" &&
            operatorId !== currentUserId
          ) {
            message.info({
              content: `你被邀请加入群聊：${groupName}（点击进入）`,
              duration: 4,
              onClick: jumpToGroupChat,
            });
          } else if (reason === "group_members_removed") {
            message.warning({
              content: `你已被移出群聊：${groupName}`,
              duration: 3,
            });
          } else if (reason === "group_dissolved") {
            message.warning({
              content: `群聊已解散：${groupName}`,
              duration: 4,
            });
          }

          void fetchChatList();
        } else if (msg.type === "unread_count_update") {
          updateUnreadCount(msg.data?.chat_id, msg.data?.unread_count || 0);
        } else if (msg.type === "message_sent") {
          // 消息发送成功确认
          // console.log("✅ 消息发送成功:", msg.data);
        } else if (msg.type === "message_send_failed") {
          // 消息发送失败
          console.error("❌ 消息发送失败:", msg.data);
          message.error(`消息发送失败: ${msg.data.error}`);
        } else if (msg.type === "connection_established") {
          // 连接建立确认
          console.log("🔗 聊天WebSocket连接已建立:", msg.data);
        } else if (msg.type === "pong") {
          // 心跳响应
          // console.log("💓 收到心跳响应");
        }
      } catch (e) {
        console.error("Failed to parse Chat WebSocket message:", e);
      }
    };

    wsRef.current.onclose = (event) => {
      console.log("Chat WebSocket disconnected:", event.code, event.reason);
      // message.warning("聊天服务已断开，尝试重连...");

      // 重连
      setTimeout(() => {
        connectWebSocket();
      }, 3000);
    };

    wsRef.current.onerror = (error) => {
      console.error("Chat WebSocket error:", error);
      message.error("聊天服务连接错误");
      wsRef.current?.close();
    };
  }, [
    userInfo?.id,
    token,
    handleIncomingMessage,
    fetchChatList,
    setCurrentChat,
    fetchMessages,
    updateUnreadCount,
  ]);

  // 发送消息
  const sendMessage = useCallback(
    (messageData: {
      receiver_id?: string;
      group_id?: string;
      content: string;
      message_type?: string;
      local_id?: string;
    }) => {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: "send_message",
            data: messageData,
          }),
        );
        return true;
      }
      return false;
    },
    [],
  );

  // 发送心跳
  const sendHeartbeat = useCallback(() => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: "ping",
          data: { timestamp: Date.now() },
        }),
      );
    }
  }, []);

  useEffect(() => {
    connectWebSocket();

    // 设置心跳
    const heartbeatInterval = setInterval(sendHeartbeat, 30000);

    return () => {
      clearInterval(heartbeatInterval);
      wsRef.current?.close();
    };
  }, [connectWebSocket, sendHeartbeat]);

  return {
    sendMessage,
    isConnected: wsRef.current?.readyState === WebSocket.OPEN,
  };
};
