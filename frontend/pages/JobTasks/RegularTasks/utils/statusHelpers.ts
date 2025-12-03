// 状态中文映射工具函数
import dayjs from "dayjs";

// ==================== 截止日期状态相关 ====================

/**
 * 截止日期状态类型
 * - normal: 正常（距离截止日期较远或无截止日期）
 * - approaching: 临近（距离截止日期在配置天数内）
 * - urgent: 紧急（距离截止日期很近）
 * - overdue: 已过期（已超过截止日期）
 */
export type DeadlineStatus = "normal" | "approaching" | "urgent" | "overdue";

/**
 * 截止日期提醒配置
 */
export interface DeadlineConfig {
  approachingDays: number; // 临近提醒天数，默认 3 天
  urgentDays: number; // 紧急提醒天数，默认 1 天
}

/**
 * 默认截止日期配置
 */
export const DEFAULT_DEADLINE_CONFIG: DeadlineConfig = {
  approachingDays: 3,
  urgentDays: 1,
};

/**
 * 计算任务的截止日期状态
 * @param requiredCompletionAt 要求完成时间
 * @param status 任务状态
 * @param config 配置项（可选）
 * @returns 截止日期状态
 */
export function getDeadlineStatus(
  requiredCompletionAt: string | Date | null | undefined,
  status: string,
  config: DeadlineConfig = DEFAULT_DEADLINE_CONFIG,
): DeadlineStatus {
  // 已完成/已归档/废弃的任务不需要提醒
  if (["completed", "archived", "discarded"].includes(status)) {
    return "normal";
  }

  // 没有设置截止日期
  if (!requiredCompletionAt) {
    return "normal";
  }

  const now = dayjs();
  const deadline = dayjs(requiredCompletionAt);

  // 计算剩余天数（浮点数，保留精确度）
  const daysRemaining = deadline.diff(now, "day", true);

  if (daysRemaining < 0) {
    return "overdue"; // 已过期
  }
  if (daysRemaining <= config.urgentDays) {
    return "urgent"; // 紧急
  }
  if (daysRemaining <= config.approachingDays) {
    return "approaching"; // 临近
  }

  return "normal";
}

/**
 * 获取剩余天数文本
 * @param requiredCompletionAt 要求完成时间
 * @returns 剩余天数描述文本
 */
export function getRemainingDaysText(
  requiredCompletionAt: string | Date | null | undefined,
): string {
  if (!requiredCompletionAt) return "";

  const now = dayjs();
  const deadline = dayjs(requiredCompletionAt);
  const daysRemaining = deadline.diff(now, "day", true);

  // 已过期
  if (daysRemaining < 0) {
    const overdueDays = Math.abs(Math.floor(daysRemaining));
    if (overdueDays === 0) {
      return "今日已过期";
    }
    return `已过期${overdueDays}天`;
  }

  // 今天到期（24小时内）
  if (daysRemaining < 1) {
    const hoursRemaining = deadline.diff(now, "hour");
    if (hoursRemaining <= 0) {
      const minutesRemaining = deadline.diff(now, "minute");
      if (minutesRemaining <= 0) {
        return "即将到期";
      }
      return `剩余${minutesRemaining}分钟`;
    }
    return `剩余${hoursRemaining}小时`;
  }

  // 剩余天数
  const days = Math.floor(daysRemaining);
  if (days === 1) {
    return "剩余1天";
  }
  return `剩余${days}天`;
}

/**
 * 截止日期状态的显示配置
 */
export const DEADLINE_STATUS_CONFIG: Record<
  DeadlineStatus,
  {
    color: string;
    backgroundColor: string;
    borderColor: string;
    tagColor: string;
    icon: string;
    label: string;
  }
> = {
  normal: {
    color: "inherit",
    backgroundColor: "transparent",
    borderColor: "transparent",
    tagColor: "default",
    icon: "",
    label: "",
  },
  approaching: {
    color: "#fa8c16", // 橙色
    backgroundColor: "rgba(250, 140, 22, 0.08)",
    borderColor: "rgba(250, 140, 22, 0.3)",
    tagColor: "orange",
    icon: "⏳",
    label: "临近",
  },
  urgent: {
    color: "#fa541c", // 深橙/红橙
    backgroundColor: "rgba(250, 84, 28, 0.08)",
    borderColor: "rgba(250, 84, 28, 0.3)",
    tagColor: "volcano",
    icon: "⚠️",
    label: "紧急",
  },
  overdue: {
    color: "#f5222d", // 红色
    backgroundColor: "rgba(245, 34, 45, 0.08)",
    borderColor: "rgba(245, 34, 45, 0.3)",
    tagColor: "red",
    icon: "🔴",
    label: "已过期",
  },
};

/**
 * 获取截止日期状态对应的 CSS 类名
 * @param status 截止日期状态
 * @returns CSS 类名
 */
export function getDeadlineStatusClassName(status: DeadlineStatus): string {
  if (status === "normal") return "";
  return `deadline-${status}`;
}

// ==================== 原有状态映射函数 ====================

export const getStatusText = (status: string): string => {
  const statusMap: Record<string, string> = {
    in_progress: "进行中",
    pending: "等待中",
    paused: "暂停中",
    completed: "完成",
    archived: "已归档",
    discarded: "废弃",
    other: "其它",
  };
  return statusMap[status] || status;
};

export const getProductUpdateStatusText = (status: string): string => {
  const statusMap: Record<string, string> = {
    updated: "已更新",
    not_required: "无需更新",
    pending: "待更新",
  };
  return statusMap[status] || status;
};

export const getDrawingUploadStatusText = (status: string): string => {
  const statusMap: Record<string, string> = {
    pending: "待上传",
    uploaded: "已上传",
  };
  return statusMap[status] || status;
};

export const getPriorityText = (priority: string): string => {
  const priorityMap: Record<string, string> = {
    low: "低",
    medium: "中",
    high: "高",
    urgent: "紧急",
  };
  return priorityMap[priority] || priority;
};

export const getTaskTypeText = (taskType: string): string => {
  const taskTypeMap: Record<string, string> = {
    mold_modification: "改模",
    new_mold: "新模",
    product: "产品",
    other: "其它",
  };
  return taskTypeMap[taskType] || taskType;
};
