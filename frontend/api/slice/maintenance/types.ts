export interface MaintenanceTaskResult {
  summary?: string;
  [key: string]: unknown;
}

export interface MaintenanceTaskStatus {
  name: string;
  intervalMs: number;
  nextRunAt: string | null;
  isRunning: boolean;
  lastRunAt: string | null;
  lastDurationMs: number | null;
  lastSuccess: boolean | null;
  lastResult?: MaintenanceTaskResult;
  lastError?: string;
}

export interface MaintenanceSchedulerStatus {
  isRunning: boolean;
  tickIntervalMs: number;
  tasks: MaintenanceTaskStatus[];
}

export interface TriggerMaintenanceTaskResponse {
  message: "triggered";
  task: string;
  result: MaintenanceTaskResult;
}
