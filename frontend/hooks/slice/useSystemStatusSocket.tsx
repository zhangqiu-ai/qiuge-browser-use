import { useEffect, useRef, useCallback } from "react";
import { message } from "antd";
import { useAuthStore, useBackendServerStore } from "../../stores";
import config from "../../../config";
import { getEnvironment } from "../../common/utils/index";

interface SystemStatusMessage {
  type: string;
  payload: any;
}

interface SystemStatusSocketState {
  connected: boolean;
  lastConnected?: string;
  lastDisconnected?: string;
  reconnectAttempts: number;
}

export const useSystemStatusSocket = () => {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const currentUserId = useAuthStore((state) => state.userInfo?.id);
  const { initBackendServiceStatus } = useBackendServerStore();

  // 内部状态管理
  const statusRef = useRef<SystemStatusSocketState>({
    connected: false,
    reconnectAttempts: 0,
  });

  const connectWebSocket = useCallback(() => {
    if (!currentUserId) {
      console.warn(
        "SystemStatusSocket: User ID not available, skipping connection.",
      );
      return;
    }

    // 清理之前的重连定时器
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }

    // 如果已经有连接，先关闭
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.close();
    }

    const wsUrl = getEnvironment.getWebSocketUrl(
      config.apiPaths.system?.systemStatusWs || "",
      { user_id: currentUserId },
    );
    console.log("SystemStatusSocket URL:", wsUrl);

    try {
      wsRef.current = new WebSocket(wsUrl);

      wsRef.current.onopen = () => {
        console.log("SystemStatusSocket connected for user:", currentUserId);
        statusRef.current = {
          connected: true,
          lastConnected: new Date().toISOString(),
          reconnectAttempts: 0,
        };

        // 连接成功后立即检查后端状态
        initBackendServiceStatus();
      };

      wsRef.current.onmessage = (event) => {
        try {
          const msg: SystemStatusMessage = JSON.parse(event.data);
          console.log("Received SystemStatusSocket message:", msg);

          if (msg.type === "BACKEND_STATUS_UPDATE") {
            // 后端状态更新时刷新状态
            initBackendServiceStatus();
          } else if (msg.type === "SYSTEM_HEALTH_CHECK") {
            // 系统健康检查响应
            console.log("System health check response:", msg.payload);
          }
        } catch (e) {
          console.error("Failed to parse SystemStatusSocket message:", e);
        }
      };

      wsRef.current.onclose = (event) => {
        console.log(
          "SystemStatusSocket disconnected:",
          event.code,
          event.reason,
        );
        statusRef.current.connected = false;
        statusRef.current.lastDisconnected = new Date().toISOString();

        // 只有在非正常关闭时才显示警告和重连
        if (event.code !== 1000) {
          message.warning("系统状态监控连接断开，尝试重连...");

          // 增加重连次数
          statusRef.current.reconnectAttempts += 1;

          // 重连延迟：基础延迟 + 指数退避
          const baseDelay = 3000;
          const backoffDelay = Math.min(
            baseDelay * Math.pow(2, statusRef.current.reconnectAttempts - 1),
            30000,
          );

          reconnectTimeoutRef.current = setTimeout(() => {
            if (statusRef.current.reconnectAttempts <= 10) {
              connectWebSocket();
            } else {
              console.error(
                "SystemStatusSocket: Max reconnection attempts reached",
              );
              message.error("系统状态监控连接失败，请刷新页面");
            }
          }, backoffDelay);
        }
      };

      wsRef.current.onerror = (error) => {
        console.error("SystemStatusSocket error:", error);
        statusRef.current.connected = false;
        statusRef.current.lastDisconnected = new Date().toISOString();
      };
    } catch (error) {
      console.error("Failed to create SystemStatusSocket:", error);
    }
  }, [currentUserId, initBackendServiceStatus]);

  // 发送心跳消息
  const sendHeartbeat = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: "HEARTBEAT",
          timestamp: new Date().toISOString(),
        }),
      );
    }
  }, []);

  // 获取当前连接状态
  const getConnectionStatus = useCallback(() => {
    return {
      ...statusRef.current,
      wsReadyState: wsRef.current?.readyState,
    };
  }, []);

  useEffect(() => {
    connectWebSocket();

    // 设置心跳定时器
    const heartbeatInterval = setInterval(sendHeartbeat, 30000); // 每30秒发送心跳

    return () => {
      // 清理定时器
      clearInterval(heartbeatInterval);
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }

      // 正常关闭连接
      if (wsRef.current) {
        wsRef.current.close(1000, "Component unmounted");
      }
    };
  }, [connectWebSocket, sendHeartbeat]);

  return {
    getConnectionStatus,
    reconnect: connectWebSocket,
  };
};
