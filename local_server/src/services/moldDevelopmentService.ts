import type { ExtendedPrismaClient } from "../lib/prisma";
import {
  MoldDevelopmentCreate,
  MoldDevelopmentQuery,
  MoldDevelopmentUpdate,
  DevelopmentStage,
  DevelopmentStatus,
} from "../models/moldDevelopment";
import { ServiceError } from "../utils/serviceError";
import {
  removeSearchIndexForEntity,
  searchIndexedEntityIds,
  sortRowsBySearchIds,
  syncSearchIndexForRow,
} from "./searchIndexService";

const DEVELOPMENT_STAGE_VALUES = Object.values(DevelopmentStage);
const DEVELOPMENT_STATUS_VALUES = Object.values(DevelopmentStatus);

const DEVELOPMENT_TRANSITIONS: Record<string, string[]> = {
  [DevelopmentStatus.NOT_STARTED]: [
    DevelopmentStatus.NOT_STARTED,
    DevelopmentStatus.IN_PROGRESS,
    DevelopmentStatus.BLOCKED,
    DevelopmentStatus.DELAYED,
    DevelopmentStatus.COMPLETED,
  ],
  [DevelopmentStatus.IN_PROGRESS]: [
    DevelopmentStatus.IN_PROGRESS,
    DevelopmentStatus.BLOCKED,
    DevelopmentStatus.DELAYED,
    DevelopmentStatus.COMPLETED,
  ],
  [DevelopmentStatus.DELAYED]: [
    DevelopmentStatus.DELAYED,
    DevelopmentStatus.IN_PROGRESS,
    DevelopmentStatus.BLOCKED,
    DevelopmentStatus.COMPLETED,
  ],
  [DevelopmentStatus.BLOCKED]: [
    DevelopmentStatus.BLOCKED,
    DevelopmentStatus.IN_PROGRESS,
    DevelopmentStatus.DELAYED,
    DevelopmentStatus.COMPLETED,
  ],
  [DevelopmentStatus.COMPLETED]: [DevelopmentStatus.COMPLETED],
};

type DevelopmentHistoryPayload = {
  action: string;
  summary: string;
  actorId?: string | null;
  details?: Record<string, unknown>;
};

const parseDate = (
  value?: string | Date | null,
  fieldLabel = "日期",
): Date | null => {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new ServiceError(`${fieldLabel}格式无效`);
  }
  return date;
};

const ensureArray = <T>(value: unknown, fallback: T[] = []): T[] => {
  if (value === undefined || value === null) return fallback;
  if (!Array.isArray(value)) {
    throw new ServiceError("数组字段格式无效");
  }
  return value as T[];
};

const ensureObject = (
  value: unknown,
  fieldLabel: string,
): Record<string, unknown> => {
  if (value === undefined || value === null) {
    return {};
  }
  if (typeof value !== "object" || Array.isArray(value)) {
    throw new ServiceError(`${fieldLabel}格式无效`);
  }
  return value as Record<string, unknown>;
};

const ensureStage = (stage: string) => {
  if (!DEVELOPMENT_STAGE_VALUES.includes(stage as any)) {
    throw new ServiceError("开发阶段无效");
  }
};

const ensureStatus = (status: string) => {
  if (!DEVELOPMENT_STATUS_VALUES.includes(status as any)) {
    throw new ServiceError("开发状态无效");
  }
};

export class MoldDevelopmentService {
  constructor(private prisma: ExtendedPrismaClient) {}

  async list(params: MoldDevelopmentQuery) {
    const skip = params.skip ?? 0;
    const limit = params.limit ?? 100;

    const where: Record<string, unknown> = {};

    const searchIds = await searchIndexedEntityIds(
      this.prisma,
      "mold_development",
      params.keyword,
    );
    if (searchIds) {
      if (searchIds.length === 0) return { data: [], count: 0 };
      where.id = { in: searchIds };
    } else if (params.keyword?.trim()) {
      const keyword = params.keyword.trim();
      where.OR = [
        {
          development_number: {
            contains: keyword,
          },
        },
        {
          notes: {
            contains: keyword,
          },
        },
      ];
    }

    if (params.mold_id) {
      where.mold_id = params.mold_id;
    }
    if (params.project_id) {
      where.project_id = params.project_id;
    }
    if (params.stage) {
      where.stage = params.stage;
    }
    if (params.status) {
      where.status = params.status;
    }
    if (params.assigned_to_id) {
      where.assigned_to_id = params.assigned_to_id;
    }
    if (params.start_date || params.end_date) {
      where.created_at = {
        ...(params.start_date
          ? { gte: parseDate(params.start_date, "开始日期")! }
          : {}),
        ...(params.end_date
          ? { lte: parseDate(params.end_date, "结束日期")! }
          : {}),
      };
    }

    const [rawData, count] = await Promise.all([
      this.prisma.mold_development.findMany({
        where,
        ...(searchIds ? {} : { skip, take: limit }),
        orderBy: [{ updated_at: "desc" }, { created_at: "desc" }],
      }),
      this.prisma.mold_development.count({ where }),
    ]);
    const data = searchIds
      ? sortRowsBySearchIds(rawData, searchIds).slice(skip, skip + limit)
      : rawData;

    return { data, count };
  }

