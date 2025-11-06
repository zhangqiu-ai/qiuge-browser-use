// 状态中文映射工具函数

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
