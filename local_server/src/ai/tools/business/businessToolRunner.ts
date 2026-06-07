import { AI_TOOL_IDS, type AiToolCallRequest } from "../../../../../shared/ai";
import {
  BusinessEditToolRunner,
  isBusinessEditToolId,
} from "./businessEditToolRunner";
import {
  searchIndexedEntityIds,
  sortRowsBySearchIds,
} from "../../../services/searchIndexService";

interface BusinessToolContext {
  userId: string;
  permissions?: string[];
  enabledModuleKeys?: string[];
  isAdmin?: boolean;
  isSuperuser?: boolean;
  approvalId?: string | null;
  runId?: string | null;
  workflowId?: string | null;
  toolCallId?: string | null;
}

interface SearchResult<T> {
  items: T[];
  count: number;
  truncated: boolean;
}

const DEFAULT_LIMIT = 8;
const MAX_LIMIT = 20;

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

const asString = (value: unknown): string | undefined =>
  typeof value === "string" && value.trim() ? value.trim() : undefined;

const asBoolean = (value: unknown): boolean | undefined =>
  typeof value === "boolean" ? value : undefined;

const asLimit = (value: unknown): number => {
  const candidate =
    typeof value === "number" ? Math.floor(value) : DEFAULT_LIMIT;
  return Math.max(1, Math.min(MAX_LIMIT, candidate || DEFAULT_LIMIT));
};

const preview = (value: unknown, maxLength = 180): string | null => {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) return null;
  return text.length > maxLength ? `${text.slice(0, maxLength)}...` : text;
};

const toIso = (value: unknown): string | null =>
  value instanceof Date ? value.toISOString() : null;

const parseDate = (value: unknown): Date | undefined => {
  const text = asString(value);
  if (!text) return undefined;
  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? undefined : date;
};

const compact = <T extends Record<string, unknown>>(value: T): T =>
  Object.fromEntries(
    Object.entries(value).filter(([, item]) => item !== undefined),
  ) as T;

const customerSummary = (customer: any) =>
  compact({
    id: customer.id,
    name: customer.name,
    contactName: customer.contact_name || null,
    isActive: Boolean(customer.is_active),
    notesPreview: preview(customer.notes),
    createdAt: toIso(customer.created_at),
    updatedAt: toIso(customer.updated_at),
  });

const moldSummary = (mold: any, customerName?: string | null) =>
  compact({
    id: mold.id,
    moldNumber: mold.mold_number,
    moldName: mold.mold_name,
    moldType: mold.mold_type || null,
    status: mold.status,
    customerId: mold.customer_id,
    customerName: customerName || null,
    quotationId: mold.quotation_id || null,
    requirementLevel: mold.requirement_level || null,
    plannedDeliveryDate: toIso(mold.planned_delivery_date),
    actualDeliveryDate: toIso(mold.actual_delivery_date),
    location: mold.location || null,
    technicalRequirementsPreview: preview(mold.technical_requirements),
    notesPreview: preview(mold.notes),
    updatedAt: toIso(mold.updated_at),
  });

const quotationSummary = (quotation: any, customerName?: string | null) =>
  compact({
    id: quotation.id,
    quotationNumber: quotation.quotation_number,
    title: quotation.title,
    status: quotation.status,
    currency: quotation.currency,
    total: quotation.total,
    quotationType: quotation.quotation_type || null,
    customerId: quotation.customer_id,
    customerName: customerName || null,
    moldType: quotation.mold_type || null,
    notesPreview: preview(quotation.notes),
    termsPreview: preview(quotation.terms_and_conditions),
    updatedAt: toIso(quotation.updated_at),
  });

const taskSummary = (task: any) =>
  compact({
    id: task.id,
    title: task.title,
    status: task.status,
    priority: task.priority,
    taskType: task.task_type,
    assignedToId: task.assigned_to_id || null,
    createdById: task.created_by_id || null,
    handoverUserId: task.handover_user_id || null,
    moldId: task.mold_id || null,
    productId: task.product_id || null,
    requiredCompletionAt: toIso(task.required_completion_at),
    plannedCompletionAt: toIso(task.planned_completion_at),
    contentPreview: preview(task.task_content, 240),
    notesPreview: preview(task.notes),
    updatedAt: toIso(task.updated_at),
  });

