import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Button,
  Card,
  Input,
  Modal,
  Select,
  Switch,
  Tooltip,
  Typography,
  message,
} from "antd";
import type { InputRef } from "antd";
import {
  AppstoreOutlined,
  BgColorsOutlined,
  CheckCircleOutlined,
  DatabaseOutlined,
  DownloadOutlined,
  ExclamationCircleOutlined,
  FolderOpenOutlined,
  LockOutlined,
  PlayCircleOutlined,
  ReloadOutlined,
  RobotOutlined,
  SaveOutlined,
} from "@ant-design/icons";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import config from "../../../config";
import {
  useAppStore,
  useAuthStore,
  useBackendServerStore,
  useSettingsStore,
} from "../../stores";
import { rendererIpc } from "../../ipc";
import { BackendServerSettings } from "../../components/slice/AuthComponents/BackendServerSettings";
import { AiSettingsPanel } from "./AiSettingsPanel";

const { Title, Text } = Typography;
const { confirm } = Modal;

interface DatabaseSizeInfo {
  size: number;
  sizeFormatted: string;
}

type SettingsCategory =
  | "appearance"
  | "workspace"
  | "ai"
  | "app"
  | "data"
  | "storage";

const SETTINGS_CATEGORIES: SettingsCategory[] = [
  "appearance",
  "workspace",
  "ai",
  "app",
  "data",
  "storage",
];

const MODIFIERS = ["CTRL", "ALT", "SHIFT", "META"];
const MAIN_KEYS = [
  ...Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i)),
  ...Array.from({ length: 12 }, (_, i) => `F${i + 1}`),
  "SPACE",
  "TAB",
  "ESC",
  "ENTER",
  "BACKSPACE",
  "DELETE",
  "INSERT",
  "HOME",
  "END",
  "PAGEUP",
  "PAGEDOWN",
  "UP",
  "DOWN",
  "LEFT",
  "RIGHT",
];

const formatShortcut = (event: KeyboardEvent): string => {
  const keys = [];
  if (event.ctrlKey) keys.push("CTRL");
  if (event.altKey) keys.push("ALT");
  if (event.shiftKey) keys.push("SHIFT");
  if (event.metaKey) keys.push("META");
  let key = event.code.replace("Key", "").replace("Digit", "");
  if (key === "Space") key = "SPACE";
  if (key.length === 1) key = key.toUpperCase();
  if (!MODIFIERS.includes(key) && key !== "") keys.push(key);
  return keys.join("+");
};

const validateShortcut = (shortcut: string): boolean => {
  const parts = shortcut.split("+").map((s) => s.trim().toUpperCase());
  const hasModifier = parts.some((p) => MODIFIERS.includes(p));
  const hasMain = parts.some((p) => MAIN_KEYS.includes(p));
  return hasModifier && hasMain && parts.length >= 2;
};

const sectionCardClassName = "settings-section-card";
const settingRowClassName =
  "settings-field-row flex items-center justify-between gap-4";

interface SettingsPageShellProps {
  icon: ReactNode;
  title: string;
  description: string;
  children: ReactNode;
  onSave?: () => void;
  saveLoading?: boolean;
}

