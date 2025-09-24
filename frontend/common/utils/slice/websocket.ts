import { message as antdMessage } from "antd";

export interface WebSocketMessage {
  type: string;
  data: any;
  timestamp?: string;
}

export class WebSocketManager {
  private ws: WebSocket | null = null;
  private url: string;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectInterval = 1000; // 1秒
  private heartbeatInterval: NodeJS.Timeout | null = null;
  private isConnecting = false;
  private messageHandlers: Map<string, (data: any) => void> = new Map();
  private eventHandlers: Map<string, (event?: any) => void> = new Map();
  constructor(url: string) {
    this.url = url;
    // token参数保留用于API兼容性，但在当前实现中URL已包含token
  }

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (
        this.isConnecting ||
        (this.ws && this.ws.readyState === WebSocket.CONNECTING)
      ) {
        console.log("🔄 WebSocket 已在连接中，跳过重复连接");
        return;
      }

      this.isConnecting = true;

      try {
        // URL已经在initWebSocketManager中构建好了，直接使用
        console.log("🔗 尝试连接 Chat WebSocket:", this.url);
        this.ws = new WebSocket(this.url);

        this.ws.onopen = (event) => {
          console.log("WebSocket连接已建立");
          this.isConnecting = false;
          this.reconnectAttempts = 0;
          this.startHeartbeat();
          this.emit("open", event);
          resolve();
        };

        this.ws.onmessage = (event) => {
          try {
            const message: WebSocketMessage = JSON.parse(event.data);
            this.handleMessage(message);
          } catch (error) {
            console.error("解析WebSocket消息失败:", error);
          }
        };

        this.ws.onclose = (event) => {
          console.log("WebSocket连接已关闭:", event.code, event.reason);
          this.isConnecting = false;
          this.stopHeartbeat();
          this.emit("close", event);

          // 自动重连
          if (
            event.code !== 1000 &&
            this.reconnectAttempts < this.maxReconnectAttempts
          ) {
            this.scheduleReconnect();
          }
        };

        this.ws.onerror = (event) => {
          console.error("❌ WebSocket连接错误:", event);
          console.error("错误详情:", {
            url: this.url,
            readyState: this.ws?.readyState,
            protocol: this.ws?.protocol,
            extensions: this.ws?.extensions,
          });
          this.isConnecting = false;
          this.emit("error", event);
          reject(event);
        };
      } catch (error) {
        this.isConnecting = false;
        reject(error);
      }
    });
  }

  disconnect(): void {
    if (this.ws) {
      this.stopHeartbeat();
      this.ws.close(1000, "User disconnect");
      this.ws = null;
    }
  }

  send(message: WebSocketMessage): boolean {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify(message));
        return true;
      } catch (error) {
        console.error("发送WebSocket消息失败:", error);
        return false;
      }
    }
    return false;
  }

  // 发送聊天消息
  sendChatMessage(data: {
    receiver_id?: string;
    group_id?: string;
    content: string;
    message_type?: string;
    task_id?: string;
    local_id?: string;
  }): boolean {
    return this.send({
      type: "send_message",
      data,
    });
  }

  // 标记消息已读
  markMessagesAsRead(messageIds: string[]): boolean {
    return this.send({
      type: "mark_read",
      data: { message_ids: messageIds },
    });
  }

  // 加入群组
  joinGroup(groupId: string): boolean {
    return this.send({
      type: "join_group",
      data: { group_id: groupId },
    });
  }

  // 离开群组
  leaveGroup(groupId: string): boolean {
    return this.send({
      type: "leave_group",
      data: { group_id: groupId },
    });
  }

  // 发送输入状态
  sendTypingStatus(
    chatId: string,
    chatType: string,
    isTyping: boolean,
  ): boolean {
    return this.send({
      type: "typing",
      data: {
        chat_id: chatId,
        chat_type: chatType,
        is_typing: isTyping,
      },
    });
  }

  // 注册消息处理器
  onMessage(type: string, handler: (data: any) => void): void {
    this.messageHandlers.set(type, handler);
  }

  // 移除消息处理器
  offMessage(type: string): void {
    this.messageHandlers.delete(type);
  }

  // 注册事件处理器
  on(event: string, handler: (event?: any) => void): void {
    this.eventHandlers.set(event, handler);
  }

  // 移除事件处理器
  off(event: string): void {
    this.eventHandlers.delete(event);
  }

  // 获取连接状态
  getReadyState(): number {
    return this.ws ? this.ws.readyState : WebSocket.CLOSED;
  }

  // 是否已连接
  isConnected(): boolean {
    return this.ws ? this.ws.readyState === WebSocket.OPEN : false;
  }

  private handleMessage(message: WebSocketMessage): void {
    const handler = this.messageHandlers.get(message.type);
    if (handler) {
      handler(message.data);
    } else {
      // 默认处理一些系统消息
      switch (message.type) {
        case "connection_established":
          console.log("WebSocket连接建立确认:", message.data);
          break;
        case "error":
          console.error("WebSocket服务器错误:", message.data);
          // 使用 antd 的 message 组件显示错误
          antdMessage.error(message.data.message || "服务器错误");
          break;
        case "pong":
          // 心跳响应，不需要处理
          break;
        default:
          console.log("未处理的WebSocket消息:", message);
      }
    }
  }

  private emit(event: string, data?: any): void {
    const handler = this.eventHandlers.get(event);
    if (handler) {
      handler(data);
    }
  }

  private startHeartbeat(): void {
    this.heartbeatInterval = setInterval(() => {
      if (this.isConnected()) {
        this.send({
          type: "ping",
          data: { timestamp: Date.now() },
        });
      }
    }, 30000); // 30秒心跳
  }

  private stopHeartbeat(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  private scheduleReconnect(): void {
    this.reconnectAttempts++;
    const delay =
      this.reconnectInterval * Math.pow(2, this.reconnectAttempts - 1); // 指数退避

    console.log(
      `将在 ${delay}ms 后尝试重连... (${this.reconnectAttempts}/${this.maxReconnectAttempts})`,
    );

    setTimeout(() => {
      if (this.reconnectAttempts <= this.maxReconnectAttempts) {
        this.connect().catch(() => {
          // 重连失败，继续下一次重连
        });
      } else {
        console.error("WebSocket重连失败，已达到最大重连次数");
        antdMessage.error("网络连接已断开，请刷新页面重试");
      }
    }, delay);
  }
}

// 全局WebSocket管理器实例
let wsManager: WebSocketManager | null = null;

export const getWebSocketManager = (): WebSocketManager | null => {
  return wsManager;
};

export const initWebSocketManager = (
  token: string,
  userId: string,
): WebSocketManager => {
  // 构建WebSocket URL - 采用JobTask的模式
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";

  // 检查当前页面的端口，如果是开发环境则使用后端端口
  let host: string;
  if (
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1"
  ) {
    // 开发环境，指向后端端口
    host = `${window.location.hostname}:8000`;
  } else {
    // 生产环境，使用当前主机
    host = window.location.host;
  }

  // 使用查询参数方式，类似JobTask
  const wsUrl = `${protocol}//${host}/api/v1/chat/ws?user_id=${encodeURIComponent(userId)}&token=${encodeURIComponent(token)}`;

  console.log("🔗 Chat WebSocket URL:", wsUrl);

  wsManager = new WebSocketManager(wsUrl);
  return wsManager;
};

export const destroyWebSocketManager = (): void => {
  if (wsManager) {
    wsManager.disconnect();
    wsManager = null;
  }
};
