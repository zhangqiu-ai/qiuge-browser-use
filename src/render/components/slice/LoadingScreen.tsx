import { Spin, Tag } from "antd";
import {
  LoadingOutlined,
  CheckCircleFilled,
  CloseCircleFilled,
} from "@ant-design/icons";
import { CSSProperties } from "react";
import { InitStatus, InitStep } from "@/render/types";

interface LoadingScreenProps {
  status: Record<InitStep, InitStatus>;
}

const containerStyle: CSSProperties = {
  position: "fixed",
  top: 0,
  left: 0,
  width: "100vw",
  height: "100vh",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  zIndex: 9999,
};

// 步骤显示名称映射
const stepLabels: Record<InitStep, string> = {
  backend: "后端服务",
  db: "数据库",
  other: "其他服务",
};

// 需要显示的初始化步骤（不包含视频作品初始化）
const DISPLAY_STEPS = ["backend", "db", "other"] as const;

export default function LoadingScreen({ status }: LoadingScreenProps) {
  const spinnerStyle: CSSProperties = {
    fontSize: 56,
    background: "linear-gradient(45deg, #1677ff, #4096ff)",
    WebkitBackgroundClip: "text",
    WebkitTextFillColor: "transparent",
    filter: "drop-shadow(0 0 2px rgba(24, 144, 255, 0.2))",
  };

  const antIcon = <LoadingOutlined style={spinnerStyle} spin />;

  // 获取当前正在加载的步骤（只考虑显示的步骤）
  const currentLoadingStep = DISPLAY_STEPS.find(
    (step) => status[step] === "loading",
  );

  const getStepTag = (stepStatus: InitStatus) => {
    const tagProps = {
      icon: getStepIcon(stepStatus),
      className: "min-w-[120px] flex items-center justify-between px-3 py-1.5",
    };

    switch (stepStatus) {
      case "completed":
        return <Tag {...tagProps} color="success" />;
      case "error":
        return <Tag {...tagProps} color="error" />;
      case "loading":
        return <Tag {...tagProps} color="processing" />;
      default:
        return <Tag {...tagProps} color="default" />;
    }
  };

  const getStepIcon = (stepStatus: InitStatus) => {
    switch (stepStatus) {
      case "completed":
        return <CheckCircleFilled />;
      case "error":
        return <CloseCircleFilled />;
      case "loading":
        return <LoadingOutlined spin />;
      default:
        return <div className="w-2 h-2 rounded-full bg-gray-300" />;
    }
  };

  return (
    <div style={containerStyle}>
      {/* 背景渐变 */}
      <div
        className="absolute inset-0 bg-gradient-to-br from-blue-50/80 via-white/90 to-purple-50/80 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900"
        style={{ backdropFilter: "blur(16px)" }}
      />

      {/* 中心内容 */}
      <div className="relative z-10" style={{ transform: "translateY(-5%)" }}>
        <div className="relative flex flex-col items-center">
          {/* 光晕效果 */}
          <div
            className="absolute -inset-10 bg-blue-500/20 dark:bg-blue-400/10 rounded-full"
            style={{ filter: "blur(24px)", animation: "pulse 2s infinite" }}
          />

          {/* 加载动画容器 */}
          <div
            className="relative flex flex-col items-center gap-8 p-16 rounded-3xl bg-white/60 dark:bg-gray-800/60 shadow-2xl border border-white/20 dark:border-gray-700/30"
            style={{ backdropFilter: "blur(8px)" }}
          >
            {/* 加载图标 */}
            <div className="transform transition-transform duration-300 hover:scale-110">
              <Spin indicator={antIcon} />
            </div>

            {/* 文字内容 */}
            <div className="flex flex-col items-center gap-3">
              <h2
                className="text-2xl font-semibold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent"
                style={{
                  backgroundSize: "200% 100%",
                  animation: "gradient 3s ease infinite",
                }}
              >
                系统初始化中
              </h2>
              <p className="text-sm text-gray-500/90 dark:text-gray-400/90">
                {currentLoadingStep
                  ? `正在初始化${stepLabels[currentLoadingStep as InitStep]}...`
                  : "准备就绪"}
              </p>

              {/* 初始化步骤列表 */}
              <div className="mt-6 grid grid-cols-2 gap-3 min-w-[360px]">
                {DISPLAY_STEPS.map((step) => (
                  <div key={step} className="flex items-center gap-2">
                    {getStepTag(status[step])}
                    <span className="text-sm text-gray-600 dark:text-gray-300 whitespace-nowrap">
                      {stepLabels[step]}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes gradient {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        @keyframes pulse {
          0% { opacity: 0.4; transform: scale(1); }
          50% { opacity: 0.6; transform: scale(1.1); }
          100% { opacity: 0.4; transform: scale(1); }
        }
      `}</style>
    </div>
  );
}
