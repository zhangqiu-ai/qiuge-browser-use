// User Setting domain models and constants

export interface UserSetting {
  id: string;
  user_id: string;
  setting_key: string;
  setting_value: Record<string, any> | null;
  description?: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserSettingCreate {
  setting_key: string;
  setting_value?: Record<string, any> | null;
  description?: string | null;
}

export interface UserSettingUpdate {
  setting_value?: Record<string, any> | null;
  description?: string | null;
}

export interface UserSettingsResponse {
  data: UserSetting[];
  count: number;
}

export interface JobTaskTableColumnConfig {
  visible: boolean;
  order: number;
  width?: number;
  minWidth?: number;
  maxWidth?: number;
  sortable?: boolean;
  filterable?: boolean;
}

export interface JobTaskTableColumnsConfig {
  [key: string]: JobTaskTableColumnConfig;
}

export interface JobTaskTableFilterSortConfig {
  filters: Record<string, any[]>;
  sort: {
    column: string | null;
    direction: "asc" | "desc" | null;
  };
}

export interface JobTaskRowColor {
  backgroundColor?: string;
  textColor?: string;
}

export interface JobTaskRowColorsConfig {
  [taskId: string]: JobTaskRowColor;
}

export interface JobTaskTreeExpandConfig {
  defaultExpandAll: boolean;
}

// 预定义的设置键名常量
export const UserSettingKeys = {
  JOB_TASK_TABLE_COLUMNS: "job_task_table_columns",
  JOB_TASK_TABLE_FILTER_SORT: "job_task_table_filter_sort",
  JOB_TASK_ROW_COLORS: "job_task_row_colors",
  JOB_TASK_TREE_EXPAND: "job_task_tree_expand",
  JOB_TASK_TABLE_VIEW_MODE: "job_task_table_view_mode",
  JOB_TASK_REMINDER_SETTINGS: "job_task_reminder_settings",
  GENERAL_STORAGE_SETTINGS: "general_storage_settings",
  CHAT_RECEIVE_ROOT_PATH: "chat_receive_root_path",
  GENERAL_THEME: "general_theme",
  GENERAL_LANGUAGE: "general_language",
  AI_MODEL_SETTINGS: "ai_model_settings",
  TRANSLATION_AGENT_SETTINGS: "translation_agent_settings",
} as const;

// 提醒设置接口
export interface ReminderSettings {
  checkIntervalMinutes: number;
  enablePopupReminder: boolean;
  popupAutoCloseSeconds: number;
  approachingDays: number;
  urgentDays: number;
  enableSoundAlert: boolean;
}

// 存储设置接口
export interface StorageSettings {
  baseStoragePath?: string; // 基础文件存储路径，为空则使用默认
}

// 默认存储设置
export const DEFAULT_STORAGE_SETTINGS: StorageSettings = {
  baseStoragePath: "",
};

// 默认提醒设置
export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  checkIntervalMinutes: 30,
  enablePopupReminder: true,
  popupAutoCloseSeconds: 0,
  approachingDays: 3,
  urgentDays: 1,
  enableSoundAlert: true,
};

// 默认的表格列配置
export const DEFAULT_JOB_TASK_TABLE_COLUMNS: JobTaskTableColumnsConfig = {
  title: {
    visible: true,
    order: 1,
    width: 200,
    minWidth: 20,
    maxWidth: 400,
    sortable: true,
    filterable: true,
  },
  priority: {
    visible: true,
    order: 2,
    width: 120,
    minWidth: 20,
    maxWidth: 200,
    sortable: true,
    filterable: true,
  },
  task_content: {
    visible: true,
    order: 3,
    width: 150,
    minWidth: 20,
    maxWidth: 300,
    sortable: false,
    filterable: true,
  },
  images: {
    visible: true,
    order: 4,
    width: 80,
    minWidth: 20,
    maxWidth: 150,
    sortable: false,
    filterable: false,
  },
  status: {
    visible: true,
    order: 5,
    width: 100,
    minWidth: 20,
    maxWidth: 150,
    sortable: true,
    filterable: true,
  },
  task_type: {
    visible: true,
    order: 6,
    width: 100,
    minWidth: 20,
    maxWidth: 200,
    sortable: true,
    filterable: true,
  },
  actions: {
    visible: true,
    order: 7,
    width: 140,
    minWidth: 48,
    maxWidth: 250,
    sortable: false,
    filterable: false,
  },
  mold_id: {
    visible: true,
    order: 8,
    width: 200,
    minWidth: 20,
    maxWidth: 350,
    sortable: true,
    filterable: true,
  },
  product_id: {
    visible: true,
    order: 9,
    width: 150,
    minWidth: 20,
    maxWidth: 250,
    sortable: true,
    filterable: true,
  },
  assigned_to_id: {
    visible: true,
    order: 10,
    width: 150,
    minWidth: 20,
    maxWidth: 200,
    sortable: true,
    filterable: true,
  },
  accepted_at: {
    visible: true,
    order: 11,
    width: 120,
    minWidth: 20,
    maxWidth: 180,
    sortable: true,
    filterable: true,
  },
  required_completion_at: {
    visible: true,
    order: 12,
    width: 100,
    minWidth: 20,
    maxWidth: 150,
    sortable: true,
    filterable: true,
  },
  product_update_status: {
    visible: true,
    order: 13,
    width: 100,
    minWidth: 20,
    maxWidth: 150,
    sortable: true,
    filterable: true,
  },
  drawing_upload_status: {
    visible: true,
    order: 14,
    width: 100,
    minWidth: 20,
    maxWidth: 150,
    sortable: true,
    filterable: true,
  },
};

export const DEFAULT_JOB_TASK_TABLE_FILTER_SORT: JobTaskTableFilterSortConfig =
  {
    filters: {},
    sort: {
      column: null,
      direction: null,
    },
  };

export const DEFAULT_JOB_TASK_ROW_COLORS: JobTaskRowColorsConfig = {};

export const DEFAULT_JOB_TASK_TREE_EXPAND: JobTaskTreeExpandConfig = {
  defaultExpandAll: true,
};
