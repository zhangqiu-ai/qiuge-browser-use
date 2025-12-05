export interface Notification {
  id: string;
  type:
    | "JOB_TASK_ASSIGNED"
    | "JOB_TASK_UPDATED"
    | "JOB_TASK_REASSIGNED"
    | "JOB_TASK_STATUS_UPDATE"
    | "DEADLINE_REMINDER"
    | "RECURRING_TASK_REMINDER"
    | "SYSTEM";
  title: string;
  description: string;
  timestamp: string;
  isRead: boolean;
  data?: any; // 额外的数据，比如任务ID等
}

export interface WebSocketStatus {
  connected: boolean;
  lastConnected?: string;
  lastDisconnected?: string;
  reconnectAttempts: number;
}

export interface NotificationState {
  notifications: Notification[];
  unreadCount: number;
  wsStatus: WebSocketStatus;

  addNotification: (
    notification: Omit<Notification, "id" | "timestamp" | "isRead">,
  ) => void;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  clearNotifications: () => void;
  updateWebSocketStatus: (status: Partial<WebSocketStatus>) => void;
}
