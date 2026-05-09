import config from "../../../config";

const { notificationKeys } = config.ipcKeys;

export interface NotificationData {
  id: string;
  title: string;
  content: string;
  type: "recurring_task" | "deadline" | "info" | "warning";
  taskId?: string;
  instanceId?: string;
  priority?: "low" | "medium" | "high" | "urgent";
  scheduledAt?: string;
  duration?: number;
}

export interface NotificationActionPayload {
  id: string;
  action: "accept" | "complete" | "skip" | "view" | "close";
  data?: NotificationData;
  actionData?: Record<string, unknown>;
}

export const notificationIpc = {
  /**
   * 显示通知弹窗
   */
  showNotification: async (data: NotificationData): Promise<boolean> => {
    return await window.ipcRenderer.invoke(
      notificationKeys.showNotification,
      data,
    );
  },

  /**
   * 隐藏指定通知
   */
  hideNotification: async (id: string): Promise<boolean> => {
    return await window.ipcRenderer.invoke(
      notificationKeys.hideNotification,
      id,
    );
  },

  /**
   * 隐藏所有通知
   */
  hideAllNotifications: async (): Promise<boolean> => {
    return await window.ipcRenderer.invoke(
      notificationKeys.hideAllNotifications,
    );
  },

  /**
   * 监听通知操作事件
   * 当用户在通知窗口点击按钮时触发
   */
  onNotificationAction: (
    callback: (payload: NotificationActionPayload) => void,
  ): (() => void) => {
    const handler = (_: unknown, payload: NotificationActionPayload) => {
      callback(payload);
    };
    window.ipcRenderer?.on("notification-action", handler);

    // 返回取消订阅函数
    return () => {
      window.ipcRenderer?.off("notification-action", handler);
    };
  },

  /**
   * 显示循环任务提醒通知
   * 便捷方法
   */
  showRecurringTaskReminder: async (options: {
    id: string;
    title: string;
    content: string;
    instanceId?: string;
    taskId?: string;
    priority?: "low" | "medium" | "high" | "urgent";
    scheduledAt?: string;
  }): Promise<boolean> => {
    return await window.ipcRenderer.invoke(notificationKeys.showNotification, {
      ...options,
      type: "recurring_task",
    });
  },

  /**
   * 显示截止日期提醒通知
   * 便捷方法
   */
  showDeadlineReminder: async (options: {
    id: string;
    title: string;
    content: string;
    taskId?: string;
    priority?: "low" | "medium" | "high" | "urgent";
    scheduledAt?: string;
  }): Promise<boolean> => {
    return await window.ipcRenderer.invoke(notificationKeys.showNotification, {
      ...options,
      type: "deadline",
    });
  },
};
