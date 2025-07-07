import { create } from "zustand";
import { persist } from "zustand/middleware";
import { idbManager } from "@/render/db";

interface SettingsState {
  isDarkMode: boolean;
  language: string;
  uiSettings: {
    siderCollapsed: boolean;
    fontSize: "small" | "medium" | "large";
  };
  notificationSettings: {
    enableNotifications: boolean;
    enableSounds: boolean;
  };
  setDarkMode: (isDarkMode: boolean) => void;
  setLanguage: (language: string) => void;
  updateUiSettings: (settings: Partial<SettingsState["uiSettings"]>) => void;
  updateNotificationSettings: (
    settings: Partial<SettingsState["notificationSettings"]>,
  ) => void;
  resetSettings: () => void;
}

const defaultSettings = {
  isDarkMode: false,
  language: "zh-CN",
  uiSettings: {
    siderCollapsed: false,
    fontSize: "medium" as const,
  },
  notificationSettings: {
    enableNotifications: true,
    enableSounds: true,
  },
};

// 初始化IndexedDB
idbManager.initIDB().catch((err) => {
  console.error("初始化IndexedDB失败:", err);
});

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      ...defaultSettings,
      setDarkMode: (isDarkMode: boolean) => {
        set({ isDarkMode });
        // 使用idbManager存储主题设置
        idbManager
          .putData("settings", "theme", { isDarkMode })
          .catch((err) => console.error("保存主题设置失败:", err));
      },
      setLanguage: (language: string) => {
        set({ language });
        // 使用idbManager存储语言设置
        idbManager
          .putData("settings", "language", { language })
          .catch((err) => console.error("保存语言设置失败:", err));
      },
      updateUiSettings: (settings: Partial<SettingsState["uiSettings"]>) => {
        set((state) => ({
          uiSettings: {
            ...state.uiSettings,
            ...settings,
          },
        }));
        // 获取当前状态并保存UI设置
        const state = useSettingsStore.getState();
        idbManager
          .putData("settings", "uiSettings", state.uiSettings)
          .catch((err) => console.error("保存UI设置失败:", err));
      },
      updateNotificationSettings: (
        settings: Partial<SettingsState["notificationSettings"]>,
      ) => {
        set((state) => ({
          notificationSettings: {
            ...state.notificationSettings,
            ...settings,
          },
        }));
        // 获取当前状态并保存通知设置
        const state = useSettingsStore.getState();
        idbManager
          .putData(
            "settings",
            "notificationSettings",
            state.notificationSettings,
          )
          .catch((err) => console.error("保存通知设置失败:", err));
      },
      resetSettings: () => {
        set(defaultSettings);
        // 重置所有设置
        idbManager
          .putData("settings", "theme", {
            isDarkMode: defaultSettings.isDarkMode,
          })
          .catch((err) => console.error("重置主题设置失败:", err));
        idbManager
          .putData("settings", "language", {
            language: defaultSettings.language,
          })
          .catch((err) => console.error("重置语言设置失败:", err));
        idbManager
          .putData("settings", "uiSettings", defaultSettings.uiSettings)
          .catch((err) => console.error("重置UI设置失败:", err));
        idbManager
          .putData(
            "settings",
            "notificationSettings",
            defaultSettings.notificationSettings,
          )
          .catch((err) => console.error("重置通知设置失败:", err));
      },
    }),
    {
      name: "settings-storage",
    },
  ),
);