export class BusinessToolRunner {
  private editRunner: BusinessEditToolRunner;

  constructor(private prisma: any) {
    this.editRunner = new BusinessEditToolRunner(prisma);
  }

  async run(
    request: AiToolCallRequest,
    context: BusinessToolContext,
  ): Promise<unknown> {
    const input = asRecord(request.input);
    if (isBusinessEditToolId(request.toolId)) {
      return await this.editRunner.run(request, context);
    }
    switch (request.toolId) {
      case AI_TOOL_IDS.searchCustomers:
        return await this.searchCustomers(input);
      case AI_TOOL_IDS.searchMolds:
        return await this.searchMolds(input);
      case AI_TOOL_IDS.searchQuotations:
        return await this.searchQuotations(input);
      case AI_TOOL_IDS.deleteQuotations:
        return await this.deleteQuotations(input, context);
      case AI_TOOL_IDS.searchTasks:
        return await this.searchTasks(input, context);
      case AI_TOOL_IDS.getConversationContext:
        return await this.getConversationContext(input, context);
      case AI_TOOL_IDS.createTaskDraft:
        return this.createTaskDraft(input);
      case AI_TOOL_IDS.updateTaskStatusDraft:
        return this.updateTaskStatusDraft(input);
      case AI_TOOL_IDS.addTaskNoteDraft:
        return this.addTaskNoteDraft(input);
      case AI_TOOL_IDS.createFollowUpReminderDraft:
        return this.createFollowUpReminderDraft(input);
      case AI_TOOL_IDS.generateQuotationDraft:
        return this.generateQuotationDraft(input);
      default:
        throw new Error(`Unsupported business tool: ${request.toolId}`);
    }
  }

  private async searchCustomers(
    input: Record<string, unknown>,
  ): Promise<SearchResult<ReturnType<typeof customerSummary>>> {
    const limit = asLimit(input.limit);
    const keyword = asString(input.keyword);
    const includeInactive = asBoolean(input.includeInactive) || false;
    const where: any = {};

    if (!includeInactive) where.is_active = true;
    const searchIds = await searchIndexedEntityIds(
      this.prisma,
      "customer",
      keyword,
      { includeInactive },
    );
    if (searchIds) {
      if (searchIds.length === 0) {
        return { items: [], count: 0, truncated: false };
      }
      where.id = { in: searchIds };
    } else if (keyword) {
      where.OR = [
        { name: { contains: keyword } },
        { contact_name: { contains: keyword } },
        { notes: { contains: keyword } },
      ];
    }

    const [rawRows, count] = await Promise.all([
      this.prisma.customer.findMany({
        where,
        ...(searchIds ? {} : { take: limit }),
        orderBy: { updated_at: "desc" },
      }),
      this.prisma.customer.count({ where }),
    ]);
    const rows = searchIds
      ? sortRowsBySearchIds(rawRows, searchIds).slice(0, limit)
      : rawRows;
    return {
      items: rows.map(customerSummary),
      count,
      truncated: count > rows.length,
    };
  }

  private async searchMolds(
    input: Record<string, unknown>,
  ): Promise<SearchResult<ReturnType<typeof moldSummary>>> {
    const limit = asLimit(input.limit);
    const keyword = asString(input.keyword);
    const customerId = asString(input.customerId);
    const status = asString(input.status);
    const and: any[] = [{ is_active: true }];

    if (customerId) and.push({ customer_id: customerId });
    if (status) and.push({ status });
    const searchIds = await searchIndexedEntityIds(this.prisma, "mold", keyword);
    if (searchIds) {
      if (searchIds.length === 0) {
        return { items: [], count: 0, truncated: false };
      }
      and.push({ id: { in: searchIds } });
    } else if (keyword) {
      and.push({
        OR: [
          { mold_number: { contains: keyword } },
          { mold_name: { contains: keyword } },
          { mold_type: { contains: keyword } },
          { location: { contains: keyword } },
          { technical_requirements: { contains: keyword } },
          { shared_info: { contains: keyword } },
          { notes: { contains: keyword } },
        ],
      });
    }

    const where = { AND: and };
    const [rawRows, count] = await Promise.all([
      this.prisma.mold.findMany({
        where,
        ...(searchIds ? {} : { take: limit }),
        orderBy: { updated_at: "desc" },
      }),
      this.prisma.mold.count({ where }),
    ]);
    const rows = searchIds
      ? sortRowsBySearchIds(rawRows, searchIds).slice(0, limit)
      : rawRows;
    const customerNames = await this.getCustomerNameMap(
      rows.map((item: any) => item.customer_id).filter(Boolean),
    );
    return {
      items: rows.map((item: any) =>
        moldSummary(item, customerNames.get(item.customer_id)),
      ),
      count,
      truncated: count > rows.length,
    };
  }

