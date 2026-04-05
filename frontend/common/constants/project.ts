export const projectStatusLabels: Record<string, string> = {
  planning: "规划中",
  in_progress: "进行中",
  completed: "已完成",
  on_hold: "已暂停",
  cancelled: "已取消",
};

export const projectStatusColors: Record<string, string> = {
  planning: "gold",
  in_progress: "processing",
  completed: "success",
  on_hold: "warning",
  cancelled: "error",
};

export const projectTypeLabels: Record<string, string> = {
  new_mold: "新模具",
  modification: "修改",
  engineering_change: "工程变更",
  trial: "试模",
};
