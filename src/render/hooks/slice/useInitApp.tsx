// 开源组件
import { useEffect, useState } from "react";

// 自定义组件
import { InitStatus, InitStep } from "@/types";
import { idbManager } from "@/render/db";
import { useBackendServerStore } from "@/render/stores";

// 定义初始化步骤
const INIT_STEPS = ["backend", "db", "other"] as const;

export const useInitApp = () => {
  const [initStatus, setInitStatus] = useState<Record<InitStep, InitStatus>>({
    backend: "pending",
    db: "pending",
    other: "pending",
  });

  // 获取后端服务状态
  const { initBackendServiceStatus } = useBackendServerStore();

  // 初始化后端服务
  useEffect(() => {
    const initBackend = async () => {
      try {
        setInitStatus((prev) => ({ ...prev, backend: "loading" }));
        await initBackendServiceStatus();
        setInitStatus((prev) => ({ ...prev, backend: "completed" }));
      } catch (error) {
        console.error("Backend service init failed:", error);
        setInitStatus((prev) => ({ ...prev, backend: "error" }));
      }
    };

    initBackend();
  }, [initBackendServiceStatus]);

  // 数据库初始化 - 依赖后端服务初始化完成
  useEffect(() => {
    if (initStatus.backend !== "completed") return;

    const initDB = async () => {
      try {
        setInitStatus((prev) => ({ ...prev, db: "loading" }));
        await idbManager.initIDB();
        setInitStatus((prev) => ({ ...prev, db: "completed" }));
      } catch (error) {
        setInitStatus((prev) => ({ ...prev, db: "error" }));
      }
    };

    initDB();
  }, [initStatus.backend]);

  // 初始化 scheduledTask
  useEffect(() => {
    if (initStatus.backend !== "completed" || initStatus.db !== "completed")
      return;
  }, [initStatus.backend, initStatus.db]);

  // 其他初始化 - 依赖所有其他初始化完成
  useEffect(() => {
    if (initStatus.backend !== "completed" || initStatus.db !== "completed")
      return;

    const initOther = async () => {
      try {
        setInitStatus((prev) => ({ ...prev, other: "loading" }));
        // 其他初始化逻辑...
        setInitStatus((prev) => ({ ...prev, other: "completed" }));
      } catch (error) {
        setInitStatus((prev) => ({ ...prev, other: "error" }));
        console.error("Other init failed:", error);
      }
    };

    initOther();
  }, [initStatus.backend, initStatus.db]);

  // 计算总体状态
  const isCompleted = INIT_STEPS.every(
    (step) => initStatus[step] === "completed",
  );
  const hasError = INIT_STEPS.some((step) => initStatus[step] === "error");
  const isLoading = !isCompleted && !hasError;

  return {
    isInitialized: isCompleted,
    isLoading,
    error: hasError,
    status: initStatus, // 用于调试
  };
};
