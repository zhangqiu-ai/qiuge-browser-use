import fs from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import type {
  AiAssetCreate,
  AiAgentApprovalCreate,
  AiAgentApprovalDecision,
  AiAgentRunCreate,
  AiAgentRunUpdate,
  AiAgentStepCreate,
  AiAgentStepUpdate,
  AiAgentWorkflowCreate,
  AiAgentWorkflowRunCreate,
  AiAgentWorkflowUpdate,
  AiMemoryEntryCreate,
  AiMemoryEntryUpdate,
  AiConversationCreate,
  AiConversationUpdate,
  AiMessageCreate,
  AiMessageUpdate,
  AiSkillRunCreate,
  AiSkillRunUpdate,
  AiUsageCreate,
  AiUsageUpdate,
} from "../models/ai";
import {
  AiAssetRepository,
  AiAgentRunRepository,
  AiAgentWorkflowRepository,
  AiConversationRepository,
  AiMemoryRepository,
  AiMessageRepository,
  AiSkillRunRepository,
  AiToolCallRepository,
  AiUsageRepository,
} from "../ai/repositories";
import { CloudToolRegistry } from "../ai/tools";
import {
  AiBusinessEditApplyService,
  AiBusinessEditDraftService,
} from "../ai/edit-actions";
import { getStorageLayout } from "../utils/storagePaths";
import {
  normalizeAiAgentPermissionMode,
  requiresAiToolApproval,
  requiresAiToolApprovalForMode,
  type AiToolCallRequest,
  type AiToolDefinition,
} from "../../../shared/ai";
import {
  buildEntitlementSnapshot,
  DEFAULT_ENTITLEMENT_TIER_KEY,
} from "../../../shared/auth/entitlements";

