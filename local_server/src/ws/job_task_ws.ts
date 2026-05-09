import { WebSocketServer } from "ws";
import logger from "../utils/logger";

// 截止日期提醒消息类型
export interface DeadlineReminderMessage {
  type: "DEADLINE_REMINDER";
  payload: {
    tasks: Array<{
      id: string;
      title: string;
      required_completion_at: string;
      deadline_status: "approaching" | "urgent" | "overdue";
      days_remaining: number;
    }>;
    summary: {
      approaching: number;
      urgent: number;
      overdue: number;
      total: number;
    };
    timestamp: string;
  };
}

// 循环任务提醒消息类型
export interface RecurringTaskReminderMessage {
  type: "RECURRING_TASK_REMINDER";
  payload: {
    notificationType: "task_created" | "reminder";
    task: {
      id: string;
      instanceId?: string;
      title: string;
      description?: string;
      task_content?: string;
      recurrence_type: string;
      priority?: string;
      popup_auto_close_seconds?: number;
      enable_popup_reminder: boolean;
    };
    scheduledAt: string;
    timestamp: string;
  };
}

export function createJobTaskWSS() {
  const wssJob = new WebSocketServer({ noServer: true });

  const userIdToClients = new Map<string, Set<any>>();

  const addClient = (userId: string, ws: any) => {
    const set = userIdToClients.get(userId) || new Set();
    set.add(ws);
    userIdToClients.set(userId, set);
  };

  const removeClient = (userId: string, ws: any) => {
    const set = userIdToClients.get(userId);
    if (!set) return;
    set.delete(ws);
    if (set.size === 0) userIdToClients.delete(userId);
  };

  const sendTo = (ws: any, message: unknown) => {
    try {
      if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(message));
    } catch (e) {
      logger.error("JobTask WS send error:", e);
    }
  };

  // 向指定用户发送消息
  const sendToUser = (userId: string, message: unknown) => {
    const clients = userIdToClients.get(userId);
    if (!clients) return;
    clients.forEach((ws) => sendTo(ws, message));
  };

  // 向所有连接的用户广播消息
  const broadcast = (message: unknown) => {
    userIdToClients.forEach((clients) => {
      clients.forEach((ws) => sendTo(ws, message));
    });
  };

  // 发送截止日期提醒给指定用户
  const sendDeadlineReminder = (
    userId: string,
    tasks: any[],
    summary: { approaching: number; urgent: number; overdue: number },
  ) => {
    const message: DeadlineReminderMessage = {
      type: "DEADLINE_REMINDER",
      payload: {
        tasks: tasks.map((t) => ({
          id: t.id,
          title: t.title,
          required_completion_at: t.required_completion_at,
          deadline_status: t.deadline_status,
          days_remaining: t.days_remaining,
        })),
        summary: {
          ...summary,
          total: summary.approaching + summary.urgent + summary.overdue,
        },
        timestamp: new Date().toISOString(),
      },
    };
    sendToUser(userId, message);
  };

  // 发送循环任务提醒给指定用户
  const sendRecurringTaskReminder = (
    userId: string,
    task: {
      id: string;
      instanceId?: string;
      title: string;
      description?: string;
      task_content?: string;
      recurrence_type: string;
      priority?: string;
      popup_auto_close_seconds?: number;
      enable_popup_reminder: boolean;
      type: "task_created" | "reminder";
    },
    scheduledAt: Date,
  ) => {
    const message: RecurringTaskReminderMessage = {
      type: "RECURRING_TASK_REMINDER",
      payload: {
        notificationType: task.type,
        task: {
          id: task.id,
          instanceId: task.instanceId,
          title: task.title,
          description: task.description,
          task_content: task.task_content,
          recurrence_type: task.recurrence_type,
          priority: task.priority,
          popup_auto_close_seconds: task.popup_auto_close_seconds,
          enable_popup_reminder: task.enable_popup_reminder,
        },
        scheduledAt: scheduledAt.toISOString(),
        timestamp: new Date().toISOString(),
      },
    };
    sendToUser(userId, message);
  };

  wssJob.on("connection", (ws: any, req: any) => {
    const url = new URL(req.url || "", `http://${req.headers.host}`);
    const userId = url.searchParams.get("user_id") || "unknown";

    addClient(userId, ws);

    sendTo(ws, {
      type: "JOB_TASK_WS_READY",
      payload: { ok: true, ts: Date.now() },
    });

    const heartbeat = setInterval(() => {
      sendTo(ws, { type: "HEARTBEAT", ts: new Date().toISOString() });
    }, 30000);

    ws.on("message", (msg: any) => {
      try {
        const data = JSON.parse(msg.toString());
        if (data?.type === "PING") sendTo(ws, { type: "PONG", ts: Date.now() });
        // 客户端请求截止日期提醒
        if (data?.type === "REQUEST_DEADLINE_REMINDER") {
          // 这里可以触发检查，但实际数据需要从服务端获取
          sendTo(ws, {
            type: "DEADLINE_REMINDER_ACK",
            payload: { received: true, ts: Date.now() },
          });
        }
      } catch {
        // ignore
      }
    });

    ws.on("close", () => {
      clearInterval(heartbeat);
      removeClient(userId, ws);
    });
  });

  // 返回 WebSocket 服务器及辅助函数
  return {
    wss: wssJob,
    sendToUser,
    broadcast,
    sendDeadlineReminder,
    sendRecurringTaskReminder,
    getConnectedUserIds: () => Array.from(userIdToClients.keys()),
  };
}
