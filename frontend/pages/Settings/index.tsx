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
  Upload,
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
  UploadOutlined,
  DownloadOutlined,
  DeleteOutlined,
  ExclamationCircleOutlined,
  PlayCircleOutlined,
  LockOutlined,
} from "@ant-design/icons";
import { useEffect, useState, useRef } from "react";
import type { InputRef } from "antd";

import { useSettingsStore, useAppStore, useGlobalStore } from "../../stores";
import type { UploadProps } from "antd";
import config from "../../../config";
import { rendererIpc } from "../../ipc";

const { Title, Text } = Typography;
const { confirm } = Modal;

interface BackupData {
  tabs: any;
  activeTabId: string | null;
  whiteboards: Record<string, string>;
  timestamp: string;
  version: string;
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
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [debugPasswordModalVisible, setDebugPasswordModalVisible] =
    useState(false);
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

    fetchVersion();
    fetchAutoLaunch();
    fetchDebugMode();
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

  // // 获取相关的localStorage键
  // const getWhiteboardKey = (id: string) => `whiteboard-${id}`;

  // Backup all whiteboard data
  const handleBackupData = async () => {
    try {
      setBackupLoading(true);

      // Collect all whiteboard data
      const backupData: BackupData = {
        tabs: null,
        activeTabId: null,
        whiteboards: {},
        timestamp: new Date().toISOString(),
        version: "1.0",
      };

      // Get tabs data
      const savedTabsJson = localStorage.getItem(
        config.localStorageKeys.settingsStorage,
      );
      if (savedTabsJson) {
        backupData.tabs = JSON.parse(savedTabsJson);
      }

      // Get active tab
      const activeTab = localStorage.getItem(
        config.localStorageKeys.settingsStorage,
      );
      if (activeTab) {
        backupData.activeTabId = activeTab;
      }

      // Collect all whiteboard data
      const allKeys = Object.keys(localStorage);
      const whiteboardKeys = allKeys.filter(
        (key) =>
          key.startsWith("whiteboard-") &&
          key !== config.localStorageKeys.settingsStorage,
      );

      for (const key of whiteboardKeys) {
        const data = localStorage.getItem(key);
        if (data) {
          backupData.whiteboards[key] = data;
        }
      }

      // Create a JSON blob and trigger download
      const blob = new Blob([JSON.stringify(backupData, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);

      // Determine filename with date
      const date = new Date();
      const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
      const filename = `whiteboard-backup-${dateStr}.json`;

      // Create download link and trigger click
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      // Clean up URL object
      setTimeout(() => URL.revokeObjectURL(url), 100);

      // message.success("数据已成功备份");
    } catch (error) {
      console.error("备份数据失败:", error);
      message.error("备份数据失败");
    } finally {
      setBackupLoading(false);
    }
  };

  // Handle file upload for restore
  const handleRestore = async (file: File) => {
    try {
      setRestoreLoading(true);

      // Read file content
      const reader = new FileReader();

      reader.onload = async (e) => {
        try {
          const content = e.target?.result as string;
          const backupData = JSON.parse(content) as BackupData;

          // Validate backup data structure
          if (!backupData.version || !backupData.timestamp) {
            message.error("无效的备份文件格式");
            setRestoreLoading(false);
            return;
          }

          // Confirm restore
          confirm({
            title: "确认恢复数据",
            icon: <ExclamationCircleOutlined />,
            content: "恢复将覆盖当前所有数据，此操作不可撤销，是否继续？",
            okText: "恢复",
            cancelText: "取消",
            onOk: async () => {
              // Restore tabs
              if (backupData.tabs) {
                localStorage.setItem(
                  config.localStorageKeys.settingsStorage,
                  JSON.stringify(backupData.tabs),
                );
              }

              // Restore active tab
              if (backupData.activeTabId) {
                localStorage.setItem(
                  config.localStorageKeys.settingsStorage,
                  backupData.activeTabId,
                );
              }

              // Restore whiteboard data
              if (backupData.whiteboards) {
                for (const [key, value] of Object.entries(
                  backupData.whiteboards,
                )) {
                  localStorage.setItem(key, value);
                }
              }

              message.success("数据已成功恢复，页面将在3秒后刷新");

              // Reload the page after a short delay
              setTimeout(() => {
                window.location.reload();
              }, 3000);
            },
            onCancel() {
              setRestoreLoading(false);
            },
          });
        } catch (parseError) {
          console.error("解析备份文件失败:", parseError);
          message.error("无法解析备份文件");
          setRestoreLoading(false);
        }
      };

      reader.onerror = () => {
        message.error("读取文件失败");
        setRestoreLoading(false);
      };

      reader.readAsText(file);

      return false; // Prevent Upload component's default upload behavior
    } catch (error) {
      console.error("恢复数据失败:", error);
      message.error("恢复数据失败");
      setRestoreLoading(false);
      return false;
    }
  };

  // Handle delete all data
  const handleDeleteAllData = () => {
    confirm({
      title: "确认删除所有数据",
      icon: <ExclamationCircleOutlined />,
      content:
        "此操作将删除所有数据，恢复到初始状态。此操作不可撤销，是否继续？",
      okText: "删除",
      okType: "danger",
      cancelText: "取消",
      onOk: async () => {
        try {
          setDeleteLoading(true);

          // Get all keys from localStorage
          const allKeys = Object.keys(localStorage);
          const whiteboardKeys = allKeys.filter((key) =>
            key.startsWith("whiteboard-"),
          );

          // Remove all whiteboard data
          whiteboardKeys.forEach((key) => {
            localStorage.removeItem(key);
          });

          // Create initial data
          localStorage.setItem(
            config.localStorageKeys.settingsStorage,
            JSON.stringify([
              { id: "default", title: "白板 1", isModified: false },
            ]),
          );
          localStorage.setItem(
            config.localStorageKeys.settingsStorage,
            "default",
          );

          message.success("所有数据已删除，页面将在3秒后刷新");

          // Reload the page after a short delay
          setTimeout(() => {
            window.location.reload();
          }, 3000);
        } catch (error) {
          console.error("删除数据失败:", error);
          message.error("删除数据失败");
        } finally {
          setDeleteLoading(false);
        }
      },
    });
  };

  // Props for the upload component
  const uploadProps: UploadProps = {
    beforeUpload: handleRestore,
    showUploadList: false,
    accept: ".json",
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
                  数据管理
                </Title>
              </div>

              <div className={`flex flex-col`}>
                {/* Backup */}
                <div className="flex justify-between items-center p-4 rounded-lg transition-all duration-300 hover:bg-opacity-80 mb-4">
                  <div>
                    <Text
                      className={`block text-base font-medium ${isDarkMode ? "text-white" : "text-gray-800"}`}
                    >
                      备份数据
                    </Text>
                    <Text
                      className={`text-sm mt-1 block ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}
                    >
                      将所有数据备份到本地文件
                    </Text>
                  </div>
                  <Tooltip title="备份所有数据">
                    <Button
                      icon={<DownloadOutlined />}
                      type="primary"
                      onClick={handleBackupData}
                      loading={backupLoading}
                      ghost={isDarkMode}
                    >
                      备份
                    </Button>
                  </Tooltip>
                </div>

                {/* Restore */}
                <div className="flex justify-between items-center p-4 rounded-lg transition-all duration-300 hover:bg-opacity-80 mb-4">
                  <div>
                    <Text
                      className={`block text-base font-medium ${isDarkMode ? "text-white" : "text-gray-800"}`}
                    >
                      恢复数据
                    </Text>
                    <Text
                      className={`text-sm mt-1 block ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}
                    >
                      从备份文件恢复所数据
                    </Text>
                  </div>
                  <Upload {...uploadProps}>
                    <Button
                      icon={<UploadOutlined />}
                      loading={restoreLoading}
                      ghost={isDarkMode}
                    >
                      选择备份文件
                    </Button>
                  </Upload>
                </div>

                {/* Delete All */}
                <div className="flex justify-between items-center p-4 rounded-lg transition-all duration-300 hover:bg-opacity-80">
                  <div>
                    <Text
                      className={`block text-base font-medium ${isDarkMode ? "text-white" : "text-gray-800"}`}
                    >
                      删除所有数据
                    </Text>
                    <Text
                      className={`text-sm mt-1 block ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}
                    >
                      删除所有数据并恢复到初始状态
                    </Text>
                  </div>
                  <Tooltip title="危险操作: 删除所有数据">
                    <Button
                      icon={<DeleteOutlined />}
                      danger
                      onClick={handleDeleteAllData}
                      loading={deleteLoading}
                      ghost={isDarkMode}
                    >
                      删除
                    </Button>
                  </Tooltip>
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
