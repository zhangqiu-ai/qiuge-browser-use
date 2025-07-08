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
import "./index.css";

interface CustomTitleBarProps {
  title: string;
  isDarkMode: boolean;
  systemStatus?: React.ReactNode;
  userAction?: React.ReactNode;
  onMinimize: () => void;
  onMaximize: () => void;
  onClose: () => void;
  isMaximized: () => Promise<boolean>;
}

export const CustomTitleBar: FC<CustomTitleBarProps> = ({
  title,
  isDarkMode,
  systemStatus,
  userAction,
  onMinimize,
  onMaximize,
  onClose,
  isMaximized,
}) => {
  const { t } = useTranslation();
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    const checkMaximized = async () => {
      try {
        const isMax = await isMaximized();
        setMaximized(isMax);
      } catch (error) {
        console.error("Error checking maximized state:", error);
      }
    };

    checkMaximized();

    window.addEventListener("resize", () => checkMaximized());
    return () => window.removeEventListener("resize", () => checkMaximized());
  }, [isMaximized]);

  const themeStyles = {
    titleBar: {
      backgroundColor: isDarkMode ? "#141414" : "#fff",
      color: isDarkMode ? "#fff" : "#000",
      borderBottom: `1px solid ${isDarkMode ? "#303030" : "#f0f0f0"}`,
      height: "48px",
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      WebkitAppRegion: "drag" as const,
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
      WebkitAppRegion: "no-drag" as const,
      display: "flex",
    } as CSSProperties,
    controlButton: {
      width: "40px",
      height: "40px",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      WebkitAppRegion: "no-drag" as const,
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
      onDoubleClick={onMaximize}
      className={`title-bar ${isDarkMode ? "dark" : ""}`}
    >
      <div className="flex items-center">
        <div className="flex items-center" style={{ marginRight: "12px" }}>
          <AppstoreOutlined
            className="app-icon"
            style={{ ...themeStyles.logoStyle }}
          />
          <h1>{title}</h1>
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

        <div style={themeStyles.windowControls}>
          <button
            style={themeStyles.controlButton}
            onClick={onMinimize}
            className="hover:bg-gray-200 dark:hover:bg-gray-800"
            title={t("minimize")}
          >
            <MinusOutlined />
          </button>

          <button
            style={themeStyles.controlButton}
            onClick={onMaximize}
            className="hover:bg-gray-200 dark:hover:bg-gray-800"
            title={maximized ? t("restore") : t("maximize")}
          >
            {maximized ? <BorderOutlined /> : <BlockOutlined />}
          </button>

          <button
            style={themeStyles.controlButton}
            onClick={onClose}
            className="hover:bg-red-500 hover:text-white"
            title={t("close")}
          >
            <CloseOutlined />
          </button>
        </div>
      </div>
    </div>
  );
};
