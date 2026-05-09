export const STATUS_META: Record<
  string,
  { labelKey: string; tagColor: string; chartColor: string }
> = {
  in_progress: {
    labelKey: "common.status.inProgress",
    tagColor: "processing",
    chartColor: "var(--theme-status-progress)",
  },
  pending: {
    labelKey: "common.status.pending",
    tagColor: "warning",
    chartColor: "var(--theme-status-pending)",
  },
  paused: {
    labelKey: "common.status.paused",
    tagColor: "default",
    chartColor: "var(--theme-status-neutral)",
  },
  completed: {
    labelKey: "common.status.completed",
    tagColor: "success",
    chartColor: "var(--theme-status-completed)",
  },
  archived: {
    labelKey: "common.status.archived",
    tagColor: "purple",
    chartColor: "var(--theme-status-neutral)",
  },
  discarded: {
    labelKey: "common.status.discarded",
    tagColor: "error",
    chartColor: "var(--theme-status-overdue)",
  },
  other: {
    labelKey: "common.status.other",
    tagColor: "default",
    chartColor: "var(--theme-status-neutral)",
  },
};

export const PRIORITY_META: Record<
  string,
  { labelKey: string; tagColor: string; chartColor: string }
> = {
  urgent: {
    labelKey: "common.priority.urgent",
    tagColor: "error",
    chartColor: "var(--theme-priority-urgent)",
  },
  high: {
    labelKey: "common.priority.high",
    tagColor: "volcano",
    chartColor: "var(--theme-priority-high)",
  },
  medium: {
    labelKey: "common.priority.medium",
    tagColor: "warning",
    chartColor: "var(--theme-priority-medium)",
  },
  low: {
    labelKey: "common.priority.low",
    tagColor: "success",
    chartColor: "var(--theme-priority-low)",
  },
};
