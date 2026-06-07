import { randomUUID } from "crypto";
import {
  AI_TOOL_IDS,
  type AiBusinessEditActionDefinition,
} from "../../../../shared/ai";
import { AiBusinessEditRepository } from "../repositories";
import {
  AiBusinessEditRegistry,
  type AiBusinessEditAccessContext,
  type AiBusinessEditEntityConfig,
} from "./aiBusinessEditRegistry";
import { AiBusinessEditDraftService } from "./aiBusinessEditDraftService";
import { AssemblyService } from "../../services/assemblyService";
import { CustomerService } from "../../services/customerService";
import { JobTaskService } from "../../services/jobTaskService";
import { MoldService } from "../../services/moldService";
import { PlasticService } from "../../services/plasticService";
import { ProductService } from "../../services/productService";
import { ProductStyleService } from "../../services/productStyleService";
import { ProjectService } from "../../services/projectService";
import { QuotationService } from "../../services/quotationService";
import { QuotationTemplateService } from "../../services/quotationTemplateService";
import { RecurringTaskService } from "../../services/recurringTaskService";
import { SteelService } from "../../services/steelService";
import { SupplierService } from "../../services/supplierService";

const asRecord = (value: unknown): Record<string, any> => {
  if (typeof value === "string" && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as Record<string, any>)
        : {};
    } catch {
      return {};
    }
  }
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, any>)
    : {};
};

const toIso = (value: unknown): string | null => {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  const date = new Date(String(value));
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
};

const toDate = (value: unknown): Date | null => {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isFinite(date.getTime()) ? date : null;
};

const QUOTATION_BASIC_INFO_FIELDS = [
  "product_name",
  "product_size",
  "product_weight",
  "machine_tonnage",
  "mold_cavity_count",
  "delivery_date",
];

const QUOTATION_AI_SUGGESTION_FIELDS = [
  "field_suggestions",
  "item_suggestions",
  "estimated_total",
  "amount_rationale",
];

const QUOTATION_TOP_LEVEL_FIELDS = [
  "quotation_number",
  "title",
  "customer_id",
  "currency",
  "quotation_type",
  "plastic_type",
  "steel_type",
  "notes",
  "terms_and_conditions",
  "mold_type",
  "requirement_level",
  "mold_life_shots",
  "runner_type",
  "gate_type",
  "gate_count",
  "hot_runner_type",
];

const pickDefined = (value: Record<string, any>) =>
  Object.fromEntries(
    Object.entries(value).filter(([, item]) => item !== undefined),
  );

export class AiBusinessEditApplyService {
  private registry = new AiBusinessEditRegistry();
  private drafts: AiBusinessEditRepository;
  private draftService: AiBusinessEditDraftService;

  constructor(private prisma: any) {
    this.drafts = new AiBusinessEditRepository(prisma);
    this.draftService = new AiBusinessEditDraftService(prisma);
  }

