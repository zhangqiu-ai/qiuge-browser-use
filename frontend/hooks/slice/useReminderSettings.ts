import { useState, useEffect, useCallback } from "react";
import { myAxios } from "../../common/utils";

export interface ReminderSettingsData {
  checkIntervalMinutes: number;
  enablePopupReminder: boolean;
  popupAutoCloseSeconds: number;
  approachingDays: number;
  urgentDays: number;
  enableSoundAlert: boolean;
}

export const DEFAULT_REMINDER_SETTINGS: ReminderSettingsData = {
  checkIntervalMinutes: 30,
  enablePopupReminder: true,
  popupAutoCloseSeconds: 0,
  approachingDays: 3,
  urgentDays: 1,
  enableSoundAlert: true,
};

const STORAGE_KEY = "job_task_reminder_settings";

export const useReminderSettings = () => {
  const [settings, setSettings] = useState<ReminderSettingsData>(
    DEFAULT_REMINDER_SETTINGS,
  );
  const [loading, setLoading] = useState(true);

  const loadSettings = useCallback(async () => {
    try {
      console.log("[ReminderSettings] 开始加载设置...");
      // 尝试从后端API加载
      try {
        const response = await myAxios.get(
          "/api/v1/user-settings/job-task-reminder/settings",
        );
        console.log("[ReminderSettings] API返回:", response.data);
        if (response.data) {
          setSettings(response.data);
          // 同步到 localStorage
          localStorage.setItem(STORAGE_KEY, JSON.stringify(response.data));
          console.log("[ReminderSettings] 已从API加载并缓存:", response.data);
          return;
        }
      } catch (apiError) {
        console.warn("[ReminderSettings] API加载失败:", apiError);
      }

      // 如果API失败，回退到 localStorage
      const savedSettings = localStorage.getItem(STORAGE_KEY);
      console.log("[ReminderSettings] localStorage内容:", savedSettings);
      if (savedSettings) {
        const parsed = JSON.parse(savedSettings);
        setSettings(parsed);
        console.log("[ReminderSettings] 已从localStorage加载:", parsed);
      } else {
        setSettings(DEFAULT_REMINDER_SETTINGS);
        console.log(
          "[ReminderSettings] 使用默认设置:",
          DEFAULT_REMINDER_SETTINGS,
        );
      }
    } catch (error) {
      console.error("[ReminderSettings] 加载设置失败:", error);
      setSettings(DEFAULT_REMINDER_SETTINGS);
    } finally {
      setLoading(false);
    }
  }, []);

  const saveSettings = useCallback(
    async (newSettings: ReminderSettingsData) => {
      try {
        console.log("[ReminderSettings] 开始保存设置:", newSettings);
        // 保存到后端API
        try {
          await myAxios.put(
            "/api/v1/user-settings/job-task-reminder/settings",
            newSettings,
          );
          console.log("[ReminderSettings] API保存成功");
        } catch (apiError) {
          console.error("[ReminderSettings] API保存失败:", apiError);
          // 即使API失败，也继续保存到 localStorage
        }

        // 保存到 localStorage（作为备份）
        localStorage.setItem(STORAGE_KEY, JSON.stringify(newSettings));
        console.log("[ReminderSettings] localStorage保存成功");
        setSettings(newSettings);
        console.log("[ReminderSettings] State已更新:", newSettings);
        return true;
      } catch (error) {
        console.error("[ReminderSettings] 保存设置失败:", error);
        return false;
      }
    },
    [],
  );

  const resetSettings = useCallback(async () => {
    try {
      // 重置后端设置
      try {
        await myAxios.put(
          "/api/v1/user-settings/job-task-reminder/settings",
          DEFAULT_REMINDER_SETTINGS,
        );
      } catch (apiError) {
        console.error("Failed to reset reminder settings in API:", apiError);
      }

      // 重置 localStorage
      localStorage.removeItem(STORAGE_KEY);
      setSettings(DEFAULT_REMINDER_SETTINGS);
      return true;
    } catch (error) {
      console.error("Failed to reset reminder settings:", error);
      return false;
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  return {
    settings,
    loading,
    saveSettings,
    resetSettings,
    loadSettings,
  };
};
