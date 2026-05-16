import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  AppstoreOutlined,
  BgColorsOutlined,
  CheckCircleOutlined,
  DatabaseOutlined,
  DownloadOutlined,
  ExclamationCircleOutlined,
  FolderOpenOutlined,
  KeyOutlined,
  LockOutlined,
  PlayCircleOutlined,
  ReloadOutlined,
  SaveOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import config from "../../../config";
import { licenseApiService, type LocalLicenseState } from "../../api";
import { AiProviderIcon } from "../../components/AiProviderIcon";
import { BackendServerSettings } from "../../components/slice/AuthComponents/BackendServerSettings";
import {
  Tooltip,
  UiButton,
  UiConfirmDialog,
  UiFieldRow,
  UiInput,
  UiModal,
  UiSectionCard,
  UiSelect,
  UiSwitch,
} from "../../components/ui";
import { uiToast } from "../../components/ui/toast";
import { rendererIpc } from "../../ipc";
import {
  useAppStore,
  useAuthStore,
  useBackendServerStore,
  useGlobalStore,
  useSettingsStore,
} from "../../stores";
import { AiSettingsPanel } from "./AiSettingsPanel";
import { TranslationAgentSettingsPanel } from "./TranslationAgentSettingsPanel";

interface DatabaseSizeInfo {
  size: number;
  sizeFormatted: string;
}

type SettingsCategory =
  | "appearance"
  | "workspace"
  | "ai"
  | "agents"
  | "app"
  | "license"
  | "data"
  | "storage";

