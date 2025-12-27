import { create } from "zustand";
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

interface ReminderSettingsState {
  settings: ReminderSettingsData;
  loading: boolean;

  loadSettings: () => Promise<void>;
  saveSettings: (newSettings: ReminderSettingsData) => Promise<boolean>;
  resetSettings: () => Promise<boolean>;
}

export const useReminderSettingsStore = create<ReminderSettingsState>(
  (set) => ({
    settings: DEFAULT_REMINDER_SETTINGS,
    loading: true,

    loadSettings: async () => {
      try {
        console.log("[ReminderSettingsStore] 开始加载设置...");
        // 尝试从后端API加载
        try {
          const response = await myAxios.get(
            "/api/v1/user-settings/job-task-reminder/settings",
          );
          console.log("[ReminderSettingsStore] API返回:", response.data);
          if (response.data) {
            set({ settings: response.data, loading: false });
            // 同步到 localStorage
            localStorage.setItem(STORAGE_KEY, JSON.stringify(response.data));
            console.log(
              "[ReminderSettingsStore] 已从API加载并缓存:",
              response.data,
            );
            return;
          }
        } catch (apiError) {
          console.warn("[ReminderSettingsStore] API加载失败:", apiError);
        }

        // 如果API失败，回退到 localStorage
        const savedSettings = localStorage.getItem(STORAGE_KEY);
        console.log("[ReminderSettingsStore] localStorage内容:", savedSettings);
        if (savedSettings) {
          const parsed = JSON.parse(savedSettings);
          set({ settings: parsed, loading: false });
          console.log("[ReminderSettingsStore] 已从localStorage加载:", parsed);
        } else {
          set({ settings: DEFAULT_REMINDER_SETTINGS, loading: false });
          console.log(
            "[ReminderSettingsStore] 使用默认设置:",
            DEFAULT_REMINDER_SETTINGS,
          );
        }
      } catch (error) {
        console.error("[ReminderSettingsStore] 加载设置失败:", error);
        set({ settings: DEFAULT_REMINDER_SETTINGS, loading: false });
      }
    },

    saveSettings: async (newSettings: ReminderSettingsData) => {
      try {
        console.log("[ReminderSettingsStore] 开始保存设置:", newSettings);
        // 保存到后端API
        try {
          await myAxios.put(
            "/api/v1/user-settings/job-task-reminder/settings",
            newSettings,
          );
          console.log("[ReminderSettingsStore] API保存成功");
        } catch (apiError) {
          console.error("[ReminderSettingsStore] API保存失败:", apiError);
          // 即使API失败，也继续保存到 localStorage
        }

        // 保存到 localStorage（作为备份）
        localStorage.setItem(STORAGE_KEY, JSON.stringify(newSettings));
        console.log("[ReminderSettingsStore] localStorage保存成功");

        // 立即更新store状态
        set({ settings: newSettings });
        console.log("[ReminderSettingsStore] Store状态已更新:", newSettings);

        return true;
      } catch (error) {
        console.error("[ReminderSettingsStore] 保存设置失败:", error);
        return false;
      }
    },

    resetSettings: async () => {
      try {
        // 重置后端设置
        try {
          await myAxios.put(
            "/api/v1/user-settings/job-task-reminder/settings",
            DEFAULT_REMINDER_SETTINGS,
          );
        } catch (apiError) {
          console.error("[ReminderSettingsStore] API重置失败:", apiError);
        }

        // 重置 localStorage
        localStorage.removeItem(STORAGE_KEY);

        // 更新store状态
        set({ settings: DEFAULT_REMINDER_SETTINGS });
        console.log("[ReminderSettingsStore] 设置已重置为默认值");

        return true;
      } catch (error) {
        console.error("[ReminderSettingsStore] 重置设置失败:", error);
        return false;
      }
    },
  }),
);
