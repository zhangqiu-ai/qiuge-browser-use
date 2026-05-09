import { CSSProperties, FC, useState, useEffect } from "react";
import { Divider, Badge } from "antd";
import { useTranslation } from "react-i18next";
import {
  MinusOutlined,
  CloseOutlined,
  BorderOutlined,
  BlockOutlined,
  AppstoreOutlined,
  DownloadOutlined,
  LeftOutlined,
  RightOutlined,
} from "@ant-design/icons";
import { useGlobalStore } from "../../../stores";
import "./index.css";

interface CustomTitleBarProps {
  title: string;
  titleBadge?: React.ReactNode;
  isDarkMode: boolean;
  hideBrand?: boolean;
  systemStatus?: React.ReactNode;
  userAction?: React.ReactNode;
  canNavigateBack?: boolean;
  canNavigateForward?: boolean;
  onNavigateBack?: () => void;
  onNavigateForward?: () => void;
  onElectronMinimize?: () => void;
  onElectronMaximize?: () => void;
  onElectronClose?: () => void;
  isElectronMaximized?: () => Promise<boolean>;
}

export const CustomTitleBar: FC<CustomTitleBarProps> = ({
  title,
  titleBadge,
  isDarkMode,
  hideBrand,
  systemStatus,
  userAction,
  canNavigateBack,
  canNavigateForward,
  onNavigateBack,
  onNavigateForward,
  onElectronMinimize,
  onElectronMaximize,
  onElectronClose,
  isElectronMaximized,
}) => {
  const { t } = useTranslation();
  const [maximized, setMaximized] = useState(false);
  const isElectronEnv = useGlobalStore((state) => state.runtimeEnv.isElectron);
  const updateState = useGlobalStore((state) => state.updateState);
  const openUpdatePrompt = useGlobalStore((state) => state.openUpdatePrompt);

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
      backgroundColor: "color-mix(in srgb, var(--surface-1) 76%, transparent)",
      color: "var(--text-primary)",
      borderBottom:
        "1px solid color-mix(in srgb, var(--border-default) 34%, transparent)",
      height: "52px",
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      WebkitAppRegion: isElectronEnv ? ("drag" as const) : undefined,
      padding: "0 18px 0 14px",
      boxShadow: "none",
      backdropFilter: "blur(14px)",
      WebkitBackdropFilter: "blur(14px)",
      transition: "all 0.3s",
    } as CSSProperties,
    logoStyle: {
      color: "var(--accent)",
      fontWeight: "bold",
      fontSize: "20px",
      transition: "all 0.3s",
    } as CSSProperties,
    windowControls: {
      WebkitAppRegion: isElectronEnv ? ("no-drag" as const) : undefined,
      display: "flex",
    } as CSSProperties,
    controlButton: {
      width: "34px",
      height: "34px",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      WebkitAppRegion: isElectronEnv ? ("no-drag" as const) : undefined,
      background: "transparent",
      border:
        "1px solid color-mix(in srgb, var(--border-default) 62%, transparent)",
      borderRadius: "10px",
      outline: "none",
      cursor: "pointer",
      transition: "background-color 0.2s",
    } as CSSProperties,
  };

  const isBackDisabled = !canNavigateBack || !onNavigateBack;
  const isForwardDisabled = !canNavigateForward || !onNavigateForward;
  const backNavigationTitle = isBackDisabled
    ? t("workspaceShell.navigationBackDisabled")
    : t("workspaceShell.navigationBack");
  const forwardNavigationTitle = isForwardDisabled
    ? t("workspaceShell.navigationForwardDisabled")
    : t("workspaceShell.navigationForward");

  return (
    <div
      style={themeStyles.titleBar}
      onDoubleClick={isElectronEnv ? onElectronMaximize : undefined}
      className={`title-bar ${hideBrand ? "title-bar--utility" : ""} ${
        isDarkMode ? "dark" : ""
      }`}
    >
      <div className="title-bar__leading flex min-w-0 items-center">
        <div className="title-bar-navigation interactive">
          <span
            className="title-bar-navigation__hint"
            title={backNavigationTitle}
          >
            <button
              type="button"
              className="title-bar-navigation__button"
              onClick={isBackDisabled ? undefined : onNavigateBack}
              disabled={isBackDisabled}
              aria-label={t("workspaceShell.navigationBack")}
              aria-disabled={isBackDisabled}
            >
              <LeftOutlined />
            </button>
          </span>
          <span
            className="title-bar-navigation__hint"
            title={forwardNavigationTitle}
          >
            <button
              type="button"
              className="title-bar-navigation__button"
              onClick={isForwardDisabled ? undefined : onNavigateForward}
              disabled={isForwardDisabled}
              aria-label={t("workspaceShell.navigationForward")}
              aria-disabled={isForwardDisabled}
            >
              <RightOutlined />
            </button>
          </span>
        </div>

        {!hideBrand ? (
          <div className="flex items-center" style={{ marginRight: "12px" }}>
            <AppstoreOutlined
              className="app-icon"
              style={{ ...themeStyles.logoStyle }}
            />
            <h1>{title}</h1>
            {titleBadge && <div className="title-badge-wrap">{titleBadge}</div>}
          </div>
        ) : null}

        {!hideBrand && systemStatus ? (
          <div className="flex items-center ml-4">
            <Badge
              status="processing"
              className="mr-1"
              style={{ marginTop: -2 }}
            />
            {systemStatus}
          </div>
        ) : null}
      </div>

      <div className="flex items-center">
        {updateState.status === "downloaded" ? (
          <button
            type="button"
            className="title-bar-update-button interactive"
            onClick={openUpdatePrompt}
            title={t("appUpdate.titleBar.ready")}
            aria-label={t("appUpdate.titleBar.ready")}
          >
            <span className="title-bar-update-button__icon">
              <DownloadOutlined />
            </span>
          </button>
        ) : null}

        {userAction && <div className="interactive">{userAction}</div>}

        {(userAction || updateState.status === "downloaded") && (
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