const SETTINGS_CATEGORIES: SettingsCategory[] = [
  "appearance",
  "workspace",
  "ai",
  "agents",
  "app",
  "license",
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
  const parts = shortcut
    .split("+")
    .map((segment) => segment.trim().toUpperCase());
  const hasModifier = parts.some((part) => MODIFIERS.includes(part));
  const hasMain = parts.some((part) => MAIN_KEYS.includes(part));
  return hasModifier && hasMain && parts.length >= 2;
};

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
  const updateState = useGlobalStore((state) => state.updateState);
  const setUpdateState = useGlobalStore((state) => state.setUpdateState);
  const openUpdatePrompt = useGlobalStore((state) => state.openUpdatePrompt);
  const isElectronEnv = useGlobalStore((state) => state.runtimeEnv.isElectron);

  const userInfo = useAuthStore((state) => state.userInfo);
  const getUserInfo = useAuthStore((state) => state.getUserInfo);
  const syncProfilesFromIpc = useBackendServerStore(
    (state) => state.syncProfilesFromIpc,
  );
  const canManageStorage =
    !config.appConfig.requireAuth ||
    !!userInfo?.is_admin ||
    !!userInfo?.is_superuser;
  const canManageLocalLicense =
    !!userInfo &&
    userInfo.identity_source !== "cloud" &&
    (!!userInfo.is_admin || !!userInfo.is_superuser);
  const canOpenFullLicenseManagement =
    canManageLocalLicense && !!userInfo?.is_superuser;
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
  const [localLicense, setLocalLicense] = useState<LocalLicenseState | null>(
    null,
  );
  const [localLicenseLoading, setLocalLicenseLoading] = useState(false);
  const [localInvitationCode, setLocalInvitationCode] = useState("");
  const [localLicenseActivating, setLocalLicenseActivating] = useState(false);
  const [saveNoticeVisible, setSaveNoticeVisible] = useState(false);
  const [restoreConfirmOpen, setRestoreConfirmOpen] = useState(false);
  const [restartConfirmOpen, setRestartConfirmOpen] = useState(false);
  const saveNoticeTimerRef = useRef<number | null>(null);

  const correctPassword = "www.zhangqiu.pro";
  const visibleSettingsCategories = useMemo<SettingsCategory[]>(
    () =>
      SETTINGS_CATEGORIES.filter(
        (category) => category !== "license" || canManageLocalLicense,
      ),
    [canManageLocalLicense],
  );

  const sidebarItems = useMemo(
    () =>
      [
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
          icon: <AiProviderIcon iconKey="openai" />,
          title: t("settingsPage.sidebar.ai"),
        },
        {
          key: "agents" as const,
          icon: <AiProviderIcon iconKey="langchain" />,
          title: t("settingsPage.sidebar.agents"),
        },
        {
          key: "app" as const,
          icon: <PlayCircleOutlined />,
          title: t("settingsPage.sidebar.app"),
        },
        {
          key: "license" as const,
          icon: <KeyOutlined />,
          title: t("settingsPage.sidebar.license"),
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
      ].filter((item) => visibleSettingsCategories.includes(item.key)),
    [t, visibleSettingsCategories],
  );
  const effectiveCategory = visibleSettingsCategories.includes(activeCategory)
    ? activeCategory
    : "appearance";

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
            <h2 className="settings-page-title">{title}</h2>
            <p className="settings-page-description">{description}</p>
          </div>
        </div>
      </header>
      <main className="settings-page-body">{children}</main>
      <footer className="settings-page-footer">
        <span
          className={`settings-page-footer__status ${
            saveNoticeVisible ? "is-visible" : ""
          }`}
          aria-live="polite"
        >
          <CheckCircleOutlined />
          {t("settingsPage.footer.savedStatus")}
        </span>
        <div className="settings-page-footer__actions">
          <UiButton variant="light" onPress={closeSettings}>
            {t("common.actions.close")}
          </UiButton>
          <UiButton
            color="primary"
            variant="solid"
            startContent={<SaveOutlined />}
            isLoading={saveLoading}
            onPress={onSave || showSavedIndicator}
          >
            {t("common.actions.save")}
          </UiButton>
        </div>
      </footer>
    </div>
  );

  useEffect(() => {
    i18n.changeLanguage(language);
  }, [language, i18n]);

  useEffect(() => {
    if (!visibleSettingsCategories.includes(activeCategory)) {
      setActiveCategory("appearance");
    }
  }, [activeCategory, visibleSettingsCategories]);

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

  useEffect(() => {
    if (!canManageLocalLicense || effectiveCategory !== "license") return;

    const loadLocalLicense = async () => {
      try {
        setLocalLicenseLoading(true);
        const data = await licenseApiService.getCurrentLocalLicense();
        setLocalLicense(data);
      } catch (error: any) {
        console.error("加载本地授权信息失败:", error);
        uiToast.error(
          error?.response?.data?.error ||
            t("settingsPage.messages.loadLocalLicenseFailed"),
        );
      } finally {
        setLocalLicenseLoading(false);
      }
    };

    void loadLocalLicense();
  }, [canManageLocalLicense, effectiveCategory, t]);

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

  const refreshLocalLicense = async () => {
    const data = await licenseApiService.getCurrentLocalLicense();
    setLocalLicense(data);
    return data;
  };

  const handleLocalInvitationChange = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    setLocalInvitationCode(
      event.target.value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase(),
    );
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

  const handleManualUpdateCheck = async () => {
    try {
      const nextState = await rendererIpc.checkForUpdates({ manual: true });
      setUpdateState(nextState);

      if (nextState.status === "not-available") {
        uiToast.success(t("appUpdate.messages.upToDate"));
        return;
      }

      if (nextState.status === "downloaded") {
        openUpdatePrompt();
        return;
      }

      if (nextState.status === "downloading") {
        uiToast.info(t("appUpdate.messages.downloading"));
        return;
      }

      if (nextState.status === "error") {
        uiToast.error(
          nextState.errorMessage || t("appUpdate.messages.checkFailed"),
        );
      }
    } catch (error) {
      console.error("检查更新失败:", error);
      uiToast.error(t("appUpdate.messages.checkFailed"));
    }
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
        uiToast.success(
          t("settingsPage.messages.backupDatabaseSuccess", {
            path: result.filePath,
          }),
        );
      } else if (!result.message.includes("取消")) {
        uiToast.warning(result.message);
      }
    } catch (error) {
      console.error("备份数据库失败:", error);
      uiToast.error(t("settingsPage.messages.backupDatabaseFailed"));
    } finally {
      setBackupLoading(false);
    }
  };

  const handleRestoreDatabase = async () => {
    try {
      setRestoreLoading(true);
      const result = await rendererIpc.restoreDatabase();
      if (result.success) {
        uiToast.success(result.message);
        if (result.requiresRestart) {
          setRestartConfirmOpen(true);
        }
      } else if (!result.message.includes("取消")) {
        uiToast.warning(result.message);
      }
    } catch (error) {
      console.error("恢复数据库失败:", error);
      uiToast.error(t("settingsPage.messages.restoreDatabaseFailed"));
    } finally {
      setRestoreLoading(false);
    }
  };

  const handleOpenDatabaseDirectory = async () => {
    try {
      if (databasePath) {
        await rendererIpc.openFileDirectory(databasePath);
      }
    } catch (error) {
      console.error("打开数据库目录失败:", error);
      uiToast.error(t("settingsPage.messages.openDatabaseDirectoryFailed"));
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
      uiToast.success(t("settingsPage.messages.refreshDatabaseInfoSuccess"));
    } catch (error) {
      console.error("刷新数据库信息失败:", error);
      uiToast.error(t("settingsPage.messages.refreshDatabaseInfoFailed"));
    }
  };

  const handleLocalLicenseActivate = async () => {
    if (!/^[A-Z0-9]{12}$/.test(localInvitationCode)) {
      uiToast.error(t("settingsPage.messages.invitationCodeInvalid"));
      return;
    }

    try {
      setLocalLicenseActivating(true);
      await licenseApiService.activateLocalCode({
        invitation_code: localInvitationCode,
      });
      await Promise.all([refreshLocalLicense(), getUserInfo({ silent: true })]);
      setLocalInvitationCode("");
      uiToast.success(t("settingsPage.messages.localLicenseActivated"));
    } catch (error: any) {
      console.error("激活本地邀请码失败:", error);
      uiToast.error(
        error?.response?.data?.error ||
          t("settingsPage.messages.localLicenseActivationFailed"),
      );
    } finally {
      setLocalLicenseActivating(false);
    }
  };

  const handleMinimizeOnEscChange = async (checked: boolean) => {
    try {
      await rendererIpc.updateMinimizeOnEsc(checked);
      setMinimizeOnEsc(checked);
      showSavedIndicator();
      setTimeout(async () => {
        await rendererIpc.restartApp();
      }, 3000);
    } catch {
      uiToast.error(t("settingsPage.messages.saveSettingsFailed"));
    }
  };

  const handleShortcutKeyDown = (
    event: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    event.preventDefault();
    const shortcut = formatShortcut(event.nativeEvent);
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
      setShortcutError(null);
    } catch {
      uiToast.error(t("settingsPage.messages.shortcutSaveFailed"));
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
      uiToast.error(t("settingsPage.messages.selectDirectoryFailed"));
    }
  };

  const handleSaveStoragePath = async () => {
    if (!canManageStorage) {
      uiToast.warning(t("settingsPage.messages.storageAdminOnly"));
      return;
    }
    try {
      setStorageLoading(true);
      const result = await rendererIpc.applyStorageRoot(baseStoragePath);
      setBaseStoragePath(result.rootDir || baseStoragePath);
      setEffectiveStoragePath(result.rootDir || baseStoragePath);
      showSavedIndicator();
    } catch (error) {
      console.error("保存存储路径失败:", error);
      uiToast.error(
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
        <UiSectionCard>
          <div className="settings-section-stack">
            <UiFieldRow className="flex items-center justify-between gap-4">
              <div>
                <div className="text-base font-semibold text-foreground">
                  {t("darkMode")}
                </div>
              </div>
              <UiSwitch checked={isDarkMode} onChange={handleDarkModeChange} />
            </UiFieldRow>

            <UiFieldRow className="settings-appearance-language-row">
              <div>
                <div className="whitespace-nowrap text-base font-semibold text-foreground">
                  {t("settingsPage.appearance.displayLanguage")}
                </div>
              </div>
              <UiSelect
                ariaLabel={t("settingsPage.appearance.displayLanguage")}
                value={language}
                onChange={handleLanguageChange}
                className="settings-appearance-language-select"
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
            </UiFieldRow>
          </div>
        </UiSectionCard>
      ),
    });

  const renderApp = () =>
    renderSettingsPageShell({
      icon: <PlayCircleOutlined />,
      title: t("settingsPage.app.title"),
      description: t("settingsPage.app.subtitle"),
      children: (
        <UiSectionCard>
          <div className="settings-section-stack">
            <UiFieldRow>
              <div className="mb-3 text-base font-semibold text-foreground">
                {t("settingsPage.app.mainWindowShortcut")}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <UiInput
                  id="settings-shortcut-input"
                  value={shortcutInput}
                  readOnly
                  onKeyDown={handleShortcutKeyDown}
                  onFocus={(event) =>
                    (event.target as HTMLInputElement).select()
                  }
                  onBlur={() => void handleShortcutSave()}
                  className="w-[220px]"
                  isInvalid={!!shortcutError}
                  errorMessage={shortcutError || undefined}
                  placeholder={t("settingsPage.app.shortcutPlaceholder")}
                  isDisabled={shortcutLoading}
                />
                <UiButton
                  variant="light"
                  onPress={() => setShortcutInput("ALT+SPACE")}
                >
                  {t("settingsPage.app.resetDefault")}
                </UiButton>
                <UiButton
                  variant="light"
                  onPress={() => {
                    setShortcutInput("");
                    setShortcutError(null);
                    document.getElementById("settings-shortcut-input")?.focus();
                  }}
                >
                  {t("settingsPage.app.clearShortcut")}
                </UiButton>
                <UiButton
                  color="primary"
                  variant="solid"
                  startContent={<SaveOutlined />}
                  isLoading={shortcutLoading}
                  onPress={() => void handleShortcutSave()}
                >
                  {t("common.actions.save")}
                </UiButton>
              </div>
            </UiFieldRow>

            <UiFieldRow className="flex items-center justify-between gap-4">
              <div>
                <div className="text-base font-semibold text-foreground">
                  {t("settingsPage.app.updateTitle")}
                </div>
                <div className="mt-1 text-sm text-[var(--text-secondary)]">
                  {t("settingsPage.app.updateStatus", {
                    version: updateState.currentVersion || "-",
                    status: t(`appUpdate.status.${updateState.status}`),
                  })}
                </div>
              </div>
              <UiButton
                variant="light"
                startContent={<ReloadOutlined />}
                isLoading={
                  updateState.status === "checking" && !!updateState.manual
                }
                isDisabled={!isElectronEnv}
                onPress={() => void handleManualUpdateCheck()}
              >
                {t("settingsPage.app.checkForUpdates")}
              </UiButton>
            </UiFieldRow>

            <UiFieldRow className="flex items-center justify-between gap-4">
              <div className="text-base font-semibold text-foreground">
                {t("settingsPage.app.minimizeOnEsc")}
              </div>
              <UiSwitch
                checked={minimizeOnEsc}
                onChange={handleMinimizeOnEscChange}
              />
            </UiFieldRow>

            <UiFieldRow className="flex items-center justify-between gap-4">
              <div className="text-base font-semibold text-foreground">
                {t("settingsPage.app.launchOnStartup")}
              </div>
              <UiSwitch
                checked={autoLaunch}
                onChange={handleAutoLaunchChange}
              />
            </UiFieldRow>

            <UiFieldRow className="flex items-center justify-between gap-4">
              <div className="text-base font-semibold text-foreground">
                {t("settingsPage.app.debugMode")}
              </div>
              <UiSwitch checked={debugMode} onChange={handleDebugModeChange} />
            </UiFieldRow>
          </div>
        </UiSectionCard>
      ),
    });

  const renderData = () =>
    renderSettingsPageShell({
      icon: <DatabaseOutlined />,
      title: t("settingsPage.data.title"),
      description: t("settingsPage.data.subtitle"),
      children: (
        <UiSectionCard>
          <UiFieldRow className="mb-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-base font-semibold text-foreground">
                  {t("settingsPage.data.databaseInfo")}
                </div>
                <div className="mt-2 text-sm text-[var(--text-secondary)]">
                  {databaseSize?.sizeFormatted ||
                    t("settingsPage.data.loadingDatabaseInfo")}
                </div>
              </div>
              <Tooltip content={t("settingsPage.data.refreshDatabaseInfo")}>
                <UiButton
                  isIconOnly
                  variant="light"
                  aria-label={t("settingsPage.data.refreshDatabaseInfo")}
                  onPress={() => void refreshDatabaseInfo()}
                >
                  <ReloadOutlined />
                </UiButton>
              </Tooltip>
            </div>
            <div className="mt-4">
              <UiButton
                variant="light"
                startContent={<FolderOpenOutlined />}
                onPress={() => void handleOpenDatabaseDirectory()}
                isDisabled={!databasePath}
                className="px-0 text-primary"
              >
                {t("settingsPage.data.openDatabaseDirectory")}
              </UiButton>
            </div>
          </UiFieldRow>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <UiFieldRow>
              <div className="mb-3 text-base font-semibold text-foreground">
                {t("settingsPage.data.backupDatabase")}
              </div>
              <UiButton
                color="primary"
                variant="solid"
                startContent={<DownloadOutlined />}
                onPress={() => void handleBackupDatabase()}
                isLoading={backupLoading}
              >
                {t("settingsPage.data.backup")}
              </UiButton>
            </UiFieldRow>

            <UiFieldRow>
              <div className="mb-3 text-base font-semibold text-foreground">
                {t("settingsPage.data.restoreDatabase")}
              </div>
              <UiButton
                variant="light"
                startContent={<ReloadOutlined />}
                onPress={() => setRestoreConfirmOpen(true)}
                isLoading={restoreLoading}
              >
                {t("settingsPage.data.restore")}
              </UiButton>
            </UiFieldRow>
          </div>
        </UiSectionCard>
      ),
    });

  const renderLicense = () =>
    renderSettingsPageShell({
      icon: <KeyOutlined />,
      title: t("settingsPage.license.title"),
      description: t("settingsPage.license.subtitle"),
      children: (
        <UiSectionCard>
          <div className="settings-section-stack">
            <UiFieldRow>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <div className="text-sm text-[var(--text-secondary)]">
                    {t("settingsPage.license.currentPackage")}
                  </div>
                  <div className="mt-2 text-2xl font-semibold text-foreground">
                    {localLicenseLoading
                      ? t("settingsPage.license.loading")
                      : localLicense?.package_name ||
                        t("settingsPage.license.freePackage")}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-[var(--text-secondary)]">
                    {t("settingsPage.license.currentInvitationCode")}
                  </div>
                  <div className="mt-2 font-mono text-lg font-semibold text-foreground">
                    {localLicenseLoading
                      ? "-"
                      : localLicense?.invitation_code ||
                        t("settingsPage.license.notEntered")}
                  </div>
                </div>
              </div>
            </UiFieldRow>

            <UiFieldRow>
              <div className="mb-3 text-base font-semibold text-foreground">
                {t("settingsPage.license.activateTitle")}
              </div>
              <div className="flex flex-wrap items-start gap-2">
                <UiInput
                  value={localInvitationCode}
                  maxLength={12}
                  onChange={handleLocalInvitationChange}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      void handleLocalLicenseActivate();
                    }
                  }}
                  className="min-w-[260px] max-w-[320px]"
                  placeholder={t("settingsPage.license.invitationPlaceholder")}
                  isDisabled={localLicenseActivating}
                />
                <UiButton
                  color="primary"
                  variant="solid"
                  startContent={<KeyOutlined />}
                  isLoading={localLicenseActivating}
                  isDisabled={localInvitationCode.length !== 12}
                  onPress={() => void handleLocalLicenseActivate()}
                >
                  {t("settingsPage.license.activate")}
                </UiButton>
              </div>
            </UiFieldRow>

            {canOpenFullLicenseManagement ? (
              <UiFieldRow className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-base font-semibold text-foreground">
                    {t("settingsPage.license.fullManagement")}
                  </div>
                  <div className="text-sm text-[var(--text-secondary)]">
                    {t("settingsPage.license.fullManagementDescription")}
                  </div>
                </div>
                <UiButton
                  variant="light"
                  startContent={<LockOutlined />}
                  onPress={() => navigate(licenseManagementPath)}
                >
                  {t("settingsPage.license.openFullManagement")}
                </UiButton>
              </UiFieldRow>
            ) : null}
          </div>
        </UiSectionCard>
      ),
    });

  const renderWorkspace = () =>
    renderSettingsPageShell({
      icon: <AppstoreOutlined />,
      title: t("settingsPage.workspace.title"),
      description: t("settingsPage.workspace.subtitle"),
      children: (
        <UiSectionCard>
          <BackendServerSettings embedded />
        </UiSectionCard>
      ),
    });

  const renderStorage = () =>
    renderSettingsPageShell({
      icon: <FolderOpenOutlined />,
      title: t("settingsPage.storage.title"),
      description: t("settingsPage.storage.subtitle"),
      children: (
        <UiSectionCard>
          <UiFieldRow>
            <div className="mb-2 text-base font-semibold text-foreground">
              {t("settingsPage.storage.storageRoot")}
            </div>

            <div className="mb-4 text-sm text-[var(--text-secondary)]">
              {t("settingsPage.storage.currentStoragePath", {
                path:
                  effectiveStoragePath ||
                  t("settingsPage.storage.defaultStoragePath"),
              })}
            </div>

            <div className="flex flex-wrap gap-2">
              <UiInput
                value={baseStoragePath}
                placeholder={t("settingsPage.storage.defaultStoragePath")}
                readOnly
                className="min-w-[320px] flex-1"
              />
              <UiButton
                variant="light"
                onPress={() => void handleSelectStoragePath()}
                isDisabled={!canManageStorage}
              >
                {t("settingsPage.storage.selectDirectory")}
              </UiButton>
              <UiButton
                color="primary"
                variant="solid"
                onPress={() => void handleSaveStoragePath()}
                isLoading={storageLoading}
                isDisabled={!canManageStorage}
              >
                {t("common.actions.save")}
              </UiButton>
            </div>
          </UiFieldRow>
        </UiSectionCard>
      ),
    });

  const content = {
    appearance: renderAppearance(),
    workspace: renderWorkspace(),
    ai: <AiSettingsPanel onClose={closeSettings} />,
    agents: <TranslationAgentSettingsPanel onClose={closeSettings} />,
    app: renderApp(),
    license: renderLicense(),
    data: renderData(),
    storage: renderStorage(),
  }[effectiveCategory];

  return (
    <div className="settings-route-page theme-app-shell">
      <div className="settings-modal-surface">
        <div className="settings-modal-layout">
          <aside className="settings-sidebar">
            <div className="settings-sidebar__nav">
              {sidebarItems.map((item) => {
                const active = effectiveCategory === item.key;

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
                      <div className="font-semibold text-[15px]">
                        {item.title}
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

      <UiModal
        isOpen={debugPasswordModalVisible}
        onOpenChange={(open) => {
          if (!open) setDebugPasswordModalVisible(false);
        }}
        title={t("settingsPage.debugPasswordModal.title")}
        footer={
          <>
            <UiButton
              variant="light"
              onPress={() => setDebugPasswordModalVisible(false)}
            >
              {t("common.actions.cancel")}
            </UiButton>
            <UiButton
              color="primary"
              variant="solid"
              onPress={() => void handleDebugPasswordSubmit()}
            >
              {t("common.actions.confirm")}
            </UiButton>
          </>
        }
      >
        <div className="mb-4 text-sm text-foreground">
          {t("settingsPage.debugPasswordModal.prompt")}
        </div>
        <UiInput
          type="password"
          startContent={<LockOutlined />}
          placeholder={t("settingsPage.debugPasswordModal.passwordPlaceholder")}
          value={debugPassword}
          onValueChange={setDebugPassword}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              void handleDebugPasswordSubmit();
            }
          }}
          isInvalid={!!passwordError}
          errorMessage={passwordError || undefined}
        />
        <div className="mt-4 flex items-start gap-2 text-sm text-warning-700">
          <ExclamationCircleOutlined className="mt-0.5" />
          <span>{t("settingsPage.debugPasswordModal.warning")}</span>
        </div>
      </UiModal>

      <UiConfirmDialog
        isOpen={restoreConfirmOpen}
        onOpenChange={setRestoreConfirmOpen}
        title={t("settingsPage.confirmRestore.title")}
        description={
          <div className="space-y-2 text-sm">
            <p>{t("settingsPage.confirmRestore.intro")}</p>
            <ul className="list-disc pl-5">
              <li>{t("settingsPage.confirmRestore.steps.backupCurrent")}</li>
              <li>{t("settingsPage.confirmRestore.steps.replaceCurrent")}</li>
              <li>{t("settingsPage.confirmRestore.steps.restartRequired")}</li>
            </ul>
            <p className="text-warning-700">
              {t("settingsPage.confirmRestore.irreversible")}
            </p>
          </div>
        }
        confirmText={t("settingsPage.confirmRestore.confirm")}
        cancelText={t("common.actions.cancel")}
        confirmColor="danger"
        onConfirm={handleRestoreDatabase}
      />

      <UiConfirmDialog
        isOpen={restartConfirmOpen}
        onOpenChange={setRestartConfirmOpen}
        title={t("settingsPage.confirmRestart.title")}
        description={t("settingsPage.confirmRestart.content")}
        confirmText={t("settingsPage.confirmRestart.restartNow")}
        cancelText={t("settingsPage.confirmRestart.restartLater")}
        onConfirm={async () => {
          await rendererIpc.restartApp();
        }}
      />
    </div>
  );
};