const sanitizeFileName = (name: string): string =>
  name
    .split("")
    .map((char) => (char.charCodeAt(0) < 32 ? "_" : char))
    .join("")
    .replace(/[<>:"/\\|?*]/g, "_")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120) || "ai-image.png";

const resolveExtension = (mimeType: string): string => {
  if (mimeType.includes("jpeg")) return ".jpg";
  if (mimeType.includes("webp")) return ".webp";
  if (mimeType.includes("gif")) return ".gif";
  return ".png";
};

const DEFAULT_WORKFLOW_BUDGET = {
  maxSteps: 20,
  maxToolCalls: 10,
  maxModelCalls: 20,
  maxRuntimeSeconds: 15 * 60,
  maxStepSeconds: 90,
  dailyRunLimit: 24,
};

export class AiService {
  private prisma: any;
  private conversations: AiConversationRepository;
  private messages: AiMessageRepository;
  private assets: AiAssetRepository;
  private usage: AiUsageRepository;
  private toolCalls: AiToolCallRepository;
  private skillRuns: AiSkillRunRepository;
  private agentRuns: AiAgentRunRepository;
  private agentWorkflows: AiAgentWorkflowRepository;
  private memory: AiMemoryRepository;
  private cloudTools: CloudToolRegistry;
  private businessEditDrafts: AiBusinessEditDraftService;
  private businessEditApply: AiBusinessEditApplyService;

  constructor(prisma: any) {
    this.prisma = prisma;
    this.conversations = new AiConversationRepository(prisma);
    this.messages = new AiMessageRepository(prisma);
    this.assets = new AiAssetRepository(prisma);
    this.usage = new AiUsageRepository(prisma);
    this.toolCalls = new AiToolCallRepository(prisma);
    this.skillRuns = new AiSkillRunRepository(prisma);
    this.agentRuns = new AiAgentRunRepository(prisma);
    this.agentWorkflows = new AiAgentWorkflowRepository(prisma);
    this.memory = new AiMemoryRepository(prisma);
    this.cloudTools = new CloudToolRegistry(prisma);
    this.businessEditDrafts = new AiBusinessEditDraftService(prisma);
    this.businessEditApply = new AiBusinessEditApplyService(prisma);
  }

  getClient(): any {
    return this.prisma;
  }

  private asRecord(value: unknown): Record<string, any> {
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
  }

  private summarizeForAudit(value: unknown): Record<string, any> {
    const record = this.asRecord(value);
    const serialized = JSON.stringify(record);
    if (serialized.length <= 1800) return record;
    return {
      truncated: true,
      preview: serialized.slice(0, 1800),
      originalLength: serialized.length,
    };
  }

  private toolRequiresApproval(tool: AiToolDefinition, mode?: unknown) {
    return requiresAiToolApprovalForMode(tool, mode);
  }

  private isPlanApprovalForTool(approval: any, toolId: string) {
    const metadata = this.asRecord(approval?.metadata);
    const plannedToolIds = Array.isArray(metadata.plannedToolIds)
      ? metadata.plannedToolIds
      : [];
    return (
      metadata.approvalKind === "plan" &&
      plannedToolIds.some((item: unknown) => item === toolId)
    );
  }

  private parseWorkflowTimeOfDay(triggerConfig: Record<string, any>) {
    const value =
      typeof triggerConfig.timeOfDay === "string"
        ? triggerConfig.timeOfDay
        : typeof triggerConfig.time === "string"
          ? triggerConfig.time
          : "09:00";
    const match = value.match(/^(\d{1,2}):(\d{2})$/);
    if (!match) return { hours: 9, minutes: 0 };
    const hours = Math.min(Math.max(Number(match[1]), 0), 23);
    const minutes = Math.min(Math.max(Number(match[2]), 0), 59);
    return { hours, minutes };
  }

  private getWorkflowScheduleType(triggerConfig: Record<string, any>) {
    return String(
      triggerConfig.scheduleType ||
        triggerConfig.frequency ||
        triggerConfig.type ||
        "daily",
    );
  }

  private computeNextWorkflowRunAt(
    triggerType: string | undefined,
    triggerConfigValue: unknown,
    after = new Date(),
  ): string | null {
    if (triggerType !== "schedule") return null;
    const triggerConfig = this.asRecord(triggerConfigValue);
    const startAt =
      typeof triggerConfig.startAt === "string"
        ? new Date(triggerConfig.startAt)
        : null;
    if (startAt && Number.isFinite(startAt.getTime()) && startAt > after) {
      return startAt.toISOString();
    }

    const scheduleType = this.getWorkflowScheduleType(triggerConfig);
    if (scheduleType === "interval" || scheduleType === "custom-interval") {
      const intervalMinutes = Math.max(
        Number(
          triggerConfig.intervalMinutes ||
            Number(triggerConfig.intervalHours || 0) * 60 ||
            60,
        ),
        5,
      );
      return new Date(
        after.getTime() + intervalMinutes * 60 * 1000,
      ).toISOString();
    }

    const { hours, minutes } = this.parseWorkflowTimeOfDay(triggerConfig);
    const weeklyDays = Array.isArray(triggerConfig.daysOfWeek)
      ? triggerConfig.daysOfWeek
          .map((day: unknown) => Number(day))
          .filter(
            (day: number) => Number.isInteger(day) && day >= 0 && day <= 6,
          )
      : [];
    const allowedDays =
      scheduleType === "weekly" && weeklyDays.length
        ? new Set(weeklyDays)
        : null;

    for (let offset = 0; offset < 14; offset += 1) {
      const candidate = new Date(after);
      candidate.setDate(after.getDate() + offset);
      candidate.setHours(hours, minutes, 0, 0);
      if (candidate <= after) continue;
      if (allowedDays && !allowedDays.has(candidate.getDay())) continue;
      return candidate.toISOString();
    }

    return new Date(after.getTime() + 24 * 60 * 60 * 1000).toISOString();
  }

  private withWorkflowScheduleDefaults(
    input: Record<string, any>,
    previous?: Record<string, any>,
  ) {
    const merged = { ...(previous || {}), ...input };
    const scheduleRelevant = [
      "enabled",
      "trigger_type",
      "trigger_config",
      "status",
      "next_run_at",
    ].some((key) => input[key] !== undefined);
    if (!scheduleRelevant) return input;

    if (
      merged.enabled &&
      merged.status !== "paused" &&
      merged.status !== "archived" &&
      merged.trigger_type === "schedule"
    ) {
      if (input.next_run_at === undefined) {
        return {
          ...input,
          next_run_at: this.computeNextWorkflowRunAt(
            merged.trigger_type,
            merged.trigger_config,
          ),
        };
      }
      return input;
    }

    return {
      ...input,
      next_run_at: null,
    };
  }

  private workflowBudget(value: unknown) {
    return {
      ...DEFAULT_WORKFLOW_BUDGET,
      ...this.asRecord(value),
    };
  }

  private async assertWorkflowRunBudget(
    userId: string,
    workflowId: string,
    budget: Record<string, any>,
  ) {
    const dailyRunLimit = Number(budget.dailyRunLimit);
    if (!Number.isFinite(dailyRunLimit) || dailyRunLimit <= 0) return;

    const dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);
    const runCount = await this.prisma.ai_agent_workflow_run.count({
      where: {
        user_id: userId,
        workflow_id: workflowId,
        created_at: { gte: dayStart },
      },
    });
    if (runCount >= dailyRunLimit) {
      throw new Error("agent workflow exceeded daily run budget");
    }
  }

  private assertNoWorkflowSelfTrigger(
    workflowId: string,
    triggerSource: string,
    payloadValue: unknown,
    metadataValue: unknown,
  ) {
    if (triggerSource !== "event") return;
    const payload = this.asRecord(payloadValue);
    const metadata = this.asRecord(metadataValue);
    const sourceWorkflowId =
      payload.sourceWorkflowId ||
      payload.workflowId ||
      metadata.sourceWorkflowId ||
      metadata.workflowId;
    if (sourceWorkflowId === workflowId) {
      throw new Error("agent workflow self-trigger loop blocked");
    }
  }

  private async resolveApprovedToolCall(
    userId: string,
    toolId: string,
    metadata: Record<string, any>,
  ) {
    const approvalId =
      typeof metadata.approvalId === "string" ? metadata.approvalId : null;
    const runId = typeof metadata.runId === "string" ? metadata.runId : null;
    const workflowId =
      typeof metadata.workflowId === "string" ? metadata.workflowId : null;
    const validExpiry = [
      { expires_at: null },
      { expires_at: { gt: new Date() } },
    ];
    if (approvalId) {
      const approval = await this.prisma.ai_agent_approval.findFirst({
        where: {
          id: approvalId,
          user_id: userId,
          status: "approved",
          OR: validExpiry,
        },
      });
      if (
        approval &&
        (approval.tool_id === toolId ||
          this.isPlanApprovalForTool(approval, toolId))
      ) {
        return approval;
      }
    }
    if (runId) {
      const approval = await this.prisma.ai_agent_approval.findFirst({
        where: {
          run_id: runId,
          user_id: userId,
          tool_id: toolId,
          scope: "run",
          status: "approved",
          OR: validExpiry,
        },
        orderBy: { decided_at: "desc" },
      });
      if (approval) return approval;
      const planApproval = await this.prisma.ai_agent_approval.findFirst({
        where: {
          run_id: runId,
          user_id: userId,
          tool_id: null,
          scope: "run",
          status: "approved",
          OR: validExpiry,
        },
        orderBy: { decided_at: "desc" },
      });
      if (this.isPlanApprovalForTool(planApproval, toolId)) {
        return planApproval;
      }
    }
    if (workflowId) {
      const approval = await this.prisma.ai_agent_approval.findFirst({
        where: {
          workflow_id: workflowId,
          user_id: userId,
          tool_id: toolId,
          scope: "workflow",
          status: "approved",
          OR: validExpiry,
        },
        orderBy: { decided_at: "desc" },
      });
      if (approval) return approval;
      const planApproval = await this.prisma.ai_agent_approval.findFirst({
        where: {
          workflow_id: workflowId,
          user_id: userId,
          tool_id: null,
          scope: "workflow",
          status: "approved",
          OR: validExpiry,
        },
        orderBy: { decided_at: "desc" },
      });
      if (this.isPlanApprovalForTool(planApproval, toolId)) {
        return planApproval;
      }
    }
    return await this.prisma.ai_agent_approval.findFirst({
      where: {
        id: approvalId || "__missing__",
        user_id: userId,
        tool_id: toolId,
        status: "approved",
        OR: validExpiry,
      },
    });
  }

  private async createApprovalForToolCall(
    userId: string,
    metadata: Record<string, any>,
    tool: AiToolDefinition,
    toolCallId: string,
    toolInput: Record<string, any> = {},
  ) {
    const runId = typeof metadata.runId === "string" ? metadata.runId : null;
    if (!runId) return null;
    return await this.agentRuns.createApproval(userId, {
      run_id: runId,
      step_id: null,
      workflow_id:
        typeof metadata.workflowId === "string" ? metadata.workflowId : null,
      tool_call_id: toolCallId,
      tool_id: tool.id,
      status: "pending",
      scope: "once",
      risk_level: tool.riskLevel || "read-sensitive",
      input_summary:
        typeof metadata.inputSummary === "string"
          ? metadata.inputSummary
          : `工具 ${tool.name} 请求执行，需要用户确认。`,
      impact_summary:
        typeof metadata.impactSummary === "string"
          ? metadata.impactSummary
          : tool.description,
      expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
      metadata: {
        approvalKind:
          typeof metadata.approvalKind === "string"
            ? metadata.approvalKind
            : null,
        localStepId:
          typeof metadata.stepId === "string" ? metadata.stepId : null,
        businessEditDraftId:
          tool.id === "applyBusinessEditDraft" &&
          typeof toolInput.draftId === "string"
            ? toolInput.draftId
            : null,
        draftApplySource:
          typeof metadata.draftApplySource === "string"
            ? metadata.draftApplySource
            : null,
        allowedApprovalScopes: tool.allowedApprovalScopes || ["once"],
        permissions: tool.permissions,
        moduleKeys: tool.moduleKeys || [],
      },
    });
  }

  async listConversations(userId: string, includeArchived = false) {
    return await this.conversations.listByUser(userId, includeArchived);
  }

  async getConversation(userId: string, conversationId: string) {
    return await this.conversations.getByUser(userId, conversationId);
  }

  async createConversation(userId: string, data: AiConversationCreate) {
    return await this.conversations.create(userId, data);
  }

  async updateConversation(
    userId: string,
    conversationId: string,
    data: AiConversationUpdate,
  ) {
    return await this.conversations.update(userId, conversationId, data);
  }

  async deleteConversation(userId: string, conversationId: string) {
    return await this.conversations.delete(userId, conversationId);
  }

  async createUsageRecord(userId: string, data: AiUsageCreate) {
    return await this.usage.create(userId, {
      ...data,
      status: data.status || "started",
    });
  }

  async updateUsageRecord(userId: string, id: string, data: AiUsageUpdate) {
    return await this.usage.updateByUser(userId, id, data);
  }

  async createSkillRun(userId: string, data: AiSkillRunCreate) {
    return await this.skillRuns.createReserved(userId, {
      ...data,
      status: data.status || "started",
    });
  }

  async updateSkillRun(userId: string, id: string, data: AiSkillRunUpdate) {
    return await this.skillRuns.updateByUser(userId, id, data);
  }

  listToolDefinitions() {
    const data = this.cloudTools.listDefinitions();
    return { data, count: data.length };
  }

  private async getUserEntitlementModuleKeys(
    userId: string,
  ): Promise<string[] | null> {
    const user = await this.prisma.user
      .findUnique({
        where: { id: userId },
        select: { identity_source: true },
      })
      .catch(() => null);
    if (user?.identity_source !== "cloud") return null;

    const membershipCache = await this.prisma.workspace_membership_cache
      .findUnique({
        where: { user_id: userId },
        select: { offline_payload: true },
      })
      .catch(() => null);
    const payload = this.asRecord(membershipCache?.offline_payload);
    const entitlement =
      payload.entitlement &&
      typeof payload.entitlement === "object" &&
      !Array.isArray(payload.entitlement)
        ? payload.entitlement
        : null;

    return buildEntitlementSnapshot({
      tierKey: entitlement?.tierKey || DEFAULT_ENTITLEMENT_TIER_KEY,
      moduleAllowKeys: entitlement?.moduleAllowKeys,
      moduleDenyKeys: entitlement?.moduleDenyKeys,
    }).effectiveModuleKeys;
  }

  async getEnabledBusinessEditModuleKeys(userId?: string) {
    if (userId) {
      const entitlementModuleKeys =
        await this.getUserEntitlementModuleKeys(userId);
      if (entitlementModuleKeys) {
        return entitlementModuleKeys;
      }
    }

    const rows = await this.prisma.system_module_state
      .findMany({
        where: { enabled: true },
        select: { module_key: true },
      })
      .catch(() => []);
    return rows.map((row: any) => row.module_key).filter(Boolean);
  }

  listBusinessEditActions(
    context: {
      permissions?: string[];
      enabledModuleKeys?: string[];
      isAdmin?: boolean;
      isSuperuser?: boolean;
    },
    filters: {
      entityType?: string;
      operation?: string;
      moduleKey?: string;
    } = {},
  ) {
    return this.businessEditDrafts.listActions(context, filters);
  }

  getBusinessEditSchema(
    actionId: string,
    context: {
      permissions?: string[];
      enabledModuleKeys?: string[];
      isAdmin?: boolean;
      isSuperuser?: boolean;
    },
  ) {
    return this.businessEditDrafts.getSchema(actionId, context);
  }

  async resolveBusinessEntity(
    input: Record<string, any>,
    context: {
      permissions?: string[];
      enabledModuleKeys?: string[];
      isAdmin?: boolean;
      isSuperuser?: boolean;
    },
  ) {
    return await this.businessEditDrafts.resolveEntity(input as any, context);
  }

  async listBusinessEditDrafts(
    userId: string,
    filters: {
      status?: string;
      entity_type?: string;
      run_id?: string;
      created_from?: string;
      created_to?: string;
      limit?: number;
    } = {},
  ) {
    return await this.businessEditDrafts.listDrafts(userId, filters);
  }

  async getBusinessEditDraft(userId: string, draftId: string) {
    return await this.businessEditDrafts.getDraft(userId, draftId);
  }

  async prepareBusinessEditDraft(
    userId: string,
    input: Record<string, any>,
    context: {
      permissions?: string[];
      enabledModuleKeys?: string[];
      isAdmin?: boolean;
      isSuperuser?: boolean;
    },
  ) {
    return await this.businessEditDrafts.prepareDraft(userId, input, context);
  }

  async previewBusinessEditDraft(
    userId: string,
    draftId: string,
    context: {
      permissions?: string[];
      enabledModuleKeys?: string[];
      isAdmin?: boolean;
      isSuperuser?: boolean;
    },
  ) {
    return await this.businessEditDrafts.previewDraft(userId, draftId, context);
  }

  async updateBusinessEditDraft(
    userId: string,
    draftId: string,
    input: Record<string, any>,
    context: {
      permissions?: string[];
      enabledModuleKeys?: string[];
      isAdmin?: boolean;
      isSuperuser?: boolean;
    },
  ) {
    return await this.businessEditDrafts.updateDraft(
      userId,
      draftId,
      input,
      context,
    );
  }

  async applyBusinessEditDraft(
    userId: string,
    draftId: string,
    input: Record<string, any>,
    context: {
      permissions?: string[];
      enabledModuleKeys?: string[];
      isAdmin?: boolean;
      isSuperuser?: boolean;
    },
  ) {
    return await this.businessEditApply.applyDraft(userId, draftId, {
      ...context,
      approvalId:
        typeof input.approvalId === "string" ? input.approvalId : null,
      idempotencyKey:
        typeof input.idempotencyKey === "string" ? input.idempotencyKey : null,
    });
  }

  async callTool(
    userId: string,
    request: AiToolCallRequest,
    context: {
      permissions?: string[];
      isAdmin?: boolean;
      isSuperuser?: boolean;
    } = {},
  ) {
    const tool = this.cloudTools.getDefinition(request.toolId);
    if (!tool) {
      throw new Error("tool not found");
    }
    const metadata = this.asRecord(request.metadata);
    const agentPermissionMode = normalizeAiAgentPermissionMode(
      metadata.agentPermissionMode,
    );
    const requiresConfirmation = this.toolRequiresApproval(
      tool,
      agentPermissionMode,
    );
    let approval = await this.resolveApprovedToolCall(
      userId,
      request.toolId,
      metadata,
    );
    const toolCall = await this.toolCalls.createReserved(userId, {
      tool_id: request.toolId,
      execution_mode: request.executionMode || "byok-local",
      status: "running",
      input: this.summarizeForAudit(request.input || {}),
      requires_confirmation: requiresConfirmation,
      metadata: {
        runId: metadata.runId,
        stepId: metadata.stepId,
        approvalId: approval?.id || metadata.approvalId || null,
        riskLevel: tool.riskLevel || "read-public",
        permissions: tool.permissions,
        moduleKeys: tool.moduleKeys || [],
      },
    });
    if (
      !approval &&
      agentPermissionMode === "full-access" &&
      requiresAiToolApproval(tool) &&
      typeof metadata.runId === "string"
    ) {
      approval = await this.agentRuns.createApproval(userId, {
        run_id: metadata.runId,
        step_id: null,
        workflow_id:
          typeof metadata.workflowId === "string" ? metadata.workflowId : null,
        tool_call_id: toolCall.id,
        tool_id: tool.id,
        status: "approved",
        scope: "once",
        risk_level: tool.riskLevel || "read-sensitive",
        input_summary:
          typeof metadata.inputSummary === "string"
            ? metadata.inputSummary
            : `工具 ${tool.name} 已按全权模式自动允许。`,
        impact_summary:
          typeof metadata.impactSummary === "string"
            ? metadata.impactSummary
            : tool.description,
        expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
        metadata: {
          approvalKind: "agent-permission-mode",
          agentPermissionMode,
          localStepId:
            typeof metadata.stepId === "string" ? metadata.stepId : null,
          businessEditDraftId:
            tool.id === "applyBusinessEditDraft" &&
            typeof request.input?.draftId === "string"
              ? request.input.draftId
              : null,
          permissions: tool.permissions,
          moduleKeys: tool.moduleKeys || [],
        },
      });
    }

    try {
      const result = await this.cloudTools.callTool(request, {
        userId,
        permissions: context.permissions || [],
        enabledModuleKeys: await this.getEnabledBusinessEditModuleKeys(userId),
        isAdmin: context.isAdmin,
        isSuperuser: context.isSuperuser,
        approved: Boolean(approval),
        approvalId: approval?.id || null,
        runId: typeof metadata.runId === "string" ? metadata.runId : null,
        workflowId:
          typeof metadata.workflowId === "string" ? metadata.workflowId : null,
        toolCallId: toolCall.id,
        agentPermissionMode,
      });
      if (result.status === "waiting_confirmation") {
        const approvalRecord = await this.createApprovalForToolCall(
          userId,
          metadata,
          tool,
          toolCall.id,
          this.asRecord(request.input),
        );
        await this.toolCalls.updateByUser(userId, toolCall.id, {
          status: "waiting_confirmation",
          output: this.summarizeForAudit(result.output || {}),
          metadata: {
            ...toolCall.metadata,
            approvalId: approvalRecord?.id || null,
          },
        });
        return {
          ...result,
          toolCallId: toolCall.id,
          approvalId: approvalRecord?.id || null,
          output: {
            ...(this.asRecord(result.output) || {}),
            toolCallId: toolCall.id,
            approvalId: approvalRecord?.id || null,
          },
        };
      }

      await this.toolCalls.updateByUser(userId, toolCall.id, {
        status: result.success ? "completed" : "failed",
        output: this.summarizeForAudit(result.output || {}),
        error: result.error || null,
        confirmed_at: approval ? new Date() : undefined,
      });
      return {
        ...result,
        toolCallId: toolCall.id,
      };
    } catch (error: any) {
      await this.toolCalls.updateByUser(userId, toolCall.id, {
        status: "failed",
        output: {},
        error: error?.message || "tool call failed",
      });
      throw error;
    }
  }

  async listAgentRuns(
    userId: string,
    filters: {
      status?: string;
      trigger_source?: string;
      conversation_id?: string;
      workflow_id?: string;
      limit?: number;
    } = {},
  ) {
    const data = await this.agentRuns.listByUser(userId, filters);
    return {
      data,
      count: data.length,
    };
  }

  async getAgentRun(userId: string, runId: string) {
    return await this.agentRuns.getByUser(userId, runId);
  }

  async createAgentRun(userId: string, data: AiAgentRunCreate) {
    return await this.agentRuns.create(userId, data);
  }

  async updateAgentRun(userId: string, runId: string, data: AiAgentRunUpdate) {
    const run = await this.agentRuns.updateByUser(userId, runId, data);
    if (["cancelled", "failed", "expired"].includes(String(data.status))) {
      await this.prisma.ai_agent_approval
        .updateMany({
          where: { run_id: runId, user_id: userId, status: "pending" },
          data: {
            status: "cancelled",
            decision_note: data.error || `run ${data.status}`,
            decided_at: new Date(),
          },
        })
        .catch(() => undefined);
      await this.prisma.ai_tool_call
        .updateMany({
          where: {
            user_id: userId,
            status: "waiting_confirmation",
            metadata: { contains: runId },
          },
          data: {
            status: "cancelled",
            error: data.error || `run ${data.status}`,
          },
        })
        .catch(() => undefined);
    }
    if (run.workflow_run_id && data.status) {
      await this.agentWorkflows.updateWorkflowRunByWorkflowRunId(
        run.workflow_run_id,
        {
          status: data.status,
          error: data.error ?? null,
          started_at: data.started_at,
          completed_at: data.completed_at,
          metadata: {
            ...(this.asRecord(run.metadata) || {}),
            mirroredFromAgentRun: true,
          },
        },
      );
    }
    return run;
  }

  async createAgentStep(userId: string, data: AiAgentStepCreate) {
    return await this.agentRuns.createStep(userId, data);
  }

  async updateAgentStep(
    userId: string,
    stepId: string,
    data: AiAgentStepUpdate,
  ) {
    return await this.agentRuns.updateStepByUser(userId, stepId, data);
  }

  async createAgentApproval(userId: string, data: AiAgentApprovalCreate) {
    return await this.agentRuns.createApproval(userId, data);
  }

  async decideAgentApproval(
    userId: string,
    approvalId: string,
    data: AiAgentApprovalDecision,
  ) {
    const approval = await this.agentRuns.decideApproval(
      userId,
      approvalId,
      data,
    );
    const status = data.status;
    const approvalMetadata = this.asRecord(approval.metadata);
    if (approval.tool_call_id) {
      await this.toolCalls
        .updateByUser(userId, approval.tool_call_id, {
          status:
            status === "approved"
              ? "approved"
              : status === "rejected"
                ? "rejected"
                : "cancelled",
          error:
            status === "approved"
              ? null
              : data.decision_note || "tool approval rejected",
          confirmed_at: status === "approved" ? new Date() : undefined,
          metadata: {
            ...(this.asRecord(approval.metadata) || {}),
            approvalId: approval.id,
            approvalScope: data.scope || approval.scope,
            approvalStatus: status,
          },
        })
        .catch((error: any) => {
          console.warn("[AiService] Failed to update approved tool call", {
            approvalId,
            toolCallId: approval.tool_call_id,
            error: error?.message || error,
          });
        });
    }

    const shouldContinueAfterToolRejection =
      status === "rejected" &&
      approvalMetadata.approvalKind !== "plan" &&
      Boolean(approval.tool_id || approval.tool_call_id);

    if (approval.step_id && status !== "approved") {
      await this.agentRuns
        .updateStepByUser(userId, approval.step_id, {
          status: shouldContinueAfterToolRejection ? "skipped" : "cancelled",
          error: data.decision_note || "approval rejected",
          completed_at: new Date().toISOString(),
        })
        .catch(() => undefined);
    }

    if (status === "approved") {
      const run = await this.agentRuns.getByUser(userId, approval.run_id);
      await this.agentRuns
        .updateByUser(userId, approval.run_id, {
          status: "queued",
          error: null,
          completed_at: null,
          metadata: {
            ...(this.asRecord(run.metadata) || {}),
            approvedToolId: approval.tool_id || null,
            approvalId: approval.id,
            approvalScope: data.scope || approval.scope,
            waitingResume: true,
            ...(approvalMetadata.approvalKind === "plan"
              ? {
                  planApproved: true,
                  planApprovalId: approval.id,
                  approvedPlanToolIds: Array.isArray(
                    approvalMetadata.plannedToolIds,
                  )
                    ? approvalMetadata.plannedToolIds
                    : [],
                }
              : {}),
          },
        })
        .catch(() => undefined);
    } else if (shouldContinueAfterToolRejection) {
      const run = await this.agentRuns.getByUser(userId, approval.run_id);
      await this.agentRuns
        .updateByUser(userId, approval.run_id, {
          status: "queued",
          error: null,
          completed_at: null,
          metadata: {
            ...(this.asRecord(run.metadata) || {}),
            rejectedToolId: approval.tool_id || null,
            rejectedToolCallId: approval.tool_call_id || null,
            rejectedApprovalId: approval.id,
            rejectedToolObservation:
              data.decision_note || "用户拒绝了该工具调用。",
            waitingResume: true,
          },
        })
        .catch(() => undefined);
    } else {
      await this.agentRuns
        .updateByUser(userId, approval.run_id, {
          status: "cancelled",
          error: data.decision_note || "approval rejected",
          completed_at: new Date().toISOString(),
        })
        .catch(() => undefined);
    }

    return approval;
  }

  async listPendingAgentApprovals(userId: string, limit?: number) {
    const data = await this.agentRuns.listPendingApprovals(userId, limit);
    return { data, count: data.length };
  }

  async listAgentWorkflows(
    userId: string,
    filters: { status?: string; enabled?: boolean; limit?: number } = {},
  ) {
    const data = await this.agentWorkflows.listByUser(userId, filters);
    return { data, count: data.length };
  }

  async getAgentWorkflow(userId: string, workflowId: string) {
    return await this.agentWorkflows.getByUser(userId, workflowId);
  }

  async createAgentWorkflow(userId: string, data: AiAgentWorkflowCreate) {
    return await this.agentWorkflows.create(
      userId,
      this.withWorkflowScheduleDefaults(data as Record<string, any>),
    );
  }

  async updateAgentWorkflow(
    userId: string,
    workflowId: string,
    data: AiAgentWorkflowUpdate,
  ) {
    const existing = await this.agentWorkflows.getByUser(userId, workflowId);
    return await this.agentWorkflows.updateByUser(
      userId,
      workflowId,
      this.withWorkflowScheduleDefaults(data as Record<string, any>, existing),
    );
  }

  async deleteAgentWorkflow(userId: string, workflowId: string) {
    return await this.agentWorkflows.deleteByUser(userId, workflowId);
  }

  async createAgentWorkflowRun(userId: string, data: AiAgentWorkflowRunCreate) {
    const workflow = await this.agentWorkflows.getByUser(
      userId,
      data.workflow_id,
    );
    const triggerSource = data.trigger_source || "manual";
    if (
      triggerSource !== "manual" &&
      (!workflow.enabled || workflow.status !== "active")
    ) {
      throw new Error("agent workflow is not active");
    }
    const budget = this.workflowBudget(workflow.execution_budget);
    await this.assertWorkflowRunBudget(userId, workflow.id, budget);
    this.assertNoWorkflowSelfTrigger(
      workflow.id,
      triggerSource,
      data.trigger_payload,
      data.metadata,
    );

    const workflowRun = await this.agentWorkflows.createWorkflowRun(userId, {
      ...data,
      status: data.status || "queued",
      trigger_source: triggerSource,
    });
    const workflowMetadata = this.asRecord(workflow.metadata);
    const run = await this.agentRuns.create(userId, {
      workflow_id: workflow.id,
      workflow_run_id: workflowRun.id,
      title: workflow.name,
      agent_id: workflow.agent_id,
      capability: workflow.capability,
      execution_mode:
        typeof workflow.metadata?.executionMode === "string"
          ? workflow.metadata.executionMode
          : "byok-local",
      trigger_source: triggerSource === "event" ? "event" : "workflow",
      status: "queued",
      budget,
      workspace_id:
        typeof workflowMetadata.workspaceId === "string"
          ? workflowMetadata.workspaceId
          : null,
      server_profile_id:
        typeof workflowMetadata.serverProfileId === "string"
          ? workflowMetadata.serverProfileId
          : null,
      input: {
        workflowInput: workflow.input_template || {},
        triggerPayload: data.trigger_payload || {},
      },
      metadata: {
        ...(workflowMetadata || {}),
        workflowId: workflow.id,
        workflowRunId: workflowRun.id,
        workflowTriggerSource: triggerSource,
        allowedToolIds: Array.isArray(workflow.tool_scope)
          ? workflow.tool_scope
          : [],
        approvalPolicy: workflow.approval_policy || {},
        notificationPolicy: workflow.notification_policy || {},
        backgroundRun: true,
        queuedForAgentRuntime: true,
      },
      expires_at: new Date(
        Date.now() + Math.max(Number(budget.maxRuntimeSeconds || 0), 60) * 1000,
      ).toISOString(),
    });
    const linkedWorkflowRun =
      await this.agentWorkflows.updateWorkflowRunByWorkflowRunId(
        workflowRun.id,
        {
          run_id: run.id,
          status: run.status,
          metadata: {
            ...(this.asRecord(workflowRun.metadata) || {}),
            agentRunId: run.id,
          },
        },
      );

    const nextRunAt =
      workflow.trigger_type === "schedule"
        ? this.computeNextWorkflowRunAt(
            workflow.trigger_type,
            workflow.trigger_config,
          )
        : workflow.next_run_at;
    await this.agentWorkflows.updateByUser(userId, workflow.id, {
      last_run_at: new Date().toISOString(),
      next_run_at: nextRunAt,
    });

    return {
      ...linkedWorkflowRun,
      agent_run: run,
    };
  }

  async listAgentWorkflowRuns(
    userId: string,
    workflowId: string,
    limit?: number,
  ) {
    const data = await this.agentWorkflows.listWorkflowRuns(
      userId,
      workflowId,
      limit,
    );
    return { data, count: data.length };
  }

  async createDueAgentWorkflowRuns(limit = 20) {
    const workflows = await this.agentWorkflows.listDueScheduledWorkflows(
      new Date(),
      limit,
    );
    const results = [];
    for (const workflow of workflows) {
      try {
        results.push(
          await this.createAgentWorkflowRun(workflow.user_id, {
            workflow_id: workflow.id,
            trigger_source: "schedule",
            trigger_payload: {
              scheduledAt: workflow.next_run_at,
            },
            metadata: {
              scheduler: "local-server",
            },
          }),
        );
      } catch (error: any) {
        console.error("[AiService] Failed to create due workflow run", {
          workflowId: workflow.id,
          error: error?.message || error,
        });
      }
    }
    return { data: results, count: results.length };
  }

  async triggerAgentWorkflowEvent(
    userId: string,
    eventType: string,
    payload: Record<string, any> = {},
  ) {
    const workflows = await this.agentWorkflows.listEventWorkflows(
      userId,
      eventType,
    );
    const results = [];
    for (const workflow of workflows) {
      results.push(
        await this.createAgentWorkflowRun(userId, {
          workflow_id: workflow.id,
          trigger_source: "event",
          trigger_payload: {
            eventType,
            ...payload,
          },
          metadata: {
            eventType,
          },
        }),
      );
    }
    return { data: results, count: results.length };
  }

  async listMemoryEntries(
    userId: string,
    filters: {
      status?: string;
      category?: string;
      workspace_id?: string;
      server_profile_id?: string;
      limit?: number;
    } = {},
  ) {
    const data = await this.memory.listByUser(userId, filters);
    return { data, count: data.length };
  }

  private assertMemoryContentAllowed(data: AiMemoryEntryCreate) {
    const text = String(data.content_text || "");
    if (
      /(api\s*key|apikey|secret|password|passwd|token|验证码|密码|密钥|短期租约|sk-[a-z0-9_-]{12,})/i.test(
        text,
      )
    ) {
      throw new Error("sensitive memory content is not allowed");
    }
  }

  async createMemoryEntry(userId: string, data: AiMemoryEntryCreate) {
    this.assertMemoryContentAllowed(data);
    return await this.memory.create(userId, data);
  }

  async updateMemoryEntry(
    userId: string,
    memoryId: string,
    data: AiMemoryEntryUpdate,
  ) {
    return await this.memory.updateByUser(userId, memoryId, data);
  }

  async confirmMemoryEntry(userId: string, memoryId: string) {
    return await this.memory.confirmByUser(userId, memoryId);
  }

  async deleteMemoryEntry(userId: string, memoryId: string) {
    return await this.memory.deleteByUser(userId, memoryId);
  }

  async createMessage(userId: string, data: AiMessageCreate) {
    await this.conversations.assertOwner(userId, data.conversation_id);
    const message = await this.messages.create(data);
    await this.conversations.touch(data.conversation_id);
    return message;
  }

  async updateMessage(
    userId: string,
    messageId: string,
    data: AiMessageUpdate,
  ) {
    const existing = await this.messages.findWithConversation(messageId);
    if (!existing || existing.conversation.user_id !== userId) {
      throw new Error("message not found");
    }

    if (data.truncate_after) {
      await this.messages.deleteAfter(existing);
    }

    const message = await this.messages.update(
      messageId,
      this.messages.buildUpdateData(data),
    );
    await this.conversations.touch(existing.conversation_id);
    return message;
  }

  async storeGeneratedAsset(
    userId: string,
    input: Omit<AiAssetCreate, "file_name" | "mime_type" | "relative_path"> & {
      file?: Express.Multer.File;
      file_name?: string;
      mime_type?: string;
    },
  ) {
    await this.conversations.assertOwner(userId, input.conversation_id);
    if (input.message_id) {
      await this.messages.assertOwner(userId, input.message_id);
    }
    if (!input.file) {
      throw new Error("asset file is required");
    }

    const mimeType = input.mime_type || input.file.mimetype || "image/png";
    const extension =
      path.extname(input.file.originalname || "") || resolveExtension(mimeType);
    const safeName = sanitizeFileName(
      input.file_name || `ai-image-${Date.now()}${extension}`,
    );
    const date = new Date();
    const datePath = [
      String(date.getFullYear()),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("/");
    const relativePath = path.posix.join(
      datePath,
      `${randomUUID()}-${safeName}`,
    );
    const storageRoot = getStorageLayout().aiAssets;
    const absolutePath = path.resolve(storageRoot, relativePath);
    if (!absolutePath.startsWith(path.resolve(storageRoot))) {
      throw new Error("invalid asset path");
    }

    await fs.mkdir(path.dirname(absolutePath), { recursive: true });
    await fs.writeFile(absolutePath, input.file.buffer);

    const asset = await this.assets.create(userId, {
      conversation_id: input.conversation_id,
      message_id: input.message_id || null,
      asset_type: input.asset_type || "image",
      mime_type: mimeType,
      file_name: safeName,
      relative_path: relativePath,
      prompt: input.prompt || null,
      provider_id: input.provider_id || null,
      model: input.model || null,
      metadata: input.metadata || {},
    });
    await this.conversations.touch(input.conversation_id);
    return asset;
  }

  async listAssets(
    userId: string,
    options: {
      assetType?: string;
      source?: "generated" | "uploaded";
      limit?: number;
    } = {},
  ) {
    return await this.assets.listByUser(userId, options);
  }

  async getAsset(userId: string, assetId: string) {
    return await this.assets.getByUser(userId, assetId);
  }

  async resolveAssetPath(userId: string, assetId: string) {
    const asset = await this.getAsset(userId, assetId);
    const storageRoot = path.resolve(getStorageLayout().aiAssets);
    const absolutePath = path.resolve(storageRoot, asset.relative_path);
    if (!absolutePath.startsWith(storageRoot)) {
      throw new Error("invalid asset path");
    }
    return { asset, absolutePath };
  }

  async deleteAsset(userId: string, assetId: string) {
    const asset = await this.getAsset(userId, assetId);
    const storageRoot = path.resolve(getStorageLayout().aiAssets);
    const absolutePath = path.resolve(storageRoot, asset.relative_path);
    if (!absolutePath.startsWith(storageRoot)) {
      throw new Error("invalid asset path");
    }

    await this.assets.deleteById(asset.id);
    await fs.unlink(absolutePath).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== "ENOENT") {
        console.warn("Failed to delete AI asset file", {
          assetId,
          path: absolutePath,
          error: error.message,
        });
      }
    });
    await this.conversations.touch(asset.conversation_id);
    return { message: "asset deleted" };
  }
}
