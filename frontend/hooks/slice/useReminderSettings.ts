import { useState, useEffect, useCallback } from "react";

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

  const loadSettings = useCallback(() => {
    try {
      const savedSettings = localStorage.getItem(STORAGE_KEY);
      if (savedSettings) {
        const parsed = JSON.parse(savedSettings);
        setSettings(parsed);
      } else {
        setSettings(DEFAULT_REMINDER_SETTINGS);
      }
    } catch (error) {
      console.error("Failed to load reminder settings:", error);
      setSettings(DEFAULT_REMINDER_SETTINGS);
    } finally {
      setLoading(false);
    }
  }, []);

  const saveSettings = useCallback((newSettings: ReminderSettingsData) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newSettings));
      setSettings(newSettings);
      return true;
    } catch (error) {
      console.error("Failed to save reminder settings:", error);
      return false;
    }
  }, []);

  const resetSettings = useCallback(() => {
    try {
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
