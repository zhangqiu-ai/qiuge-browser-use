import { useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { message, notification } from "antd";
import {
  useAuthStore,
  useJobTasksStore,
  useNotificationStore,
  useReminderSettingsStore,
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
  const fetchJobTasksTreeWithArchived = useJobTasksStore(
    (state) => state.fetchJobTasksTreeWithArchived,
  );
  const queryParams = useJobTasksStore((state) => state.queryParams);
  const { addNotification, updateWebSocketStatus } = useNotificationStore();

  // 使用全局store，所有组件共享同一个状态
  const reminderSettings = useReminderSettingsStore((state) => state.settings);
  const loadReminderSettings = useReminderSettingsStore(
    (state) => state.loadSettings,
  );

  // 使用 ref 保存最新的 reminderSettings，避免作为依赖导致 WebSocket 重连
  const reminderSettingsRef = useRef(reminderSettings);
  const queryParamsRef = useRef(queryParams);
  const reconnectTimerRef = useRef<number | null>(null);
  const intentionalCloseRef = useRef(false);

  // 初始化时加载提醒设置
  useEffect(() => {
    loadReminderSettings();
  }, [loadReminderSettings]);

  // 同步最新的设置到 ref，不触发 WebSocket 重连
  useEffect(() => {
    reminderSettingsRef.current = reminderSettings;
    console.log("[JobTaskSocket] reminderSettings 已更新:", reminderSettings);
  }, [reminderSettings]);

  useEffect(() => {
    queryParamsRef.current = queryParams;
  }, [queryParams]);

  const refreshTaskData = useCallback(() => {
    void fetchJobTasks(queryParamsRef.current);
    void fetchJobTasksTreeWithArchived(true);
    void fetchUnread();
  }, [fetchJobTasks, fetchJobTasksTreeWithArchived, fetchUnread]);

  // 防止短时间内重复处理同一个提醒
  const lastDeadlineReminderRef = useRef<{
    timestamp: number;
    summaryKey: string;
  } | null>(null);

  // 播放声音提醒（从 ref 读取最新设置）
  const playNotificationSound = useCallback(() => {
    const settings = reminderSettingsRef.current;
    if (settings.enableSoundAlert) {
      try {
        const audio = new Audio("/notification.mp3");
        audio.volume = 0.5;
        audio.play().catch((err) => {
          console.debug(
            "[Notification] 声音播放失败（可能是文件不存在）:",
            err.message,
          );
        });
      } catch (error) {
        console.debug("[Notification] 创建音频失败:", error);
      }
    }
  }, []);

  // 显示 Antd 通知（降级方案，从 ref 读取最新设置）
  const showAntdDeadlineNotification = useCallback(
    (summary: { overdue: number; urgent: number; approaching: number }) => {
      const settings = reminderSettingsRef.current;
      const duration =
        settings.popupAutoCloseSeconds === 0
          ? 0
          : settings.popupAutoCloseSeconds;

      // 根据紧急程度选择通知类型
      if (summary.overdue > 0) {
        notification.error({
          message: "任务逾期提醒",
          description: `您有 ${summary.overdue} 个任务已逾期，请尽快处理！`,
          duration,
        });
      } else if (summary.urgent > 0) {
        notification.warning({
          message: "任务紧急提醒",
          description: `您有 ${summary.urgent} 个任务即将到期，请及时处理！`,
          duration,
        });
      } else if (summary.approaching > 0) {
        notification.info({
          message: "任务截止提醒",
          description: `您有 ${summary.approaching} 个任务临近截止日期`,
          duration,
        });
      }

      // 播放声音
      if (settings.enableSoundAlert) {
        playNotificationSound();
      }
    },
    [playNotificationSound],
  );

  const connectWebSocket = useCallback(() => {
    if (!currentUserId) {
      console.warn("WebSocket: User ID not available, skipping connection.");
      return;
    }

    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }

    intentionalCloseRef.current = false;

    if (
      wsRef.current &&
      (wsRef.current.readyState === WebSocket.OPEN ||
        wsRef.current.readyState === WebSocket.CONNECTING)
    ) {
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

          refreshTaskData();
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

          refreshTaskData();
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

          refreshTaskData();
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

          refreshTaskData();
        } else if (msg.type === "DEADLINE_REMINDER") {
          // 处理截止日期提醒
          const { tasks, summary, timestamp } = msg.payload;
          console.log("[WebSocket] Received DEADLINE_REMINDER:", {
            tasks,
            summary,
            timestamp,
          });

          // 防抖：检查是否在1秒内收到相同的提醒
          const summaryKey = `${summary.overdue}-${summary.urgent}-${summary.approaching}`;
          const now = Date.now();

          if (
            lastDeadlineReminderRef.current &&
            lastDeadlineReminderRef.current.summaryKey === summaryKey &&
            now - lastDeadlineReminderRef.current.timestamp < 1000
          ) {
            console.log("[WebSocket] ⏭️ 跳过重复的提醒（1秒内）");
            return;
          }

          // 更新最后一次提醒的时间戳
          lastDeadlineReminderRef.current = { timestamp: now, summaryKey };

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

            // 从 ref 获取最新的提醒设置
            const settings = reminderSettingsRef.current;

            console.log("[Notification] 提醒设置状态:", {
              enablePopupReminder: settings.enablePopupReminder,
              popupAutoCloseSeconds: settings.popupAutoCloseSeconds,
              enableSoundAlert: settings.enableSoundAlert,
              fullSettings: settings,
            });

            // 检查用户是否启用了弹窗提醒
            if (settings.enablePopupReminder) {
              console.log("[Notification] ✅ 弹窗提醒已启用，准备显示桌面弹窗");
              // 使用 Electron IPC 显示桌面弹窗
              try {
                const notificationId = `deadline-reminder-${Date.now()}`;
                const duration =
                  settings.popupAutoCloseSeconds === 0
                    ? 0
                    : settings.popupAutoCloseSeconds * 1000;

                // 确定优先级
                let priority: "low" | "medium" | "high" | "urgent" = "medium";
                if (summary.overdue > 0) {
                  priority = "urgent";
                } else if (summary.urgent > 0) {
                  priority = "high";
                }

                console.log("[Notification] Showing deadline notification:", {
                  id: notificationId,
                  duration,
                  popupAutoCloseSeconds: settings.popupAutoCloseSeconds,
                  priority,
                });

                notificationIpc.showNotification({
                  id: notificationId,
                  title: "截止日期提醒",
                  content: `您有 ${summary.total} 个任务需要关注：${description}`,
                  type: "deadline",
                  priority,
                  duration,
                });

                // 播放声音
                playNotificationSound();
              } catch (error) {
                console.error(
                  "[WebSocket] Failed to show notification popup:",
                  error,
                );
                // 降级到 antd notification
                showAntdDeadlineNotification(summary);
              }
            } else {
              console.log(
                "[Notification] ❌ 弹窗提醒已关闭，使用 antd notification",
              );
              // 不启用弹窗时使用 antd notification
              showAntdDeadlineNotification(summary);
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

              // #region agent log
              fetch(
                "http://127.0.0.1:7287/ingest/8c38877b-b50e-407c-8bb1-d4cf9113fb90",
                {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    "X-Debug-Session-Id": "3324eb",
                  },
                  body: JSON.stringify({
                    sessionId: "3324eb",
                    runId: "pre-fix",
                    hypothesisId: "H9",
                    location:
                      "frontend/hooks/slice/useJobTaskSocket.tsx:RECURRING_TASK_REMINDER",
                    message:
                      "computed recurring notification duration in renderer",
                    data: {
                      taskId: task.id,
                      instanceId: task.instanceId,
                      enablePopupReminder: task.enable_popup_reminder,
                      popupAutoCloseSeconds: task.popup_auto_close_seconds,
                      computedDuration: duration,
                    },
                    timestamp: Date.now(),
                  }),
                },
              ).catch(() => {});
              // #endregion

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
      wsRef.current = null;
      // message.warning("任务通知服务已断开，尝试重连...");
      updateWebSocketStatus({
        connected: false,
        lastDisconnected: new Date().toISOString(),
      });
      if (intentionalCloseRef.current) {
        return;
      }
      // Reconnect after a delay
      reconnectTimerRef.current = window.setTimeout(() => {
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
    fetchUnread,
    addNotification,
    updateWebSocketStatus,
    playNotificationSound,
    showAntdDeadlineNotification,
    refreshTaskData,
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
      refreshTaskData();
    });

    return () => {
      unsubscribe?.();
    };
  }, [fetchUnread, navigate, refreshTaskData]);

  useEffect(() => {
    connectWebSocket();

    return () => {
      intentionalCloseRef.current = true;
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [connectWebSocket]);
};