  async getById(id: string) {
    const development = await this.prisma.mold_development.findUnique({
      where: { id },
    });

    if (!development) {
      return null;
    }

    const history = await this.prisma.mold_development_history.findMany({
      where: { development_id: id },
      orderBy: { created_at: "desc" },
    });

    return {
      ...development,
      history,
    };
  }

  async getStages() {
    return DevelopmentStage;
  }

  async getStatuses() {
    return DevelopmentStatus;
  }

  async create(data: MoldDevelopmentCreate, actorId?: string | null) {
    const payload = await this.preparePayload(data);
    const developmentNumber = await this.generateDevelopmentNumber();

    const created = await this.prisma.$transaction(async (tx) => {
      const record = await tx.mold_development.create({
        data: {
          development_number: developmentNumber,
          ...payload,
        } as any,
      });

      await tx.mold_development_history.create({
        data: {
          development_id: record.id,
          action: "created",
          summary: "创建开发记录",
          actor_id: actorId ?? null,
          details: JSON.stringify({
            stage: record.stage,
            status: record.status,
            assigned_to_id: record.assigned_to_id,
          }),
        },
      });

      return record;
    });

    await syncSearchIndexForRow(this.prisma, "mold_development", created);

    return (await this.getById(created.id)) ?? created;
  }

  async update(
    id: string,
    data: MoldDevelopmentUpdate,
    actorId?: string | null,
  ) {
    const existing = await this.prisma.mold_development.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new ServiceError("模具开发记录不存在", 404);
    }

    if (
      existing.status === DevelopmentStatus.COMPLETED &&
      Object.keys(data).length === 0
    ) {
      throw new ServiceError("已完成的开发记录不允许空更新");
    }

    const payload = await this.preparePayload(data, existing);
    const historyEntries: DevelopmentHistoryPayload[] = [];

    if (
      payload.status &&
      payload.status !== existing.status &&
      !DEVELOPMENT_TRANSITIONS[existing.status]?.includes(payload.status)
    ) {
      throw new ServiceError("不允许的开发状态流转");
    }

    if (payload.stage && payload.stage !== existing.stage) {
      historyEntries.push({
        action: "stage_changed",
        summary: `开发阶段变更为 ${payload.stage}`,
        actorId,
        details: {
          from: existing.stage,
          to: payload.stage,
        },
      });
    }

    if (payload.status && payload.status !== existing.status) {
      historyEntries.push({
        action: "status_changed",
        summary: `开发状态变更为 ${payload.status}`,
        actorId,
        details: {
          from: existing.status,
          to: payload.status,
        },
      });
    }

    if (
      Object.prototype.hasOwnProperty.call(payload, "assigned_to_id") &&
      payload.assigned_to_id !== existing.assigned_to_id
    ) {
      historyEntries.push({
        action: "assignee_changed",
        summary: "负责人已变更",
        actorId,
        details: {
          from: existing.assigned_to_id,
          to: payload.assigned_to_id,
        },
      });
    }

    historyEntries.push({
      action: "updated",
      summary: "更新开发记录",
      actorId,
      details: {
        fields: Object.keys(data),
      },
    });

    const updated = await this.prisma.$transaction(async (tx) => {
      const record = await tx.mold_development.update({
        where: { id },
        data: payload as any,
      });

      if (historyEntries.length > 0) {
        await tx.mold_development_history.createMany({
          data: historyEntries.map((item) => ({
            development_id: id,
            action: item.action,
            summary: item.summary,
            actor_id: item.actorId ?? null,
            details: JSON.stringify(item.details || {}),
          })),
        });
      }

      return record;
    });

    await syncSearchIndexForRow(this.prisma, "mold_development", updated);

