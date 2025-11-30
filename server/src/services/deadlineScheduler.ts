/**
 * 截止日期提醒定时调度器
 * 定期检查临近截止日期的任务并通过 WebSocket 推送提醒
 */

import { JobTaskService } from "./jobTaskService";

export interface DeadlineSchedulerConfig {
  checkIntervalMs: number; // 检查间隔（毫秒），默认 30 分钟
  approachingDays: number; // 临近提醒天数
  urgentDays: number; // 紧急提醒天数
}

const DEFAULT_CONFIG: DeadlineSchedulerConfig = {
  checkIntervalMs: 30 * 60 * 1000, // 30 分钟
  approachingDays: 3,
  urgentDays: 1,
};

export class DeadlineScheduler {
  private jobTaskService: JobTaskService;
  private wsHelper: {
    sendDeadlineReminder: (
      userId: string,
      tasks: any[],
      summary: { approaching: number; urgent: number; overdue: number },
    ) => void;
    getConnectedUserIds: () => string[];
  } | null = null;
  private config: DeadlineSchedulerConfig;
  private intervalId: NodeJS.Timeout | null = null;
  private isRunning = false;

  constructor(
    jobTaskService: JobTaskService,
    config: Partial<DeadlineSchedulerConfig> = {},
  ) {
    this.jobTaskService = jobTaskService;
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * 设置 WebSocket 辅助函数
   */
  setWebSocketHelper(helper: {
    sendDeadlineReminder: (
      userId: string,
      tasks: any[],
      summary: { approaching: number; urgent: number; overdue: number },
    ) => void;
    getConnectedUserIds: () => string[];
  }) {
    this.wsHelper = helper;
  }

  /**
   * 启动定时任务
   */
  start() {
    if (this.isRunning) {
      console.log("[DeadlineScheduler] Already running");
      return;
    }

    this.isRunning = true;
    console.log(
      `[DeadlineScheduler] Started with interval: ${this.config.checkIntervalMs}ms`,
    );

    // 立即执行一次检查
    this.checkAndNotify();

    // 设置定时检查
    this.intervalId = setInterval(() => {
      this.checkAndNotify();
    }, this.config.checkIntervalMs);
  }

  /**
   * 停止定时任务
   */
  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.isRunning = false;
    console.log("[DeadlineScheduler] Stopped");
  }

  /**
   * 更新配置
   */
  updateConfig(config: Partial<DeadlineSchedulerConfig>) {
    this.config = { ...this.config, ...config };
    console.log("[DeadlineScheduler] Config updated:", this.config);

    // 如果正在运行，重新启动以应用新配置
    if (this.isRunning) {
      this.stop();
      this.start();
    }
  }

  /**
   * 检查并发送通知
   */
  async checkAndNotify() {
    if (!this.wsHelper) {
      console.log("[DeadlineScheduler] WebSocket helper not set, skipping");
      return;
    }

    const connectedUserIds = this.wsHelper.getConnectedUserIds();
    if (connectedUserIds.length === 0) {
      console.log("[DeadlineScheduler] No connected users, skipping");
      return;
    }

    console.log(
      `[DeadlineScheduler] Checking deadlines for ${connectedUserIds.length} connected users`,
    );

    for (const userId of connectedUserIds) {
      try {
        // 跳过 "unknown" 用户
        if (userId === "unknown") continue;

        const summary = await this.jobTaskService.getDeadlineReminderSummary(
          userId,
          {
            approachingDays: this.config.approachingDays,
            urgentDays: this.config.urgentDays,
          },
        );

        // 只有当有临近/紧急/过期任务时才发送提醒
        if (summary.total > 0) {
          const allTasks = [
            ...summary.overdue.tasks,
            ...summary.urgent.tasks,
            ...summary.approaching.tasks,
          ];

          this.wsHelper.sendDeadlineReminder(userId, allTasks, {
            approaching: summary.approaching.count,
            urgent: summary.urgent.count,
            overdue: summary.overdue.count,
          });

          console.log(
            `[DeadlineScheduler] Sent reminder to user ${userId}: ` +
              `${summary.overdue.count} overdue, ${summary.urgent.count} urgent, ${summary.approaching.count} approaching`,
          );
        }
      } catch (error) {
        console.error(
          `[DeadlineScheduler] Error checking deadlines for user ${userId}:`,
          error,
        );
      }
    }
  }

  /**
   * 手动触发检查（用于测试或即时刷新）
   */
  async triggerCheck() {
    await this.checkAndNotify();
  }

  /**
   * 获取当前状态
   */
  getStatus() {
    return {
      isRunning: this.isRunning,
      config: this.config,
      hasWebSocketHelper: !!this.wsHelper,
    };
  }
}