  async applyDraft(
    userId: string,
    draftId: string,
    context: AiBusinessEditAccessContext & {
      approvalId?: string | null;
      runId?: string | null;
      workflowId?: string | null;
      toolCallId?: string | null;
      idempotencyKey?: string | null;
    },
  ) {
    const draft = await this.drafts.getByUser(userId, draftId);
    const action = this.requireAction(draft.action_id, context);
    const config = this.requireConfig(action.entityType);

    if (draft.status === "applied") {
      return {
        alreadyApplied: true,
        draft,
        applyResult: asRecord(draft.apply_result),
      };
    }
    if (!context.approvalId) {
      throw new Error("business edit draft approval required");
    }
    await this.assertApprovalBoundToDraft(userId, draft, context.approvalId);
    if (draft.expires_at && new Date(draft.expires_at).getTime() < Date.now()) {
      await this.drafts.updateDraftByUser(userId, draftId, {
        status: "expired",
        error: "business edit draft expired",
      });
      throw new Error("business edit draft expired");
    }

    const validation = asRecord(draft.validation_result);
    if (validation.ok === false) {
      throw new Error("business edit draft validation failed");
    }

    const locked = await this.acquireLock(userId, draftId, context);
    if (!locked) {
      const refreshed = await this.drafts.getByUser(userId, draftId);
      if (refreshed.status === "applied") {
        return {
          alreadyApplied: true,
          draft: refreshed,
          applyResult: asRecord(refreshed.apply_result),
        };
      }
      throw new Error("business edit draft is locked or no longer applicable");
    }

    const transactionGroupId = randomUUID();
    try {
      const applyResult = await this.prisma.$transaction(async (tx: any) => {
        const latestMetadata = asRecord(draft.metadata);
        const sourceWorkflowId =
          context.workflowId ||
          (typeof latestMetadata.workflowId === "string"
            ? latestMetadata.workflowId
            : null);
        const current = await this.currentEntity(tx, config, draft);
        this.assertNoConflict(action, config, draft, current);
        const affected = await this.applyToEntity(
          tx,
          userId,
          action,
          config,
          draft,
          current,
        );
        await tx.ai_business_edit_apply_log.create({
          data: {
            draft_id: draftId,
            user_id: userId,
            run_id: context.runId || draft.run_id || null,
            approval_id: context.approvalId,
            status: "applied",
            transaction_group_id: transactionGroupId,
            affected_entity_type: action.entityType,
            affected_entity_id: affected.id,
            service_name: `${action.entityType}Service`,
            handler_name: action.operation,
            metadata: {
              actionId: action.id,
              toolCallId: context.toolCallId || null,
              sourceRunId: context.runId || draft.run_id || null,
              sourceWorkflowId,
              sourceDraftId: draftId,
              changedFields: this.changedFields(draft),
            },
          },
        });
        await tx.ai_business_edit_draft.update({
          where: { id: draftId },
          data: {
            status: "applied",
            approval_id: context.approvalId,
            apply_result: {
              transactionGroupId,
              affectedEntityType: action.entityType,
              affectedEntityId: affected.id,
              appliedAt: new Date().toISOString(),
              sourceRunId: context.runId || draft.run_id || null,
              sourceWorkflowId,
              sourceDraftId: draftId,
              changedFields: this.changedFields(draft),
            },
            error: null,
            locked_at: null,
            locked_by: null,
            applied_at: new Date(),
          },
        });
        return {
          transactionGroupId,
          affectedEntityType: action.entityType,
          affectedEntityId: affected.id,
          changedFields: this.changedFields(draft),
        };
      });
      return {
        draft: await this.drafts.getByUser(userId, draftId),
        applyResult,
      };
    } catch (error: any) {
      const draftMetadata = asRecord(draft.metadata);
      const sourceWorkflowId =
        context.workflowId ||
        (typeof draftMetadata.workflowId === "string"
          ? draftMetadata.workflowId
          : null);
      const status = /conflict/i.test(error?.message || "")
        ? "conflict"
        : "failed";
      await this.drafts.updateDraftByUser(userId, draftId, {
        status,
        error: error?.message || "business edit draft apply failed",
        locked_at: null,
        locked_by: null,
      });
      await this.drafts.createApplyLog(userId, {
        draft_id: draftId,
        run_id: context.runId || draft.run_id || null,
        approval_id: context.approvalId,
        status,
        transaction_group_id: transactionGroupId,
        affected_entity_type: action.entityType,
        affected_entity_id: draft.entity_id || null,
        service_name: `${action.entityType}Service`,
        handler_name: action.operation,
        error: error?.message || "business edit draft apply failed",
        metadata: {
          actionId: action.id,
          sourceRunId: context.runId || draft.run_id || null,
          sourceWorkflowId,
          sourceDraftId: draftId,
          toolCallId: context.toolCallId || null,
        },
      });
      throw error;
    }
  }

  private requireAction(
    actionId: string,
    context: AiBusinessEditAccessContext,
  ) {
    const action = this.registry.getAction(actionId);
    if (!action)
      throw new Error(`unsupported business edit action: ${actionId}`);
    this.registry.assertCanUseAction(action, context);
    return action;
  }

  private requireConfig(entityType: string) {
    const config = this.registry.getEntityConfig(entityType);
    if (!config) throw new Error(`unsupported business entity: ${entityType}`);
    return config;
  }

