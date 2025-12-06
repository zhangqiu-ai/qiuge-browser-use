import { useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { message, notification } from "antd";
import {
  useAuthStore,
  useJobTasksStore,
  useNotificationStore,
} from "../../stores";
import config from "../../../config";
import { JobTask } from "../../api/slice/job-task/types";
import { getEnvironment } from "../../common/utils/index";
import { notificationIpc } from "../../ipc";

interface WebSocketMessage {
  type: string;
  payload: any;
}

export const useJobTaskSocket = () => {
  const wsRef = useRef<WebSocket | null>(null);
  const navigate = useNavigate();
  const currentUserId = useAuthStore((state) => state.userInfo?.id);
  const fetchJobTasks = useJobTasksStore((state) => state.fetchJobTasks);
  const fetchUnread = useJobTasksStore((state) => state.fetchUnread);
  const queryParams = useJobTasksStore((state) => state.queryParams);
  const { addNotification, updateWebSocketStatus } = useNotificationStore();

  const connectWebSocket = useCallback(() => {
    if (!currentUserId) {
      console.warn("WebSocket: User ID not available, skipping connection.");
      return;
    }

    const wsUrl = getEnvironment.getWebSocketUrl(
      config.apiPaths.JobTask.jobTaskWs || "",
      { user_id: currentUserId },
    );
    // console.log("WebSocket URL:", wsUrl);
    wsRef.current = new WebSocket(wsUrl);

    wsRef.current.onopen = () => {
      // console.log("WebSocket connected for user:", currentUserId);
      // message.success("任务通知服务已连接");
      updateWebSocketStatus({
        connected: true,
        lastConnected: new Date().toISOString(),
        reconnectAttempts: 0,
      });
      fetchUnread(); // Fetch unread tasks on connection
    };

    wsRef.current.onmessage = (event) => {
      try {
        const msg: WebSocketMessage = JSON.parse(event.data);
        // console.log("Received WebSocket message:", msg);

        if (msg.type === "JOB_TASK_ASSIGNED") {
          const task: JobTask = msg.payload;

          // Add to notification store
          addNotification({
            type: msg.type,
            title: "新任务分配",
            description: `您有一个新任务：${task.title} - ${task.task_content}`,
            data: { taskId: task.id },
          });

          // Show antd notification
          notification.info({
            message: "新任务分配",
            description: `您有一个新任务：${task.title} - ${task.task_content}`,
            duration: 30, // 不会自动关闭
            onClick: () => {
              // TODO: Navigate to task details or open modal
              // console.log("Notification Clicked:", task.id);
            },
          });

          fetchJobTasks(queryParams); // Refresh task list
          fetchUnread(); // Refresh unread count
        } else if (msg.type === "JOB_TASK_UPDATED") {
          const payload = msg.payload;

          // Add to notification store
          addNotification({
            type: msg.type,
            title: "任务更新",
            description: `任务 "${payload.title}" 已被 ${payload.updaterName} 更新`,
            data: { taskId: payload.id },
          });

          // Show antd notification
          notification.info({
            message: "任务更新",
            description: `任务 "${payload.title}" 已被 ${payload.updaterName} 更新`,
            duration: 5,
            onClick: () => {
              // TODO: Navigate to task details or open modal
              // console.log("Notification Clicked:", payload.id);
            },
          });

          fetchJobTasks(queryParams); // Refresh task list
          fetchUnread(); // Refresh unread count
        } else if (msg.type === "JOB_TASK_REASSIGNED") {
          const payload = msg.payload;

          // Add to notification store
          addNotification({
            type: msg.type,
            title: "任务重新分配",
            description:
              payload.message || `任务 "${payload.title}" 的负责人已变更`,
            data: { taskId: payload.id },
          });

          // Show antd notification
          notification.warning({
            message: "任务重新分配",
            description:
              payload.message || `任务 "${payload.title}" 的负责人已变更`,
            duration: 30,
            onClick: () => {
              // TODO: Navigate to task details or open modal
              // console.log("Notification Clicked:", payload.id);
            },
          });

          fetchJobTasks(queryParams); // Refresh task list
          fetchUnread(); // Refresh unread count
        } else if (msg.type === "JOB_TASK_STATUS_UPDATE") {
          const { taskId, newStatus, oldStatus, updaterName } = msg.payload;

          // Add to notification store
          addNotification({
            type: msg.type,
            title: "任务状态更新",
            description: `${updaterName} 将任务的状态从 ${oldStatus} 更新为 ${newStatus}`,
            data: { taskId },
          });

          // Show antd notification
          notification.info({
            message: "任务状态更新",
            description: `${updaterName} 将任务的状态从 ${oldStatus} 更新为 ${newStatus}`,
            duration: 5,
          });

          fetchJobTasks(queryParams); // Refresh task list
          fetchUnread(); // Refresh unread count
        } else if (msg.type === "DEADLINE_REMINDER") {
          // 处理截止日期提醒
          const { tasks, summary, timestamp } = msg.payload;
          console.log("[WebSocket] Received DEADLINE_REMINDER:", {
            tasks,
            summary,
            timestamp,
          });

          // 构建提醒描述
          const parts: string[] = [];
          if (summary.overdue > 0) {
            parts.push(`${summary.overdue} 个已逾期`);
          }
          if (summary.urgent > 0) {
            parts.push(`${summary.urgent} 个紧急`);
          }
          if (summary.approaching > 0) {
            parts.push(`${summary.approaching} 个临近截止`);
          }
          const description = parts.join("，");

          if (summary.total > 0) {
            // Add to notification store
            addNotification({
              type: msg.type,
              title: "截止日期提醒",
              description: `您有 ${summary.total} 个任务需要关注：${description}`,
              data: { tasks, summary },
            });

            // 根据紧急程度选择通知类型
            if (summary.overdue > 0) {
              notification.error({
                message: "任务逾期提醒",
                description: `您有 ${summary.overdue} 个任务已逾期，请尽快处理！`,
                duration: 5, // 不自动关闭
              });
            } else if (summary.urgent > 0) {
              notification.warning({
                message: "任务紧急提醒",
                description: `您有 ${summary.urgent} 个任务即将到期，请及时处理！`,
                duration: 5, // 不自动关闭
              });
            } else if (summary.approaching > 0) {
              notification.info({
                message: "任务截止提醒",
                description: `您有 ${summary.approaching} 个任务临近截止日期`,
                duration: 10,
              });
            }
          }
        } else if (msg.type === "RECURRING_TASK_REMINDER") {
          // 处理循环任务提醒
          const { notificationType, task, scheduledAt } = msg.payload;
          console.log("[WebSocket] Received RECURRING_TASK_REMINDER:", {
            notificationType,
            task,
            scheduledAt,
          });

          // 添加到通知 store
          addNotification({
            type: msg.type,
            title:
              notificationType === "task_created"
                ? "循环任务已触发"
                : "循环任务提醒",
            description: task.title,
            data: { task, scheduledAt },
          });

          // 如果启用了弹窗提醒，调用 IPC 显示桌面弹窗
          if (task.enable_popup_reminder) {
            try {
              const notificationId = task.instanceId
                ? `recurring-${task.id}-${task.instanceId}`
                : `recurring-${task.id}-${Date.now()}`;

              // 计算弹窗显示时长：0表示永不关闭，否则使用配置的秒数
              const autoCloseSeconds = task.popup_auto_close_seconds ?? 10;
              const duration =
                autoCloseSeconds === 0 ? 0 : autoCloseSeconds * 1000;

              notificationIpc.showNotification({
                id: notificationId,
                title: task.title,
                content:
                  task.task_content ||
                  task.description ||
                  (notificationType === "task_created"
                    ? "您有一个循环任务需要处理"
                    : "循环任务即将开始"),
                type: "recurring_task",
                taskId: task.id,
                instanceId: task.instanceId,
                priority:
                  (task.priority as "low" | "medium" | "high" | "urgent") ||
                  "medium",
                scheduledAt: scheduledAt,
                duration,
              });
            } catch (error) {
              console.error(
                "[WebSocket] Failed to show notification popup:",
                error,
              );
              // 降级到 antd notification
              notification.info({
                message:
                  notificationType === "task_created"
                    ? "循环任务已触发"
                    : "循环任务提醒",
                description: task.title,
                duration: 8,
              });
            }
          } else {
            // 不启用弹窗提醒时使用 antd notification
            notification.info({
              message:
                notificationType === "task_created"
                  ? "循环任务已触发"
                  : "循环任务提醒",
              description: task.title,
              duration: 5,
            });
          }
        }
      } catch (e) {
        console.error("Failed to parse WebSocket message:", e);
      }
    };

    wsRef.current.onclose = (event) => {
      console.log("WebSocket disconnected:", event.code, event.reason);
      // message.warning("任务通知服务已断开，尝试重连...");
      updateWebSocketStatus({
        connected: false,
        lastDisconnected: new Date().toISOString(),
      });
      // Reconnect after a delay
      setTimeout(() => {
        updateWebSocketStatus({
          reconnectAttempts:
            (useNotificationStore.getState().wsStatus.reconnectAttempts || 0) +
            1,
        });
        connectWebSocket();
      }, 3000);
    };

    wsRef.current.onerror = (error) => {
      console.error("WebSocket error:", error);
      message.error("任务通知服务连接错误");
      updateWebSocketStatus({
        connected: false,
        lastDisconnected: new Date().toISOString(),
      });
      wsRef.current?.close();
    };
  }, [
    currentUserId,
    fetchJobTasks,
    fetchUnread,
    queryParams,
    addNotification,
    updateWebSocketStatus,
  ]);

  // 监听通知操作回调
  useEffect(() => {
    const unsubscribe = notificationIpc.onNotificationAction((payload) => {
      console.log("[Notification] Action received:", payload);

      // 处理循环任务相关操作
      if (payload.data?.type === "recurring_task") {
        if (payload.action === "accept") {
          // TODO: 调用接受任务 API
          message.success("任务已接受");
        } else if (payload.action === "skip") {
          // TODO: 调用跳过任务 API
          message.info("任务已跳过");
        } else if (payload.action === "view") {
          // 导航到循环任务页面
          const taskId = payload.data?.taskId;
          if (taskId) {
            navigate(`/job-tasks/recurring?taskId=${taskId}`);
          } else {
            navigate("/job-tasks/recurring");
          }
        }
      }

      // 刷新数据
      fetchJobTasks(queryParams);
      fetchUnread();
    });

    return () => {
      unsubscribe?.();
    };
  }, [fetchJobTasks, fetchUnread, queryParams]);

  useEffect(() => {
    connectWebSocket();

    return () => {
      wsRef.current?.close();
    };
  }, [connectWebSocket]);
};
