import { useEffect, useState } from "react";
import { Tag } from "antd";
import { useBackendServerStore } from "../../stores";
import { useSystemStatusSocket } from "../../hooks/slice/useSystemStatusSocket";

const POLLING_INTERVAL = 60000; // 60秒轮询间隔

export const SystemStatus: React.FC = () => {
  const { initBackendServiceStatus } = useBackendServerStore();

  // 系统状态 WebSocket
  const { getConnectionStatus } = useSystemStatusSocket();
  const [wsStatus, setWsStatus] = useState({
    connected: false,
    reconnectAttempts: 0,
  });

  // 定期更新 WebSocket 状态显示
  useEffect(() => {
    const updateWsStatus = () => {
      const status = getConnectionStatus();
      setWsStatus({
        connected: status.connected,
        reconnectAttempts: status.reconnectAttempts,
      });
    };

    // 立即更新一次
    updateWsStatus();

    // 每秒更新状态显示
    const statusInterval = setInterval(updateWsStatus, 1000);

    return () => clearInterval(statusInterval);
  }, [getConnectionStatus]);

  useEffect(() => {
    // 初始化状态
    initBackendServiceStatus();

    // 设置定时器
    const intervalId = setInterval(() => {
      initBackendServiceStatus();
    }, POLLING_INTERVAL);

    // 清理函数
    return () => {
      clearInterval(intervalId);
    };
  }, [initBackendServiceStatus]); // 仅在组件挂载时执行

  return (
    <div className="flex items-center gap-2">
      {/* <Tag color={wsStatus.connected ? "green" : "red"}>
        后端服务: {wsStatus.connected ? "运行中" : "已停止"}
      </Tag> */}

      {wsStatus.reconnectAttempts > 0 && (
        <Tag color="red">重连次数: {wsStatus.reconnectAttempts}</Tag>
      )}
    </div>
  );
};
