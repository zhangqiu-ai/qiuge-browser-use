/**
 * 循环任务调度器
 * - 定期检查需要执行的循环任务
 * - 自动创建对应的 Job Task 实例
 * - 发送弹窗提醒通知
 */

import { RecurringTaskService } from "./recurringTaskService";
import { JobTaskService } from "./jobTaskService";
import { RecurringTaskInstanceStatus } from "../models/recurringTask";

export interface RecurringTaskSchedulerConfig {
  checkIntervalMs: number; // 检查间隔（毫秒），默认 30 秒
  enableAutoExecution: boolean; // 是否启用自动执行
  enableReminders: boolean; // 是否启用提醒
}

const DEFAULT_CONFIG: RecurringTaskSchedulerConfig = {
  checkIntervalMs: 30 * 1000, // 30 秒
  enableAutoExecution: true,
  enableReminders: true,
};

export class RecurringTaskScheduler {
  private recurringTaskService: RecurringTaskService;
  private jobTaskService: JobTaskService;
  private config: RecurringTaskSchedulerConfig;
  private intervalId: NodeJS.Timeout | null = null;
  private isRunning = false;

  // WebSocket 辅助函数
  private wsHelper: {
    sendRecurringTaskReminder: (
      userId: string,
      task: any,
      scheduledAt: Date,
    ) => void;
    getConnectedUserIds: () => string[];
  } | null = null;

  constructor(
    recurringTaskService: RecurringTaskService,
    jobTaskService: JobTaskService,
    config: Partial<RecurringTaskSchedulerConfig> = {},
  ) {
    this.recurringTaskService = recurringTaskService;
    this.jobTaskService = jobTaskService;
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * 设置 WebSocket 辅助函数
   */
  setWebSocketHelper(helper: {
    sendRecurringTaskReminder: (
      userId: string,
      task: any,
      scheduledAt: Date,
    ) => void;
    getConnectedUserIds: () => string[];
  }) {
    this.wsHelper = helper;
  }

  /**
   * 启动调度器
   */
  start() {
    if (this.isRunning) {
      console.log("[RecurringTaskScheduler] Already running");
      return;
    }

    this.isRunning = true;
    console.log(
      `[RecurringTaskScheduler] Started with interval: ${this.config.checkIntervalMs}ms`,
    );

    // 立即执行一次检查
    this.runScheduledCheck();

    // 设置定时检查
    this.intervalId = setInterval(() => {
      this.runScheduledCheck();
    }, this.config.checkIntervalMs);
  }

  /**
   * 停止调度器
   */
  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.isRunning = false;
    console.log("[RecurringTaskScheduler] Stopped");
  }

  /**
   * 更新配置
   */
  updateConfig(config: Partial<RecurringTaskSchedulerConfig>) {
    this.config = { ...this.config, ...config };
    console.log("[RecurringTaskScheduler] Config updated:", this.config);

    // 如果正在运行，重新启动以应用新配置
    if (this.isRunning) {
      this.stop();
      this.start();
    }
  }

  /**
   * 运行定时检查
   */
  private async runScheduledCheck() {
    try {
      // 1. 检查并执行到期的任务
      if (this.config.enableAutoExecution) {
        await this.executeRecurringTasks();
      }

      // 2. 检查并发送提醒
      if (this.config.enableReminders) {
        await this.sendReminders();
      }
    } catch (error) {
      console.error(
        "[RecurringTaskScheduler] Error in scheduled check:",
        error,
      );
    }
  }

  /**
   * 执行到期的循环任务
   */
  private async executeRecurringTasks() {
    try {
      const dueTasks =
        await this.recurringTaskService.getTasksDueForExecution();

      if (dueTasks.length === 0) {
        return;
      }

      console.log(
        `[RecurringTaskScheduler] Found ${dueTasks.length} tasks due for execution`,
      );

      for (const task of dueTasks) {
        try {
          await this.executeTask(task);
        } catch (error) {
          console.error(
            `[RecurringTaskScheduler] Error executing task ${task.id}:`,
            error,
          );
        }
      }
    } catch (error) {
      console.error("[RecurringTaskScheduler] Error getting due tasks:", error);
    }
  }

