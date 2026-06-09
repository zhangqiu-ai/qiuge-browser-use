import {
  type CSSProperties,
  type FC,
  useCallback,
  useEffect,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import {
  AppstoreOutlined,
  BlockOutlined,
  BorderOutlined,
  BugOutlined,
  CloseOutlined,
  DownloadOutlined,
  MinusOutlined,
} from "../../ui/antIconsCompat";
import { useGlobalStore } from "../../../stores";
import { rendererIpc } from "../../../ipc";
import "./index.css";

interface CustomTitleBarProps {
  title: string;
  titleBadge?: React.ReactNode;
  isDarkMode: boolean;
  hideBrand?: boolean;
  systemStatus?: React.ReactNode;
  userAction?: React.ReactNode;
  hideWindowControls?: boolean;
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
  hideWindowControls = false,
  onElectronMinimize,
  onElectronMaximize,
  onElectronClose,
  isElectronMaximized,
}) => {
  const { t } = useTranslation();
  const [maximized, setMaximized] = useState(false);
  const [devToolsOpen, setDevToolsOpen] = useState(false);
  const isElectronEnv = useGlobalStore((state) => state.runtimeEnv.isElectron);
  const updateState = useGlobalStore((state) => state.updateState);
  const openUpdatePrompt = useGlobalStore((state) => state.openUpdatePrompt);
  const showDevToolsToggle =
    import.meta.env.DEV && isElectronEnv && Boolean(window.ipcRenderer);

  const syncDevToolsState = useCallback(async () => {
    if (!showDevToolsToggle) return;

    try {
      const state = await rendererIpc.getDevToolsState();
      setDevToolsOpen(state.available && state.isOpen);
    } catch (error) {
      console.error("Error checking devtools state:", error);
      setDevToolsOpen(false);
    }
  }, [showDevToolsToggle]);

  const handleToggleDevTools = async () => {
    if (!showDevToolsToggle) return;

    try {
      const currentState = await rendererIpc.getDevToolsState();
      const nextState = await rendererIpc.setDevToolsOpen(!currentState.isOpen);
      setDevToolsOpen(nextState.available && nextState.isOpen);
    } catch (error) {
      console.error("Error toggling devtools:", error);
    }
  };

  useEffect(() => {
    if (!showDevToolsToggle) {
      setDevToolsOpen(false);
      return;
    }

    const sync = () => {
      void syncDevToolsState();
    };

    sync();
    const intervalId = window.setInterval(sync, 1000);
    window.addEventListener("focus", sync);
    window.addEventListener("resize", sync);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", sync);
      window.removeEventListener("resize", sync);
    };
  }, [showDevToolsToggle, syncDevToolsState]);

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

    const handleResize = () => {
      void checkMaximized();
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [isElectronMaximized, isElectronEnv]);

  const themeStyles = {
    titleBar: {
      backgroundColor: "color-mix(in srgb, var(--surface-1) 76%, transparent)",
      color: "var(--text-primary)",
      borderBottom:
        "1px solid color-mix(in srgb, var(--border-default) 34%, transparent)",
      height: hideBrand ? "39px" : "52px",
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      WebkitAppRegion: isElectronEnv
        ? hideBrand
          ? ("no-drag" as const)
          : ("drag" as const)
        : undefined,
      padding: hideBrand ? "0 14px 0 10px" : "0 18px 0 14px",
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
      alignItems: "center",
    } as CSSProperties,
    controlButton: {
      width: "30px",
      height: "30px",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      WebkitAppRegion: isElectronEnv ? ("no-drag" as const) : undefined,
      cursor: "pointer",
    } as CSSProperties,
  };

  return (
    <div
      style={themeStyles.titleBar}
      onDoubleClick={isElectronEnv ? onElectronMaximize : undefined}
      className={`title-bar ${hideBrand ? "title-bar--utility" : ""} ${
        isDarkMode ? "dark" : ""
      }`}
    >
      {hideBrand && isElectronEnv ? (
        <div className="title-bar__drag-region" aria-hidden />
      ) : null}

      <div className="title-bar__leading flex min-w-0 items-center">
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
            <span
              aria-hidden
              className="title-bar-status-dot mr-1"
              style={{ marginTop: -2 }}
            />
            {systemStatus}
          </div>
        ) : null}
      </div>

      <div className="title-bar__actions flex items-center">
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

        {showDevToolsToggle ? (
          <button
            type="button"
            className={`title-bar-devtools-button interactive ${
              devToolsOpen ? "is-active" : ""
            }`}
            onClick={() => void handleToggleDevTools()}
            title={
              devToolsOpen
                ? t("workspaceShell.closeDevTools")
                : t("workspaceShell.openDevTools")
            }
            aria-label={
              devToolsOpen
                ? t("workspaceShell.closeDevTools")
                : t("workspaceShell.openDevTools")
            }
            aria-pressed={devToolsOpen}
          >
            <span className="title-bar-devtools-button__icon">
              <BugOutlined />
            </span>
          </button>
        ) : null}

        {userAction && <div className="interactive">{userAction}</div>}

        {(userAction ||
          showDevToolsToggle ||
          updateState.status === "downloaded") && (
          <span className="title-bar-divider" aria-hidden />
        )}

        {/* 仅在Electron环境下显示窗口控制按钮 */}
        {!hideWindowControls &&
          isElectronEnv &&
          onElectronMinimize &&
          onElectronMaximize &&
          onElectronClose && (
            <div
              className="title-bar-window-controls"
              style={themeStyles.windowControls}
            >
              <button
                style={themeStyles.controlButton}
                onClick={onElectronMinimize}
                className="title-bar-window-control"
                aria-label={t("minimize")}
              >
                <span className="title-bar-window-control__icon">
                  <MinusOutlined />
                </span>
              </button>

              <button
                style={themeStyles.controlButton}
                onClick={onElectronMaximize}
                className="title-bar-window-control"
                aria-label={maximized ? t("restore") : t("maximize")}
              >
                <span className="title-bar-window-control__icon">
                  {maximized ? <BorderOutlined /> : <BlockOutlined />}
                </span>
              </button>

              <button
                style={themeStyles.controlButton}
                onClick={onElectronClose}
                className="title-bar-window-control title-bar-window-control--close"
                aria-label={t("close")}
              >
                <span className="title-bar-window-control__icon">
                  <CloseOutlined />
                </span>
              </button>
            </div>
          )}
      </div>
    </div>
  );
};