  private async searchQuotations(
    input: Record<string, unknown>,
  ): Promise<SearchResult<ReturnType<typeof quotationSummary>>> {
    const limit = asLimit(input.limit);
    const keyword = asString(input.keyword);
    const customerId = asString(input.customerId);
    const projectKeyword = asString(input.projectKeyword);
    const status = asString(input.status);
    const startDate = parseDate(input.startDate);
    const endDate = parseDate(input.endDate);
    const and: any[] = [];

    if (customerId) and.push({ customer_id: customerId });
    if (status) and.push({ status });
    if (startDate || endDate) {
      and.push({
        created_at: compact({
          gte: startDate,
          lte: endDate,
        }),
      });
    }
    const text = keyword || projectKeyword;
    const searchIds = await searchIndexedEntityIds(
      this.prisma,
      "quotation",
      text,
    );
    if (searchIds) {
      if (searchIds.length === 0) {
        return { items: [], count: 0, truncated: false };
      }
      and.push({ id: { in: searchIds } });
    } else if (text) {
      and.push({
        OR: [
          { quotation_number: { contains: text } },
          { title: { contains: text } },
          { quotation_type: { contains: text } },
          { notes: { contains: text } },
        ],
      });
    }

    const where = and.length ? { AND: and } : {};
    const [rawRows, count] = await Promise.all([
      this.prisma.quotation.findMany({
        where,
        ...(searchIds ? {} : { take: limit }),
        orderBy: { updated_at: "desc" },
      }),
      this.prisma.quotation.count({ where }),
    ]);
    const rows = searchIds
      ? sortRowsBySearchIds(rawRows, searchIds).slice(0, limit)
      : rawRows;
    const customerNames = await this.getCustomerNameMap(
      rows.map((item: any) => item.customer_id).filter(Boolean),
    );
    return {
      items: rows.map((item: any) =>
        quotationSummary(item, customerNames.get(item.customer_id)),
      ),
      count,
      truncated: count > rows.length,
    };
  }

  private async deleteQuotations(
    input: Record<string, unknown>,
    context: BusinessToolContext,
  ) {
    const criteria = asString(input.criteria);
    if (criteria !== "missing_customer_name") {
      throw new Error("不支持的报价删除条件");
    }
    const requestedLimit =
      typeof input.limit === "number" ? Math.floor(input.limit) : 20;
    const limit = Math.max(1, Math.min(50, requestedLimit || 20));
    const rows = await this.prisma.quotation.findMany({
      take: 200,
      orderBy: { updated_at: "desc" },
    });
    const customerNames = await this.getCustomerNameMap(
      rows.map((item: any) => item.customer_id).filter(Boolean),
    );
    const candidates = rows.filter((item: any) => {
      const customerId = String(item.customer_id || "").trim();
      const customerName = customerId ? customerNames.get(customerId) : null;
      return !customerName;
    });
    const deleted: Array<Record<string, unknown>> = [];
    const skipped: Array<Record<string, unknown>> = [];

    for (const quotation of candidates.slice(0, limit)) {
      const id = String(quotation.id);
      const [molds, projects, products] = await Promise.all([
        this.prisma.mold.count({ where: { quotation_id: id } }),
        this.prisma.project.count({ where: { quotation_id: id } }),
        this.prisma.product.count({ where: { quotation_id: id } }),
      ]);
      if (molds || projects || products) {
        skipped.push({
          id,
          quotationNumber: quotation.quotation_number,
          reason: "已关联模具、项目或产品",
        });
        continue;
      }

      await this.prisma.quotation_history.create({
        data: {
          quotation_id: id,
          action: "deleted",
          summary: "AI 删除没有客户名的报价单",
          actor_id: context.userId || null,
          details: {
            quotation_number: quotation.quotation_number,
            reason: asString(input.reason) || null,
          },
          created_at: new Date(),
        },
      });
      await this.prisma.quotation.delete({ where: { id } });
      deleted.push({
        id,
        quotationNumber: quotation.quotation_number,
        title: quotation.title || null,
      });
    }

    return {
      criteria,
      matchedCount: candidates.length,
      deletedCount: deleted.length,
      skippedCount: skipped.length,
      deleted,
      skipped,
      truncated: candidates.length > limit,
    };
  }

