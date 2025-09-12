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
}

export interface JobTaskTableColumnsConfig {
  [key: string]: JobTaskTableColumnConfig;
}

// 预定义的设置键名
export const UserSettingKeys = {
  JOB_TASK_TABLE_COLUMNS: "job_task_table_columns",
  JOB_TASK_TABLE_VIEW_MODE: "job_task_table_view_mode",
  GENERAL_THEME: "general_theme",
  GENERAL_LANGUAGE: "general_language",
} as const;

// 默认的表格列配置
export const DEFAULT_JOB_TASK_TABLE_COLUMNS: JobTaskTableColumnsConfig = {
  title: { visible: true, order: 1 },
  priority: { visible: true, order: 2 },
  task_content: { visible: true, order: 3 },
  images: { visible: true, order: 4 },
  status: { visible: true, order: 5 },
  actions: { visible: true, order: 6 },
  mold_id: { visible: true, order: 7 },
  product_id: { visible: true, order: 8 },
  assigned_to_id: { visible: true, order: 9 },
  accepted_at: { visible: true, order: 10 },
  required_completion_at: { visible: true, order: 11 },
  product_update_status: { visible: true, order: 12 },
  drawing_upload_status: { visible: true, order: 13 },
};
