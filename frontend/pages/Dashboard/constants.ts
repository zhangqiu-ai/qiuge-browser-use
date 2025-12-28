// 状态标签映射
export const STATUS_LABELS: Record<string, { text: string; color: string }> = {
  in_progress: { text: "进行中", color: "processing" },
  pending: { text: "等待中", color: "warning" },
  paused: { text: "暂停中", color: "default" },
  completed: { text: "已完成", color: "success" },
  archived: { text: "已归档", color: "purple" },
  discarded: { text: "废弃", color: "error" },
  other: { text: "其它", color: "default" },
};

// 优先级映射
export const PRIORITY_LABELS: Record<string, { text: string; color: string }> =
  {
    urgent: { text: "紧急", color: "#f5222d" },
    high: { text: "高", color: "#fa541c" },
    medium: { text: "中", color: "#fa8c16" },
    low: { text: "低", color: "#52c41a" },
  };