  private async searchTasks(
    input: Record<string, unknown>,
    context: BusinessToolContext,
  ): Promise<SearchResult<ReturnType<typeof taskSummary>>> {
    const limit = asLimit(input.limit);
    const keyword = asString(input.keyword);
    const status = asString(input.status);
    const assigneeId = asString(input.assigneeId);
    const startDate = parseDate(input.startDate);
    const endDate = parseDate(input.endDate);
    const includeArchived = asBoolean(input.includeArchived) || false;
    const and: any[] = [];

    if (!context.isAdmin && !context.isSuperuser) {
      and.push({
        OR: [
          { assigned_to_id: context.userId },
          { created_by_id: context.userId },
          { handover_user_id: context.userId },
        ],
      });
    }
    if (!includeArchived) and.push({ status: { not: "archived" } });
    if (status) and.push({ status });
    if (assigneeId) and.push({ assigned_to_id: assigneeId });
    if (startDate || endDate) {
      and.push({
        required_completion_at: compact({
          gte: startDate,
          lte: endDate,
        }),
      });
    }
    const searchIds = await searchIndexedEntityIds(
      this.prisma,
      "job_task",
      keyword,
    );
    if (searchIds) {
      if (searchIds.length === 0) {
        return { items: [], count: 0, truncated: false };
      }
      and.push({ id: { in: searchIds } });
    } else if (keyword) {
      and.push({
        OR: [
          { title: { contains: keyword } },
          { task_content: { contains: keyword } },
          { notes: { contains: keyword } },
        ],
      });
    }

    const where = and.length ? { AND: and } : {};
    const [rawRows, count] = await Promise.all([
      this.prisma.job_task.findMany({
        where,
        ...(searchIds ? {} : { take: limit }),
        orderBy: [{ task_level: "asc" }, { task_order: "asc" }],
      }),
      this.prisma.job_task.count({ where }),
    ]);
    const rows = searchIds
      ? sortRowsBySearchIds(rawRows, searchIds).slice(0, limit)
      : rawRows;
    return {
      items: rows.map(taskSummary),
      count,
      truncated: count > rows.length,
    };
  }

  private async getConversationContext(
    input: Record<string, unknown>,
    context: BusinessToolContext,
  ) {
    const conversationId = asString(input.conversationId);
    if (!conversationId) throw new Error("conversationId is required");
    const maxMessages = asLimit(input.maxMessages);
    const conversation = await this.prisma.ai_conversation.findFirst({
      where: { id: conversationId, user_id: context.userId },
      select: {
        id: true,
        title: true,
        mode: true,
        status: true,
        updated_at: true,
      },
    });
    if (!conversation) throw new Error("conversation not found");

    const messages = await this.prisma.ai_message.findMany({
      where: { conversation_id: conversationId },
      take: maxMessages,
      orderBy: { created_at: "desc" },
      select: {
        id: true,
        role: true,
        content: true,
        status: true,
        created_at: true,
      },
    });

    return {
      conversation: {
        ...conversation,
        updated_at: toIso(conversation.updated_at),
      },
      messages: messages.reverse().map((message: any) => ({
        id: message.id,
        role: message.role,
        status: message.status,
        contentPreview: preview(message.content, 500),
        createdAt: toIso(message.created_at),
      })),
      truncated: messages.length >= maxMessages,
    };
  }

