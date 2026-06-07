type PrismaClientType = any;
import {
  RecurringTaskCreate,
  RecurringTaskUpdate,
  RecurringTaskQuery,
  RecurringTaskInstanceQuery,
  RecurrenceType,
  RecurringTaskStatus,
  RecurringTaskInstanceStatus,
  RECURRENCE_TYPE_LABELS,
  STATUS_LABELS,
  INSTANCE_STATUS_LABELS,
} from "../models/recurringTask";
import {
  removeSearchIndexForEntity,
  searchIndexedEntityIds,
  sortRowsBySearchIds,
  syncSearchIndexForRow,
} from "./searchIndexService";

export class RecurringTaskService {
  private prisma: PrismaClientType;

  constructor(prisma: PrismaClientType) {
    this.prisma = prisma;
  }

  // ====== 枚举获取 ======
  getRecurrenceTypes() {
    return RECURRENCE_TYPE_LABELS;
  }

  getStatuses() {
    return STATUS_LABELS;
  }

  getInstanceStatuses() {
    return INSTANCE_STATUS_LABELS;
  }

  // ====== CRUD 操作 ======

  async list(query: RecurringTaskQuery) {
    const {
      skip = 0,
      limit = 100,
      status,
      recurrence_type,
      created_by_id,
      search,
      currentUserId,
      isAdmin,
    } = query;

    const where: any = {};

    // 权限控制：非管理员只能看到自己相关的任务
    if (!isAdmin && currentUserId) {
      where.OR = [
        { assigned_to_id: currentUserId },
        { created_by_id: currentUserId },
      ];
    }

    if (status) {
      where.status = status;
    }

    if (recurrence_type) {
      where.recurrence_type = recurrence_type;
    }

    // 如果明确指定了 created_by_id，则覆盖权限过滤
    if (created_by_id) {
      if (isAdmin) {
        // 管理员可以按创建者过滤
        where.created_by_id = created_by_id;
        delete where.OR;
      } else if (currentUserId === created_by_id) {
        // 普通用户只能过滤自己
        where.created_by_id = created_by_id;
        delete where.OR;
      }
    }

    const searchIds = await searchIndexedEntityIds(
      this.prisma,
      "recurring_task",
      search,
    );
    if (searchIds) {
      if (searchIds.length === 0) return { data: [], count: 0 };
      where.AND = [Object.keys(where).length ? { ...where } : {}, { id: { in: searchIds } }];
      delete where.OR;
      delete where.status;
      delete where.recurrence_type;
      delete where.created_by_id;
    } else if (search) {
      const searchConditions = {
        OR: [
          { title: { contains: search } },
          { description: { contains: search } },
          { task_content: { contains: search } },
        ],
      };

      // 如果已有条件，使用 AND 组合
      if (Object.keys(where).length > 0) {
        const existingConditions = { ...where };
        where.AND = [existingConditions, searchConditions];
        // 清理重复的字段
        delete where.OR;
        delete where.status;
        delete where.recurrence_type;
        delete where.created_by_id;
      } else {
        where.OR = searchConditions.OR;
      }
    }

    const [rawData, count] = await Promise.all([
      this.prisma.recurring_task.findMany({
        where,
        ...(searchIds ? {} : { skip, take: limit }),
        orderBy: { created_at: "desc" },
      }),
      this.prisma.recurring_task.count({ where }),
    ]);
    const data = searchIds
      ? sortRowsBySearchIds(rawData, searchIds).slice(skip, skip + limit)
      : rawData;

    // 解析 JSON 字段
    const parsed = data.map((item: any) => this.parseRecurringTask(item));

    return { data: parsed, count };
  }

  async getById(id: string) {
    const task = await this.prisma.recurring_task.findUnique({
      where: { id },
      include: {
        instances: {
          orderBy: { scheduled_at: "desc" },
          take: 10,
        },
      },
    });

    if (!task) return null;

    return {
      ...this.parseRecurringTask(task),
      instances: task.instances,
    };
  }

