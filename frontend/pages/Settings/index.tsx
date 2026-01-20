import {
  Card,
  Switch,
  Select,
  Typography,
  Row,
  Col,
  Button,
  Modal,
  message,
  Tooltip,
  Input,
} from "antd";
import { useTranslation } from "react-i18next";
import {
  BgColorsOutlined,
  GlobalOutlined,
  SettingOutlined,
  CheckCircleOutlined,
  DatabaseOutlined,
  DownloadOutlined,
  ExclamationCircleOutlined,
  PlayCircleOutlined,
  LockOutlined,
  ReloadOutlined,
  FolderOpenOutlined,
} from "@ant-design/icons";
import { useEffect, useState, useRef } from "react";
import type { InputRef } from "antd";

import { useSettingsStore, useAppStore, useGlobalStore } from "../../stores";
import { rendererIpc } from "../../ipc";
import { userSettingApi } from "../../api";

const { Title, Text } = Typography;
const { confirm } = Modal;

interface DatabaseSizeInfo {
  size: number;
  sizeFormatted: string;
}

const MODIFIERS = ["CTRL", "ALT", "SHIFT", "META"];
const MAIN_KEYS = [
  ...Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i)), // A-Z
  ...Array.from({ length: 12 }, (_, i) => `F${i + 1}`), // F1-F12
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

