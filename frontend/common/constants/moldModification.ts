export const modificationReasonLabels: Record<string, string> = {
  design_change: "设计变更",
  quality_issue: "质量问题",
  optimization: "优化改善",
  wear_repair: "磨损修复",
  customer_request: "客户要求",
  other: "其他原因",
};

export const modificationStatusLabels: Record<string, string> = {
  pending: "待处理",
  approved: "已批准",
  in_progress: "进行中",
  completed: "已完成",
  cancelled: "已取消",
  on_hold: "暂停",
};

export const modificationStatusColors: Record<string, string> = {
  pending: "default",
  approved: "processing",
  in_progress: "processing",
  completed: "success",
  cancelled: "error",
  on_hold: "warning",
};

export const modificationPriorityLabels: Record<number, string> = {
  0: "低",
  1: "中",
  2: "高",
  3: "紧急",
};

export const modificationPriorityColors: Record<number, string> = {
  0: "default",
  1: "processing",
  2: "warning",
  3: "error",
};

export const modificationHistoryActionLabels: Record<string, string> = {
  created: "已创建",
  updated: "已更新",
  status_changed: "状态变更",
  assignees_changed: "协作人变更",
  deleted: "已删除",
};