    return (await this.getById(updated.id)) ?? updated;
  }

  async remove(id: string, actorId?: string | null) {
    const existing = await this.prisma.mold_development.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new ServiceError("模具开发记录不存在", 404);
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.mold_development_history.create({
        data: {
          development_id: id,
          action: "deleted",
          summary: "删除开发记录",
          actor_id: actorId ?? null,
          details: JSON.stringify({
            development_number: existing.development_number,
          }),
        },
      });

      await tx.mold_development.delete({
        where: { id },
      });
    });

    await removeSearchIndexForEntity(this.prisma, "mold_development", id);

    return { message: "模具开发记录删除成功" };
  }

  private async preparePayload(
    data: Partial<MoldDevelopmentCreate>,
    existing?: {
      mold_id: string;
      status: string;
      progress: number;
      delay_days: number;
      stage: string;
      project_id: string | null;
      assigned_to_id: string | null;
      planned_start_date?: Date | null;
      planned_end_date?: Date | null;
      actual_start_date?: Date | null;
      actual_end_date?: Date | null;
      issues?: Record<string, unknown>[];
      attachments?: Record<string, unknown>[];
      notes?: string | null;
      attributes?: Record<string, unknown>;
    } | null,
  ) {
    const isCreate = !existing;
    const nextStage = data.stage ?? existing?.stage;
    const nextStatus =
      data.status ?? existing?.status ?? DevelopmentStatus.NOT_STARTED;
    const nextProgress = data.progress ?? existing?.progress ?? 0;
    const nextDelayDays = data.delay_days ?? existing?.delay_days ?? 0;

    if (!data.mold_id && !existing) {
      throw new ServiceError("请选择模具");
    }
    if (!nextStage) {
      throw new ServiceError("请选择开发阶段");
    }

    ensureStage(nextStage);
    ensureStatus(nextStatus);

    if (
      !Number.isFinite(nextProgress) ||
      nextProgress < 0 ||
      nextProgress > 100
    ) {
      throw new ServiceError("进度必须在 0 到 100 之间");
    }

    if (!Number.isFinite(nextDelayDays)) {
      throw new ServiceError("延期天数字段无效");
    }

    if (nextStatus === DevelopmentStatus.COMPLETED && nextProgress < 100) {
      throw new ServiceError("开发状态为已完成时，进度必须为 100%");
    }

    if (
      nextStatus !== DevelopmentStatus.COMPLETED &&
      data.progress !== undefined &&
      data.progress === 100
    ) {
      throw new ServiceError("进度为 100% 时，请同步将状态改为已完成");
    }

    if (data.mold_id) {
      await this.ensureMoldExists(data.mold_id);
    }

    if (data.project_id) {
      await this.ensureProjectExists(data.project_id);
    }

    if (data.assigned_to_id) {
      await this.ensureUserExists(data.assigned_to_id);
    }

    const plannedStartDate = parseDate(data.planned_start_date, "计划开始时间");
    const plannedEndDate = parseDate(data.planned_end_date, "计划完成时间");
    const actualStartDate = parseDate(data.actual_start_date, "实际开始时间");
    const actualEndDate = parseDate(data.actual_end_date, "实际完成时间");

    this.ensureDateRange(plannedStartDate, plannedEndDate, "计划时间");
    this.ensureDateRange(actualStartDate, actualEndDate, "实际时间");

    return {
      ...(data.mold_id ? { mold_id: data.mold_id } : {}),
      ...(data.project_id !== undefined
        ? { project_id: data.project_id }
        : isCreate
          ? { project_id: null }
          : {}),
      ...(data.assigned_to_id !== undefined
        ? { assigned_to_id: data.assigned_to_id || null }
        : isCreate
          ? { assigned_to_id: null }
          : {}),
      stage: nextStage,
      status: nextStatus,
      ...(data.planned_start_date !== undefined || isCreate
        ? { planned_start_date: plannedStartDate }
        : {}),
      ...(data.planned_end_date !== undefined || isCreate
        ? { planned_end_date: plannedEndDate }
        : {}),
      ...(data.actual_start_date !== undefined || isCreate
        ? { actual_start_date: actualStartDate }
        : {}),
      ...(data.actual_end_date !== undefined || isCreate
        ? { actual_end_date: actualEndDate }
        : {}),
      progress: nextProgress,
      delay_days: nextDelayDays,
      ...(data.issues !== undefined || isCreate
        ? {
            issues: ensureArray<Record<string, unknown>>(
              data.issues,
              existing?.issues || [],
            ),
          }
        : {}),
      ...(data.attachments !== undefined || isCreate
        ? {
            attachments: ensureArray<Record<string, unknown>>(
              data.attachments,
              existing?.attachments || [],
            ),
          }
        : {}),
      ...(data.notes !== undefined || isCreate
        ? { notes: data.notes ?? existing?.notes ?? null }
        : {}),
      ...(data.attributes !== undefined || isCreate
        ? {
            attributes:
              data.attributes !== undefined
                ? ensureObject(data.attributes, "扩展字段")
                : existing?.attributes || {},
          }
        : {}),
    };
  }

  private ensureDateRange(
    start: Date | null,
    end: Date | null,
    fieldLabel: string,
  ) {
    if (start && end && start.getTime() > end.getTime()) {
      throw new ServiceError(`${fieldLabel}的结束时间不能早于开始时间`);
    }
  }

  private async ensureMoldExists(moldId: string) {
    const mold = await this.prisma.mold.findUnique({
      where: { id: moldId },
      select: { id: true },
    });
    if (!mold) {
      throw new ServiceError("关联模具不存在");
    }
  }

  private async ensureProjectExists(projectId: string) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true },
    });
    if (!project) {
      throw new ServiceError("关联项目不存在");
    }
  }

  private async ensureUserExists(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (!user) {
      throw new ServiceError("负责人不存在");
    }
  }

  private async generateDevelopmentNumber() {
    const now = new Date();
    const datePart = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
    ].join("");
    const prefix = `DEV-${datePart}-`;

    const latest = await this.prisma.mold_development.findFirst({
      where: {
        development_number: {
          startsWith: prefix,
        },
      },
      orderBy: {
        development_number: "desc",
      },
      select: {
        development_number: true,
      },
    });

    const nextSerial =
      latest?.development_number?.split("-")?.pop()?.replace(/\D/g, "") || "0";

    return `${prefix}${String(Number(nextSerial) + 1).padStart(4, "0")}`;
  }
}
