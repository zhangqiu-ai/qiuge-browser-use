/**
 * 截止日期提醒定时调度器
 * 定期检查临近截止日期的任务并通过 WebSocket 推送提醒
 */

import { JobTaskService } from "./jobTaskService";
import { UserSettingService } from "./userSettingService";
import logger from "../utils/logger";

type AiWorkflowEventEmitter = (
  userId: string,
  eventType: string,
  payload: Record<string, any>,
) => void | Promise<void>;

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
  private userSettingService: UserSettingService;
  private wsHelper: {
    sendDeadlineReminder: (
      userId: string,
      tasks: any[],
      summary: { approaching: number; urgent: number; overdue: number },
    ) => void;
    getConnectedUserIds: () => string[];
  } | null = null;
  private aiWorkflowEventEmitter: AiWorkflowEventEmitter | null = null;
  private config: DeadlineSchedulerConfig;
  private intervalId: NodeJS.Timeout | null = null;
  private isRunning = false;
  // 存储每个用户的自定义配置
  private userConfigs: Map<string, DeadlineSchedulerConfig> = new Map();

  constructor(
    jobTaskService: JobTaskService,
    userSettingService: UserSettingService,
    config: Partial<DeadlineSchedulerConfig> = {},
  ) {
    this.jobTaskService = jobTaskService;
    this.userSettingService = userSettingService;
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

  setAiWorkflowEventEmitter(emitter: AiWorkflowEventEmitter) {
    this.aiWorkflowEventEmitter = emitter;
  }

  private emitAiWorkflowEvent(
    userId: string,
    eventType: string,
    payload: Record<string, any>,
  ) {
    if (!this.aiWorkflowEventEmitter) return;
    void Promise.resolve(
      this.aiWorkflowEventEmitter(userId, eventType, payload),
    ).catch((error) => {
      logger.warn(
        `[DeadlineScheduler] Failed to emit AI workflow event ${eventType}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    });
  }

  /**
   * 启动定时任务
   */
  start() {
    if (this.isRunning) {
      logger.info("[DeadlineScheduler] Already running");
      return;
    }

    this.isRunning = true;
    logger.info(
      `[DeadlineScheduler] Started with default interval: ${this.config.checkIntervalMs}ms`,
    );

    // 立即执行一次检查
    this.checkAndNotify();

    // 使用最短的检查周期（1分钟）作为基准，在每次检查时根据用户配置决定是否发送提醒
    const baseIntervalMs = 60 * 1000; // 1 分钟
    this.intervalId = setInterval(() => {
      this.checkAndNotify();
    }, baseIntervalMs);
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
    this.userConfigs.clear();
    logger.info("[DeadlineScheduler] Stopped");
  }

  /**
   * 更新配置（全局默认配置）
   */
  updateConfig(config: Partial<DeadlineSchedulerConfig>) {
    this.config = { ...this.config, ...config };
    logger.info(
      `[DeadlineScheduler] Global config updated: ` +
        `checkInterval=${this.config.checkIntervalMs}ms, ` +
        `approaching=${this.config.approachingDays}d, urgent=${this.config.urgentDays}d`,
    );
    // 不需要重启，因为每次检查都会获取最新的用户配置
  }

  /**
   * 获取用户的配置（从数据库加载或使用缓存）
   */
  private async getUserConfig(
    userId: string,
  ): Promise<DeadlineSchedulerConfig> {
    try {
      const reminderSettings =
        await this.userSettingService.getReminderSettings(userId);

      const userConfig: DeadlineSchedulerConfig = {
        checkIntervalMs: reminderSettings.checkIntervalMinutes * 60 * 1000,
        approachingDays: reminderSettings.approachingDays,
        urgentDays: reminderSettings.urgentDays,
      };

      // 缓存用户配置（5分钟后过期，通过时间戳判断）
      this.userConfigs.set(userId, userConfig);

      logger.info(
        `[DeadlineScheduler] Loaded user ${userId} config: ` +
          `checkInterval=${userConfig.checkIntervalMs}ms, ` +
          `approaching=${userConfig.approachingDays}d, urgent=${userConfig.urgentDays}d`,
      );
      return userConfig;
    } catch (error) {
      logger.error(
        `[DeadlineScheduler] Error loading user ${userId} config: ${error}`,
        error as Error,
      );
      // 返回默认配置
      return this.config;
    }
  }

  /**
   * 用户上次检查时间记录
   */
  private lastCheckTimes: Map<string, number> = new Map();

  /**
   * 检查并发送通知
   */
  async checkAndNotify() {
    if (!this.wsHelper) {
      logger.debug("[DeadlineScheduler] WebSocket helper not set, skipping");
      return;
    }

    const connectedUserIds = this.wsHelper.getConnectedUserIds();
    if (connectedUserIds.length === 0) {
      logger.debug("[DeadlineScheduler] No connected users, skipping");
      return;
    }

    logger.debug(
      `[DeadlineScheduler] Checking deadlines for ${connectedUserIds.length} connected users`,
    );

    for (const userId of connectedUserIds) {
      try {
        // 跳过 "unknown" 用户
        if (userId === "unknown") continue;

        // 获取用户配置
        const userConfig = await this.getUserConfig(userId);

        // 检查是否应该为该用户发送提醒（基于用户的检查周期）
        const now = Date.now();
        const lastCheckTime = this.lastCheckTimes.get(userId) || 0;
        const timeSinceLastCheck = now - lastCheckTime;

        if (timeSinceLastCheck < userConfig.checkIntervalMs) {
          // 还没到该用户的检查周期
          continue;
        }

        // 更新最后检查时间
        this.lastCheckTimes.set(userId, now);

        const summary = await this.jobTaskService.getDeadlineReminderSummary(
          userId,
          {
            approachingDays: userConfig.approachingDays,
            urgentDays: userConfig.urgentDays,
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
          this.emitAiWorkflowEvent(userId, "task_due", {
            taskIds: allTasks.map((task: any) => task.id).filter(Boolean),
            summary: {
              approaching: summary.approaching.count,
              urgent: summary.urgent.count,
              overdue: summary.overdue.count,
            },
            triggeredAt: new Date().toISOString(),
            source: "deadline-scheduler",
          });

          logger.info(
            `[DeadlineScheduler] Sent reminder to user ${userId}: ` +
              `${summary.overdue.count} overdue, ${summary.urgent.count} urgent, ${summary.approaching.count} approaching ` +
              `(check interval: ${userConfig.checkIntervalMs / 1000 / 60}min)`,
          );
        }
      } catch (error) {
        logger.error(
          `[DeadlineScheduler] Error checking deadlines for user ${userId}: ${error}`,
          error as Error,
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
