import type { ExtendedPrismaClient } from "../lib/prisma";
import {
  MoldModificationCreate,
  MoldModificationQuery,
  MoldModificationUpdate,
  ModificationStatus,
  ModificationReasonType,
  ModificationRoleType,
  AssigneeCreate,
  AssigneeUpdate,
} from "../models/moldModification";
import { ServiceError } from "../utils/serviceError";
import {
  removeSearchIndexForEntity,
  searchIndexedEntityIds,
  sortRowsBySearchIds,
  syncSearchIndexForRow,
} from "./searchIndexService";

const MODIFICATION_STATUS_VALUES = Object.values(ModificationStatus);
const MODIFICATION_REASON_VALUES = Object.values(ModificationReasonType);
const MODIFICATION_TRANSITIONS: Record<string, string[]> = {
  [ModificationStatus.PENDING]: [
    ModificationStatus.PENDING,
    ModificationStatus.APPROVED,
    ModificationStatus.CANCELLED,
    ModificationStatus.ON_HOLD,
  ],
  [ModificationStatus.APPROVED]: [
    ModificationStatus.APPROVED,
    ModificationStatus.IN_PROGRESS,
    ModificationStatus.ON_HOLD,
    ModificationStatus.CANCELLED,
  ],
  [ModificationStatus.IN_PROGRESS]: [
    ModificationStatus.IN_PROGRESS,
    ModificationStatus.COMPLETED,
    ModificationStatus.ON_HOLD,
    ModificationStatus.CANCELLED,
  ],
  [ModificationStatus.ON_HOLD]: [
    ModificationStatus.ON_HOLD,
    ModificationStatus.APPROVED,
    ModificationStatus.IN_PROGRESS,
    ModificationStatus.CANCELLED,
  ],
  [ModificationStatus.COMPLETED]: [ModificationStatus.COMPLETED],
  [ModificationStatus.CANCELLED]: [ModificationStatus.CANCELLED],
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

const ensureArray = <T>(
  value: unknown,
  fieldLabel: string,
  fallback: T[] = [],
): T[] => {
  if (value === undefined || value === null) return fallback;
  if (!Array.isArray(value)) {
    throw new ServiceError(`${fieldLabel}格式无效`);
  }
  return value as T[];
};

const ensureObjectOrNull = (
  value: unknown,
  fieldLabel: string,
): Record<string, unknown> | null => {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value !== "object" || Array.isArray(value)) {
    throw new ServiceError(`${fieldLabel}格式无效`);
  }
  return value as Record<string, unknown>;
};

type ModificationHistoryPayload = {
  action: string;
  summary: string;
  actorId?: string | null;
  details?: Record<string, unknown>;
};

export class MoldModificationService {
  constructor(private prisma: ExtendedPrismaClient) {}