  private createTaskDraft(input: Record<string, unknown>) {
    return {
      draftType: "task",
      requiresUserApply: true,
      impactSummary: "将创建一条新的工作任务草稿，确认前不会写入任务表。",
      draft: {
        title: asString(input.title),
        task_content: asString(input.taskContent),
        task_type: asString(input.taskType) || "other",
        priority: input.priority ?? "medium",
        assigned_to_id: asString(input.assigneeId) || null,
        mold_id: asString(input.moldId) || null,
        required_completion_at: asString(input.requiredCompletionAt) || null,
      },
    };
  }

  private updateTaskStatusDraft(input: Record<string, unknown>) {
    return {
      draftType: "task-status-change",
      requiresUserApply: true,
      impactSummary: "将生成任务状态变更草稿，确认前不会更新任务状态。",
      draft: {
        task_id: asString(input.taskId),
        next_status: asString(input.nextStatus),
        reason: asString(input.reason) || null,
      },
    };
  }

  private addTaskNoteDraft(input: Record<string, unknown>) {
    return {
      draftType: "task-note",
      requiresUserApply: true,
      impactSummary: "将生成任务备注草稿，确认前不会写入备注或日志。",
      draft: {
        task_id: asString(input.taskId),
        note: asString(input.note),
      },
    };
  }

  private createFollowUpReminderDraft(input: Record<string, unknown>) {
    return {
      draftType: "follow-up-reminder",
      requiresUserApply: true,
      impactSummary: "将生成跟进提醒草稿，确认前不会创建提醒。",
      draft: {
        title: asString(input.title),
        content: asString(input.content) || "",
        remind_at: asString(input.remindAt),
        customer_id: asString(input.customerId) || null,
        task_id: asString(input.taskId) || null,
      },
    };
  }

  private generateQuotationDraft(input: Record<string, unknown>) {
    const itemSuggestions = Array.isArray(input.itemSuggestions)
      ? input.itemSuggestions
          .filter((item) => item && typeof item === "object")
          .slice(0, 30)
          .map((item: any) => {
            const quantity =
              typeof item.quantity === "number" ? item.quantity : 0;
            const unitPrice =
              typeof item.unitPrice === "number" ? item.unitPrice : 0;
            return {
              category: asString(item.category),
              name: asString(item.name),
              quantity,
              unit: asString(item.unit) || "项",
              unit_price: unitPrice,
              total_price: quantity * unitPrice,
              description: asString(item.description),
            };
          })
      : [];
    return {
      draftType: "quotation",
      requiresUserApply: true,
      impactSummary:
        "将生成报价说明、条款、字段建议和明细建议；金额、公式和明细确认前不会写入正式报价。",
      draft: {
        title: asString(input.title),
        customer_id: asString(input.customerId) || null,
        mold_id: asString(input.moldId) || null,
        quotation_type: asString(input.quotationType) || null,
        currency: asString(input.currency) || "CNY",
        summary: asString(input.summary) || "",
        terms_and_conditions: asString(input.termsAndConditions) || "",
        field_suggestions:
          input.fieldSuggestions && typeof input.fieldSuggestions === "object"
            ? input.fieldSuggestions
            : {},
        item_suggestions: itemSuggestions,
        amount_rationale: asString(input.amountRationale) || "",
        estimated_total:
          typeof input.estimatedTotal === "number"
            ? input.estimatedTotal
            : null,
      },
    };
  }

  private async getCustomerNameMap(ids: string[]) {
    const uniqueIds = Array.from(new Set(ids));
    if (!uniqueIds.length) return new Map<string, string>();
    const rows = await this.prisma.customer.findMany({
      where: { id: { in: uniqueIds } },
      select: { id: true, name: true },
    });
    return new Map<string, string>(
      rows.map((item: { id: string; name: string }) => [item.id, item.name]),
    );
  }
}
