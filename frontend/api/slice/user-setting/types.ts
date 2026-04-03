import { BaseResponse } from "../types";

export interface UserSetting extends BaseResponse {
  user_id: string;
  setting_key: string;
  setting_value: Record<string, any> | null;
  description?: string | null;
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

// 工作任务表格列配置类型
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

// 排序配置类型
export interface SortConfig {
  column: string;
  direction: "asc" | "desc";
}

// 筛选配置类型
export interface FilterConfig {
  column: string;
  value: any;
  operator:
    | "equals"
    | "contains"
    | "startsWith"
    | "endsWith"
    | "in"
    | "notIn"
    | "gt"
    | "gte"
    | "lt"
    | "lte";
}

// 工作任务状态筛选配置类型
export interface JobTaskStatusFilterConfig {
  filter: "all" | string[];
}

// 工作任务表格筛选和排序配置类型
export interface JobTaskTableFilterSortConfig {
  filters: Record<string, any[]>;
  sort: {
    column: string | null;
    direction: "asc" | "desc" | null;
  };
}

export interface MoldFilterConfig {
  search?: string;
  status?: string;
  customer_id?: string;
  requirement_level?: string;
  start_date?: string;
  end_date?: string;
}

export interface ProductFilterConfig {
  search?: string;
  status?: string;
  product_type?: string;
  customer_id?: string;
  mold_id?: string;
  plastic_id?: string;
  quotation_id?: string;
  is_active?: boolean;
}

export interface StyleManagementViewConfig {
  viewMode: "card" | "table";
}

export interface JobTaskViewModeConfig {
  viewMode: "card" | "table";
}

// 工作任务行颜色配置类型
export interface JobTaskRowColor {
  backgroundColor?: string;
  textColor?: string;
}

export interface JobTaskRowColorsConfig {
  [taskId: string]: JobTaskRowColor;
}

// 截止日期提醒配置类型
export interface DeadlineReminderConfig {
  enabled: boolean; // 是否启用提醒
  approachingDays: number; // 临近提醒天数，默认 3 天
  urgentDays: number; // 紧急提醒天数，默认 1 天
  notifyOnApproaching: boolean; // 是否在临近时通知
  notifyOnUrgent: boolean; // 是否在紧急时通知
  notifyOnOverdue: boolean; // 是否在过期时通知
  browserNotification: boolean; // 是否启用浏览器通知
}

// 默认的截止日期提醒配置
export const DEFAULT_DEADLINE_REMINDER_CONFIG: DeadlineReminderConfig = {
  enabled: true,
  approachingDays: 3,
  urgentDays: 1,
  notifyOnApproaching: true,
  notifyOnUrgent: true,
  notifyOnOverdue: true,
  browserNotification: false,
};

// 任务树展开配置类型
export interface JobTaskTreeExpandConfig {
  defaultExpandAll: boolean; // 默认是否展开所有任务
}

// 默认的数展开配置
export const DEFAULT_JOB_TASK_TREE_EXPAND_CONFIG: JobTaskTreeExpandConfig = {
  defaultExpandAll: true, // 默认展开全部
};

// 存储设置类型
export interface StorageSettings {
  baseStoragePath?: string;
}

// 默认存储设置
export const DEFAULT_STORAGE_SETTINGS: StorageSettings = {
  baseStoragePath: "",
};

// 预定义的设置键名
export const UserSettingKeys = {
  JOB_TASK_TABLE_COLUMNS: "job_task_table_columns",
  JOB_TASK_EXPORT_COLUMNS: "job_task_export_columns",
  JOB_TASK_TABLE_VIEW_MODE: "job_task_table_view_mode",
  JOB_TASK_STATUS_FILTER: "job_task_status_filter",
  JOB_TASK_TABLE_FILTER_SORT: "job_task_table_filter_sort",
  JOB_TASK_ROW_COLORS: "job_task_row_colors",
  JOB_TASK_DEADLINE_REMINDER: "job_task_deadline_reminder",
  JOB_TASK_TREE_EXPAND: "job_task_tree_expand",
  GENERAL_STORAGE_SETTINGS: "general_storage_settings",
  CHAT_RECEIVE_ROOT_PATH: "chat_receive_root_path",
  GENERAL_THEME: "general_theme",
  GENERAL_LANGUAGE: "general_language",
  MOLD_FILTER_CONFIG: "mold_filter_config",
  PRODUCT_FILTER_CONFIG: "product_filter_config",
  STYLE_MANAGEMENT_VIEW_CONFIG: "style_management_view_config",
} as const;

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