  async create(data: RecurringTaskCreate, createdById?: string) {
    const startDate = new Date(data.start_date);

    // 计算首次执行时间
    const nextRunAt = this.calculateNextRunAt({
      recurrence_type: data.recurrence_type,
      recurrence_interval: data.recurrence_interval || 1,
      recurrence_days: data.recurrence_days || [],
      recurrence_day_of_month: data.recurrence_day_of_month,
      recurrence_month: data.recurrence_month,
      countdown_seconds: data.countdown_seconds,
      time_of_day: data.time_of_day || "09:00",
      start_date: startDate,
      last_run_at: null,
    });

    const task = await this.prisma.recurring_task.create({
      data: {
        title: data.title,
        description: data.description,
        task_content: data.task_content,

        recurrence_type: data.recurrence_type,
        recurrence_interval: data.recurrence_interval || 1,
        recurrence_days: JSON.stringify(data.recurrence_days || []),
        recurrence_day_of_month: data.recurrence_day_of_month,
        recurrence_month: data.recurrence_month,
        cron_expression: data.cron_expression,

        countdown_seconds: data.countdown_seconds,

        start_date: startDate,
        end_date: data.end_date ? new Date(data.end_date) : null,
        max_occurrences: data.max_occurrences,
        time_of_day: data.time_of_day || "09:00",
        timezone: data.timezone || "Asia/Shanghai",

        enable_popup_reminder: data.enable_popup_reminder || false,
        popup_auto_close_seconds: data.popup_auto_close_seconds ?? 10,
        reminder_before_minutes: data.reminder_before_minutes || 0,
        reminder_user_ids: JSON.stringify(data.reminder_user_ids || []),

        task_type: data.task_type || "other",
        priority: data.priority || "medium",
        mold_id: data.mold_id,
        product_id: data.product_id,
        assigned_to_id: data.assigned_to_id,
        handover_user_id: data.handover_user_id,
        estimated_duration: data.estimated_duration,

        status: RecurringTaskStatus.ACTIVE,
        next_run_at: nextRunAt,
        created_by_id: createdById,
        notes: data.notes,
      },
    });

    await syncSearchIndexForRow(this.prisma, "recurring_task", task);
    return this.parseRecurringTask(task);
  }

  async update(id: string, data: RecurringTaskUpdate) {
    const existing = await this.prisma.recurring_task.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new Error("Recurring task not found");
    }

    const updateData: any = {};

    // 基础信息
    if (data.title !== undefined) updateData.title = data.title;
    if (data.description !== undefined)
      updateData.description = data.description;
    if (data.task_content !== undefined)
      updateData.task_content = data.task_content;

    // 循环规则
    if (data.recurrence_type !== undefined)
      updateData.recurrence_type = data.recurrence_type;
    if (data.recurrence_interval !== undefined)
      updateData.recurrence_interval = data.recurrence_interval;
    if (data.recurrence_days !== undefined)
      updateData.recurrence_days = JSON.stringify(data.recurrence_days);
    if (data.recurrence_day_of_month !== undefined)
      updateData.recurrence_day_of_month = data.recurrence_day_of_month;
    if (data.recurrence_month !== undefined)
      updateData.recurrence_month = data.recurrence_month;
    if (data.cron_expression !== undefined)
      updateData.cron_expression = data.cron_expression;
    if (data.countdown_seconds !== undefined)
      updateData.countdown_seconds = data.countdown_seconds;

    // 时间控制
    if (data.start_date !== undefined)
      updateData.start_date = new Date(data.start_date);
    if (data.end_date !== undefined)
      updateData.end_date = data.end_date ? new Date(data.end_date) : null;
    if (data.max_occurrences !== undefined)
      updateData.max_occurrences = data.max_occurrences;
    if (data.time_of_day !== undefined)
      updateData.time_of_day = data.time_of_day;
    if (data.timezone !== undefined) updateData.timezone = data.timezone;

    // 提醒设置
    if (data.enable_popup_reminder !== undefined)
      updateData.enable_popup_reminder = data.enable_popup_reminder;
    if (data.popup_auto_close_seconds !== undefined)
      updateData.popup_auto_close_seconds = data.popup_auto_close_seconds;
    if (data.reminder_before_minutes !== undefined)
      updateData.reminder_before_minutes = data.reminder_before_minutes;
    if (data.reminder_user_ids !== undefined)
      updateData.reminder_user_ids = JSON.stringify(data.reminder_user_ids);

    // 任务模板字段
    if (data.task_type !== undefined) updateData.task_type = data.task_type;
    if (data.priority !== undefined) updateData.priority = data.priority;
    if (data.mold_id !== undefined) updateData.mold_id = data.mold_id;
    if (data.product_id !== undefined) updateData.product_id = data.product_id;
    if (data.assigned_to_id !== undefined)
      updateData.assigned_to_id = data.assigned_to_id;
    if (data.handover_user_id !== undefined)
      updateData.handover_user_id = data.handover_user_id;
    if (data.estimated_duration !== undefined)
      updateData.estimated_duration = data.estimated_duration;
    if (data.notes !== undefined) updateData.notes = data.notes;

