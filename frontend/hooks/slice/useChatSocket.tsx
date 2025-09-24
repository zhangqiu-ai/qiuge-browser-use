import { useEffect, useRef, useCallback } from "react";
import { message } from "antd";
import { useAuthStore, useChatStore } from "../../stores";

interface WebSocketMessage {
  type: string;
  data: any;
}

export const useChatSocket = () => {
  const wsRef = useRef<WebSocket | null>(null);
  const { userInfo, token } = useAuthStore();
  const { handleIncomingMessage } = useChatStore();

  const connectWebSocket = useCallback(() => {
    if (!userInfo?.id || !token) {
      console.warn(
        "Chat WebSocket: User ID or token not available, skipping connection.",
      );
      return;
    }

    // 构建WebSocket URL，仿照JobTask模式
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    let host: string;
    if (
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1"
    ) {
      host = `${window.location.hostname}:8000`;
    } else {
      host = window.location.host;
    }

    const wsUrl = `${protocol}//${host}/api/v1/chat/ws?user_id=${encodeURIComponent(userInfo.id)}&token=${encodeURIComponent(token)}`;
    console.log("Chat WebSocket URL:", wsUrl);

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
  }, [userInfo?.id, token, handleIncomingMessage]);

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