export const Settings = () => {
  const { t, i18n } = useTranslation();

  // Use settings from the settings store
  const isDarkMode = useSettingsStore((state) => state.isDarkMode);
  const language = useSettingsStore((state) => state.language);

  // Use global store values
  const downloadProgress = useGlobalStore((state) => state.downloadProgress);
  const appLatestYml = useGlobalStore((state) => state.appLatestYml);

  const [saved, setSaved] = useState(false);
  const [backupLoading, setBackupLoading] = useState(false);
  const [restoreLoading, setRestoreLoading] = useState(false);
  const [debugPasswordModalVisible, setDebugPasswordModalVisible] =
    useState(false);
  const [databaseSize, setDatabaseSize] = useState<DatabaseSizeInfo | null>(
    null,
  );
  const [databasePath, setDatabasePath] = useState<string>("");
  const [pendingDebugMode, setPendingDebugMode] = useState(false);
  const [debugPassword, setDebugPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [minimizeOnEsc, setMinimizeOnEsc] = useState(false);

  // Get settings from the store
  const setIsDarkMode = useSettingsStore((state) => state.setDarkMode);
  const setLanguage = useSettingsStore((state) => state.setLanguage);
  const getAppVersion = useAppStore((state) => state.getAppVersion);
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
  const [shortcutInput, setShortcutInput] = useState("");
  const [shortcutLoading, setShortcutLoading] = useState(false);
  const [shortcutError, setShortcutError] = useState<string | null>(null);
  const shortcutInputRef = useRef<InputRef>(null);

  const [baseStoragePath, setBaseStoragePath] = useState<string>("");
  const [storageLoading, setStorageLoading] = useState(false);
  const [migrationLoading, setMigrationLoading] = useState(false);
  const [moldMigrationLoading, setMoldMigrationLoading] = useState(false);

  const [version, setVersion] = useState("");
  const correctPassword = "www.zhangqiu.pro";

  // Set language
  useEffect(() => {
    i18n.changeLanguage(language);
  }, [language, i18n]);

  // Get app version and auto launch status
  useEffect(() => {
    const fetchVersion = async () => {
      const version = await getAppVersion();
      setVersion(version);
    };

    const fetchAutoLaunch = async () => {
      await getAutoLaunch();
    };

    const fetchDebugMode = async () => {
      await getDebugMode();
    };

    const fetchDatabaseInfo = async () => {
      try {
        const [sizeInfo, dbPath] = await Promise.all([
          rendererIpc.getDatabaseSize(),
          rendererIpc.getDatabasePath(),
        ]);
        setDatabaseSize(sizeInfo);
        setDatabasePath(dbPath);
      } catch (error) {
        console.error("获取数据库信息失败:", error);
      }
    };

    const fetchStorageSettings = async () => {
      try {
        const settings = await userSettingApi.getStorageSettings();
        setBaseStoragePath(settings.baseStoragePath || "");
      } catch (error) {
        console.error("获取存储设置失败:", error);
      }
    };

    fetchVersion();
    fetchAutoLaunch();
    fetchDebugMode();
    fetchDatabaseInfo();
    fetchStorageSettings();
  }, [getAppVersion, getAutoLaunch, getDebugMode]);

  // Handle language change
  const handleLanguageChange = (value: string) => {
    setLanguage(value);
    i18n.changeLanguage(value);
    showSavedIndicator();
  };

  const handleDarkModeChange = (checked: boolean) => {
    setIsDarkMode(checked);
    showSavedIndicator();
  };

  // 开机启动
  const handleAutoLaunchChange = async (checked: boolean) => {
    await setAutoLaunch(checked);
    showSavedIndicator();
  };

  // 调试模式
  const handleDebugModeChange = async (checked: boolean) => {
    // 关闭调试模式不需要密码
    if (!checked) {
      await setDebugMode(false);
      showSavedIndicator();
      return;
    }

    // 开启调试模式需要密码验证
    setPendingDebugMode(checked);
    setDebugPassword("");
    setPasswordError("");
    setDebugPasswordModalVisible(true);
  };

  // 处理密码验证
  const handleDebugPasswordSubmit = async () => {
    if (debugPassword === correctPassword) {
      setDebugPasswordModalVisible(false);
      await setDebugMode(pendingDebugMode);
      showSavedIndicator();
    } else {
      setPasswordError("密码不正确，请重试");
    }
  };

  const handleDebugPasswordCancel = () => {
    setDebugPasswordModalVisible(false);
  };

  const showSavedIndicator = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  // 备份数据库
  const handleBackupDatabase = async () => {
    try {
      setBackupLoading(true);

      const result = await rendererIpc.backupDatabase();

      if (result.success) {
        message.success(`数据库备份成功: ${result.filePath}`);
      } else {
        if (!result.message.includes("取消")) {
          message.warning(result.message);
        }
      }
    } catch (error) {
      console.error("备份数据库失败:", error);
      message.error("备份数据库失败");
    } finally {
      setBackupLoading(false);
    }
  };

  // 恢复数据库
  const handleRestoreDatabase = () => {
    confirm({
      title: "确认恢复数据库",
      icon: <ExclamationCircleOutlined />,
      content: (
        <div>
          <p>恢复操作将会：</p>
          <ul className="list-disc pl-5 mt-2">
            <li>自动备份当前数据库</li>
            <li>用选择的备份文件替换当前数据库</li>
            <li>需要重启应用以使更改生效</li>
          </ul>
          <p className="mt-2 text-orange-500">此操作不可撤销，是否继续？</p>
        </div>
      ),
      okText: "继续恢复",
      cancelText: "取消",
      onOk: async () => {
        try {
          setRestoreLoading(true);

          const result = await rendererIpc.restoreDatabase();

          if (result.success) {
            message.success(result.message);

            if (result.requiresRestart) {
              // 提示用户重启应用
              confirm({
                title: "需要重启应用",
                icon: <ExclamationCircleOutlined />,
                content:
                  "数据库已恢复，需要重启应用以加载新数据。是否立即重启？",
                okText: "立即重启",
                cancelText: "稍后重启",
                onOk: async () => {
                  await rendererIpc.restartApp();
                },
              });
            }
          } else {
            if (!result.message.includes("取消")) {
              message.warning(result.message);
            }
          }
        } catch (error) {
          console.error("恢复数据库失败:", error);
          message.error("恢复数据库失败");
        } finally {
          setRestoreLoading(false);
        }
      },
    });
  };

  // 打开数据库所在目录
  const handleOpenDatabaseDirectory = async () => {
    try {
      if (databasePath) {
        await rendererIpc.openFileDirectory(databasePath);
      }
    } catch (error) {
      console.error("打开数据库目录失败:", error);
      message.error("打开数据库目录失败");
    }
  };

  // 刷新数据库信息
  const refreshDatabaseInfo = async () => {
    try {
      const [sizeInfo, dbPath] = await Promise.all([
        rendererIpc.getDatabaseSize(),
        rendererIpc.getDatabasePath(),
      ]);
      setDatabaseSize(sizeInfo);
      setDatabasePath(dbPath);
      message.success("数据库信息已刷新");
    } catch (error) {
      console.error("刷新数据库信息失败:", error);
      message.error("刷新数据库信息失败");
    }
  };

  // Get minimizeOnEsc status
  useEffect(() => {
    const fetchMinimizeOnEsc = async () => {
      try {
        const value = await rendererIpc.getMinimizeOnEsc();
        setMinimizeOnEsc(!!value);
      } catch (error) {
        setMinimizeOnEsc(false);
      }
    };
    fetchMinimizeOnEsc();
  }, []);

  // Toggle minimizeOnEsc
  const handleMinimizeOnEscChange = async (checked: boolean) => {
    try {
      await rendererIpc.updateMinimizeOnEsc(checked);
      setMinimizeOnEsc(checked);
      showSavedIndicator();

      message.success("设置已保存，应用将在3秒后重启");

      // 延迟3秒重启应用
      setTimeout(async () => {
        await rendererIpc.restartApp();
      }, 3000);
    } catch (error) {
      // Handle error
    }
  };

  // 获取主窗口快捷键
  useEffect(() => {
    const fetchShortcut = async () => {
      const shortcut = await getMainWindowShortcut();
      setShortcutInput(shortcut);
      setShortcutError(null);
    };
    fetchShortcut();
  }, [getMainWindowShortcut]);

  // 主窗口快捷键录入
  const handleShortcutKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const shortcut = formatShortcut(e.nativeEvent);
    setShortcutInput(shortcut);
    setShortcutError(null);
  };

  const handleShortcutSave = async () => {
    if (!validateShortcut(shortcutInput)) {
      setShortcutError("请输入有效的组合快捷键（如 CTRL+ALT+X）");
      return;
    }
    setShortcutLoading(true);
    try {
      await setMainWindowShortcut(shortcutInput);
      showSavedIndicator();
      message.success("快捷键已保存，立即生效");
      setShortcutError(null);
    } catch (error) {
      message.error("保存快捷键失败");
    } finally {
      setShortcutLoading(false);
    }
  };

  const handleShortcutReset = () => {
    setShortcutInput("ALT+SPACE");
    setShortcutError(null);
    shortcutInputRef.current?.focus();
  };

  const handleShortcutClear = () => {
    setShortcutInput("");
    setShortcutError(null);
    shortcutInputRef.current?.focus();
  };

  const handleSelectStoragePath = async () => {
    try {
      const path = await rendererIpc.getDirPath();
      if (path) {
        setBaseStoragePath(path);
      }
    } catch (error) {
      message.error("选择目录失败");
    }
  };

  const handleSaveStoragePath = async () => {
    try {
      setStorageLoading(true);
      await userSettingApi.updateStorageSettings({ baseStoragePath });
      showSavedIndicator();
      message.success("存储路径设置已保存");
    } catch (error) {
      message.error("保存设置失败");
    } finally {
      setStorageLoading(false);
    }
  };

  const handleMigrateImages = async () => {
    confirm({
      title: "确认迁移任务图片数据",
      icon: <ExclamationCircleOutlined />,
      content: (
        <div>
          <p>迁移操作将会：</p>
          <ul className="list-disc pl-5 mt-2">
            <li>将数据库中的旧图片保存到磁盘</li>
            <li>如果路径已变更，尝试移动现有文件</li>
            <li>更新任务记录以引用新的存储方案</li>
          </ul>
          <p className="mt-2 text-orange-500">
            建议在操作前先备份数据库。是否继续？
          </p>
        </div>
      ),
      okText: "开始迁移",
      cancelText: "取消",
      onOk: async () => {
        try {
          setMigrationLoading(true);
          const result = await userSettingApi.migrateImages();
          if (result.success) {
            message.success(
              `迁移完成！影响任务数: ${result.tasksAffected}, 移动文件数: ${result.filesMoved}`,
            );
          }
        } catch (error) {
          console.error("迁移失败:", error);
          message.error("数据迁移失败");
        } finally {
          setMigrationLoading(false);
        }
      },
    });
  };

  const handleMigrateMoldImages = async () => {
    confirm({
      title: "确认迁移模具图片数据",
      icon: <ExclamationCircleOutlined />,
      content: (
        <div>
          <p>迁移操作将会：</p>
          <ul className="list-disc pl-5 mt-2">
            <li>将数据库中的模具旧图片保存到磁盘</li>
            <li>如果路径已变更，尝试移动现有文件</li>
            <li>更新模具记录以引用新的存储方案</li>
          </ul>
          <p className="mt-2 text-orange-500">
            建议在操作前先备份数据库。是否继续？
          </p>
        </div>
      ),
      okText: "开始迁移",
      cancelText: "取消",
      onOk: async () => {
        try {
          setMoldMigrationLoading(true);
          const result = await userSettingApi.migrateMoldImages();
          if (result.success) {
            message.success(
              `模具图片迁移完成！影响模具数: ${result.moldsAffected}, 移动文件数: ${result.filesMoved}`,
            );
          }
        } catch (error) {
          console.error("迁移失败:", error);
          message.error("数据迁移失败");
        } finally {
          setMoldMigrationLoading(false);
        }
      },
    });
  };

  return (
    <div className={`p-6 min-h-screen `}>
      {/* Debug Mode Password Modal */}
      <Modal
        title="调试模式密码验证"
        open={debugPasswordModalVisible}
        onOk={handleDebugPasswordSubmit}
        onCancel={handleDebugPasswordCancel}
        okText="确认"
        cancelText="取消"
        maskClosable={false}
      >
        <div className="mb-4">
          <p>请输入调试模式密码：</p>
          <Input.Password
            prefix={<LockOutlined />}
            placeholder="请输入密码"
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
          开启调试模式可能影响应用性能，请谨慎使用。
        </p>
      </Modal>

      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-8 flex items-center">
          <SettingOutlined
            className={`text-2xl mr-3 ${isDarkMode ? "text-blue-400" : "text-blue-500"}`}
          />
          <Title
            level={2}
            style={{ margin: 0 }}
            className={`mb-0 ${isDarkMode ? "text-white" : "text-gray-800"}`}
          >
            {t("settings")}
          </Title>

          {saved && (
            <div className="ml-4 flex items-center text-green-500 animate-fadeIn">
              <CheckCircleOutlined className="mr-1" />
              <Text className="text-green-500">{t("settingsSaved")}</Text>
            </div>
          )}
        </div>

        {/* Settings */}
        <Row gutter={[24, 36]} className="settings-grid">
          {/* Theme Setting */}
          <Col xs={24} md={12}>
            <Card
              className={`h-full transition-all duration-300 ${
                isDarkMode ? "bg-gray-800 border-gray-700" : "bg-white"
              }`}
              bordered={false}
            >
              <div className="flex items-center mb-6">
                <div
                  className={`p-2 rounded-full mr-3 ${
                    isDarkMode
                      ? "bg-blue-500/20 text-blue-400"
                      : "bg-blue-100 text-blue-500"
                  }`}
                >
                  <BgColorsOutlined className="text-xl" />
                </div>
                <Title
                  level={4}
                  className={`mb-0 ${isDarkMode ? "text-white" : "text-gray-800"}`}
                >
                  {t("theme")}
                </Title>
              </div>

              <div className={`flex flex-col`}>
                <div className="flex justify-between items-center p-4 rounded-lg transition-all duration-300 hover:bg-opacity-80 cursor-pointer">
                  <div>
                    <Text
                      className={`block text-base font-medium ${isDarkMode ? "text-white" : "text-gray-800"}`}
                    >
                      {t("darkMode")}
                    </Text>
                    <Text
                      className={`text-sm mt-1 block ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}
                    >
                      {isDarkMode
                        ? t("darkModeEnabled")
                        : t("darkModeDisabled")}
                    </Text>
                  </div>
                  <Switch
                    checked={isDarkMode}
                    onChange={handleDarkModeChange}
                    checkedChildren="🌙"
                    unCheckedChildren="☀️"
                    className={`${isDarkMode ? "bg-blue-500" : ""}`}
                  />
                </div>
              </div>
            </Card>
          </Col>

          {/* Language Setting */}
          <Col xs={24} md={12}>
            <Card
              className={`h-full transition-all duration-300 ${
                isDarkMode ? "bg-gray-800 border-gray-700" : "bg-white"
              }`}
              bordered={false}
            >
              <div className="flex items-center mb-6">
                <div
                  className={`p-2 rounded-full mr-3 ${
                    isDarkMode
                      ? "bg-purple-500/20 text-purple-400"
                      : "bg-purple-100 text-purple-500"
                  }`}
                >
                  <GlobalOutlined className="text-xl" />
                </div>
                <Title
                  level={4}
                  className={`mb-0 ${isDarkMode ? "text-white" : "text-gray-800"}`}
                >
                  {t("language")}
                </Title>
              </div>

              <div className={`flex flex-col`}>
                <div className="flex justify-between items-center p-4 rounded-lg transition-all duration-300 hover:bg-opacity-80">
                  <div>
                    <Text
                      className={`block text-base font-medium ${isDarkMode ? "text-white" : "text-gray-800"}`}
                    >
                      {t("selectLanguage")}
                    </Text>
                    <Text
                      className={`text-sm mt-1 block ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}
                    >
                      {language === "zh-CN"
                        ? "显示语言：中文"
                        : "Display language: English"}
                    </Text>
                  </div>
                  <Select
                    value={language}
                    onChange={handleLanguageChange}
                    style={{ width: 120 }}
                    options={[
                      { label: "中文", value: "zh-CN" },
                      { label: "English", value: "en-US" },
                    ]}
                    className={`${isDarkMode ? "ant-select-dark" : ""}`}
                    popupClassName={
                      isDarkMode ? "ant-select-dropdown-dark" : ""
                    }
                  />
                </div>
              </div>
            </Card>
          </Col>

          {/* App Settings */}
          <Col xs={24} md={12}>
            <Card
              className={`h-full transition-all duration-300 ${
                isDarkMode ? "bg-gray-800 border-gray-700" : "bg-white"
              }`}
              bordered={false}
            >
              <div className="flex items-center mb-6">
                <div
                  className={`p-2 rounded-full mr-3 ${
                    isDarkMode
                      ? "bg-orange-500/20 text-orange-400"
                      : "bg-orange-100 text-orange-500"
                  }`}
                >
                  <PlayCircleOutlined className="text-xl" />
                </div>
                <Title
                  level={4}
                  className={`mb-0 ${isDarkMode ? "text-white" : "text-gray-800"}`}
                >
                  应用设置
                </Title>
              </div>

              <div className={`flex flex-col`}>
                {/* ESC 最小化窗口 */}
                <div className="flex justify-between items-center p-4 rounded-lg transition-all duration-300 hover:bg-opacity-80 cursor-pointer mb-4">
                  <div>
                    <Text
                      className={`block text-base font-medium ${isDarkMode ? "text-white" : "text-gray-800"}`}
                    >
                      ESC 最小化窗口
                    </Text>
                    <Text
                      className={`text-sm mt-1 block ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}
                    >
                      启用后，按下 ESC 键会最小化窗口
                    </Text>
                  </div>
                  <Switch
                    checked={minimizeOnEsc}
                    onChange={handleMinimizeOnEscChange}
                    className={`${isDarkMode ? "bg-blue-500" : ""}`}
                  />
                </div>

                {/* Main Window Shortcut Setting */}
                <div className="p-4 rounded-lg transition-all duration-300 hover:bg-opacity-80 cursor-pointer mb-4">
                  <div className="mb-2">
                    <Text
                      className={`text-base font-medium ${isDarkMode ? "text-white" : "text-gray-800"}`}
                    >
                      主窗口快捷键
                    </Text>
                    <span className="mx-2">|</span>
                    <Text
                      className={`text-sm ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}
                    >
                      用于显示/隐藏主窗口
                    </Text>
                  </div>
                  <div className="flex items-center gap-2">
                    <Input
                      ref={shortcutInputRef}
                      value={shortcutInput}
                      readOnly
                      onKeyDown={handleShortcutKeyDown}
                      onFocus={(e) => (e.target as HTMLInputElement).select()}
                      onBlur={handleShortcutSave}
                      style={{ width: 180 }}
                      status={shortcutError ? "error" : ""}
                      placeholder="如 CTRL+ALT+X"
                      disabled={shortcutLoading}
                    />
                    <Button size="small" onClick={handleShortcutReset}>
                      重置为默认
                    </Button>
                    <Button size="small" onClick={handleShortcutClear}>
                      清空
                    </Button>
                    {shortcutError && (
                      <span className="text-red-500 text-xs ml-2">
                        {shortcutError}
                      </span>
                    )}
                  </div>
                </div>

                {/* Auto Launch Setting */}
                <div className="flex justify-between items-center p-4 rounded-lg transition-all duration-300 hover:bg-opacity-80 cursor-pointer mb-4">
                  <div>
                    <Text
                      className={`block text-base font-medium ${isDarkMode ? "text-white" : "text-gray-800"}`}
                    >
                      开机启动
                    </Text>
                    <Text
                      className={`text-sm mt-1 block ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}
                    >
                      {autoLaunch ? "已启用开机自动启动" : "未启用开机自动启动"}
                    </Text>
                  </div>
                  <Switch
                    checked={autoLaunch}
                    onChange={handleAutoLaunchChange}
                    className={`${isDarkMode ? "bg-blue-500" : ""}`}
                  />
                </div>

                {/* Debug Mode Setting */}
                <div className="flex justify-between items-center p-4 rounded-lg transition-all duration-300 hover:bg-opacity-80 cursor-pointer">
                  <div>
                    <Text
                      className={`block text-base font-medium ${isDarkMode ? "text-white" : "text-gray-800"}`}
                    >
                      调试模式
                    </Text>
                    <Text
                      className={`text-sm mt-1 block ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}
                    >
                      {debugMode
                        ? "已启用调试模式（重启应用后生效）"
                        : "未启用调试模式"}
                    </Text>
                  </div>
                  <Switch
                    checked={debugMode}
                    onChange={handleDebugModeChange}
                    className={`${isDarkMode ? "bg-blue-500" : ""}`}
                  />
                </div>
              </div>
            </Card>
          </Col>

          {/* Data Management */}
          <Col xs={24} md={12}>
            <Card
              className={`transition-all duration-300 ${
                isDarkMode ? "bg-gray-800 border-gray-700" : "bg-white"
              }`}
              bordered={false}
            >
              <div className="flex items-center mb-6">
                <div
                  className={`p-2 rounded-full mr-3 ${
                    isDarkMode
                      ? "bg-green-500/20 text-green-400"
                      : "bg-green-100 text-green-500"
                  }`}
                >
                  <DatabaseOutlined className="text-xl" />
                </div>
                <Title
                  level={4}
                  className={`mb-0 ${isDarkMode ? "text-white" : "text-gray-800"}`}
                >
                  数据库管理
                </Title>
              </div>

              <div className={`flex flex-col`}>
                {/* Database Info */}
                <div className="p-4 rounded-lg transition-all duration-300 mb-4">
                  <div className="flex justify-between items-center mb-2">
                    <Text
                      className={`block text-base font-medium ${isDarkMode ? "text-white" : "text-gray-800"}`}
                    >
                      数据库信息
                    </Text>
                    <Tooltip title="刷新数据库信息">
                      <Button
                        icon={<ReloadOutlined />}
                        size="small"
                        type="text"
                        onClick={refreshDatabaseInfo}
                      />
                    </Tooltip>
                  </div>
                  <div
                    className={`text-sm ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span>数据库大小:</span>
                      <span className="font-medium">
                        {databaseSize?.sizeFormatted || "加载中..."}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span>存储位置:</span>
                      <Tooltip title={databasePath || "加载中..."}>
                        <Button
                          type="link"
                          size="small"
                          icon={<FolderOpenOutlined />}
                          className="p-0 h-auto"
                          onClick={handleOpenDatabaseDirectory}
                          disabled={!databasePath}
                        >
                          打开目录
                        </Button>
                      </Tooltip>
                    </div>
                  </div>
                </div>

                {/* Backup Database */}
                <div className="flex justify-between items-center p-4 rounded-lg transition-all duration-300 hover:bg-opacity-80 mb-4">
                  <div>
                    <Text
                      className={`block text-base font-medium ${isDarkMode ? "text-white" : "text-gray-800"}`}
                    >
                      备份数据库
                    </Text>
                    <Text
                      className={`text-sm mt-1 block ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}
                    >
                      将数据库文件备份到本地
                    </Text>
                  </div>
                  <Tooltip title="备份数据库">
                    <Button
                      icon={<DownloadOutlined />}
                      type="primary"
                      onClick={handleBackupDatabase}
                      loading={backupLoading}
                      ghost={isDarkMode}
                    >
                      备份
                    </Button>
                  </Tooltip>
                </div>

                {/* Restore Database */}
                <div className="flex justify-between items-center p-4 rounded-lg transition-all duration-300 hover:bg-opacity-80">
                  <div>
                    <Text
                      className={`block text-base font-medium ${isDarkMode ? "text-white" : "text-gray-800"}`}
                    >
                      恢复数据库
                    </Text>
                    <Text
                      className={`text-sm mt-1 block ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}
                    >
                      从备份文件恢复数据库
                    </Text>
                  </div>
                  <Tooltip title="从备份恢复数据库">
                    <Button
                      icon={<ReloadOutlined />}
                      onClick={handleRestoreDatabase}
                      loading={restoreLoading}
                      ghost={isDarkMode}
                    >
                      恢复
                    </Button>
                  </Tooltip>
                </div>
              </div>
            </Card>

            {/* File Storage Management */}
            <Card
              className={`mt-8 transition-all duration-300 ${isDarkMode ? "bg-gray-800 border-gray-700" : "bg-white"}`}
              bordered={false}
            >
              <div className="flex items-center mb-6">
                <div
                  className={`p-2 rounded-full mr-3 ${isDarkMode ? "bg-blue-500/20 text-blue-400" : "bg-blue-100 text-blue-500"}`}
                >
                  <FolderOpenOutlined className="text-xl" />
                </div>
                <Title
                  level={4}
                  className={`mb-0 ${isDarkMode ? "text-white" : "text-gray-800"}`}
                >
                  文件存储管理
                </Title>
              </div>

              <div className="flex flex-col gap-6">
                <div className="p-4 rounded-lg bg-gray-50 dark:bg-gray-900/50">
                  <div className="mb-4">
                    <Text
                      className={`block text-base font-medium mb-1 ${isDarkMode ? "text-white" : "text-gray-800"}`}
                    >
                      文件存储根路径
                    </Text>
                    <Text
                      className={`text-sm ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}
                    >
                      设置系统使用的通用文件存储根目录（图片、附件等后续都将存放在此目录下）
                    </Text>
                  </div>

                  <div className="flex gap-2">
                    <Input
                      value={baseStoragePath}
                      placeholder="使用系统默认路径"
                      readOnly
                      className="flex-1"
                    />
                    <Button onClick={handleSelectStoragePath}>选择目录</Button>
                    <Button
                      type="primary"
                      onClick={handleSaveStoragePath}
                      loading={storageLoading}
                    >
                      应用设置
                    </Button>
                  </div>
                </div>

                <div className="p-4 rounded-lg border border-orange-200 dark:border-orange-800 bg-orange-50 dark:bg-orange-950/20">
                  <Title
                    level={5}
                    className="mt-0 text-orange-600 dark:text-orange-400"
                  >
                    数据迁移工具
                  </Title>

                  {/* Job Task Migration */}
                  <div className="flex justify-between items-center mb-4 border-b border-orange-100 dark:border-orange-900 pb-4">
                    <div className="pr-4">
                      <Text
                        strong
                        className={
                          isDarkMode ? "text-gray-300" : "text-gray-700"
                        }
                      >
                        任务图片迁移
                      </Text>
                      <Text
                        className={`block text-sm ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}
                      >
                        迁移工作任务中的 Base64 图片到磁盘，并更新路径。
                      </Text>
                    </div>
                    <Button
                      type="primary"
                      danger
                      icon={<ReloadOutlined />}
                      onClick={handleMigrateImages}
                      loading={migrationLoading}
                    >
                      迁移任务图片
                    </Button>
                  </div>

                  {/* Mold Migration */}
                  <div className="flex justify-between items-center">
                    <div className="pr-4">
                      <Text
                        strong
                        className={
                          isDarkMode ? "text-gray-300" : "text-gray-700"
                        }
                      >
                        模具图片迁移
                      </Text>
                      <Text
                        className={`block text-sm ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}
                      >
                        迁移模具资料中的 Base64 图片到磁盘，并更新路径。
                      </Text>
                    </div>
                    <Button
                      type="primary"
                      danger
                      icon={<ReloadOutlined />}
                      onClick={handleMigrateMoldImages}
                      loading={moldMigrationLoading}
                    >
                      迁移模具图片
                    </Button>
                  </div>
                </div>
              </div>
            </Card>
          </Col>
        </Row>

        <div className="mt-4 py-4 flex flex-col items-center justify-center gap-2">
          <Text
            className={`text-sm ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}
          >
            {t("settingsAutoSave")}
          </Text>
          <Text
            className={`text-sm ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}
          >
            版本: {version}
            {appLatestYml && downloadProgress > 0 && (
              <>
                <span className="ml-2">
                  新版本下载进度: {downloadProgress.toFixed(1)}%
                </span>
                <div className="mt-1 w-full max-w-xs">
                  <progress
                    value={downloadProgress}
                    max="100"
                    className="w-full"
                  ></progress>
                </div>
              </>
            )}
          </Text>
        </div>
      </div>
    </div>
  );
};