  private async assertApprovalBoundToDraft(
    userId: string,
    draft: any,
    approvalId: string,
  ) {
    const approval = await this.prisma.ai_agent_approval.findFirst({
      where: {
        id: approvalId,
        user_id: userId,
        status: "approved",
        OR: [{ expires_at: null }, { expires_at: { gt: new Date() } }],
      },
    });
    if (!approval) {
      throw new Error("business edit draft approval is not valid");
    }
    if (
      approval.tool_id &&
      approval.tool_id !== AI_TOOL_IDS.applyBusinessEditDraft
    ) {
      throw new Error("business edit draft approval is not for apply");
    }
    if (draft.run_id && approval.run_id && approval.run_id !== draft.run_id) {
      throw new Error("business edit draft approval does not match run");
    }
    if (
      draft.workspace_id &&
      approval.workspace_id &&
      approval.workspace_id !== draft.workspace_id
    ) {
      throw new Error("business edit draft approval does not match workspace");
    }
    const metadata = asRecord(approval.metadata);
    const approvedDraftId =
      typeof metadata.businessEditDraftId === "string"
        ? metadata.businessEditDraftId
        : null;
    if (approvedDraftId !== draft.id) {
      throw new Error("business edit draft approval does not match draft");
    }
  }

  private async acquireLock(
    userId: string,
    draftId: string,
    context: { approvalId?: string | null; toolCallId?: string | null },
  ) {
    const staleBefore = new Date(Date.now() - 2 * 60 * 1000);
    const result = await this.prisma.ai_business_edit_draft.updateMany({
      where: {
        id: draftId,
        user_id: userId,
        status: {
          notIn: ["applying", "applied", "rejected", "cancelled", "expired"],
        },
        OR: [{ locked_at: null }, { locked_at: { lt: staleBefore } }],
      },
      data: {
        status: "applying",
        approval_id: context.approvalId || null,
        locked_at: new Date(),
        locked_by: context.toolCallId || userId,
      },
    });
    return result.count > 0;
  }

  private async currentEntity(
    tx: any,
    config: AiBusinessEditEntityConfig,
    draft: any,
  ) {
    if (draft.operation === "create") return null;
    if (!draft.entity_id)
      throw new Error("business edit draft missing entity id");
    const current = await tx[config.prismaModel].findUnique({
      where: { id: draft.entity_id },
    });
    if (!current)
      throw new Error("business edit conflict: target entity missing");
    return current;
  }

  private assertNoConflict(
    action: AiBusinessEditActionDefinition,
    config: AiBusinessEditEntityConfig,
    draft: any,
    current: any,
  ) {
    if (action.operation === "create") return;
    if (!current)
      throw new Error("business edit conflict: target entity missing");
    if (action.conflictPolicy === "updated-at") {
      const baseUpdatedAt = toIso(draft.base_updated_at);
      const currentUpdatedAt = toIso(current.updated_at);
      if (
        baseUpdatedAt &&
        currentUpdatedAt &&
        baseUpdatedAt !== currentUpdatedAt
      ) {
        throw new Error("business edit conflict: target entity was updated");
      }
    }
    if (action.conflictPolicy === "version") {
      const currentVersion = config.revisionField
        ? String(current[config.revisionField])
        : config.versionField
          ? String(current[config.versionField])
          : null;
      if (
        draft.base_version &&
        currentVersion &&
        draft.base_version !== currentVersion
      ) {
        throw new Error(
          "business edit conflict: target entity version changed",
        );
      }
    }
  }

