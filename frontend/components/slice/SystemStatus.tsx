import { useEffect } from "react";
import { Tag } from "antd";
import { useBackendServerStore } from "../../stores";

const POLLING_INTERVAL = 60000; // 60秒轮询间隔

export const SystemStatus: React.FC = () => {
  const { isStartBackendService, initBackendServiceStatus } =
    useBackendServerStore();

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
      <Tag color={isStartBackendService ? "green" : "red"}>
        {isStartBackendService ? "Running" : "Stopped"}
      </Tag>
    </div>
  );
};
