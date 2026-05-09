// 状态中文映射工具函数
import dayjs from "dayjs";
import { i18n } from "../../../../i18n";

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
      return i18n.t("jobTasks.deadline.expiredToday");
    }
    return i18n.t("jobTasks.deadline.expiredDays", { count: overdueDays });
  }

  // 今天到期（24小时内）
  if (daysRemaining < 1) {
    const hoursRemaining = deadline.diff(now, "hour");
    if (hoursRemaining <= 0) {
      const minutesRemaining = deadline.diff(now, "minute");
      if (minutesRemaining <= 0) {
        return i18n.t("jobTasks.deadline.dueSoon");
      }
      return i18n.t("jobTasks.deadline.remainingMinutes", {
        count: minutesRemaining,
      });
    }
    return i18n.t("jobTasks.deadline.remainingHours", {
      count: hoursRemaining,
    });
  }

  // 剩余天数
  const days = Math.floor(daysRemaining);
  if (days === 1) {
    return i18n.t("jobTasks.deadline.remainingOneDay");
  }
  return i18n.t("jobTasks.deadline.remainingDays", { count: days });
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
    color: "var(--theme-deadline-approaching)",
    backgroundColor:
      "color-mix(in srgb, var(--theme-deadline-approaching) 10%, transparent)",
    borderColor:
      "color-mix(in srgb, var(--theme-deadline-approaching) 32%, transparent)",
    tagColor: "orange",
    icon: "⏳",
    label: i18n.t("common.status.approaching"),
  },
  urgent: {
    color: "var(--theme-deadline-urgent)",
    backgroundColor:
      "color-mix(in srgb, var(--theme-deadline-urgent) 10%, transparent)",
    borderColor:
      "color-mix(in srgb, var(--theme-deadline-urgent) 32%, transparent)",
    tagColor: "volcano",
    icon: "⚠️",
    label: i18n.t("common.status.urgent"),
  },
  overdue: {
    color: "var(--theme-deadline-overdue)",
    backgroundColor:
      "color-mix(in srgb, var(--theme-deadline-overdue) 10%, transparent)",
    borderColor:
      "color-mix(in srgb, var(--theme-deadline-overdue) 32%, transparent)",
    tagColor: "red",
    icon: "🔴",
    label: i18n.t("common.status.overdue"),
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
    in_progress: i18n.t("jobTasks.status.inProgress"),
    pending: i18n.t("jobTasks.status.pending"),
    paused: i18n.t("jobTasks.status.paused"),
    completed: i18n.t("jobTasks.status.completed"),
    archived: i18n.t("jobTasks.status.archived"),
    discarded: i18n.t("jobTasks.status.discarded"),
    other: i18n.t("jobTasks.status.other"),
  };
  return statusMap[status] || status;
};

export const getProductUpdateStatusText = (status: string): string => {
  const statusMap: Record<string, string> = {
    updated: i18n.t("jobTasks.productUpdate.updated"),
    not_required: i18n.t("jobTasks.productUpdate.notRequired"),
    pending: i18n.t("jobTasks.productUpdate.pending"),
  };
  return statusMap[status] || status;
};

export const getDrawingUploadStatusText = (status: string): string => {
  const statusMap: Record<string, string> = {
    pending: i18n.t("jobTasks.drawingUpload.pending"),
    uploaded: i18n.t("jobTasks.drawingUpload.uploaded"),
  };
  return statusMap[status] || status;
};

export const getPriorityText = (priority: string): string => {
  const priorityMap: Record<string, string> = {
    low: i18n.t("common.priority.low"),
    medium: i18n.t("common.priority.medium"),
    high: i18n.t("common.priority.high"),
    urgent: i18n.t("common.priority.urgent"),
  };
  return priorityMap[priority] || priority;
};

export const getTaskTypeText = (taskType: string): string => {
  const taskTypeMap: Record<string, string> = {
    mold_modification: i18n.t("jobTasks.taskType.moldModification"),
    new_mold: i18n.t("jobTasks.taskType.newMold"),
    product: i18n.t("jobTasks.taskType.product"),
    other: i18n.t("jobTasks.taskType.other"),
  };
  return taskTypeMap[taskType] || taskType;
};
