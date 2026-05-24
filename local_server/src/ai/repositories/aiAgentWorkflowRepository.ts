import {
  normalizeJsonFields,
  normalizeJsonRecords,
  toDate,
} from "./jsonRecordHelpers";

const WORKFLOW_JSON_FIELDS = [
  "trigger_config",
  "input_template",
  "tool_scope",
  "execution_budget",
  "approval_policy",
  "notification_policy",
  "metadata",
];
const WORKFLOW_RUN_JSON_FIELDS = ["trigger_payload", "metadata"];

const normalizeWorkflow = (record: any) =>
  normalizeJsonFields(record, WORKFLOW_JSON_FIELDS);

const normalizeWorkflowRun = (record: any) =>
  normalizeJsonFields(record, WORKFLOW_RUN_JSON_FIELDS);

const buildWorkflowData = (userId: string, input: Record<string, any>) => ({
  user_id: userId,
  name: input.name,
  description: input.description ?? null,
  enabled: Boolean(input.enabled),
  trigger_type: input.trigger_type || "manual",
  trigger_config: input.trigger_config || {},
  agent_id: input.agent_id,
  capability: input.capability,
  input_template: input.input_template || {},
  tool_scope: input.tool_scope || [],
  risk_level: input.risk_level || "read-public",
  execution_budget: input.execution_budget || {},
  approval_policy: input.approval_policy || {},
  notification_policy: input.notification_policy || {},
  status: input.status || "active",
  last_run_at: toDate(input.last_run_at),
  next_run_at: toDate(input.next_run_at),
  metadata: input.metadata || {},
});

const buildWorkflowUpdateData = (input: Record<string, any>) => {
  const data: Record<string, any> = {};
  for (const key of [
    "name",
    "description",
    "enabled",
    "trigger_type",
    "trigger_config",
    "agent_id",
    "capability",
    "input_template",
    "tool_scope",
    "risk_level",
    "execution_budget",
    "approval_policy",
    "notification_policy",
    "status",
    "metadata",
  ]) {
    if (input[key] !== undefined) data[key] = input[key];
  }
  for (const key of ["last_run_at", "next_run_at"]) {
    if (input[key] !== undefined) data[key] = toDate(input[key]);
  }
  return data;
};

export class AiAgentWorkflowRepository {
  constructor(private prisma: any) {}

