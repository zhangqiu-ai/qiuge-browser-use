import { Button } from "antd";
import { CloseCircleOutlined, ReloadOutlined } from "@ant-design/icons";
import { CSSProperties } from "react";

interface ErrorScreenProps {
  error: Error;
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

export default function ErrorScreen({ error }: ErrorScreenProps) {
  const handleReload = () => {
    window.location.reload();
  };

  return (
    <div style={containerStyle}>
      {/* 背景渐变 */}
      <div
        className="absolute inset-0 bg-gradient-to-br from-red-50/80 via-white/90 to-orange-50/80 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900"
        style={{ backdropFilter: "blur(16px)" }}
      />

      {/* 中心内容 */}
      <div className="relative z-10" style={{ transform: "translateY(-5%)" }}>
        <div className="relative flex flex-col items-center">
          {/* 光晕效果 */}
          <div
            className="absolute -inset-10 bg-red-500/20 dark:bg-red-400/10 rounded-full"
            style={{ filter: "blur(24px)", animation: "pulse 2s infinite" }}
          />

          {/* 错误内容容器 */}
          <div
            className="relative flex flex-col items-center gap-8 p-16 rounded-3xl bg-white/60 dark:bg-gray-800/60 shadow-2xl border border-white/20 dark:border-gray-700/30"
            style={{ backdropFilter: "blur(8px)" }}
          >
            {/* 错误图标 */}
            <div className="transform transition-transform duration-300 hover:scale-110">
              <CloseCircleOutlined
                className="text-6xl text-red-500 dark:text-red-400"
                style={{
                  filter: "drop-shadow(0 0 2px rgba(239, 68, 68, 0.2))",
                }}
              />
            </div>

            {/* 错误信息 */}
            <div className="flex flex-col items-center gap-3">
              <h2
                className="text-2xl font-semibold bg-gradient-to-r from-red-600 to-orange-600 bg-clip-text text-transparent"
                style={{
                  backgroundSize: "200% 100%",
                  animation: "gradient 3s ease infinite",
                }}
              >
                Error Occurred
              </h2>
              <p className="text-sm text-gray-500/90 dark:text-gray-400/90 text-center max-w-md">
                {error.message}
              </p>
              {error.stack && (
                <pre className="mt-2 p-4 bg-gray-100/50 dark:bg-gray-900/50 rounded-lg text-xs text-gray-600 dark:text-gray-400 max-w-md overflow-auto">
                  {error.stack}
                </pre>
              )}

              {/* 操作按钮 */}
              <div className="mt-4">
                <Button
                  type="primary"
                  icon={<ReloadOutlined />}
                  onClick={handleReload}
                  className="hover:scale-105 transform transition-transform duration-300"
                >
                  Reload Page
                </Button>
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
