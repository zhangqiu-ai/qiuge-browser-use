import { myAxios } from "../../../common/utils";

import type {
  UserSetting,
  UserSettingCreate,
  UserSettingUpdate,
  UserSettingsResponse,
  JobTaskTableColumnsConfig,
  JobTaskStatusFilterConfig,
  JobTaskTableFilterSortConfig,
  JobTaskRowColorsConfig,
  DeadlineReminderConfig,
  JobTaskTreeExpandConfig,
  StorageSettings,
  MoldFilterConfig,
  ProductFilterConfig,
  StyleManagementViewConfig,
  JobTaskViewModeConfig,
} from "./types";
import {
  DEFAULT_DEADLINE_REMINDER_CONFIG,
  DEFAULT_JOB_TASK_TREE_EXPAND_CONFIG,
  DEFAULT_STORAGE_SETTINGS,
} from "./types";

export const userSettingApi = {
  // 获取用户所有设置
  getUserSettings: async (): Promise<UserSettingsResponse> => {
    const response = await myAxios.get("/api/v1/user-settings/");
    return response.data;
  },

  // 获取指定设置
  getUserSetting: async (settingKey: string): Promise<UserSetting> => {
    const response = await myAxios.get(`/api/v1/user-settings/${settingKey}`);
    return response.data;
  },

  // 创建用户设置
  createUserSetting: async (
    setting: UserSettingCreate,
  ): Promise<UserSetting> => {
    const response = await myAxios.post("/api/v1/user-settings/", setting);
    return response.data;
  },

  // 更新用户设置
  updateUserSetting: async (
    settingKey: string,
    setting: UserSettingUpdate,
  ): Promise<UserSetting> => {
    const response = await myAxios.put(
      `/api/v1/user-settings/${settingKey}`,
      setting,
    );
    return response.data;
  },

  // 删除用户设置
  deleteUserSetting: async (settingKey: string): Promise<void> => {
    await myAxios.delete(`/api/v1/user-settings/${settingKey}`);
  },

  // 获取工作任务表格列配置
  getJobTaskTableColumns: async (): Promise<JobTaskTableColumnsConfig> => {
    const response = await myAxios.get(
      "/api/v1/user-settings/job-task-table/columns",
    );
    return response.data;
  },

  // 更新工作任务表格列配置
  updateJobTaskTableColumns: async (
    columnsConfig: JobTaskTableColumnsConfig,
  ): Promise<void> => {
    await myAxios.put(
      "/api/v1/user-settings/job-task-table/columns",
      columnsConfig,
    );
  },

  // 获取工作任务状态筛选配置
  getJobTaskStatusFilter: async (): Promise<JobTaskStatusFilterConfig> => {
    try {
      const response = await myAxios.get(
        "/api/v1/user-settings/job_task_status_filter",
      );
      return response.data?.setting_value || { filter: "all" };
    } catch {
      // 如果设置不存在，返回默认值
      return { filter: "all" };
    }
  },

  // 更新工作任务状态筛选配置
  updateJobTaskStatusFilter: async (
    filterConfig: JobTaskStatusFilterConfig,
  ): Promise<void> => {
    try {
      await myAxios.put("/api/v1/user-settings/job_task_status_filter", {
        setting_value: filterConfig,
      });
    } catch (error: any) {
      // 如果设置不存在，则创建
      if (error?.response?.status === 404) {
        await myAxios.post("/api/v1/user-settings/", {
          setting_key: "job_task_status_filter",
          setting_value: filterConfig,
          description: "工作任务状态筛选配置",
        });
      } else {
        throw error;
      }
    }
  },

  // 获取工作任务表格筛选和排序配置
  getJobTaskTableFilterSort:
    async (): Promise<JobTaskTableFilterSortConfig> => {
      try {
        const response = await myAxios.get(
          "/api/v1/user-settings/job_task_table_filter_sort",
        );
        return (
          response.data?.setting_value || {
            filters: {},
            sort: { column: null, direction: null },
          }
        );
      } catch {
        // 如果设置不存在，返回默认值
        return { filters: {}, sort: { column: null, direction: null } };
      }
    },

  // 更新工作任务表格筛选和排序配置
  updateJobTaskTableFilterSort: async (
    config: JobTaskTableFilterSortConfig,
  ): Promise<void> => {
    try {
      await myAxios.put("/api/v1/user-settings/job_task_table_filter_sort", {
        setting_value: config,
      });
    } catch (error: any) {
      // 如果设置不存在，则创建
      if (error?.response?.status === 404) {
        await myAxios.post("/api/v1/user-settings/", {
          setting_key: "job_task_table_filter_sort",
          setting_value: config,
          description: "工作任务表格筛选和排序配置",
        });
      } else {
        throw error;
      }
    }
  },

  // 获取工作任务行颜色配置
  getJobTaskRowColors: async (): Promise<JobTaskRowColorsConfig> => {
    try {
      const response = await myAxios.get(
        "/api/v1/user-settings/job_task_row_colors",
      );
      return response.data?.setting_value || {};
    } catch {
      return {};
    }
  },

  // 更新工作任务行颜色配置
  updateJobTaskRowColors: async (
    config: JobTaskRowColorsConfig,
  ): Promise<void> => {
    try {
      await myAxios.put("/api/v1/user-settings/job_task_row_colors", {
        setting_value: config,
      });
    } catch (error: any) {
      if (error?.response?.status === 404) {
        await myAxios.post("/api/v1/user-settings/", {
          setting_key: "job_task_row_colors",
          setting_value: config,
          description: "工作任务行颜色配置",
        });
      } else {
        throw error;
      }
    }
  },

  // 获取截止日期提醒配置
  getDeadlineReminderConfig: async (): Promise<DeadlineReminderConfig> => {
    try {
      const response = await myAxios.get(
        "/api/v1/user-settings/job_task_deadline_reminder",
      );
      return response.data?.setting_value || DEFAULT_DEADLINE_REMINDER_CONFIG;
    } catch {
      return DEFAULT_DEADLINE_REMINDER_CONFIG;
    }
  },

  // 更新截止日期提醒配置
  updateDeadlineReminderConfig: async (
    config: DeadlineReminderConfig,
  ): Promise<void> => {
    try {
      await myAxios.put("/api/v1/user-settings/job_task_deadline_reminder", {
        setting_value: config,
      });
    } catch (error: any) {
      if (error?.response?.status === 404) {
        await myAxios.post("/api/v1/user-settings/", {
          setting_key: "job_task_deadline_reminder",
          setting_value: config,
          description: "截止日期提醒配置",
        });
      } else {
        throw error;
      }
    }
  },

  // 获取任务树展开配置
  getJobTaskTreeExpandConfig: async (): Promise<JobTaskTreeExpandConfig> => {
    try {
      const response = await myAxios.get(
        "/api/v1/user-settings/job_task_tree_expand",
      );
      return (
        response.data?.setting_value || DEFAULT_JOB_TASK_TREE_EXPAND_CONFIG
      );
    } catch {
      return DEFAULT_JOB_TASK_TREE_EXPAND_CONFIG;
    }
  },

  // 更新任务树展开配置
  updateJobTaskTreeExpandConfig: async (
    config: JobTaskTreeExpandConfig,
  ): Promise<void> => {
    try {
      await myAxios.put("/api/v1/user-settings/job_task_tree_expand", {
        setting_value: config,
      });
    } catch (error: any) {
      if (error?.response?.status === 404) {
        await myAxios.post("/api/v1/user-settings/", {
          setting_key: "job_task_tree_expand",
          setting_value: config,
          description: "任务树展开配置",
        });
      } else {
        throw error;
      }
    }
  },

  // 获取存储配置
  getStorageSettings: async (): Promise<StorageSettings> => {
    try {
      const response = await myAxios.get(
        "/api/v1/user-settings/job-task-storage",
      );
      return response.data || DEFAULT_STORAGE_SETTINGS;
    } catch {
      return DEFAULT_STORAGE_SETTINGS;
    }
  },

  // 更新存储配置
  updateStorageSettings: async (config: StorageSettings): Promise<void> => {
    await myAxios.put("/api/v1/user-settings/job-task-storage", config);
  },

  // 迁移图片数据
  migrateImages: async (targetPath?: string): Promise<any> => {
    const response = await myAxios.post(
      "/api/v1/user-settings/job-task-storage/migrate",
      { targetPath },
    );
    return response.data;
  },

  // 迁移模具图片数据
  migrateMoldImages: async (targetPath?: string): Promise<any> => {
    const response = await myAxios.post(
      "/api/v1/user-settings/mold-storage/migrate",
      { targetPath },
    );
    return response.data;
  },

  // 获取模具筛选配置
  getMoldFilterConfig: async (): Promise<MoldFilterConfig> => {
    try {
      const response = await myAxios.get(
        "/api/v1/user-settings/mold_filter_config",
      );
      return response.data?.setting_value || {};
    } catch {
      return {};
    }
  },

  // 更新模具筛选配置
  updateMoldFilterConfig: async (config: MoldFilterConfig): Promise<void> => {
    try {
      await myAxios.put("/api/v1/user-settings/mold_filter_config", {
        setting_value: config,
      });
    } catch (error: any) {
      if (error?.response?.status === 404) {
        await myAxios.post("/api/v1/user-settings/", {
          setting_key: "mold_filter_config",
          setting_value: config,
          description: "模具筛选配置",
        });
      } else {
        throw error;
      }
    }
  },

  // 获取产品筛选配置
  getProductFilterConfig: async (): Promise<ProductFilterConfig> => {
    try {
      const response = await myAxios.get(
        "/api/v1/user-settings/product_filter_config",
      );
      return response.data?.setting_value || {};
    } catch {
      return {};
    }
  },

  // 更新产品筛选配置
  updateProductFilterConfig: async (
    config: ProductFilterConfig,
  ): Promise<void> => {
    try {
      await myAxios.put("/api/v1/user-settings/product_filter_config", {
        setting_value: config,
      });
    } catch (error: any) {
      if (error?.response?.status === 404) {
        await myAxios.post("/api/v1/user-settings/", {
          setting_key: "product_filter_config",
          setting_value: config,
          description: "产品筛选配置",
        });
      } else {
        throw error;
      }
    }
  },

  // 获取款式管理视图配置
  getStyleManagementViewConfig:
    async (): Promise<StyleManagementViewConfig> => {
      try {
        const response = await myAxios.get(
          "/api/v1/user-settings/style_management_view_config",
        );
        const config = response.data?.setting_value || response.data || {};
        return {
          viewMode: config.viewMode === "table" ? "table" : "card",
        };
      } catch {
        return { viewMode: "card" };
      }
    },

  // 更新款式管理视图配置
  updateStyleManagementViewConfig: async (
    config: StyleManagementViewConfig,
  ): Promise<void> => {
    try {
      await myAxios.put("/api/v1/user-settings/style_management_view_config", {
        setting_value: config,
      });
    } catch (error: any) {
      if (error?.response?.status === 404) {
        await myAxios.post("/api/v1/user-settings/", {
          setting_key: "style_management_view_config",
          setting_value: config,
          description: "款式管理视图配置",
        });
      } else {
        throw error;
      }
    }
  },

  // 获取常规任务视图配置
  getJobTaskViewModeConfig: async (): Promise<JobTaskViewModeConfig> => {
    try {
      const response = await myAxios.get(
        "/api/v1/user-settings/job_task_table_view_mode",
      );
      const config = response.data?.setting_value || response.data || {};
      return {
        viewMode: config.viewMode === "table" ? "table" : "card",
      };
    } catch {
      return { viewMode: "card" };
    }
  },

  // 更新常规任务视图配置
  updateJobTaskViewModeConfig: async (
    config: JobTaskViewModeConfig,
  ): Promise<void> => {
    try {
      await myAxios.put("/api/v1/user-settings/job_task_table_view_mode", {
        setting_value: config,
      });
    } catch (error: any) {
      if (error?.response?.status === 404) {
        await myAxios.post("/api/v1/user-settings/", {
          setting_key: "job_task_table_view_mode",
          setting_value: config,
          description: "常规任务视图配置",
        });
      } else {
        throw error;
      }
    }
  },
};
