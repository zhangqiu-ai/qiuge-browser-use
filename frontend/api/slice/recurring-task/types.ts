// 循环任务类型定义

// 循环类型
export type RecurrenceType =
  | "minute" // 每分钟
  | "hourly" // 每小时
  | "daily" // 每日
  | "weekly" // 每周
  | "monthly" // 每月
  | "yearly" // 每年
  | "countdown" // 倒计时/间隔
  | "custom"; // 自定义 (Cron)

// 循环任务状态
export type RecurringTaskStatus =
  | "active" // 活跃
  | "paused" // 暂停
  | "completed" // 已完成
  | "cancelled"; // 已取消

// 执行记录状态（独立任务实例状态）
export type RecurringTaskInstanceStatus =
  | "pending" // 待执行
  | "in_progress" // 执行中
  | "completed" // 已完成
  | "skipped" // 已跳过
  | "failed"; // 执行失败

// 循环任务
export interface RecurringTask {
  id: string;

  // 基础信息
  title: string;
  description?: string;
  task_content: string;

  // 循环规则
  recurrence_type: RecurrenceType;
  recurrence_interval: number;
  recurrence_days: number[];
  recurrence_day_of_month?: number;
  recurrence_month?: number;
  cron_expression?: string;

  // 倒计时模式
  countdown_seconds?: number;

  // 时间控制
  start_date: string;
  end_date?: string;
  max_occurrences?: number;
  occurrences_count: number;
  time_of_day: string;
  timezone: string;

  // 提醒设置
  enable_popup_reminder: boolean;
  popup_auto_close_seconds: number;
  reminder_before_minutes: number;
  reminder_user_ids: string[];

  // 任务模板字段
  task_type: string;
  priority: string;
  mold_id?: string;
  product_id?: string;
  assigned_to_id?: string;
  handover_user_id?: string;
  estimated_duration?: number;

  // 状态控制
  status: RecurringTaskStatus;
  last_run_at?: string;
  next_run_at?: string;

  // 审计字段
  created_by_id?: string;
  notes?: string;
  created_at: string;
  updated_at: string;

  // 关联的执行记录（可选）
  instances?: RecurringTaskInstance[];
}

// 执行记录（独立任务实例）
export interface RecurringTaskInstance {
  id: string;
  recurring_task_id: string;

  // 任务执行信息
  scheduled_at: string;
  executed_at?: string;
  completed_at?: string;

  // 任务状态
  status: RecurringTaskInstanceStatus;

  // 执行详情
  executor_id?: string;
  result_notes?: string;
  error_message?: string;
  skip_reason?: string;

  // 提醒状态
  reminder_sent: boolean;
  reminder_sent_at?: string;

  created_at: string;

  // 关联的循环任务信息（列表查询时）
  recurring_task?: {
    title: string;
    task_content: string;
    recurrence_type: RecurrenceType;
    priority: string;
    task_type: string;
    assigned_to_id?: string;
  };
}

// 创建循环任务请求
export interface CreateRecurringTaskRequest {
  // 基础信息
  title: string;
  description?: string;
  task_content: string;

  // 循环规则
  recurrence_type: RecurrenceType;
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

// 更新循环任务请求
export interface UpdateRecurringTaskRequest
  extends Partial<CreateRecurringTaskRequest> {
  id: string;
}

// 视图模式
export type ViewMode = "all" | "mine";

// 视图模式标签映射
export const VIEW_MODE_LABELS: Record<ViewMode, string> = {
  all: "全部任务",
  mine: "我的任务",
};

// 查询参数
export interface RecurringTaskQuery {
  page?: number;
  size?: number;
  status?: RecurringTaskStatus;
  recurrence_type?: RecurrenceType;
  created_by_id?: string;
  search?: string;
  view_mode?: ViewMode;
}

// 执行记录查询参数
export interface RecurringTaskInstanceQuery {
  page?: number;
  size?: number;
  recurring_task_id?: string;
  status?: RecurringTaskInstanceStatus;
  from_date?: string;
  to_date?: string;
}

// 统计信息
export interface RecurringTaskStatistics {
  total: number;
  active: number;
  paused: number;
  completed: number;
  today_executions: number;
  week_executions: number;
}

// 响应类型
export interface RecurringTaskListResponse {
  data: RecurringTask[];
  count: number;
}

export interface RecurringTaskInstanceListResponse {
  data: RecurringTaskInstance[];
  count: number;
}

// 循环类型标签映射
export const RECURRENCE_TYPE_LABELS: Record<RecurrenceType, string> = {
  minute: "每分钟",
  hourly: "每小时",
  daily: "每日",
  weekly: "每周",
  monthly: "每月",
  yearly: "每年",
  countdown: "倒计时",
  custom: "自定义",
};

// 状态标签映射
export const RECURRING_TASK_STATUS_LABELS: Record<RecurringTaskStatus, string> =
  {
    active: "活跃",
    paused: "暂停",
    completed: "已完成",
    cancelled: "已取消",
  };

// 执行记录状态标签映射
export const INSTANCE_STATUS_LABELS: Record<
  RecurringTaskInstanceStatus,
  string
> = {
  pending: "待执行",
  in_progress: "执行中",
  completed: "已完成",
  skipped: "已跳过",
  failed: "执行失败",
};

// 星期标签
export const WEEKDAY_LABELS: Record<number, string> = {
  0: "周日",
  1: "周一",
  2: "周二",
  3: "周三",
  4: "周四",
  5: "周五",
  6: "周六",
};
