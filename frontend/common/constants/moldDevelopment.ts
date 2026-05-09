export const developmentStageLabels: Record<string, string> = {
  design: "设计阶段",
  design_review: "设计评审",
  material_preparation: "材料准备",
  rough_machining: "粗加工",
  fine_machining: "精加工",
  heat_treatment: "热处理",
  assembly: "装配",
  trial_preparation: "试模准备",
  trial: "试模",
  modification: "修改",
  acceptance: "验收",
};

export const developmentStageColors: Record<string, string> = {
  design: "purple",
  design_review: "geekblue",
  material_preparation: "cyan",
  rough_machining: "blue",
  fine_machining: "green",
  heat_treatment: "orange",
  assembly: "gold",
  trial_preparation: "lime",
  trial: "magenta",
  modification: "red",
  acceptance: "green",
};

export const developmentStatusLabels: Record<string, string> = {
  not_started: "未开始",
  in_progress: "进行中",
  delayed: "延期",
  blocked: "阻塞",
  completed: "已完成",
};

export const developmentStatusColors: Record<string, string> = {
  not_started: "default",
  in_progress: "processing",
  delayed: "warning",
  blocked: "error",
  completed: "success",
};

export const developmentHistoryActionLabels: Record<string, string> = {
  created: "已创建",
  updated: "已更新",
  status_changed: "状态变更",
  stage_changed: "阶段变更",
  assignee_changed: "负责人变更",
  deleted: "已删除",
};
