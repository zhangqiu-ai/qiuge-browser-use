import { CSSProperties, FC, useState, useEffect } from "react";
import { Divider, Badge } from "antd";
import { useTranslation } from "react-i18next";
import {
  MinusOutlined,
  CloseOutlined,
  BorderOutlined,
  BlockOutlined,
  AppstoreOutlined,
} from "@ant-design/icons";
import { useGlobalStore } from "../../../stores";
import "./index.css";

interface CustomTitleBarProps {
  title: string;
  titleBadge?: React.ReactNode;
  isDarkMode: boolean;
  systemStatus?: React.ReactNode;
  userAction?: React.ReactNode;
  onElectronMinimize?: () => void;
  onElectronMaximize?: () => void;
  onElectronClose?: () => void;
  isElectronMaximized?: () => Promise<boolean>;
}

export const CustomTitleBar: FC<CustomTitleBarProps> = ({
  title,
  titleBadge,
  isDarkMode,
  systemStatus,
  userAction,
  onElectronMinimize,
  onElectronMaximize,
  onElectronClose,
  isElectronMaximized,
}) => {
  const { t } = useTranslation();
  const [maximized, setMaximized] = useState(false);
  const isElectronEnv = useGlobalStore((state) => state.runtimeEnv.isElectron);

  // 只在Electron环境中检查窗口状态
  useEffect(() => {
    if (!isElectronEnv || !isElectronMaximized) return;

    const checkMaximized = async () => {
      try {
        const isMax = await isElectronMaximized();
        setMaximized(isMax);
      } catch (error) {
        console.error("Error checking maximized state:", error);
      }
    };

    checkMaximized();

    window.addEventListener("resize", () => checkMaximized());
    return () => window.removeEventListener("resize", () => checkMaximized());
  }, [isElectronMaximized, isElectronEnv]);

  const themeStyles = {
    titleBar: {
      backgroundColor: isDarkMode ? "#141414" : "#fff",
      color: isDarkMode ? "#fff" : "#000",
      borderBottom: `1px solid ${isDarkMode ? "#303030" : "#f0f0f0"}`,
      height: "48px",
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      WebkitAppRegion: isElectronEnv ? ("drag" as const) : undefined,
      padding: "0 16px 0 12px",
      boxShadow: isDarkMode
        ? "0 2px 8px rgba(0, 0, 0, 0.5)"
        : "0 2px 8px rgba(0, 0, 0, 0.05)",
      transition: "all 0.3s",
    } as CSSProperties,
    logoStyle: {
      color: isDarkMode ? "#fff" : "#1890ff",
      fontWeight: "bold",
      fontSize: "24px",
      transition: "all 0.3s",
    } as CSSProperties,
    windowControls: {
      WebkitAppRegion: isElectronEnv ? ("no-drag" as const) : undefined,
      display: "flex",
    } as CSSProperties,
    controlButton: {
      width: "40px",
      height: "40px",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      WebkitAppRegion: isElectronEnv ? ("no-drag" as const) : undefined,
      background: "transparent",
      border: "none",
      outline: "none",
      cursor: "pointer",
      transition: "background-color 0.2s",
    } as CSSProperties,
  };

  return (
    <div
      style={themeStyles.titleBar}
      onDoubleClick={isElectronEnv ? onElectronMaximize : undefined}
      className={`title-bar ${isDarkMode ? "dark" : ""}`}
    >
      <div className="flex items-center">
        <div className="flex items-center" style={{ marginRight: "12px" }}>
          <AppstoreOutlined
            className="app-icon"
            style={{ ...themeStyles.logoStyle }}
          />
          <h1>{title}</h1>
          {titleBadge && <div className="title-badge-wrap">{titleBadge}</div>}
        </div>

        {systemStatus && (
          <div className="flex items-center ml-4">
            <Badge
              status="processing"
              className="mr-1"
              style={{ marginTop: -2 }}
            />
            {systemStatus}
          </div>
        )}
      </div>

      <div className="flex items-center">
        {userAction && <div className="interactive">{userAction}</div>}

        {userAction && (
          <Divider
            type="vertical"
            style={{ height: 24, margin: "0 12px", borderWidth: 1 }}
          />
        )}

        {/* 仅在Electron环境下显示窗口控制按钮 */}
        {isElectronEnv &&
          onElectronMinimize &&
          onElectronMaximize &&
          onElectronClose && (
            <div style={themeStyles.windowControls}>
              <button
                style={themeStyles.controlButton}
                onClick={onElectronMinimize}
                className="hover:bg-gray-200 dark:hover:bg-gray-800"
                title={t("minimize")}
              >
                <MinusOutlined />
              </button>

              <button
                style={themeStyles.controlButton}
                onClick={onElectronMaximize}
                className="hover:bg-gray-200 dark:hover:bg-gray-800"
                title={maximized ? t("restore") : t("maximize")}
              >
                {maximized ? <BorderOutlined /> : <BlockOutlined />}
              </button>

              <button
                style={themeStyles.controlButton}
                onClick={onElectronClose}
                className="hover:bg-red-500 hover:text-white"
                title={t("close")}
              >
                <CloseOutlined />
              </button>
            </div>
          )}
      </div>
    </div>
  );
};