  async list(params: MoldModificationQuery) {
    const skip = params.skip ?? 0;
    const limit = params.limit ?? 100;

    const where: Record<string, unknown> = {};

    const searchIds = await searchIndexedEntityIds(
      this.prisma,
      "mold_modification",
      params.keyword,
    );
    if (searchIds) {
      if (searchIds.length === 0) return { data: [], count: 0 };
      where.id = { in: searchIds };
    } else if (params.keyword?.trim()) {
      const keyword = params.keyword.trim();
      where.OR = [
        {
          modification_number: {
            contains: keyword,
          },
        },
        {
          reason_description: {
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
    if (params.mold_id) where.mold_id = params.mold_id;
    if (params.development_id) where.development_id = params.development_id;
    if (params.reason_type) where.reason_type = params.reason_type;
    if (params.status) where.status = params.status;
    if (params.priority !== undefined) where.priority = params.priority;
    if (params.assigned_to_id) where.assigned_to_id = params.assigned_to_id;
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

    const [rawItems, count] = await Promise.all([
      this.prisma.mold_modification.findMany({
        where,
        ...(searchIds ? {} : { skip, take: limit }),
        orderBy: [{ updated_at: "desc" }, { created_at: "desc" }],
      }),
      this.prisma.mold_modification.count({ where }),
    ]);
    const items = searchIds
      ? sortRowsBySearchIds(rawItems, searchIds).slice(skip, skip + limit)
      : rawItems;

    const modificationIds = items.map((item) => item.id);
    const assignees = modificationIds.length
      ? await this.prisma.mold_modification_assignee.findMany({
          where: {
            modification_id: {
              in: modificationIds,
            },
          },
          orderBy: [{ is_primary: "desc" }, { created_at: "asc" }],
        })
      : [];

    const assigneesByModification = assignees.reduce<
      Record<string, typeof assignees>
    >((acc, item) => {
      if (!acc[item.modification_id]) {
        acc[item.modification_id] = [];
      }
      acc[item.modification_id].push(item);
      return acc;
    }, {});

    return {
      data: items.map((item) => ({
        ...item,
        assignees: assigneesByModification[item.id] || [],
      })),
      count,
    };
  }

  async getById(id: string) {
    const modification = await this.prisma.mold_modification.findUnique({
      where: { id },
    });

    if (!modification) {
      return null;
    }

    const [assignees, history] = await Promise.all([
      this.prisma.mold_modification_assignee.findMany({
        where: { modification_id: id },
        orderBy: [{ is_primary: "desc" }, { created_at: "asc" }],
      }),
      this.prisma.mold_modification_history.findMany({
        where: { modification_id: id },
        orderBy: { created_at: "desc" },
      }),
    ]);

    return {
      ...modification,
      assignees,
      history,
    };
  }

  async getStatuses() {
    return ModificationStatus;
  }

  async getReasonTypes() {
    return ModificationReasonType;
  }

  async getRoleTypes() {
    return ModificationRoleType;
  }

  async create(data: MoldModificationCreate, actorId?: string | null) {
    const payload = await this.preparePayload(data);
    const modificationNumber =
      data.modification_number || (await this.generateModificationNumber());

    const created = await this.prisma.$transaction(async (tx) => {
      const record = await tx.mold_modification.create({
        data: {
          modification_number: modificationNumber,
          ...payload.data,
        } as any,
      });

      if (payload.assignees.length > 0) {
        await tx.mold_modification_assignee.createMany({
          data: payload.assignees.map((item) => ({
            modification_id: record.id,
            user_id: item.user_id,
            position_id: item.position_id,
            is_primary: item.is_primary ?? false,
            notes: item.notes ?? null,
          })),
        });
      }

      await tx.mold_modification_history.create({
        data: {
          modification_id: record.id,
          action: "created",
          summary: "创建修模单",
          actor_id: actorId ?? null,
          details: JSON.stringify({
            status: record.status,
            assigned_to_id: record.assigned_to_id,
            assignee_count: payload.assignees.length,
          }),
        },
      });

      return record;
    });

    await syncSearchIndexForRow(this.prisma, "mold_modification", created);

    return (await this.getById(created.id)) ?? created;
  }

  async update(
    id: string,
    data: MoldModificationUpdate,
    actorId?: string | null,
  ) {
    const existing = await this.getById(id);
    if (!existing) {
      throw new ServiceError("修模记录不存在", 404);
    }

    const payload = await this.preparePayload(data, existing);
    const nextStatus = payload.data.status ?? existing.status;

    if (
      nextStatus !== existing.status &&
      !MODIFICATION_TRANSITIONS[existing.status]?.includes(nextStatus)
    ) {
      throw new ServiceError("不允许的修模状态流转");
    }

    const historyEntries: ModificationHistoryPayload[] = [
      {
        action: "updated",
        summary: "更新修模单",
        actorId,
        details: {
          fields: Object.keys(data),
        },
      },
    ];

    if (nextStatus !== existing.status) {
      historyEntries.push({
        action: "status_changed",
        summary: `修模状态变更为 ${nextStatus}`,
        actorId,
        details: {
          from: existing.status,
          to: nextStatus,
        },
      });
    }

    if (payload.assigneesChanged) {
      historyEntries.push({
        action: "assignees_changed",
        summary: "修模协作人已更新",
        actorId,
        details: {
          assignee_count: payload.assignees.length,
        },
      });
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const record = await tx.mold_modification.update({
        where: { id },
        data: payload.data as any,
      });

      if (payload.assigneesChanged) {
        await tx.mold_modification_assignee.deleteMany({
          where: { modification_id: id },
        });

        if (payload.assignees.length > 0) {
          await tx.mold_modification_assignee.createMany({
            data: payload.assignees.map((item) => ({
              modification_id: id,
              user_id: item.user_id,
              position_id: item.position_id,
              is_primary: item.is_primary ?? false,
              notes: item.notes ?? null,
            })),
          });
        }
      }

      await tx.mold_modification_history.createMany({
        data: historyEntries.map((item) => ({
          modification_id: id,
          action: item.action,
          summary: item.summary,
          actor_id: item.actorId ?? null,
          details: JSON.stringify(item.details || {}),
        })),
      });

      return record;
    });

    await syncSearchIndexForRow(this.prisma, "mold_modification", updated);

    return (await this.getById(updated.id)) ?? updated;
  }

  async remove(id: string, actorId?: string | null) {
    const existing = await this.prisma.mold_modification.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new ServiceError("修模记录不存在", 404);
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.mold_modification_history.create({
        data: {
          modification_id: id,
          action: "deleted",
          summary: "删除修模单",
          actor_id: actorId ?? null,
          details: JSON.stringify({
            modification_number: existing.modification_number,
          }),
        },
      });

      await tx.mold_modification_assignee.deleteMany({
        where: { modification_id: id },
      });

      await tx.mold_modification.delete({ where: { id } });
    });

    await removeSearchIndexForEntity(this.prisma, "mold_modification", id);

    return { message: "修模记录删除成功" };
  }

  async addAssignee(
    modificationId: string,
    data: AssigneeCreate,
    actorId?: string | null,
  ) {
    await this.ensureModificationExists(modificationId);
    await this.ensureAssigneeReferences([data]);

    await this.prisma.$transaction(async (tx) => {
      await tx.mold_modification_assignee.create({
        data: {
          modification_id: modificationId,
          user_id: data.user_id,
          position_id: data.position_id,
          is_primary: data.is_primary ?? false,
          notes: data.notes ?? null,
        },
      });

      await tx.mold_modification_history.create({
        data: {
          modification_id: modificationId,
          action: "assignees_changed",
          summary: "新增协作人",
          actor_id: actorId ?? null,
          details: JSON.stringify({
            user_id: data.user_id,
            position_id: data.position_id,
          }),
        },
      });
    });

    return this.getById(modificationId);
  }

  async updateAssignee(
    modificationId: string,
    assigneeId: string,
    data: AssigneeUpdate,
    actorId?: string | null,
  ) {
    const assignee = await this.prisma.mold_modification_assignee.findUnique({
      where: { id: assigneeId },
    });

    if (!assignee || assignee.modification_id !== modificationId) {
      throw new ServiceError("协作人记录不存在", 404);
    }

    if (data.position_id) {
      await this.ensurePositionExists(data.position_id);
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.mold_modification_assignee.update({
        where: { id: assigneeId },
        data: {
          position_id: data.position_id,
          is_primary: data.is_primary,
          notes: data.notes ?? undefined,
        },
      });

      await tx.mold_modification_history.create({
        data: {
          modification_id: modificationId,
          action: "assignees_changed",
          summary: "更新协作人",
          actor_id: actorId ?? null,
          details: JSON.stringify({
            assignee_id: assigneeId,
          }),
        },
      });
    });

    return this.getById(modificationId);
  }