    // 如果循环规则发生变化，重新计算下次执行时间
    if (
      data.recurrence_type !== undefined ||
      data.recurrence_interval !== undefined ||
      data.time_of_day !== undefined ||
      data.start_date !== undefined
    ) {
      const recurrenceType = data.recurrence_type || existing.recurrence_type;
      const recurrenceInterval =
        data.recurrence_interval || existing.recurrence_interval;
      const timeOfDay = data.time_of_day || existing.time_of_day;
      const startDate = data.start_date
        ? new Date(data.start_date)
        : existing.start_date;
      const recurrenceDays =
        data.recurrence_days || JSON.parse(existing.recurrence_days);
      const countdownSeconds =
        data.countdown_seconds ?? existing.countdown_seconds;

      updateData.next_run_at = this.calculateNextRunAt({
        recurrence_type: recurrenceType,
        recurrence_interval: recurrenceInterval,
        recurrence_days: recurrenceDays,
        recurrence_day_of_month:
          data.recurrence_day_of_month ?? existing.recurrence_day_of_month,
        recurrence_month: data.recurrence_month ?? existing.recurrence_month,
        countdown_seconds: countdownSeconds,
        time_of_day: timeOfDay,
        start_date: startDate,
        last_run_at: existing.last_run_at,
      });
    }

    const task = await this.prisma.recurring_task.update({
      where: { id },
      data: updateData,
    });

