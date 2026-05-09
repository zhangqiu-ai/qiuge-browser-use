import { useEffect, useState, useCallback } from "react";
import "./styles.css";

interface NotificationData {
  id: string;
  title: string;
  content: string;
  type: "recurring_task" | "deadline" | "info" | "warning";
  taskId?: string;
  instanceId?: string;
  priority?: "low" | "medium" | "high" | "urgent";
  scheduledAt?: string;
}

const priorityConfig = {
  low: {
    bg: "linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)",
    border: "#0ea5e9",
    icon: "📋",
    label: "普通",
  },
  medium: {
    bg: "linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)",
    border: "#f59e0b",
    icon: "⚡",
    label: "中等",
  },
  high: {
    bg: "linear-gradient(135deg, #fff7ed 0%, #ffedd5 100%)",
    border: "#f97316",
    icon: "🔥",
    label: "重要",
  },
  urgent: {
    bg: "linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%)",
    border: "#ef4444",
    icon: "🚨",
    label: "紧急",
  },
};

const typeLabels = {
  recurring_task: "循环任务提醒",
  deadline: "截止日期提醒",
  info: "信息通知",
  warning: "警告通知",
};

const NotificationWindow = () => {
  const [data, setData] = useState<NotificationData | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const DEBUG_RUN_ID = "pre-fix";

  useEffect(() => {
    console.log(
      "[NotificationWindow] 组件挂载, ipcRenderer:",
      !!window.ipcRenderer,
    );

    const handleVisibilityChange = () => {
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
            runId: DEBUG_RUN_ID,
            hypothesisId: "H6",
            location:
              "frontend/pages/Notification/index.tsx:document.visibilitychange",
            message: "notification renderer visibility changed",
            data: {
              visibilityState: document.visibilityState,
              hidden: document.hidden,
            },
            timestamp: Date.now(),
          }),
        },
      ).catch(() => {});
      // #endregion
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    const handleNotificationData = (
      _: unknown,
      notificationData: NotificationData,
    ) => {
      console.log("[NotificationWindow] 收到通知数据:", notificationData);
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
            runId: DEBUG_RUN_ID,
            hypothesisId: "H2",
            location:
              "frontend/pages/Notification/index.tsx:handleNotificationData",
            message: "notification data received in renderer",
            data: {
              id: notificationData?.id,
              type: notificationData?.type,
              priority: notificationData?.priority,
            },
            timestamp: Date.now(),
          }),
        },
      ).catch(() => {});
      // #endregion
      setData(notificationData);
      // 重置离开状态，确保新通知能正常显示
      setIsLeaving(false);
      // 延迟一帧后显示，确保 CSS 过渡生效
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          console.log("[NotificationWindow] 设置 isVisible = true");
          setIsVisible(true);
        });
      });
    };

    if (window.ipcRenderer) {
      window.ipcRenderer.on("notification-data", handleNotificationData);
      console.log("[NotificationWindow] 已注册 notification-data 监听器");
    } else {
      console.error("[NotificationWindow] window.ipcRenderer 不可用!");
    }

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.ipcRenderer?.off("notification-data", handleNotificationData);
    };
  }, []);

  const handleClose = useCallback(() => {
    if (isLeaving || !data) return;
    // #region agent log
    fetch("http://127.0.0.1:7287/ingest/8c38877b-b50e-407c-8bb1-d4cf9113fb90", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Debug-Session-Id": "3324eb",
      },
      body: JSON.stringify({
        sessionId: "3324eb",
        runId: DEBUG_RUN_ID,
        hypothesisId: "H1",
        location: "frontend/pages/Notification/index.tsx:handleClose",
        message: "user initiated close in renderer",
        data: {
          id: data.id,
          isLeaving,
          isVisible,
        },
        timestamp: Date.now(),
      }),
    }).catch(() => {});
    // #endregion
    setIsLeaving(true);
    setIsVisible(false);

    // 等待动画完成后通知主进程关闭
    const scheduledAt = Date.now();
    setTimeout(() => {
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
            runId: DEBUG_RUN_ID,
            hypothesisId: "H1",
            location:
              "frontend/pages/Notification/index.tsx:handleClose:setTimeout",
            message: "renderer sending notification-close",
            data: {
              id: data.id,
              expectedDelayMs: 300,
              actualDelayMs: Date.now() - scheduledAt,
            },
            timestamp: Date.now(),
          }),
        },
      ).catch(() => {});
      // #endregion
      window.ipcRenderer?.send("notification-close", data.id);
    }, 300);
  }, [data, isLeaving, isVisible]);

  const handleAction = useCallback(
    (action: "accept" | "complete" | "skip" | "view") => {
      if (!data || isLeaving) return;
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
            runId: DEBUG_RUN_ID,
            hypothesisId: "H4",
            location: "frontend/pages/Notification/index.tsx:handleAction",
            message: "user initiated action in renderer",
            data: {
              id: data.id,
              action,
              isLeaving,
              isVisible,
            },
            timestamp: Date.now(),
          }),
        },
      ).catch(() => {});
      // #endregion
      setIsLeaving(true);
      setIsVisible(false);

      const scheduledAt = Date.now();
      setTimeout(() => {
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
              runId: DEBUG_RUN_ID,
              hypothesisId: "H4",
              location:
                "frontend/pages/Notification/index.tsx:handleAction:setTimeout",
              message: "renderer sending notification-action",
              data: {
                id: data.id,
                action,
                expectedDelayMs: 200,
                actualDelayMs: Date.now() - scheduledAt,
              },
              timestamp: Date.now(),
            }),
          },
        ).catch(() => {});
        // #endregion
        window.ipcRenderer?.send("notification-action", {
          id: data.id,
          action,
        });
      }, 200);
    },
    [data, isLeaving, isVisible],
  );

  if (!data) {
    return <div className="notification-loading" />;
  }

  // 确保 priority 是有效的值，转换为小写以匹配 priorityConfig 的 keys
  const normalizedPriority = data.priority?.toLowerCase() as
    | "low"
    | "medium"
    | "high"
    | "urgent"
    | undefined;
  const validPriority =
    normalizedPriority && normalizedPriority in priorityConfig
      ? normalizedPriority
      : "medium";
  const config = priorityConfig[validPriority];
  const typeLabel = typeLabels[data.type] || "通知";

  return (
    <div className="notification-container">
      <div
        className={`notification-card ${isVisible ? "visible" : ""} ${isLeaving ? "leaving" : ""}`}
        style={{
          background: config.bg,
          borderLeftColor: config.border,
        }}
      >
        {/* 关闭按钮 */}
        <button
          className="close-btn"
          onClick={handleClose}
          aria-label="关闭通知"
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 12 12"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M1 1L11 11M1 11L11 1"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        </button>

        {/* 头部 */}
        <div className="notification-header">
          <span className="priority-badge" style={{ color: config.border }}>
            <span className="priority-icon">{config.icon}</span>
            <span className="priority-label">{config.label}</span>
          </span>
          <span className="notification-type">{typeLabel}</span>
          {data.scheduledAt && (
            <span className="scheduled-time">
              {new Date(data.scheduledAt).toLocaleTimeString("zh-CN", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          )}
        </div>

        {/* 内容 */}
        <div className="notification-body">
          <h4 className="notification-title">{data.title}</h4>
          <p className="notification-content">{data.content}</p>
        </div>

        {/* 操作按钮 */}
        <div className="notification-actions">
          {data.type === "recurring_task" && (
            <>
              <button
                className="action-btn action-primary"
                onClick={() => handleAction("accept")}
              >
                <span className="btn-icon">✓</span>
                接受
              </button>
              <button
                className="action-btn action-secondary"
                onClick={() => handleAction("view")}
              >
                <span className="btn-icon">👁</span>
                查看
              </button>
              <button
                className="action-btn action-ghost"
                onClick={() => handleAction("skip")}
              >
                跳过
              </button>
            </>
          )}
          {data.type === "deadline" && (
            <>
              <button
                className="action-btn action-primary"
                onClick={() => handleAction("view")}
              >
                <span className="btn-icon">👁</span>
                查看任务
              </button>
              <button className="action-btn action-ghost" onClick={handleClose}>
                稍后提醒
              </button>
            </>
          )}
          {(data.type === "info" || data.type === "warning") && (
            <button
              className="action-btn action-secondary"
              onClick={() => handleAction("view")}
            >
              查看详情
            </button>
          )}
        </div>

        {/* 进度条 - 显示剩余时间 */}
        <div className="progress-bar">
          <div
            className="progress-fill"
            style={{ backgroundColor: config.border }}
          />
        </div>
      </div>
    </div>
  );
};

export default NotificationWindow;