  async listByUser(
    userId: string,
    filters: { status?: string; enabled?: boolean; limit?: number } = {},
  ) {
    const limit = Math.min(Math.max(Number(filters.limit || 30), 1), 100);
    const records = await this.prisma.ai_agent_workflow.findMany({
      where: {
        user_id: userId,
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.enabled === undefined
          ? {}
          : { enabled: Boolean(filters.enabled) }),
      },
      orderBy: { updated_at: "desc" },
      take: limit,
    });
    return normalizeJsonRecords(records, WORKFLOW_JSON_FIELDS);
  }

  async getByUser(userId: string, workflowId: string) {
    const record = await this.prisma.ai_agent_workflow.findFirst({
      where: { id: workflowId, user_id: userId },
    });
    if (!record) throw new Error("agent workflow not found");
    return normalizeWorkflow(record);
  }

  async listDueScheduledWorkflows(now = new Date(), limit = 20) {
    const records = await this.prisma.ai_agent_workflow.findMany({
      where: {
        enabled: true,
        status: "active",
        trigger_type: "schedule",
        next_run_at: { lte: now },
      },
      orderBy: { next_run_at: "asc" },
      take: Math.min(Math.max(Number(limit), 1), 100),
    });
    return normalizeJsonRecords(records, WORKFLOW_JSON_FIELDS);
  }

  async listEventWorkflows(userId: string, eventType: string, limit = 20) {
    const records = await this.prisma.ai_agent_workflow.findMany({
      where: {
        user_id: userId,
        enabled: true,
        status: "active",
        trigger_type: "event",
      },
      orderBy: { updated_at: "desc" },
      take: Math.min(Math.max(Number(limit), 1), 100),
    });
    return normalizeJsonRecords(records, WORKFLOW_JSON_FIELDS).filter(
      (workflow: any) => {
        const triggerConfig = workflow.trigger_config || {};
        const configuredType = triggerConfig.eventType;
        const configuredTypes = Array.isArray(triggerConfig.eventTypes)
          ? triggerConfig.eventTypes
          : [];
        return (
          configuredType === eventType || configuredTypes.includes(eventType)
        );
      },
    );
  }

  async assertOwner(userId: string, workflowId: string) {
    const record = await this.prisma.ai_agent_workflow.findFirst({
      where: { id: workflowId, user_id: userId },
      select: { id: true },
    });
    if (!record) throw new Error("agent workflow not found");
  }

  async create(userId: string, input: Record<string, any>) {
    const record = await this.prisma.ai_agent_workflow.create({
      data: buildWorkflowData(userId, input),
    });
    return normalizeWorkflow(record);
  }

  async updateByUser(
    userId: string,
    workflowId: string,
    input: Record<string, any>,
  ) {
    const result = await this.prisma.ai_agent_workflow.updateMany({
      where: { id: workflowId, user_id: userId },
      data: buildWorkflowUpdateData(input),
    });
    if (!result.count) throw new Error("agent workflow not found");
    return await this.getByUser(userId, workflowId);
  }

  async deleteByUser(userId: string, workflowId: string) {
    const result = await this.prisma.ai_agent_workflow.deleteMany({
      where: { id: workflowId, user_id: userId },
    });
    if (!result.count) throw new Error("agent workflow not found");
    return { message: "agent workflow deleted" };
  }

  async createWorkflowRun(userId: string, input: Record<string, any>) {
    await this.assertOwner(userId, input.workflow_id);
    const record = await this.prisma.ai_agent_workflow_run.create({
      data: {
        workflow_id: input.workflow_id,
        run_id: input.run_id ?? null,
        user_id: userId,
        status: input.status || "queued",
        trigger_source: input.trigger_source || "manual",
        trigger_payload: input.trigger_payload || {},
        started_at: toDate(input.started_at),
        completed_at: toDate(input.completed_at),
        error: input.error ?? null,
        metadata: input.metadata || {},
      },
    });
    return normalizeWorkflowRun(record);
  }

  async listWorkflowRuns(userId: string, workflowId: string, limit = 30) {
    await this.assertOwner(userId, workflowId);
    const records = await this.prisma.ai_agent_workflow_run.findMany({
      where: { workflow_id: workflowId, user_id: userId },
      orderBy: { created_at: "desc" },
      take: Math.min(Math.max(Number(limit), 1), 100),
    });
    const normalized = normalizeJsonRecords(records, WORKFLOW_RUN_JSON_FIELDS);
    const runIds = normalized
      .map((record: any) => record.run_id)
      .filter((runId: unknown): runId is string => typeof runId === "string");
    if (!runIds.length) return normalized;

    const agentRuns = await this.prisma.ai_agent_run.findMany({
      where: { id: { in: runIds }, user_id: userId },
    });
    const agentRunById = new Map(
      normalizeJsonRecords(agentRuns, [
        "budget",
        "input",
        "output",
        "plan",
        "metadata",
      ]).map((run: any) => [run.id, run]),
    );
    return normalized.map((record: any) => ({
      ...record,
      agent_run:
        typeof record.run_id === "string"
          ? agentRunById.get(record.run_id) || null
          : null,
    }));
  }

  async updateWorkflowRunByUser(
    userId: string,
    workflowRunId: string,
    input: Record<string, any>,
  ) {
    const data: Record<string, any> = {};
    for (const key of [
      "run_id",
      "status",
      "trigger_source",
      "trigger_payload",
      "error",
      "metadata",
    ]) {
      if (input[key] !== undefined) data[key] = input[key];
    }
    for (const key of ["started_at", "completed_at"]) {
      if (input[key] !== undefined) data[key] = toDate(input[key]);
    }
    const result = await this.prisma.ai_agent_workflow_run.updateMany({
      where: { id: workflowRunId, user_id: userId },
      data,
    });
    if (!result.count) throw new Error("agent workflow run not found");
    return normalizeWorkflowRun(
      await this.prisma.ai_agent_workflow_run.findFirst({
        where: { id: workflowRunId, user_id: userId },
      }),
    );
  }

  async updateWorkflowRunByWorkflowRunId(
    workflowRunId: string,
    input: Record<string, any>,
  ) {
    const data: Record<string, any> = {};
    for (const key of [
      "run_id",
      "status",
      "trigger_source",
      "trigger_payload",
      "error",
      "metadata",
    ]) {
      if (input[key] !== undefined) data[key] = input[key];
    }
    for (const key of ["started_at", "completed_at"]) {
      if (input[key] !== undefined) data[key] = toDate(input[key]);
    }
    const record = await this.prisma.ai_agent_workflow_run.update({
      where: { id: workflowRunId },
      data,
    });
    return normalizeWorkflowRun(record);
  }
}