    await syncSearchIndexForRow(this.prisma, "recurring_task", task);
    return this.parseRecurringTask(task);
  }

  async remove(id: string) {
    await this.prisma.recurring_task.delete({
      where: { id },
    });
    await removeSearchIndexForEntity(this.prisma, "recurring_task", id);
    return { message: "deleted" };
  }

  // ====== 状态操作 ======

  async pause(id: string) {
    const task = await this.prisma.recurring_task.update({
      where: { id },
      data: {
        status: RecurringTaskStatus.PAUSED,
      },
    });
    await syncSearchIndexForRow(this.prisma, "recurring_task", task);
    return this.parseRecurringTask(task);
  }

  async resume(id: string) {
    const existing = await this.prisma.recurring_task.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new Error("Recurring task not found");
    }

    // 重新计算下次执行时间
    const nextRunAt = this.calculateNextRunAt({
      recurrence_type: existing.recurrence_type,
      recurrence_interval: existing.recurrence_interval,
      recurrence_days: JSON.parse(existing.recurrence_days),
      recurrence_day_of_month: existing.recurrence_day_of_month,
      recurrence_month: existing.recurrence_month,
      countdown_seconds: existing.countdown_seconds,
      time_of_day: existing.time_of_day,
      start_date: existing.start_date,
      last_run_at: existing.last_run_at,
    });

    const task = await this.prisma.recurring_task.update({
      where: { id },
      data: {
        status: RecurringTaskStatus.ACTIVE,
        next_run_at: nextRunAt,
      },
    });

    await syncSearchIndexForRow(this.prisma, "recurring_task", task);
    return this.parseRecurringTask(task);
  }

  async cancel(id: string) {
    const task = await this.prisma.recurring_task.update({
      where: { id },
      data: {
        status: RecurringTaskStatus.CANCELLED,
        next_run_at: null,
      },
    });
    await syncSearchIndexForRow(this.prisma, "recurring_task", task);
    return this.parseRecurringTask(task);
  }

  // ====== 手动触发 ======

  async trigger(id: string) {
    const existing = await this.prisma.recurring_task.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new Error("Recurring task not found");
    }

    // 创建执行记录
    const instance = await this.createInstance(existing);

    return instance;
  }

  // ====== 执行记录查询 ======

  async listInstances(query: RecurringTaskInstanceQuery) {
    const {
      skip = 0,
      limit = 100,
      recurring_task_id,
      status,
      from_date,
      to_date,
    } = query;

    const where: any = {};

    if (recurring_task_id) {
      where.recurring_task_id = recurring_task_id;
    }

    if (status) {
      where.status = status;
    }

    if (from_date || to_date) {
      where.scheduled_at = {};
      if (from_date) {
        where.scheduled_at.gte = new Date(from_date);
      }
      if (to_date) {
        where.scheduled_at.lte = new Date(to_date);
      }
    }

    const [data, count] = await Promise.all([
      this.prisma.recurring_task_instance.findMany({
        where,
        skip,
        take: limit,
        orderBy: { scheduled_at: "desc" },
        include: {
          recurring_task: {
            select: {
              title: true,
              recurrence_type: true,
            },
          },
        },
      }),
      this.prisma.recurring_task_instance.count({ where }),
    ]);

    return { data, count };
  }

  // ====== 即将执行的任务 ======

  async getUpcoming(hours: number = 24) {
    const now = new Date();
    const endTime = new Date(now.getTime() + hours * 60 * 60 * 1000);

    const tasks = await this.prisma.recurring_task.findMany({
      where: {
        status: RecurringTaskStatus.ACTIVE,
        next_run_at: {
          gte: now,
          lte: endTime,
        },
      },
      orderBy: { next_run_at: "asc" },
    });

    return tasks.map((task: any) => this.parseRecurringTask(task));
  }

  // ====== 统计 ======

  async getStatistics(userId?: string) {
    console.log("userId", userId);
    const where: any = {};
    if (userId) {
      where.created_by_id = userId;
    }

    const [
      totalCount,
      activeCount,
      pausedCount,
      completedCount,
      todayExecutions,
      thisWeekExecutions,
    ] = await Promise.all([
      this.prisma.recurring_task.count({ where }),
      this.prisma.recurring_task.count({
        where: { ...where, status: RecurringTaskStatus.ACTIVE },
      }),
      this.prisma.recurring_task.count({
        where: { ...where, status: RecurringTaskStatus.PAUSED },
      }),
      this.prisma.recurring_task.count({
        where: { ...where, status: RecurringTaskStatus.COMPLETED },
      }),
      this.getExecutionCount("today", userId),
      this.getExecutionCount("week", userId),
    ]);

    return {
      total: totalCount,
      active: activeCount,
      paused: pausedCount,
      completed: completedCount,
      today_executions: todayExecutions,
      week_executions: thisWeekExecutions,
    };
  }

  private async getExecutionCount(period: "today" | "week", userId?: string) {
    const now = new Date();
    let startDate: Date;

    if (period === "today") {
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    } else {
      const dayOfWeek = now.getDay();
      startDate = new Date(now.getTime() - dayOfWeek * 24 * 60 * 60 * 1000);
      startDate.setHours(0, 0, 0, 0);
    }

    const where: any = {
      executed_at: {
        gte: startDate,
        lte: now,
      },
      status: {
        in: [
          RecurringTaskInstanceStatus.IN_PROGRESS,
          RecurringTaskInstanceStatus.COMPLETED,
        ],
      },
    };

    if (userId) {
      where.recurring_task = {
        created_by_id: userId,
      };
    }

    return this.prisma.recurring_task_instance.count({ where });
  }

  // ====== 调度器使用的方法 ======

  /**
   * 获取需要执行的任务
   */
  async getTasksDueForExecution() {
    const now = new Date();

    const tasks = await this.prisma.recurring_task.findMany({
      where: {
        status: RecurringTaskStatus.ACTIVE,
        next_run_at: {
          lte: now,
        },
      },
    });

    return tasks.map((task: any) => this.parseRecurringTask(task));
  }

  /**
   * 获取需要发送提醒的任务
   */
  async getTasksDueForReminder() {
    const now = new Date();

    const tasks = await this.prisma.recurring_task.findMany({
      where: {
        status: RecurringTaskStatus.ACTIVE,
        enable_popup_reminder: true,
        next_run_at: {
          not: null,
        },
      },
    });

    // 筛选需要发送提醒的任务
    const dueForReminder = tasks.filter((task: any) => {
      if (!task.next_run_at) return false;

      const reminderTime = new Date(
        task.next_run_at.getTime() - task.reminder_before_minutes * 60 * 1000,
      );

      return reminderTime <= now && task.next_run_at > now;
    });

    return dueForReminder.map((task: any) => this.parseRecurringTask(task));
  }

  /**
   * 创建任务实例并更新下次执行时间
   */
  async createInstance(task: any) {
    const now = new Date();

    // 创建执行记录（任务实例）
    const instance = await this.prisma.recurring_task_instance.create({
      data: {
        recurring_task_id: task.id,
        scheduled_at: task.next_run_at || now,
        status: RecurringTaskInstanceStatus.PENDING,
      },
    });

    // 更新任务状态
    const newOccurrencesCount = (task.occurrences_count || 0) + 1;
    let newStatus = task.status;
    let nextRunAt: Date | null = null;

    // 检查是否达到最大执行次数
    if (task.max_occurrences && newOccurrencesCount >= task.max_occurrences) {
      newStatus = RecurringTaskStatus.COMPLETED;
    }
    // 检查是否超过结束日期
    else if (task.end_date && now >= new Date(task.end_date)) {
      newStatus = RecurringTaskStatus.COMPLETED;
    }
    // 计算下次执行时间
    else {
      nextRunAt = this.calculateNextRunAt({
        recurrence_type: task.recurrence_type,
        recurrence_interval: task.recurrence_interval,
        recurrence_days: Array.isArray(task.recurrence_days)
          ? task.recurrence_days
          : JSON.parse(task.recurrence_days || "[]"),
        recurrence_day_of_month: task.recurrence_day_of_month,
        recurrence_month: task.recurrence_month,
        countdown_seconds: task.countdown_seconds,
        time_of_day: task.time_of_day,
        start_date: task.start_date,
        last_run_at: now,
      });

      // 如果计算出的下次执行时间超过结束日期，标记为完成
      if (task.end_date && nextRunAt && nextRunAt >= new Date(task.end_date)) {
        newStatus = RecurringTaskStatus.COMPLETED;
        nextRunAt = null;
      }
    }

    // 更新任务
    await this.prisma.recurring_task.update({
      where: { id: task.id },
      data: {
        occurrences_count: newOccurrencesCount,
        last_run_at: now,
        next_run_at: nextRunAt,
        status: newStatus,
      },
    });

    return instance;
  }

  /**
   * 更新实例状态
   */
  async updateInstanceStatus(
    instanceId: string,
    status: string,
    data?: {
      executor_id?: string;
      result_notes?: string;
      error_message?: string;
      skip_reason?: string;
      completed_at?: Date;
    },
  ) {
    const updateData: any = {
      status,
      ...data,
    };

    // 如果状态变为进行中，设置执行时间
    if (status === RecurringTaskInstanceStatus.IN_PROGRESS) {
      updateData.executed_at = new Date();
    }

    // 如果状态变为完成，设置完成时间
    if (
      status === RecurringTaskInstanceStatus.COMPLETED &&
      !data?.completed_at
    ) {
      updateData.completed_at = new Date();
    }

    return this.prisma.recurring_task_instance.update({
      where: { id: instanceId },
      data: updateData,
    });
  }

  /**
   * 接受任务实例
   */
  async acceptInstance(instanceId: string, executorId: string) {
    return this.updateInstanceStatus(
      instanceId,
      RecurringTaskInstanceStatus.IN_PROGRESS,
      {
        executor_id: executorId,
      },
    );
  }

  /**
   * 完成任务实例
   */
  async completeInstance(instanceId: string, resultNotes?: string) {
    return this.updateInstanceStatus(
      instanceId,
      RecurringTaskInstanceStatus.COMPLETED,
      {
        result_notes: resultNotes,
        completed_at: new Date(),
      },
    );
  }

  /**
   * 跳过任务实例
   */
  async skipInstance(instanceId: string, skipReason: string) {
    return this.updateInstanceStatus(
      instanceId,
      RecurringTaskInstanceStatus.SKIPPED,
      {
        skip_reason: skipReason,
      },
    );
  }

  /**
   * 标记提醒已发送
   */
  async markReminderSent(instanceId: string) {
    return this.prisma.recurring_task_instance.update({
      where: { id: instanceId },
      data: {
        reminder_sent: true,
        reminder_sent_at: new Date(),
      },
    });
  }

  // ====== 辅助方法 ======

  /**
   * 解析循环任务的 JSON 字段
   */
  private parseRecurringTask(task: any) {
    return {
      ...task,
      recurrence_days: JSON.parse(task.recurrence_days || "[]"),
      reminder_user_ids: JSON.parse(task.reminder_user_ids || "[]"),
    };
  }

  /**
   * 计算下次执行时间
   */
  calculateNextRunAt(params: {
    recurrence_type: string;
    recurrence_interval: number;
    recurrence_days: number[];
    recurrence_day_of_month?: number | null;
    recurrence_month?: number | null;
    countdown_seconds?: number | null;
    time_of_day: string;
    start_date: Date;
    last_run_at: Date | null;
  }): Date | null {
    const {
      recurrence_type,
      recurrence_interval,
      recurrence_days,
      recurrence_day_of_month,
      recurrence_month,
      countdown_seconds,
      time_of_day,
      start_date,
      last_run_at,
    } = params;

    const now = new Date();
    const baseTime = last_run_at || start_date;
    const [hours, minutes] = time_of_day.split(":").map(Number);

    let nextRun: Date;

    switch (recurrence_type) {
      case RecurrenceType.MINUTE:
        // 每 N 分钟执行一次
        nextRun = new Date(
          baseTime.getTime() + recurrence_interval * 60 * 1000,
        );
        break;

      case RecurrenceType.HOURLY:
        // 每 N 小时执行一次
        nextRun = new Date(
          baseTime.getTime() + recurrence_interval * 60 * 60 * 1000,
        );
        break;

      case RecurrenceType.COUNTDOWN: {
        // 倒计时/间隔模式：每 N 秒执行一次
        const seconds = countdown_seconds || 60;
        nextRun = new Date(baseTime.getTime() + seconds * 1000);
        break;
      }

      case RecurrenceType.DAILY:
        // 每 N 天在指定时间执行
        nextRun = new Date(baseTime);
        nextRun.setDate(nextRun.getDate() + recurrence_interval);
        nextRun.setHours(hours, minutes, 0, 0);

        // 如果计算出的时间已过，再加一个周期
        if (nextRun <= now) {
          nextRun.setDate(nextRun.getDate() + recurrence_interval);
        }
        break;

      case RecurrenceType.WEEKLY: {
        // 每 N 周在指定的星期几执行
        nextRun = new Date(now);
        nextRun.setHours(hours, minutes, 0, 0);

        if (recurrence_days.length === 0) {
          // 如果没有指定星期几，使用开始日期的星期几
          recurrence_days.push(start_date.getDay());
        }

        // 找到下一个匹配的星期几
        let found = false;
        for (let i = 0; i < 7 * recurrence_interval + 7; i++) {
          const checkDate = new Date(
            nextRun.getTime() + i * 24 * 60 * 60 * 1000,
          );
          const dayOfWeek = checkDate.getDay();

          if (recurrence_days.includes(dayOfWeek) && checkDate > now) {
            nextRun = checkDate;
            found = true;
            break;
          }
        }

        if (!found) {
          return null;
        }
        break;
      }

      case RecurrenceType.MONTHLY:
        // 每 N 月在指定日期执行
        nextRun = new Date(baseTime);
        nextRun.setMonth(nextRun.getMonth() + recurrence_interval);

        if (recurrence_day_of_month) {
          // 处理月末日期溢出
          const daysInMonth = new Date(
            nextRun.getFullYear(),
            nextRun.getMonth() + 1,
            0,
          ).getDate();
          nextRun.setDate(Math.min(recurrence_day_of_month, daysInMonth));
        }

        nextRun.setHours(hours, minutes, 0, 0);

        if (nextRun <= now) {
          nextRun.setMonth(nextRun.getMonth() + recurrence_interval);
        }
        break;

      case RecurrenceType.YEARLY:
        // 每 N 年在指定月日执行
        nextRun = new Date(baseTime);
        nextRun.setFullYear(nextRun.getFullYear() + recurrence_interval);

        if (recurrence_month) {
          nextRun.setMonth(recurrence_month - 1);
        }

        if (recurrence_day_of_month) {
          const daysInMonth = new Date(
            nextRun.getFullYear(),
            nextRun.getMonth() + 1,
            0,
          ).getDate();
          nextRun.setDate(Math.min(recurrence_day_of_month, daysInMonth));
        }

        nextRun.setHours(hours, minutes, 0, 0);

        if (nextRun <= now) {
          nextRun.setFullYear(nextRun.getFullYear() + recurrence_interval);
        }
        break;

      default:
        // 默认按天处理
        nextRun = new Date(baseTime.getTime() + 24 * 60 * 60 * 1000);
        nextRun.setHours(hours, minutes, 0, 0);
    }

    // 确保下次执行时间在当前时间之后
    if (
      nextRun <= now &&
      recurrence_type !== RecurrenceType.MINUTE &&
      recurrence_type !== RecurrenceType.HOURLY &&
      recurrence_type !== RecurrenceType.COUNTDOWN
    ) {
      return this.calculateNextRunAt({
        ...params,
        last_run_at: nextRun,
      });
    }

    return nextRun;
  }
}