  private async applyToEntity(
    tx: any,
    userId: string,
    action: AiBusinessEditActionDefinition,
    config: AiBusinessEditEntityConfig,
    draft: any,
    current: any,
  ) {
    const payload = this.toPrismaPayload(
      action,
      config,
      draft,
      current,
      userId,
    );
    const serviceResult = await this.applyWithBusinessService(
      tx,
      userId,
      action,
      draft,
      current,
      payload,
    );
    if (serviceResult) {
      const versionedResult = await this.bumpRevisionAfterServiceApply(
        tx,
        action,
        config,
        draft,
        serviceResult,
      );
      await this.maybeCreateVersion(tx, userId, action, versionedResult, draft);
      return versionedResult;
    }

    const model = tx[config.prismaModel];
    if (action.operation === "create") {
      const created = await model.create({ data: payload });
      await this.maybeCreateVersion(tx, userId, action, created, draft);
      return created;
    }
    if (action.operation === "append-note" && action.entityType === "jobTask") {
      const updated = await model.update({
        where: { id: draft.entity_id },
        data: payload,
      });
      await tx.job_task_log.create({
        data: {
          task_id: draft.entity_id,
          user_id: userId,
          log_type: "note",
          content: asRecord(draft.normalized_payload).notes || "",
          images: [],
        },
      });
      return updated;
    }
    const updated = await model.update({
      where: { id: draft.entity_id },
      data: payload,
    });
    await this.maybeCreateVersion(tx, userId, action, updated, draft);
    return updated;
  }

  private async bumpRevisionAfterServiceApply(
    tx: any,
    action: AiBusinessEditActionDefinition,
    config: AiBusinessEditEntityConfig,
    draft: any,
    serviceResult: any,
  ) {
    if (action.operation === "create" || !config.revisionField) {
      return serviceResult;
    }
    return await tx[config.prismaModel].update({
      where: { id: draft.entity_id },
      data: {
        [config.revisionField]: { increment: 1 },
      },
    });
  }

  private async applyWithBusinessService(
    tx: any,
    userId: string,
    action: AiBusinessEditActionDefinition,
    draft: any,
    current: any,
    payload: Record<string, any>,
  ) {
    if (action.entityType === "position") {
      return await this.applyPosition(tx, userId, action, draft, payload);
    }
    if (action.entityType === "moldDevelopment") {
      return await this.applyMoldDevelopment(
        tx,
        userId,
        action,
        draft,
        current,
        payload,
      );
    }
    if (action.entityType === "moldModification") {
      return await this.applyMoldModification(
        tx,
        userId,
        action,
        draft,
        current,
        payload,
      );
    }
    if (action.entityType === "quotation") {
      return await this.applyQuotation(
        tx,
        userId,
        action,
        draft,
        current,
        payload,
      );
    }
    if (action.entityType === "quotationTemplate") {
      return await this.applyQuotationTemplate(
        tx,
        userId,
        action,
        draft,
        payload,
      );
    }

    if (action.operation === "append-note" && action.entityType === "jobTask") {
      const result = await new JobTaskService(tx).update(
        draft.entity_id,
        payload,
        userId,
      );
      await tx.job_task_log.create({
        data: {
          task_id: draft.entity_id,
          user_id: userId,
          log_type: "note",
          content: asRecord(draft.normalized_payload).notes || "",
          images: [],
        },
      });
      return result;
    }

    const serviceByEntity: Record<
      string,
      {
        create?: (data: any, userId?: string) => Promise<any>;
        update?: (id: string, data: any, userId?: string) => Promise<any>;
      }
    > = {
      customer: new CustomerService(tx),
      supplier: new SupplierService(tx),
      project: new ProjectService(tx),
      mold: new MoldService(tx),
      product: new ProductService(tx),
      productStyle: new ProductStyleService(tx),
      productAssembly: new AssemblyService(tx),
      jobTask: new JobTaskService(tx),
      recurringTask: new RecurringTaskService(tx),
      steel: new SteelService(tx),
      plastic: new PlasticService(tx),
    };
    const service = serviceByEntity[action.entityType];
    if (!service) return null;
    if (action.operation === "create" && service.create) {
      if (
        action.entityType === "jobTask" ||
        action.entityType === "recurringTask"
      ) {
        return await service.create(payload, userId);
      }
      return await service.create(payload);
    }
    if (service.update && draft.entity_id) {
      if (action.entityType === "jobTask") {
        return await service.update(draft.entity_id, payload, userId);
      }
      return await service.update(draft.entity_id, payload);
    }
    return null;
  }