  async removeAssignee(
    modificationId: string,
    assigneeId: string,
    actorId?: string | null,
  ) {
    const assignee = await this.prisma.mold_modification_assignee.findUnique({
      where: { id: assigneeId },
    });

    if (!assignee || assignee.modification_id !== modificationId) {
      throw new ServiceError("协作人记录不存在", 404);
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.mold_modification_assignee.delete({
        where: { id: assigneeId },
      });

      await tx.mold_modification_history.create({
        data: {
          modification_id: modificationId,
          action: "assignees_changed",
          summary: "移除协作人",
          actor_id: actorId ?? null,
          details: JSON.stringify({
            assignee_id: assigneeId,
          }),
        },
      });
    });

    return this.getById(modificationId);
  }

  private async preparePayload(
    data: Partial<MoldModificationCreate>,
    existing?: {
      mold_id: string;
      reason_type: string;
      reason_description: string;
      development_id?: string | null;
      status: string;
      priority: number;
      modification_details?: Record<string, unknown>[];
      planned_start_date?: Date | null;
      planned_end_date?: Date | null;
      actual_start_date?: Date | null;
      actual_end_date?: Date | null;
      estimated_cost?: number | null;
      actual_cost?: number | null;
      verification_method?: string | null;
      verification_result?: Record<string, unknown> | null;
      attachments?: Record<string, unknown>[];
      assigned_to_id?: string | null;
      notes?: string | null;
      technical_requirements?: string | null;
      quality_standards?: string | null;
      attributes?: Record<string, unknown>;
    } | null,
  ) {
    const isCreate = !existing;
    if (!data.mold_id && !existing) {
      throw new ServiceError("请选择模具");
    }
    if (!data.reason_type && !existing) {
      throw new ServiceError("请选择修模原因类型");
    }
    if (!data.reason_description && !existing) {
      throw new ServiceError("请填写修模原因描述");
    }

    const reasonType = data.reason_type ?? undefined;
    if (reasonType && !MODIFICATION_REASON_VALUES.includes(reasonType as any)) {
      throw new ServiceError("修模原因类型无效");
    }

    const nextStatus =
      data.status ?? existing?.status ?? ModificationStatus.PENDING;
    if (!MODIFICATION_STATUS_VALUES.includes(nextStatus as any)) {
      throw new ServiceError("修模状态无效");
    }

    const nextPriority = data.priority ?? existing?.priority ?? 1;
    if (![0, 1, 2, 3].includes(nextPriority)) {
      throw new ServiceError("优先级无效");
    }

    if (data.mold_id) await this.ensureMoldExists(data.mold_id);
    if (data.development_id)
      await this.ensureDevelopmentExists(data.development_id);
    if (data.assigned_to_id) await this.ensureUserExists(data.assigned_to_id);

    const plannedStartDate = parseDate(data.planned_start_date, "计划开始时间");
    const plannedEndDate = parseDate(data.planned_end_date, "计划完成时间");
    const actualStartDate = parseDate(data.actual_start_date, "实际开始时间");
    const actualEndDate = parseDate(data.actual_end_date, "实际完成时间");

    if (
      plannedStartDate &&
      plannedEndDate &&
      plannedStartDate > plannedEndDate
    ) {
      throw new ServiceError("计划完成时间不能早于计划开始时间");
    }
    if (actualStartDate && actualEndDate && actualStartDate > actualEndDate) {
      throw new ServiceError("实际完成时间不能早于实际开始时间");
    }

    const modificationDetails = ensureArray<Record<string, unknown>>(
      data.modification_details,
      "修模内容",
      [],
    );
    const attachments = ensureArray<Record<string, unknown>>(
      data.attachments,
      "附件",
      [],
    );
    const verificationResult = ensureObjectOrNull(
      data.verification_result,
      "验证结果",
    );
    const attributes = ensureObjectOrNull(data.attributes, "扩展字段") || {};

    const assigneesProvided = data.assignees !== undefined;
    const assignees = assigneesProvided
      ? ensureArray<AssigneeCreate>(data.assignees, "协作人", [])
      : [];

    if (assigneesProvided) {
      await this.ensureAssigneeReferences(assignees);
    }

    if (assignees.filter((item) => item.is_primary).length > 1) {
      throw new ServiceError("只能设置一个主协作人");
    }

    return {
      data: {
        ...(data.mold_id ? { mold_id: data.mold_id } : {}),
        ...(data.reason_type ? { reason_type: data.reason_type } : {}),
        ...(data.reason_description !== undefined
          ? { reason_description: data.reason_description }
          : {}),
        ...(data.development_id !== undefined
          ? { development_id: data.development_id || null }
          : {}),
        ...(data.assigned_to_id !== undefined
          ? { assigned_to_id: data.assigned_to_id || null }
          : {}),
        ...(data.modification_number
          ? { modification_number: data.modification_number }
          : {}),
        ...(data.modification_details !== undefined || isCreate
          ? { modification_details: modificationDetails }
          : {}),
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
        ...(data.estimated_cost !== undefined || isCreate
          ? { estimated_cost: data.estimated_cost ?? null }
          : {}),
        ...(data.actual_cost !== undefined || isCreate
          ? { actual_cost: data.actual_cost ?? null }
          : {}),
        status: nextStatus,
        priority: nextPriority,
        ...(data.verification_method !== undefined || isCreate
          ? { verification_method: data.verification_method ?? null }
          : {}),
        ...(data.verification_result !== undefined || isCreate
          ? { verification_result: verificationResult }
          : {}),
        ...(data.attachments !== undefined || isCreate ? { attachments } : {}),
        ...(data.notes !== undefined || isCreate
          ? { notes: data.notes ?? existing?.notes ?? null }
          : {}),
        ...(data.technical_requirements !== undefined || isCreate
          ? {
              technical_requirements:
                data.technical_requirements ??
                existing?.technical_requirements ??
                null,
            }
          : {}),
        ...(data.quality_standards !== undefined || isCreate
          ? {
              quality_standards:
                data.quality_standards ?? existing?.quality_standards ?? null,
            }
          : {}),
        ...(data.attributes !== undefined || isCreate ? { attributes } : {}),
      },
      assignees,
      assigneesChanged: assigneesProvided,
    };
  }

  private async ensureModificationExists(modificationId: string) {
    const record = await this.prisma.mold_modification.findUnique({
      where: { id: modificationId },
      select: { id: true },
    });
    if (!record) {
      throw new ServiceError("修模记录不存在", 404);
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

  private async ensureDevelopmentExists(developmentId: string) {
    const development = await this.prisma.mold_development.findUnique({
      where: { id: developmentId },
      select: { id: true },
    });
    if (!development) {
      throw new ServiceError("关联开发记录不存在");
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

  private async ensurePositionExists(positionId: string) {
    const position = await this.prisma.position.findUnique({
      where: { id: positionId },
      select: { id: true },
    });
    if (!position) {
      throw new ServiceError("岗位不存在");
    }
  }

  private async ensureAssigneeReferences(assignees: AssigneeCreate[]) {
    const seen = new Set<string>();
    for (const assignee of assignees) {
      if (!assignee.user_id || !assignee.position_id) {
        throw new ServiceError("协作人必须同时选择用户和岗位");
      }
      const key = `${assignee.user_id}:${assignee.position_id}`;
      if (seen.has(key)) {
        throw new ServiceError("协作人列表中存在重复的用户与岗位组合");
      }
      seen.add(key);
      await Promise.all([
        this.ensureUserExists(assignee.user_id),
        this.ensurePositionExists(assignee.position_id),
      ]);
    }
  }

  private async generateModificationNumber() {
    const now = new Date();
    const datePart = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
    ].join("");
    const prefix = `MOD-${datePart}-`;

    const latest = await this.prisma.mold_modification.findFirst({
      where: {
        modification_number: {
          startsWith: prefix,
        },
      },
      orderBy: {
        modification_number: "desc",
      },
      select: {
        modification_number: true,
      },
    });

    const nextSerial =
      latest?.modification_number?.split("-")?.pop()?.replace(/\D/g, "") || "0";

    return `${prefix}${String(Number(nextSerial) + 1).padStart(4, "0")}`;
  }
}
