import { useEffect, useRef, useCallback } from "react";
import { message, notification } from "antd";
import {
  useAuthStore,
  useJobTasksStore,
  useNotificationStore,
} from "../../stores";
import config from "../../../config";
import { JobTask } from "../../api/slice/job-task/types";
import { getEnvironment } from "../../common/utils/index";

interface WebSocketMessage {
  type: string;
  payload: any;
}

export const useJobTaskSocket = () => {
  const wsRef = useRef<WebSocket | null>(null);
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
            duration: 0, // 不会自动关闭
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
            duration: 0,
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
        }
      } catch (e) {
        console.error("Failed to parse WebSocket message:", e);
      }
    };

    wsRef.current.onclose = (event) => {
      console.log("WebSocket disconnected:", event.code, event.reason);
      message.warning("任务通知服务已断开，尝试重连...");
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

  useEffect(() => {
    connectWebSocket();

    return () => {
      wsRef.current?.close();
    };
  }, [connectWebSocket]);
};