  private async applyQuotation(
    tx: any,
    userId: string,
    action: AiBusinessEditActionDefinition,
    draft: any,
    current: any,
    payload: Record<string, any>,
  ) {
    const existingAttributes = asRecord(current?.attributes);
    const basicInfo = { ...asRecord(existingAttributes.basic_info) };
    for (const field of QUOTATION_BASIC_INFO_FIELDS) {
      if (field in payload) {
        basicInfo[field] = payload[field] ?? null;
      }
    }

    const suggestion = { ...asRecord(existingAttributes.ai_suggestion) };
    for (const field of QUOTATION_AI_SUGGESTION_FIELDS) {
      if (field in payload) {
        suggestion[field] = payload[field] ?? null;
      }
    }
    const hasSuggestion = QUOTATION_AI_SUGGESTION_FIELDS.some(
      (field) => field in payload,
    );

    const quotationPayload: Record<string, any> = {};
    for (const field of QUOTATION_TOP_LEVEL_FIELDS) {
      if (field in payload) {
        quotationPayload[field] = payload[field];
      }
    }

    quotationPayload.attributes = pickDefined({
      ...existingAttributes,
      basic_info: basicInfo,
      ...(hasSuggestion
        ? {
            ai_suggestion: {
              ...suggestion,
              source: "business_edit_draft",
              sourceDraftId: draft.id,
              updatedAt: new Date().toISOString(),
            },
          }
        : {}),
    });

    const service = new QuotationService(tx);
    if (action.operation === "create") {
      return await service.create(
        {
          ...quotationPayload,
          customer_id: quotationPayload.customer_id,
          title: quotationPayload.title,
          total: 0,
        },
        userId,
      );
    }
    if (!draft.entity_id) {
      throw new Error("business edit draft missing quotation id");
    }
    return await service.update(draft.entity_id, quotationPayload, userId);
  }

  private async applyQuotationTemplate(
    tx: any,
    userId: string,
    action: AiBusinessEditActionDefinition,
    draft: any,
    payload: Record<string, any>,
  ) {
    const service = new QuotationTemplateService(tx);
    if (action.operation === "create") {
      return await service.create(
        {
          name: String(payload.name || ""),
          description:
            payload.description === undefined
              ? undefined
              : String(payload.description || ""),
          scope: payload.scope === "tenant_shared" ? "tenant_shared" : "user_only",
          schema: payload.schema,
        },
        userId,
      );
    }
    if (!draft.entity_id) {
      throw new Error("business edit draft missing quotation template id");
    }
    return await service.update(
      draft.entity_id,
      {
        ...("name" in payload ? { name: String(payload.name || "") } : {}),
        ...("description" in payload
          ? { description: String(payload.description || "") }
          : {}),
        ...("scope" in payload
          ? {
              scope:
                payload.scope === "tenant_shared" ? "tenant_shared" : "user_only",
            }
          : {}),
        ...("schema" in payload ? { schema: payload.schema } : {}),
      },
      userId,
    );
  }

  private async applyPosition(
    tx: any,
    userId: string,
    action: AiBusinessEditActionDefinition,
    draft: any,
    payload: Record<string, any>,
  ) {
    if (action.operation === "create") {
      return await tx.position.create({
        data: {
          user_id: userId,
          name: payload.name,
          type: payload.type || "default",
          level: payload.level || "L1",
          department: payload.department || null,
          is_primary: false,
          start_date: new Date(),
          end_date: payload.end_date || null,
        },
      });
    }
    return await tx.position.update({
      where: { id: draft.entity_id },
      data: {
        ...(payload.name !== undefined ? { name: payload.name } : {}),
        ...(payload.type !== undefined ? { type: payload.type } : {}),
        ...(payload.level !== undefined ? { level: payload.level } : {}),
        ...(payload.department !== undefined
          ? { department: payload.department || null }
          : {}),
        ...(payload.end_date !== undefined
          ? { end_date: payload.end_date }
          : {}),
      },
    });
  }