export const Settings = () => {
  const { i18n, t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();

  const isDarkMode = useSettingsStore((state) => state.isDarkMode);
  const language = useSettingsStore((state) => state.language);
  const setIsDarkMode = useSettingsStore((state) => state.setDarkMode);
  const setLanguage = useSettingsStore((state) => state.setLanguage);

  const autoLaunch = useAppStore((state) => state.autoLaunch);
  const getAutoLaunch = useAppStore((state) => state.getAutoLaunch);
  const setAutoLaunch = useAppStore((state) => state.setAutoLaunch);
  const debugMode = useAppStore((state) => state.debugMode);
  const getDebugMode = useAppStore((state) => state.getDebugMode);
  const setDebugMode = useAppStore((state) => state.setDebugMode);
  const getMainWindowShortcut = useAppStore(
    (state) => state.getMainWindowShortcut,
  );
  const setMainWindowShortcut = useAppStore(
    (state) => state.setMainWindowShortcut,
  );

  const userInfo = useAuthStore((state) => state.userInfo);
  const syncProfilesFromIpc = useBackendServerStore(
    (state) => state.syncProfilesFromIpc,
  );
  const canManageStorage =
    !config.appConfig.requireAuth ||
    !!userInfo?.is_admin ||
    !!userInfo?.is_superuser;
  const canManageLicenses = !!userInfo?.is_superuser;
  const licenseManagementPath = config.routeKeys.licenseManagement.path;

  const [activeCategory, setActiveCategory] = useState<SettingsCategory>(() => {
    const category = (
      location.state as { settingsCategory?: SettingsCategory } | null
    )?.settingsCategory;
    return category && SETTINGS_CATEGORIES.includes(category)
      ? category
      : "appearance";
  });
  const [backupLoading, setBackupLoading] = useState(false);
  const [restoreLoading, setRestoreLoading] = useState(false);
  const [debugPasswordModalVisible, setDebugPasswordModalVisible] =
    useState(false);
  const [databaseSize, setDatabaseSize] = useState<DatabaseSizeInfo | null>(
    null,
  );
  const [databasePath, setDatabasePath] = useState("");
  const [pendingDebugMode, setPendingDebugMode] = useState(false);
  const [debugPassword, setDebugPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [minimizeOnEsc, setMinimizeOnEsc] = useState(false);
  const [baseStoragePath, setBaseStoragePath] = useState("");
  const [effectiveStoragePath, setEffectiveStoragePath] = useState("");
  const [storageLoading, setStorageLoading] = useState(false);
  const [shortcutInput, setShortcutInput] = useState("");
  const [shortcutLoading, setShortcutLoading] = useState(false);
  const [shortcutError, setShortcutError] = useState<string | null>(null);
  const [saveNoticeVisible, setSaveNoticeVisible] = useState(false);
  const saveNoticeTimerRef = useRef<number | null>(null);
  const shortcutInputRef = useRef<InputRef>(null);

  const correctPassword = "www.zhangqiu.pro";

  const sidebarItems = useMemo(
    () => [
      {
        key: "appearance" as const,
        icon: <BgColorsOutlined />,
        title: t("settingsPage.sidebar.appearance"),
      },
      {
        key: "workspace" as const,
        icon: <AppstoreOutlined />,
        title: t("settingsPage.sidebar.workspace"),
      },
      {
        key: "ai" as const,
        icon: <RobotOutlined />,
        title: t("settingsPage.sidebar.ai"),
      },
      {
        key: "app" as const,
        icon: <PlayCircleOutlined />,
        title: t("settingsPage.sidebar.app"),
      },
      {
        key: "data" as const,
        icon: <DatabaseOutlined />,
        title: t("settingsPage.sidebar.data"),
      },
      {
        key: "storage" as const,
        icon: <FolderOpenOutlined />,
        title: t("settingsPage.sidebar.storage"),
      },
    ],
    [t],
  );

  const renderSettingsPageShell = ({
    icon,
    title,
    description,
    children,
    onSave,
    saveLoading,
  }: SettingsPageShellProps) => (
    <div className="settings-page">
      <header className="settings-page-header">
        <div className="settings-page-title-group">
          <div className="settings-page-title-icon">{icon}</div>
          <div>
            <Title level={2} className="settings-page-title">
              {title}
            </Title>
            <Text className="settings-page-description">{description}</Text>
          </div>
        </div>
      </header>
      <main className="settings-page-body">{children}</main>
      <footer className="settings-page-footer">
        <Text
          className={`settings-page-footer__status ${
            saveNoticeVisible ? "is-visible" : ""
          }`}
          aria-live="polite"
        >
          <CheckCircleOutlined />
          {t("settingsPage.footer.savedStatus")}
        </Text>
        <div className="settings-page-footer__actions">
          <Button onClick={closeSettings}>{t("common.actions.close")}</Button>
          <Button
            type="primary"
            icon={<SaveOutlined />}
            loading={saveLoading}
            onClick={onSave || showSavedIndicator}
          >
            {t("common.actions.save")}
          </Button>
        </div>
      </footer>
    </div>
  );

  useEffect(() => {
    i18n.changeLanguage(language);
  }, [language, i18n]);

  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        const [sizeInfo, dbPath, storageConfig] = await Promise.all([
          rendererIpc.getDatabaseSize(),
          rendererIpc.getDatabasePath(),
          rendererIpc.getStorageRootConfig(),
        ]);
        setDatabaseSize(sizeInfo);
        setDatabasePath(dbPath);
        setBaseStoragePath(
          storageConfig.configuredRoot || storageConfig.effectiveRoot || "",
        );
        setEffectiveStoragePath(storageConfig.effectiveRoot || "");
      } catch (error) {
        console.error("初始化设置页失败:", error);
      }
    };

    void fetchInitialData();
    void syncProfilesFromIpc();
    void getAutoLaunch();
    void getDebugMode();
    void (async () => {
      try {
        const value = await rendererIpc.getMinimizeOnEsc();
        setMinimizeOnEsc(!!value);
      } catch {
        setMinimizeOnEsc(false);
      }
    })();
    void (async () => {
      const shortcut = await getMainWindowShortcut();
      setShortcutInput(shortcut);
      setShortcutError(null);
    })();
  }, [getAutoLaunch, getDebugMode, getMainWindowShortcut, syncProfilesFromIpc]);

  useEffect(
    () => () => {
      if (saveNoticeTimerRef.current) {
        window.clearTimeout(saveNoticeTimerRef.current);
      }
    },
    [],
  );

  const showSavedIndicator = () => {
    setSaveNoticeVisible(true);
    if (saveNoticeTimerRef.current) {
      window.clearTimeout(saveNoticeTimerRef.current);
    }
    saveNoticeTimerRef.current = window.setTimeout(() => {
      setSaveNoticeVisible(false);
      saveNoticeTimerRef.current = null;
    }, 2800);
  };

  const closeSettings = () => {
    const fallback = `${config.routeKeys.jobTasks.path}/${config.routeKeys.regularTasks.path}`;
    if (window.history.length > 1) {
      navigate(-1);
      return;
    }
    navigate(fallback, { replace: true });
  };

  const handleLanguageChange = (value: string) => {
    setLanguage(value);
    i18n.changeLanguage(value);
    showSavedIndicator();
  };

  const handleDarkModeChange = (checked: boolean) => {
    setIsDarkMode(checked);
    showSavedIndicator();
  };

  const handleAutoLaunchChange = async (checked: boolean) => {
    await setAutoLaunch(checked);
    showSavedIndicator();
  };

  const handleDebugModeChange = async (checked: boolean) => {
    if (!checked) {
      await setDebugMode(false);
      showSavedIndicator();
      return;
    }

    setPendingDebugMode(checked);
    setDebugPassword("");
    setPasswordError("");
    setDebugPasswordModalVisible(true);
  };

  const handleDebugPasswordSubmit = async () => {
    if (debugPassword === correctPassword) {
      setDebugPasswordModalVisible(false);
      await setDebugMode(pendingDebugMode);
      showSavedIndicator();
      return;
    }
    setPasswordError(t("settingsPage.messages.debugPasswordIncorrect"));
  };

  const handleBackupDatabase = async () => {
    try {
      setBackupLoading(true);
      const result = await rendererIpc.backupDatabase();
      if (result.success) {
        message.success(
          t("settingsPage.messages.backupDatabaseSuccess", {
            path: result.filePath,
          }),
        );
      } else if (!result.message.includes("取消")) {
        message.warning(result.message);
      }
    } catch (error) {
      console.error("备份数据库失败:", error);
      message.error(t("settingsPage.messages.backupDatabaseFailed"));
    } finally {
      setBackupLoading(false);
    }
  };

  const handleRestoreDatabase = () => {
    confirm({
      title: t("settingsPage.confirmRestore.title"),
      icon: <ExclamationCircleOutlined />,
      content: (
        <div>
          <p>{t("settingsPage.confirmRestore.intro")}</p>
          <ul className="list-disc pl-5 mt-2">
            <li>{t("settingsPage.confirmRestore.steps.backupCurrent")}</li>
            <li>{t("settingsPage.confirmRestore.steps.replaceCurrent")}</li>
            <li>{t("settingsPage.confirmRestore.steps.restartRequired")}</li>
          </ul>
          <p className="mt-2 text-orange-500">
            {t("settingsPage.confirmRestore.irreversible")}
          </p>
        </div>
      ),
      okText: t("settingsPage.confirmRestore.confirm"),
      cancelText: t("common.actions.cancel"),
      onOk: async () => {
        try {
          setRestoreLoading(true);
          const result = await rendererIpc.restoreDatabase();
          if (result.success) {
            message.success(result.message);
            if (result.requiresRestart) {
              confirm({
                title: t("settingsPage.confirmRestart.title"),
                icon: <ExclamationCircleOutlined />,
                content: t("settingsPage.confirmRestart.content"),
                okText: t("settingsPage.confirmRestart.restartNow"),
                cancelText: t("settingsPage.confirmRestart.restartLater"),
                onOk: async () => {
                  await rendererIpc.restartApp();
                },
              });
            }
          } else if (!result.message.includes("取消")) {
            message.warning(result.message);
          }
        } catch (error) {
          console.error("恢复数据库失败:", error);
          message.error(t("settingsPage.messages.restoreDatabaseFailed"));
        } finally {
          setRestoreLoading(false);
        }
      },
    });
  };

  const handleOpenDatabaseDirectory = async () => {
    try {
      if (databasePath) {
        await rendererIpc.openFileDirectory(databasePath);
      }
    } catch (error) {
      console.error("打开数据库目录失败:", error);
      message.error(t("settingsPage.messages.openDatabaseDirectoryFailed"));
    }
  };

  const refreshDatabaseInfo = async () => {
    try {
      const [sizeInfo, dbPath] = await Promise.all([
        rendererIpc.getDatabaseSize(),
        rendererIpc.getDatabasePath(),
      ]);
      setDatabaseSize(sizeInfo);
      setDatabasePath(dbPath);
      message.success(t("settingsPage.messages.refreshDatabaseInfoSuccess"));
    } catch (error) {
      console.error("刷新数据库信息失败:", error);
      message.error(t("settingsPage.messages.refreshDatabaseInfoFailed"));
    }
  };

  const handleMinimizeOnEscChange = async (checked: boolean) => {
    try {
      await rendererIpc.updateMinimizeOnEsc(checked);
      setMinimizeOnEsc(checked);
      showSavedIndicator();
      message.success(t("settingsPage.messages.settingsSavedRestart"));
      setTimeout(async () => {
        await rendererIpc.restartApp();
      }, 3000);
    } catch {
      message.error(t("settingsPage.messages.saveSettingsFailed"));
    }
  };

  const handleShortcutKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const shortcut = formatShortcut(e.nativeEvent);
    setShortcutInput(shortcut);
    setShortcutError(null);
  };

  const handleShortcutSave = async () => {
    if (!validateShortcut(shortcutInput)) {
      setShortcutError(t("settingsPage.messages.shortcutInvalid"));
      return;
    }
    try {
      setShortcutLoading(true);
      await setMainWindowShortcut(shortcutInput);
      showSavedIndicator();
      message.success(t("settingsPage.messages.shortcutSaved"));
      setShortcutError(null);
    } catch {
      message.error(t("settingsPage.messages.shortcutSaveFailed"));
    } finally {
      setShortcutLoading(false);
    }
  };

  const handleSelectStoragePath = async () => {
    try {
      const selectedPath = await rendererIpc.getDirPath();
      const nextPath = Array.isArray(selectedPath)
        ? selectedPath[0]
        : selectedPath;
      if (nextPath) {
        setBaseStoragePath(nextPath);
      }
    } catch {
      message.error(t("settingsPage.messages.selectDirectoryFailed"));
    }
  };

  const handleSaveStoragePath = async () => {
    if (!canManageStorage) {
      message.warning(t("settingsPage.messages.storageAdminOnly"));
      return;
    }
    try {
      setStorageLoading(true);
      const result = await rendererIpc.applyStorageRoot(baseStoragePath);
      setBaseStoragePath(result.rootDir || baseStoragePath);
      setEffectiveStoragePath(result.rootDir || baseStoragePath);
      showSavedIndicator();
      message.success(t("settingsPage.messages.storagePathSaved"));
    } catch (error) {
      console.error("保存存储路径失败:", error);
      message.error(
        error instanceof Error
          ? error.message
          : t("settingsPage.messages.applyStorageRootFailed"),
      );
    } finally {
      setStorageLoading(false);
    }
  };

  const renderAppearance = () =>
    renderSettingsPageShell({
      icon: <BgColorsOutlined />,
      title: t("settingsPage.sidebar.appearance"),
      description: t("settingsPage.appearance.subtitle"),
      children: (
        <Card className={sectionCardClassName} variant="borderless">
          <div className="settings-section-stack">
            <div className={settingRowClassName}>
              <div>
                <Text strong className="block text-base">
                  {t("darkMode")}
                </Text>
              </div>
              <Switch
                checked={isDarkMode}
                onChange={handleDarkModeChange}
                checkedChildren={t("settingsPage.appearance.darkShort")}
                unCheckedChildren={t("settingsPage.appearance.lightShort")}
              />
            </div>

            <div className={settingRowClassName}>
              <div>
                <Text strong className="block text-base">
                  {t("settingsPage.appearance.displayLanguage")}
                </Text>
              </div>
              <Select
                value={language}
                onChange={handleLanguageChange}
                style={{ width: 160 }}
                options={[
                  {
                    label: t("settingsPage.appearance.languages.zhCN"),
                    value: "zh-CN",
                  },
                  {
                    label: t("settingsPage.appearance.languages.enUS"),
                    value: "en-US",
                  },
                ]}
              />
            </div>
          </div>
        </Card>
      ),
    });

  const renderApp = () =>
    renderSettingsPageShell({
      icon: <PlayCircleOutlined />,
      title: t("settingsPage.app.title"),
      description: t("settingsPage.app.subtitle"),
      children: (
        <Card className={sectionCardClassName} variant="borderless">
          <div className="settings-section-stack">
            <div className="settings-field-row">
              <div className="mb-3">
                <Text strong className="block text-base">
                  {t("settingsPage.app.mainWindowShortcut")}
                </Text>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <Input
                  ref={shortcutInputRef}
                  value={shortcutInput}
                  readOnly
                  onKeyDown={handleShortcutKeyDown}
                  onFocus={(e) => (e.target as HTMLInputElement).select()}
                  onBlur={handleShortcutSave}
                  style={{ width: 220 }}
                  status={shortcutError ? "error" : ""}
                  placeholder={t("settingsPage.app.shortcutPlaceholder")}
                  disabled={shortcutLoading}
                />
                <Button onClick={() => setShortcutInput("ALT+SPACE")}>
                  {t("settingsPage.app.resetDefault")}
                </Button>
                <Button
                  onClick={() => {
                    setShortcutInput("");
                    setShortcutError(null);
                    shortcutInputRef.current?.focus();
                  }}
                >
                  {t("settingsPage.app.clearShortcut")}
                </Button>
                <Button
                  type="primary"
                  icon={<SaveOutlined />}
                  loading={shortcutLoading}
                  onClick={handleShortcutSave}
                >
                  {t("common.actions.save")}
                </Button>
              </div>
              {shortcutError && (
                <div className="mt-2 text-red-500 text-sm" role="alert">
                  {shortcutError}
                </div>
              )}
            </div>

            <div className={settingRowClassName}>
              <div>
                <Text strong className="block text-base">
                  {t("settingsPage.app.minimizeOnEsc")}
                </Text>
              </div>
              <Switch
                checked={minimizeOnEsc}
                onChange={handleMinimizeOnEscChange}
              />
            </div>

            <div className={settingRowClassName}>
              <div>
                <Text strong className="block text-base">
                  {t("settingsPage.app.launchOnStartup")}
                </Text>
              </div>
              <Switch checked={autoLaunch} onChange={handleAutoLaunchChange} />
            </div>

            <div className={settingRowClassName}>
              <div>
                <Text strong className="block text-base">
                  {t("settingsPage.app.debugMode")}
                </Text>
              </div>
              <Switch checked={debugMode} onChange={handleDebugModeChange} />
            </div>
          </div>
        </Card>
      ),
    });

  const renderData = () =>
    renderSettingsPageShell({
      icon: <DatabaseOutlined />,
      title: t("settingsPage.data.title"),
      description: t("settingsPage.data.subtitle"),
      children: (
        <Card className={sectionCardClassName} variant="borderless">
          <div className="settings-field-row mb-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <Text strong className="block text-base">
                  {t("settingsPage.data.databaseInfo")}
                </Text>
                <Text type="secondary" className="block mt-2">
                  {databaseSize?.sizeFormatted ||
                    t("settingsPage.data.loadingDatabaseInfo")}
                </Text>
              </div>
              <Tooltip title={t("settingsPage.data.refreshDatabaseInfo")}>
                <Button
                  icon={<ReloadOutlined />}
                  type="text"
                  onClick={refreshDatabaseInfo}
                />
              </Tooltip>
            </div>
            <div className="mt-4">
              <Button
                type="link"
                icon={<FolderOpenOutlined />}
                className="p-0"
                onClick={handleOpenDatabaseDirectory}
                disabled={!databasePath}
              >
                {t("settingsPage.data.openDatabaseDirectory")}
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <div className="settings-field-row">
              <Text strong className="block text-base">
                {t("settingsPage.data.backupDatabase")}
              </Text>
              <Button
                type="primary"
                icon={<DownloadOutlined />}
                onClick={handleBackupDatabase}
                loading={backupLoading}
              >
                {t("settingsPage.data.backup")}
              </Button>
            </div>

            <div className="settings-field-row">
              <Text strong className="block text-base">
                {t("settingsPage.data.restoreDatabase")}
              </Text>
              <Button
                icon={<ReloadOutlined />}
                onClick={handleRestoreDatabase}
                loading={restoreLoading}
              >
                {t("settingsPage.data.restore")}
              </Button>
            </div>
          </div>

          {canManageLicenses && (
            <div className="settings-field-row mt-5 flex items-center justify-between gap-4">
              <div>
                <Text strong className="block text-base">
                  {t("settingsPage.data.licenseManagement")}
                </Text>
                <Text type="secondary">
                  {t("settingsPage.data.licenseDescription")}
                </Text>
              </div>
              <Button
                icon={<LockOutlined />}
                onClick={() => navigate(licenseManagementPath)}
              >
                {t("settingsPage.data.open")}
              </Button>
            </div>
          )}
        </Card>
      ),
    });

  const renderWorkspace = () => {
    return renderSettingsPageShell({
      icon: <AppstoreOutlined />,
      title: t("settingsPage.workspace.title"),
      description: t("settingsPage.workspace.subtitle"),
      children: (
        <Card className={sectionCardClassName} variant="borderless">
          <BackendServerSettings embedded />
        </Card>
      ),
    });
  };

  const renderStorage = () =>
    renderSettingsPageShell({
      icon: <FolderOpenOutlined />,
      title: t("settingsPage.storage.title"),
      description: t("settingsPage.storage.subtitle"),
      children: (
        <Card className={sectionCardClassName} variant="borderless">
          <div className="settings-field-row">
            <Text strong className="block text-base mb-2">
              {t("settingsPage.storage.storageRoot")}
            </Text>

            <div className="mb-4">
              <Text type="secondary">
                {t("settingsPage.storage.currentStoragePath", {
                  path:
                    effectiveStoragePath ||
                    t("settingsPage.storage.defaultStoragePath"),
                })}
              </Text>
            </div>

            <div className="flex gap-2 flex-wrap">
              <Input
                value={baseStoragePath}
                placeholder={t("settingsPage.storage.defaultStoragePath")}
                readOnly
                className="flex-1 min-w-[320px]"
              />
              <Button
                onClick={handleSelectStoragePath}
                disabled={!canManageStorage}
              >
                {t("settingsPage.storage.selectDirectory")}
              </Button>
              <Button
                type="primary"
                onClick={handleSaveStoragePath}
                loading={storageLoading}
                disabled={!canManageStorage}
              >
                {t("common.actions.save")}
              </Button>
            </div>
          </div>
        </Card>
      ),
    });

  const content = {
    appearance: renderAppearance(),
    workspace: renderWorkspace(),
    ai: <AiSettingsPanel onClose={closeSettings} />,
    app: renderApp(),
    data: renderData(),
    storage: renderStorage(),
  }[activeCategory];

  return (
    <div className="settings-route-page theme-app-shell">
      <div className="settings-modal-surface">
        <div className="settings-modal-layout">
          <aside className="settings-sidebar">
            <div className="settings-sidebar__nav">
              {sidebarItems.map((item) => {
                const active = activeCategory === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setActiveCategory(item.key)}
                    className={`theme-settings-nav-item settings-sidebar__item w-full cursor-pointer text-left transition-all duration-200 ${
                      active ? "is-active" : ""
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="theme-settings-nav-icon settings-sidebar__icon flex items-center justify-center text-lg">
                        {item.icon}
                      </div>
                      <div>
                        <div className="font-semibold text-[15px]">
                          {item.title}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          <section className="settings-content">{content}</section>
        </div>
      </div>

      <Modal
        title={t("settingsPage.debugPasswordModal.title")}
        open={debugPasswordModalVisible}
        onOk={handleDebugPasswordSubmit}
        onCancel={() => setDebugPasswordModalVisible(false)}
        okText={t("common.actions.confirm")}
        cancelText={t("common.actions.cancel")}
        maskClosable={false}
      >
        <div className="mb-4">
          <p>{t("settingsPage.debugPasswordModal.prompt")}</p>
          <Input.Password
            prefix={<LockOutlined />}
            placeholder={t(
              "settingsPage.debugPasswordModal.passwordPlaceholder",
            )}
            value={debugPassword}
            onChange={(e) => setDebugPassword(e.target.value)}
            onPressEnter={handleDebugPasswordSubmit}
            status={passwordError ? "error" : ""}
          />
          {passwordError && (
            <p className="text-red-500 mt-1">{passwordError}</p>
          )}
        </div>
        <p className="text-yellow-500">
          <ExclamationCircleOutlined className="mr-1" />
          {t("settingsPage.debugPasswordModal.warning")}
        </p>
      </Modal>
    </div>
  );
};
