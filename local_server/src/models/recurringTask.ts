// Recurring Task domain models and enums

export enum RecurrenceType {
  MINUTE = "minute", // 每分钟
  HOURLY = "hourly", // 每小时
  DAILY = "daily", // 每日
  WEEKLY = "weekly", // 每周
  MONTHLY = "monthly", // 每月
  YEARLY = "yearly", // 每年
  COUNTDOWN = "countdown", // 倒计时/间隔
  CUSTOM = "custom", // 自定义 (Cron)
}

export enum RecurringTaskStatus {
  ACTIVE = "active", // 活跃
  PAUSED = "paused", // 暂停
  COMPLETED = "completed", // 已完成（达到最大次数或结束日期）
  CANCELLED = "cancelled", // 已取消
}

export enum RecurringTaskInstanceStatus {
  PENDING = "pending", // 等待执行
  IN_PROGRESS = "in_progress", // 执行中（已接受）
  COMPLETED = "completed", // 已完成
  SKIPPED = "skipped", // 已跳过
  FAILED = "failed", // 执行失败
}

export interface RecurringTaskCreate {
  // 基础信息
  title: string;
  description?: string;
  task_content: string;

  // 循环规则
  recurrence_type: string;
  recurrence_interval?: number;
  recurrence_days?: number[];
  recurrence_day_of_month?: number;
  recurrence_month?: number;
  cron_expression?: string;

  // 倒计时模式
  countdown_seconds?: number;

  // 时间控制
  start_date: string;
  end_date?: string;
  max_occurrences?: number;
  time_of_day?: string;
  timezone?: string;

  // 提醒设置
  enable_popup_reminder?: boolean;
  popup_auto_close_seconds?: number;
  reminder_before_minutes?: number;
  reminder_user_ids?: string[];

  // 任务模板字段
  task_type?: string;
  priority?: string;
  mold_id?: string;
  product_id?: string;
  assigned_to_id?: string;
  handover_user_id?: string;
  estimated_duration?: number;

  // 其他
  notes?: string;
}

export interface RecurringTaskUpdate extends Partial<RecurringTaskCreate> {
  id?: string;
}

export interface RecurringTaskQuery {
  skip?: number;
  limit?: number;
  status?: string;
  recurrence_type?: string;
  created_by_id?: string;
  search?: string;
  currentUserId?: string;
  isAdmin?: boolean;
}

export interface RecurringTaskInstanceQuery {
  skip?: number;
  limit?: number;
  recurring_task_id?: string;
  status?: string;
  from_date?: string;
  to_date?: string;
}

// 循环类型显示标签
export const RECURRENCE_TYPE_LABELS: Record<string, string> = {
  [RecurrenceType.MINUTE]: "每分钟",
  [RecurrenceType.HOURLY]: "每小时",
  [RecurrenceType.DAILY]: "每日",
  [RecurrenceType.WEEKLY]: "每周",
  [RecurrenceType.MONTHLY]: "每月",
  [RecurrenceType.YEARLY]: "每年",
  [RecurrenceType.COUNTDOWN]: "倒计时",
  [RecurrenceType.CUSTOM]: "自定义",
};

// 状态显示标签
export const STATUS_LABELS: Record<string, string> = {
  [RecurringTaskStatus.ACTIVE]: "活跃",
  [RecurringTaskStatus.PAUSED]: "暂停",
  [RecurringTaskStatus.COMPLETED]: "已完成",
  [RecurringTaskStatus.CANCELLED]: "已取消",
};

// 执行记录状态显示标签
export const INSTANCE_STATUS_LABELS: Record<string, string> = {
  [RecurringTaskInstanceStatus.PENDING]: "待执行",
  [RecurringTaskInstanceStatus.IN_PROGRESS]: "执行中",
  [RecurringTaskInstanceStatus.COMPLETED]: "已完成",
  [RecurringTaskInstanceStatus.SKIPPED]: "已跳过",
  [RecurringTaskInstanceStatus.FAILED]: "执行失败",
};