  private async applyMoldDevelopment(
    tx: any,
    userId: string,
    action: AiBusinessEditActionDefinition,
    draft: any,
    current: any,
    payload: Record<string, any>,
  ) {
    if (action.operation === "create") {
      const developmentNumber = await this.nextPrefixedNumber(
        tx.mold_development,
        "development_number",
        "DEV",
      );
      const record = await tx.mold_development.create({
        data: {
          development_number: developmentNumber,
          stage: payload.stage,
          status: payload.status || "not_started",
          mold_id: payload.mold_id,
          project_id: payload.project_id || null,
          assigned_to_id: payload.assigned_to_id || null,
          planned_start_date: payload.planned_start_date || null,
          planned_end_date: payload.planned_end_date || null,
          actual_start_date: payload.actual_start_date || null,
          actual_end_date: payload.actual_end_date || null,
          progress: payload.progress ?? 0,
          delay_days: payload.delay_days ?? 0,
          issues: payload.issues || [],
          attachments: [],
          notes: payload.notes || null,
          attributes: payload.attributes || {},
        },
      });
      await tx.mold_development_history.create({
        data: {
          development_id: record.id,
          action: "created",
          summary: "Agent 创建开发记录",
          actor_id: userId,
          details: JSON.stringify({
            sourceDraftId: draft.id,
            changedFields: this.changedFields(draft),
          }),
        },
      });
      return record;
    }

    const record = await tx.mold_development.update({
      where: { id: draft.entity_id },
      data: payload,
    });
    await tx.mold_development_history.create({
      data: {
        development_id: draft.entity_id,
        action:
          payload.status && payload.status !== current?.status
            ? "status_changed"
            : "updated",
        summary: "Agent 更新开发记录",
        actor_id: userId,
        details: JSON.stringify({
          sourceDraftId: draft.id,
          changedFields: this.changedFields(draft),
        }),
      },
    });
    return record;
  }

  private async applyMoldModification(
    tx: any,
    userId: string,
    action: AiBusinessEditActionDefinition,
    draft: any,
    current: any,
    payload: Record<string, any>,
  ) {
    if (action.operation === "create") {
      const modificationNumber =
        payload.modification_number ||
        (await this.nextPrefixedNumber(
          tx.mold_modification,
          "modification_number",
          "MOD",
        ));
      const record = await tx.mold_modification.create({
        data: {
          modification_number: modificationNumber,
          reason_type: payload.reason_type,
          reason_description: payload.reason_description,
          mold_id: payload.mold_id,
          development_id: payload.development_id || null,
          assigned_to_id: payload.assigned_to_id || null,
          modification_details: payload.modification_details || [],
          planned_start_date: payload.planned_start_date || null,
          planned_end_date: payload.planned_end_date || null,
          actual_start_date: payload.actual_start_date || null,
          actual_end_date: payload.actual_end_date || null,
          estimated_cost: payload.estimated_cost ?? null,
          actual_cost: payload.actual_cost ?? null,
          status: payload.status || "pending",
          priority: payload.priority ?? 0,
          verification_method: payload.verification_method || null,
          verification_result: payload.verification_result || null,
          attachments: [],
          notes: payload.notes || null,
          technical_requirements: payload.technical_requirements || null,
          quality_standards: payload.quality_standards || null,
          attributes: payload.attributes || {},
        },
      });
      await tx.mold_modification_history.create({
        data: {
          modification_id: record.id,
          action: "created",
          summary: "Agent 创建修模单",
          actor_id: userId,
          details: JSON.stringify({
            sourceDraftId: draft.id,
            changedFields: this.changedFields(draft),
          }),
        },
      });
      return record;
    }

    const record = await tx.mold_modification.update({
      where: { id: draft.entity_id },
      data: payload,
    });
    await tx.mold_modification_history.create({
      data: {
        modification_id: draft.entity_id,
        action:
          payload.status && payload.status !== current?.status
            ? "status_changed"
            : "updated",
        summary: "Agent 更新修模单",
        actor_id: userId,
        details: JSON.stringify({
          sourceDraftId: draft.id,
          changedFields: this.changedFields(draft),
        }),
      },
    });
    return record;
  }

