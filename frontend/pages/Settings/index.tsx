import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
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
  BgColorsOutlined,
  DatabaseOutlined,
  DownloadOutlined,
  ExclamationCircleOutlined,
  FolderOpenOutlined,
  GlobalOutlined,
  LockOutlined,
  CloseOutlined,
  PlayCircleOutlined,
  ReloadOutlined,
  SaveOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import config from "../../../config";
import { useAppStore, useAuthStore, useSettingsStore } from "../../stores";
import { rendererIpc } from "../../ipc";
import { BackendServerSettings } from "../../components/slice/AuthComponents/BackendServerSettings";

const { Title, Text } = Typography;
const { confirm } = Modal;

interface DatabaseSizeInfo {
  size: number;
  sizeFormatted: string;
}

type SettingsCategory = "appearance" | "app" | "data" | "storage";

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

const sectionCardClassName =
  "rounded-[24px] border border-black/5 shadow-[0_14px_40px_rgba(15,23,42,0.05)]";

export const Settings = () => {
  const { i18n } = useTranslation();
  const navigate = useNavigate();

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
  const canManageStorage =
    !config.appConfig.requireAuth ||
    !!userInfo?.is_admin ||
    !!userInfo?.is_superuser;
  const canManageLicenses = !!userInfo?.is_superuser;
  const licenseManagementPath = config.routeKeys.licenseManagement.path;

  const [activeCategory, setActiveCategory] =
    useState<SettingsCategory>("appearance");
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
  const shortcutInputRef = useRef<InputRef>(null);

  const correctPassword = "www.zhangqiu.pro";

  const sidebarItems = useMemo(
    () => [
      {
        key: "appearance" as const,
        icon: <BgColorsOutlined />,
        title: "外观与语言",
      },
      {
        key: "app" as const,
        icon: <PlayCircleOutlined />,
        title: "应用",
      },
      {
        key: "data" as const,
        icon: <DatabaseOutlined />,
        title: "数据",
      },
      {
        key: "storage" as const,
        icon: <FolderOpenOutlined />,
        title: "连接与存储",
      },
    ],
    [],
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
  }, [getAutoLaunch, getDebugMode, getMainWindowShortcut]);

  const showSavedIndicator = () => undefined;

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
    setPasswordError("密码不正确，请重试");
  };

  const handleBackupDatabase = async () => {
    try {
      setBackupLoading(true);
      const result = await rendererIpc.backupDatabase();
      if (result.success) {
        message.success(`数据库备份成功: ${result.filePath}`);
      } else if (!result.message.includes("取消")) {
        message.warning(result.message);
      }
    } catch (error) {
      console.error("备份数据库失败:", error);
      message.error("备份数据库失败");
    } finally {
      setBackupLoading(false);
    }
  };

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
          } else if (!result.message.includes("取消")) {
            message.warning(result.message);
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

  const handleMinimizeOnEscChange = async (checked: boolean) => {
    try {
      await rendererIpc.updateMinimizeOnEsc(checked);
      setMinimizeOnEsc(checked);
      showSavedIndicator();
      message.success("设置已保存，应用将在 3 秒后重启");
      setTimeout(async () => {
        await rendererIpc.restartApp();
      }, 3000);
    } catch {
      message.error("保存设置失败");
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
      setShortcutError("请输入有效的组合快捷键（如 CTRL+ALT+X）");
      return;
    }
    try {
      setShortcutLoading(true);
      await setMainWindowShortcut(shortcutInput);
      showSavedIndicator();
      message.success("快捷键已保存，立即生效");
      setShortcutError(null);
    } catch {
      message.error("保存快捷键失败");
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
      message.error("选择目录失败");
    }
  };

  const handleSaveStoragePath = async () => {
    if (!canManageStorage) {
      message.warning("只有管理员可以修改共享存储根目录");
      return;
    }
    try {
      setStorageLoading(true);
      const result = await rendererIpc.applyStorageRoot(baseStoragePath);
      setBaseStoragePath(result.rootDir || baseStoragePath);
      setEffectiveStoragePath(result.rootDir || baseStoragePath);
      showSavedIndicator();
      message.success("共享存储根目录已应用");
    } catch (error) {
      console.error("保存存储路径失败:", error);
      message.error(
        error instanceof Error ? error.message : "应用共享存储根目录失败",
      );
    } finally {
      setStorageLoading(false);
    }
  };

  const renderAppearance = () => (
    <div className="space-y-5">
      <Card className={sectionCardClassName} variant="borderless">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-blue-100 text-blue-500 flex items-center justify-center text-xl">
            <BgColorsOutlined />
          </div>
          <div>
            <Title level={4} className="!mb-0">
              外观
            </Title>
          </div>
        </div>

        <div className="space-y-5">
          <div className="flex items-center justify-between rounded-2xl border border-black/5 px-5 py-4">
            <div>
              <Text strong className="block text-base">
                深色模式
              </Text>
            </div>
            <Switch
              checked={isDarkMode}
              onChange={handleDarkModeChange}
              checkedChildren="夜"
              unCheckedChildren="日"
            />
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-black/5 px-5 py-4">
            <div>
              <Text strong className="block text-base">
                显示语言
              </Text>
            </div>
            <Select
              value={language}
              onChange={handleLanguageChange}
              style={{ width: 160 }}
              options={[
                { label: "中文", value: "zh-CN" },
                { label: "English", value: "en-US" },
              ]}
            />
          </div>
        </div>
      </Card>
    </div>
  );

  const renderApp = () => (
    <div className="space-y-5">
      <Card className={sectionCardClassName} variant="borderless">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-orange-100 text-orange-500 flex items-center justify-center text-xl">
            <PlayCircleOutlined />
          </div>
          <div>
            <Title level={4} className="!mb-0">
              应用
            </Title>
          </div>
        </div>

        <div className="space-y-5">
          <div className="rounded-2xl border border-black/5 px-5 py-4">
            <div className="mb-3">
              <Text strong className="block text-base">
                主窗口快捷键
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
                placeholder="如 CTRL+ALT+X"
                disabled={shortcutLoading}
              />
              <Button onClick={() => setShortcutInput("ALT+SPACE")}>
                重置默认
              </Button>
              <Button
                onClick={() => {
                  setShortcutInput("");
                  setShortcutError(null);
                  shortcutInputRef.current?.focus();
                }}
              >
                清空
              </Button>
              <Button
                type="primary"
                icon={<SaveOutlined />}
                loading={shortcutLoading}
                onClick={handleShortcutSave}
              >
                保存
              </Button>
            </div>
            {shortcutError && (
              <div className="mt-2 text-red-500 text-sm" role="alert">
                {shortcutError}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-black/5 px-5 py-4">
            <div>
              <Text strong className="block text-base">
                ESC 最小化窗口
              </Text>
            </div>
            <Switch
              checked={minimizeOnEsc}
              onChange={handleMinimizeOnEscChange}
            />
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-black/5 px-5 py-4">
            <div>
              <Text strong className="block text-base">
                开机启动
              </Text>
            </div>
            <Switch checked={autoLaunch} onChange={handleAutoLaunchChange} />
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-black/5 px-5 py-4">
            <div>
              <Text strong className="block text-base">
                调试模式
              </Text>
            </div>
            <Switch checked={debugMode} onChange={handleDebugModeChange} />
          </div>
        </div>
      </Card>
    </div>
  );

  const renderData = () => (
    <div className="space-y-5">
      <Card className={sectionCardClassName} variant="borderless">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-500 flex items-center justify-center text-xl">
            <DatabaseOutlined />
          </div>
          <div>
            <Title level={4} className="!mb-0">
              数据
            </Title>
          </div>
        </div>

        <div className="rounded-2xl border border-black/5 px-5 py-4 mb-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Text strong className="block text-base">
                数据库信息
              </Text>
              <Text type="secondary" className="block mt-2">
                {databaseSize?.sizeFormatted || "加载中..."}
              </Text>
            </div>
            <Tooltip title="刷新数据库信息">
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
              打开数据库目录
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-black/5 px-5 py-4">
            <Text strong className="block text-base">
              备份数据库
            </Text>
            <Button
              type="primary"
              icon={<DownloadOutlined />}
              onClick={handleBackupDatabase}
              loading={backupLoading}
            >
              备份
            </Button>
          </div>

          <div className="rounded-2xl border border-black/5 px-5 py-4">
            <Text strong className="block text-base">
              恢复数据库
            </Text>
            <Button
              icon={<ReloadOutlined />}
              onClick={handleRestoreDatabase}
              loading={restoreLoading}
            >
              恢复
            </Button>
          </div>
        </div>

        {canManageLicenses && (
          <div className="mt-5 rounded-2xl border border-black/5 px-5 py-4 flex items-center justify-between gap-4">
            <div>
              <Text strong className="block text-base">
                邀请码授权
              </Text>
              <Text type="secondary">查看当前激活码、模块状态与切换记录</Text>
            </div>
            <Button
              icon={<LockOutlined />}
              onClick={() => navigate(licenseManagementPath)}
            >
              打开
            </Button>
          </div>
        )}
      </Card>
    </div>
  );

  const renderStorage = () => (
    <div className="space-y-5">
      <Card className={sectionCardClassName} variant="borderless">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-blue-100 text-blue-500 flex items-center justify-center text-xl">
            <FolderOpenOutlined />
          </div>
          <div>
            <Title level={4} className="!mb-0">
              存储
            </Title>
          </div>
        </div>

        <div className="rounded-2xl border border-black/5 px-5 py-4">
          <Text strong className="block text-base mb-2">
            存储根目录
          </Text>

          <div className="mb-4">
            <Text type="secondary">
              当前存储路径：{effectiveStoragePath || "使用系统默认路径"}
            </Text>
          </div>

          <div className="flex gap-2 flex-wrap">
            <Input
              value={baseStoragePath}
              placeholder="使用默认存储路径"
              readOnly
              className="flex-1 min-w-[320px]"
            />
            <Button
              onClick={handleSelectStoragePath}
              disabled={!canManageStorage}
            >
              选择目录
            </Button>
            <Button
              type="primary"
              onClick={handleSaveStoragePath}
              loading={storageLoading}
              disabled={!canManageStorage}
            >
              保存
            </Button>
          </div>
        </div>
      </Card>

      <Card className={sectionCardClassName} variant="borderless">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-500 flex items-center justify-center text-xl">
            <GlobalOutlined />
          </div>
          <div>
            <Title level={4} className="!mb-0">
              服务器入口
            </Title>
          </div>
        </div>

        <BackendServerSettings embedded />
      </Card>
    </div>
  );

  const content = {
    appearance: renderAppearance(),
    app: renderApp(),
    data: renderData(),
    storage: renderStorage(),
  }[activeCategory];

  return (
    <>
      <Modal
        title={null}
        open
        onCancel={closeSettings}
        footer={null}
        width={960}
        centered={false}
        destroyOnHidden
        closable={false}
        style={{ top: 76 }}
        styles={{
          content: {
            padding: 0,
            borderRadius: 28,
            overflow: "hidden",
            background: isDarkMode ? "#111827" : "#f7f8fb",
          },
          body: {
            padding: 0,
          },
          mask: {
            backdropFilter: "blur(10px)",
          },
        }}
      >
        <div className={`${isDarkMode ? "bg-[#111827]" : "bg-[#f7f8fb]"}`}>
          <div className="flex min-h-[600px] max-h-[calc(100vh-176px)]">
            <aside
              className={`w-[220px] border-r ${isDarkMode ? "border-white/10 bg-[#0f172a]" : "border-black/5 bg-white/80"} px-4 py-4`}
            >
              <div className="mb-4 flex items-center justify-start">
                <Button
                  type="text"
                  shape="circle"
                  size="large"
                  icon={<CloseOutlined />}
                  onClick={closeSettings}
                  className="!ml-0 !flex !items-center !justify-center"
                />
              </div>

              <div className="space-y-2">
                {sidebarItems.map((item) => {
                  const active = activeCategory === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setActiveCategory(item.key)}
                      className={`w-full text-left rounded-2xl px-4 py-4 transition-all duration-200 cursor-pointer ${
                        active
                          ? "bg-[#eaf2ff] text-slate-900 shadow-[0_10px_25px_rgba(59,130,246,0.12)]"
                          : isDarkMode
                            ? "text-slate-200 hover:bg-white/5"
                            : "text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-11 h-11 rounded-2xl flex items-center justify-center text-lg ${
                            active
                              ? "bg-white text-blue-500"
                              : isDarkMode
                                ? "bg-white/5 text-slate-300"
                                : "bg-white text-slate-500"
                          }`}
                        >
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

            <section className="flex-1 p-6 max-h-[calc(100vh-176px)] overflow-y-auto">
              {content}
            </section>
          </div>
        </div>
      </Modal>

      <Modal
        title="调试模式密码验证"
        open={debugPasswordModalVisible}
        onOk={handleDebugPasswordSubmit}
        onCancel={() => setDebugPasswordModalVisible(false)}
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
    </>
  );
};