  /**
   * 执行单个循环任务
   */
  private async executeTask(task: any) {
    console.log(
      `[RecurringTaskScheduler] Executing recurring task: ${task.id} - ${task.title}`,
    );

    // 创建执行记录
    const instance = await this.recurringTaskService.createInstance(task);

    // 如果配置了自动创建工作任务
    if (task.auto_create_job_task) {
      try {
        // 创建工作任务
        const jobTask = await this.createJobTaskFromRecurring(task);

        // 更新执行记录
        await this.recurringTaskService.updateInstanceStatus(
          instance.id,
          RecurringTaskInstanceStatus.CREATED,
          jobTask.id,
        );

        console.log(
          `[RecurringTaskScheduler] Created job task: ${jobTask.id} from recurring task: ${task.id}`,
        );
      } catch (error: any) {
        console.error(
          `[RecurringTaskScheduler] Failed to create job task:`,
          error,
        );

        // 更新执行记录为失败状态
        await this.recurringTaskService.updateInstanceStatus(
          instance.id,
          RecurringTaskInstanceStatus.FAILED,
          undefined,
          error.message || "创建工作任务失败",
        );
      }
    }
  }

  /**
   * 从循环任务创建工作任务
   */
  private async createJobTaskFromRecurring(task: any) {
    const now = new Date();

    const jobTaskData = {
      title: task.title,
      task_content: task.task_content,
      task_type: task.task_type || "other",
      priority: task.priority || "medium",
      notes: task.notes || `由循环任务自动创建`,

      mold_id: task.mold_id,
      product_id: task.product_id,
      assigned_to_id: task.assigned_to_id,
      handover_user_id: task.handover_user_id,

      accepted_at: task.auto_accept ? now.toISOString() : undefined,
      status: task.auto_accept ? "in_progress" : "pending",
      product_update_status: "pending",
      drawing_upload_status: "pending",

      // 如果有预估时长，设置计划完成时间
      planned_completion_at: task.estimated_duration
        ? new Date(
            now.getTime() + task.estimated_duration * 60 * 1000,
          ).toISOString()
        : undefined,
    };

    return this.jobTaskService.create(jobTaskData, task.created_by_id);
  }

  /**
   * 发送提醒通知
   */
  private async sendReminders() {
    if (!this.wsHelper) {
      return;
    }

    try {
      const tasksDueForReminder =
        await this.recurringTaskService.getTasksDueForReminder();

      if (tasksDueForReminder.length === 0) {
        return;
      }

      const connectedUserIds = this.wsHelper.getConnectedUserIds();

      for (const task of tasksDueForReminder) {
        // 获取需要提醒的用户列表
        const reminderUserIds = task.reminder_user_ids || [];

        // 如果没有指定提醒用户，提醒创建者和负责人
        const targetUserIds =
          reminderUserIds.length > 0
            ? reminderUserIds
            : [task.created_by_id, task.assigned_to_id].filter(Boolean);

        for (const userId of targetUserIds) {
          if (userId && connectedUserIds.includes(userId)) {
            try {
              this.wsHelper.sendRecurringTaskReminder(
                userId,
                {
                  id: task.id,
                  title: task.title,
                  description: task.description,
                  recurrence_type: task.recurrence_type,
                  enable_popup_reminder: task.enable_popup_reminder,
                },
                task.next_run_at,
              );

              console.log(
                `[RecurringTaskScheduler] Sent reminder to user ${userId} for task ${task.id}`,
              );
            } catch (error) {
              console.error(
                `[RecurringTaskScheduler] Failed to send reminder:`,
                error,
              );
            }
          }
        }
      }
    } catch (error) {
      console.error("[RecurringTaskScheduler] Error sending reminders:", error);
    }
  }

  /**
   * 手动触发检查（用于测试或即时刷新）
   */
  async triggerCheck() {
    await this.runScheduledCheck();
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