  private async nextPrefixedNumber(model: any, field: string, type: string) {
    const now = new Date();
    const datePart = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
    ].join("");
    const prefix = `${type}-${datePart}-`;
    const latest = await model.findFirst({
      where: { [field]: { startsWith: prefix } },
      orderBy: { [field]: "desc" },
      select: { [field]: true },
    });
    const nextSerial =
      latest?.[field]?.split("-")?.pop()?.replace(/\D/g, "") || "0";
    return `${prefix}${String(Number(nextSerial) + 1).padStart(4, "0")}`;
  }

  private toPrismaPayload(
    action: AiBusinessEditActionDefinition,
    config: AiBusinessEditEntityConfig,
    draft: any,
    current: any,
    userId: string,
  ) {
    const payload: Record<string, any> = {};
    const normalized = asRecord(draft.normalized_payload);
    const fieldMap = new Map(action.fields.map((field) => [field.path, field]));

    for (const [fieldPath, value] of Object.entries(normalized)) {
      const field = fieldMap.get(fieldPath);
      if (!field || field.blocked || field.readonly) continue;
      if (field.valueType === "date") {
        payload[fieldPath] = toDate(value);
      } else {
        payload[fieldPath] = value;
      }
    }

    if (action.operation === "append-note") {
      const note = String(normalized.notes || "").trim();
      const previous = String(current?.notes || "").trim();
      payload.notes = previous ? `${previous}\n\n${note}` : note;
      return payload;
    }

    if (action.entityType === "jobTask" && action.operation === "create") {
      payload.created_by_id = userId;
      payload.task_content = payload.task_content || "";
      payload.product_update_status =
        payload.product_update_status || "pending";
      payload.drawing_upload_status =
        payload.drawing_upload_status || "pending";
      payload.images = [];
    }

    if (
      action.entityType === "recurringTask" &&
      action.operation === "create"
    ) {
      payload.created_by_id = userId;
      payload.recurrence_days = payload.recurrence_days || [];
      payload.reminder_user_ids = payload.reminder_user_ids || [];
      payload.recurrence_interval = payload.recurrence_interval || 1;
      payload.time_of_day = payload.time_of_day || "09:00";
      payload.timezone = payload.timezone || "Asia/Shanghai";
    }

    if (action.entityType === "productAssembly") {
      if (
        payload.parent_product_id &&
        payload.parent_product_id === payload.child_product_id
      ) {
        throw new Error(
          "product assembly parent and child cannot be the same product",
        );
      }
      if (
        action.operation !== "create" &&
        current &&
        (payload.parent_product_id || payload.child_product_id)
      ) {
        const parent = payload.parent_product_id || current.parent_product_id;
        const child = payload.child_product_id || current.child_product_id;
        if (parent === child) {
          throw new Error(
            "product assembly parent and child cannot be the same product",
          );
        }
      }
    }

    if (action.operation !== "create" && config.revisionField) {
      payload[config.revisionField] = { increment: 1 };
    }

    return payload;
  }

  private async maybeCreateVersion(
    tx: any,
    userId: string,
    action: AiBusinessEditActionDefinition,
    record: any,
    draft: any,
  ) {
    const changedFields = this.changedFields(draft);
    if (action.entityType === "mold") {
      await tx.mold_version.create({
        data: {
          mold_id: record.id,
          version: record.current_version || "1.0",
          revision: record.revision || 1,
          change_type: "ai_edit",
          change_description: `Agent ${action.title}`,
          changed_fields: changedFields,
          snapshot_data: record,
          images: record.images || [],
          created_by: userId,
        },
      });
    }
    if (action.entityType === "product") {
      await tx.product_version.create({
        data: {
          product_id: record.id,
          version: record.current_version || "1.0",
          revision: record.revision || 1,
          change_type: "ai_edit",
          change_description: `Agent ${action.title}`,
          changed_fields: changedFields,
          snapshot_data: record,
          images: record.images || [],
          created_by: userId,
        },
      });
    }
  }

  private changedFields(draft: any) {
    const fieldDiff = Array.isArray(draft.field_diff) ? draft.field_diff : [];
    return fieldDiff
      .map((change: any) => change.fieldPath || change.field_path)
      .filter(Boolean);
  }
}
