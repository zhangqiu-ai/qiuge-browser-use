import { useEffect, useState } from "react";

import { useAuthStore, useSettingsStore } from "../../stores";
import { idbManager } from "../../db";

export const useInitSettings = () => {
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const setDarkMode = useSettingsStore((state) => state.setDarkMode);
  const setLanguage = useSettingsStore((state) => state.setLanguage);
  const updateUiSettings = useSettingsStore((state) => state.updateUiSettings);
  const updateNotificationSettings = useSettingsStore(
    (state) => state.updateNotificationSettings,
  );
  const updateUserInfo = useAuthStore((state) => state.getUserInfo);

  useEffect(() => {
    const initSettings = async () => {
      try {
        await idbManager.initIDB();

        // 加载主题设置
        const themeSetting = await idbManager.getData("settings", "theme");
        if (themeSetting) {
          setDarkMode(themeSetting.isDarkMode);
        }

        // 加载语言设置
        const languageSetting = await idbManager.getData(
          "settings",
          "language",
        );
        if (languageSetting) {
          setLanguage(languageSetting.language);
        }

        // 加载UI设置
        const uiSettings = await idbManager.getData("settings", "uiSettings");
        if (uiSettings) {
          updateUiSettings(uiSettings);
        }

        // 加载通知设置
        const notificationSettings = await idbManager.getData(
          "settings",
          "notificationSettings",
        );
        if (notificationSettings) {
          updateNotificationSettings(notificationSettings);
        }

        // 更新用户信息
        await updateUserInfo();

        setIsLoading(false);
      } catch (err) {
        console.error("加载设置失败:", err);
        setError(err instanceof Error ? err : new Error(String(err)));
        setIsLoading(false);
      }
    };

    initSettings();
  }, [
    setDarkMode,
    setLanguage,
    updateUiSettings,
    updateNotificationSettings,
    updateUserInfo,
  ]);

  return { isLoading, error };
};
