import { useEffect, useRef } from "react";
import { message, notification } from "antd";
import { useAuthStore } from "../../stores";
import config from "../../../config";
import { useJobTasksStore } from "../../stores";

// Very lightweight WS client using native WebSocket; backend should expose ws endpoint proxied by server
export const useJobTaskSocket = () => {
  const userInfo = useAuthStore((s) => s.userInfo);
  const fetchUnread = useJobTasksStore((s) => s.fetchUnread);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (!userInfo) return;

    // Assume WS URL constructed from API base
    const base = (config as any).apiBaseUrl || window.location.origin;
    const wsUrl =
      base.replace(/^http/, "ws") + `/ws/job-tasks?user_id=${userInfo.id}`;
    try {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;
      ws.onopen = () => {
        // sync unread on connect
        fetchUnread();
      };
      ws.onmessage = (evt) => {
        try {
          const data = JSON.parse(evt.data);
          if (data?.type?.startsWith("job_task_")) {
            fetchUnread();
            notification.open({
              message: "任务通知",
              description: data.title || data.type,
            });
          }
        } catch {
          // ignore
        }
      };
      ws.onerror = () => {
        message.warning("任务通知连接异常");
      };
      ws.onclose = () => {
        // noop
      };
      return () => {
        ws.close();
      };
    } catch {
      // ignore
    }
  }, [userInfo, fetchUnread]);
};
