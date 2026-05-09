import logger from "../../utils/logger";

export interface MaintenanceTaskResult {
  summary?: string;
  [key: string]: unknown;
}

export interface MaintenanceTask {
  name: string;
  intervalMs: number;
  run: () => Promise<MaintenanceTaskResult | void>;
}

interface RuntimeTask {
  task: MaintenanceTask;
  nextRunAt: number;
  isRunning: boolean;
  lastRunAt: number | null;
  lastDurationMs: number | null;
  lastSuccess: boolean | null;
  lastResult?: MaintenanceTaskResult;
  lastError?: string;
}

export class MaintenanceTaskScheduler {
  private tickIntervalMs: number;
  private timer: NodeJS.Timeout | null = null;
  private isRunning = false;
  private tasks: RuntimeTask[] = [];

  constructor(tickIntervalMs = 60 * 1000) {
    this.tickIntervalMs = tickIntervalMs;
  }

  registerTask(task: MaintenanceTask): void {
    if (!task.name || typeof task.run !== "function") {
      throw new Error("invalid maintenance task");
    }
    if (task.intervalMs < 60 * 1000) {
      throw new Error(`task interval too short: ${task.name}`);
    }
    this.tasks.push({
      task,
      nextRunAt: Date.now() + task.intervalMs,
      isRunning: false,
      lastRunAt: null,
      lastDurationMs: null,
      lastSuccess: null,
    });
    logger.info(
      `[MaintenanceTaskScheduler] Registered task "${task.name}" every ${task.intervalMs}ms`,
    );
  }

  start(): void {
    if (this.isRunning) return;
    this.isRunning = true;
    logger.info("[MaintenanceTaskScheduler] Started");
    this.timer = setInterval(() => {
      this.tick();
    }, this.tickIntervalMs);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.isRunning = false;
    logger.info("[MaintenanceTaskScheduler] Stopped");
  }

  async triggerTask(taskName: string): Promise<MaintenanceTaskResult | void> {
    const runtimeTask = this.tasks.find((item) => item.task.name === taskName);
    if (!runtimeTask) {
      throw new Error("task not found");
    }
    if (runtimeTask.isRunning) {
      throw new Error("task is running");
    }
    runtimeTask.nextRunAt = Date.now() + runtimeTask.task.intervalMs;
    return this.executeRuntimeTask(runtimeTask, true);
  }

  getStatus() {
    return {
      isRunning: this.isRunning,
      tickIntervalMs: this.tickIntervalMs,
      tasks: this.tasks.map((item) => ({
        name: item.task.name,
        intervalMs: item.task.intervalMs,
        nextRunAt: item.nextRunAt
          ? new Date(item.nextRunAt).toISOString()
          : null,
        isRunning: item.isRunning,
        lastRunAt: item.lastRunAt
          ? new Date(item.lastRunAt).toISOString()
          : null,
        lastDurationMs: item.lastDurationMs,
        lastSuccess: item.lastSuccess,
        lastResult: item.lastResult,
        lastError: item.lastError,
      })),
    };
  }

  private async tick(): Promise<void> {
    const now = Date.now();
    for (const runtimeTask of this.tasks) {
      if (runtimeTask.isRunning || now < runtimeTask.nextRunAt) {
        continue;
      }

      runtimeTask.nextRunAt = now + runtimeTask.task.intervalMs;
      await this.executeRuntimeTask(runtimeTask, false);
    }
  }

  private async executeRuntimeTask(
    runtimeTask: RuntimeTask,
    isManualTrigger: boolean,
  ): Promise<MaintenanceTaskResult | void> {
    runtimeTask.isRunning = true;
    runtimeTask.lastError = undefined;
    const startedAt = Date.now();
    try {
      const result = await runtimeTask.task.run();
      const elapsed = Date.now() - startedAt;
      runtimeTask.lastRunAt = startedAt;
      runtimeTask.lastDurationMs = elapsed;
      runtimeTask.lastSuccess = true;
      runtimeTask.lastResult = result || {};
      const suffix = result && result.summary ? `, ${result.summary}` : "";
      const mode = isManualTrigger ? "manually triggered" : "completed";
      logger.info(
        `[MaintenanceTaskScheduler] Task "${runtimeTask.task.name}" ${mode} in ${elapsed}ms${suffix}`,
      );
      return result;
    } catch (error) {
      const elapsed = Date.now() - startedAt;
      runtimeTask.lastRunAt = startedAt;
      runtimeTask.lastDurationMs = elapsed;
      runtimeTask.lastSuccess = false;
      runtimeTask.lastResult = undefined;
      runtimeTask.lastError =
        error instanceof Error ? error.message : String(error);
      logger.error(
        `[MaintenanceTaskScheduler] Task "${runtimeTask.task.name}" failed`,
        error as Error,
      );
      throw error;
    } finally {
      runtimeTask.isRunning = false;
    }
  }
}
