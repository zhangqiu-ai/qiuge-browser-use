import {
  normalizeJsonFields,
  normalizeJsonRecords,
  toDate,
} from "./jsonRecordHelpers";

const RUN_JSON_FIELDS = ["budget", "input", "output", "plan", "metadata"];
const STEP_JSON_FIELDS = ["input", "output", "metadata"];
const APPROVAL_JSON_FIELDS = ["metadata"];

const normalizeStep = (record: any) =>
  normalizeJsonFields(record, STEP_JSON_FIELDS);

const normalizeApproval = (record: any) =>
  normalizeJsonFields(record, APPROVAL_JSON_FIELDS);

const normalizeRun = (record: any) => {
  const run = normalizeJsonFields(record, RUN_JSON_FIELDS);
  if (run?.steps) {
    run.steps = normalizeJsonRecords(run.steps, STEP_JSON_FIELDS);
  }
  if (run?.approvals) {
    run.approvals = normalizeJsonRecords(run.approvals, APPROVAL_JSON_FIELDS);
  }
  return run;
};

const buildRunData = (userId: string, input: Record<string, any>) => ({
  user_id: userId,
  conversation_id: input.conversation_id ?? null,
  workflow_id: input.workflow_id ?? null,
  workflow_run_id: input.workflow_run_id ?? null,
  title: input.title ?? null,
  agent_id: input.agent_id,
  capability: input.capability,
  execution_mode: input.execution_mode || "byok-local",
  trigger_source: input.trigger_source || "manual",
  status: input.status || "queued",
  stream_id: input.stream_id ?? null,
  provider_id: input.provider_id ?? null,
  model: input.model ?? null,
  workspace_id: input.workspace_id ?? null,
  server_profile_id: input.server_profile_id ?? null,
  budget: input.budget || {},
  input: input.input || {},
  output: input.output || {},
  plan: input.plan || [],
  summary: input.summary ?? null,
  error: input.error ?? null,
  metadata: input.metadata || {},
  started_at: toDate(input.started_at),
  completed_at: toDate(input.completed_at),
  expires_at: toDate(input.expires_at),
});

const buildRunUpdateData = (input: Record<string, any>) => {
  const data: Record<string, any> = {};
  for (const key of [
    "conversation_id",
    "workflow_id",
    "workflow_run_id",
    "title",
    "trigger_source",
    "status",
    "stream_id",
    "provider_id",
    "model",
    "workspace_id",
    "server_profile_id",
    "budget",
    "input",
    "output",
    "plan",
    "summary",
    "error",
    "metadata",
  ]) {
    if (input[key] !== undefined) data[key] = input[key];
  }
  for (const key of ["started_at", "completed_at", "expires_at"]) {
    if (input[key] !== undefined) data[key] = toDate(input[key]);
  }
  return data;
};

export class AiAgentRunRepository {
  constructor(private prisma: any) {}

  async listByUser(
    userId: string,
    filters: {
      status?: string;
      trigger_source?: string;
      conversation_id?: string;
      workflow_id?: string;
      limit?: number;
    } = {},
  ) {
    const limit = Math.min(Math.max(Number(filters.limit || 30), 1), 100);
    const records = await this.prisma.ai_agent_run.findMany({
      where: {
        user_id: userId,
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.trigger_source
          ? { trigger_source: filters.trigger_source }
          : {}),
        ...(filters.conversation_id
          ? { conversation_id: filters.conversation_id }
          : {}),
        ...(filters.workflow_id ? { workflow_id: filters.workflow_id } : {}),
      },
      orderBy: { created_at: "desc" },
      take: limit,
      include: {
        approvals: {
          where: { status: "pending" },
          orderBy: { created_at: "asc" },
        },
      },
    });
    return normalizeJsonRecords(records, RUN_JSON_FIELDS);
  }

  async getByUser(userId: string, runId: string) {
    const record = await this.prisma.ai_agent_run.findFirst({
      where: { id: runId, user_id: userId },
      include: {
        steps: { orderBy: { step_index: "asc" } },
        approvals: { orderBy: { created_at: "asc" } },
      },
    });
    if (!record) throw new Error("agent run not found");
    return normalizeRun(record);
  }

  async assertOwner(userId: string, runId: string) {
    const record = await this.prisma.ai_agent_run.findFirst({
      where: { id: runId, user_id: userId },
      select: { id: true },
    });
    if (!record) throw new Error("agent run not found");
  }

  async create(userId: string, input: Record<string, any>) {
    const record = await this.prisma.ai_agent_run.create({
      data: buildRunData(userId, input),
    });
    return normalizeRun(record);
  }

  async updateByUser(
    userId: string,
    runId: string,
    input: Record<string, any>,
  ) {
    const result = await this.prisma.ai_agent_run.updateMany({
      where: { id: runId, user_id: userId },
      data: buildRunUpdateData(input),
    });
    if (!result.count) throw new Error("agent run not found");
    return await this.getByUser(userId, runId);
  }

  async createStep(userId: string, input: Record<string, any>) {
    await this.assertOwner(userId, input.run_id);
    const stepIndex =
      input.step_index ??
      ((
        await this.prisma.ai_agent_step.aggregate({
          where: { run_id: input.run_id },
          _max: { step_index: true },
        })
      )?._max?.step_index ?? -1) + 1;
    if (input.step_index !== undefined) {
      const existing = await this.prisma.ai_agent_step.findFirst({
        where: { run_id: input.run_id, step_index: stepIndex },
      });
      if (existing) {
        return normalizeStep(existing);
      }
    }

    try {
      const record = await this.prisma.ai_agent_step.create({
        data: {
          run_id: input.run_id,
          user_id: userId,
          step_index: stepIndex,
          step_type: input.step_type || "model",
          status: input.status || "pending",
          title: input.title ?? null,
          summary: input.summary ?? null,
          tool_call_id: input.tool_call_id ?? null,
          input: input.input || {},
          output: input.output || {},
          error: input.error ?? null,
          metadata: input.metadata || {},
          started_at: toDate(input.started_at),
          completed_at: toDate(input.completed_at),
        },
      });
      return normalizeStep(record);
    } catch (error: any) {
      if (error?.code === "P2002" && input.step_index !== undefined) {
        const existing = await this.prisma.ai_agent_step.findFirst({
          where: { run_id: input.run_id, step_index: stepIndex },
        });
        if (existing) return normalizeStep(existing);
      }
      throw error;
    }
  }

  async updateStepByUser(
    userId: string,
    stepId: string,
    input: Record<string, any>,
  ) {
    const data: Record<string, any> = {};
    for (const key of [
      "step_type",
      "status",
      "title",
      "summary",
      "tool_call_id",
      "input",
      "output",
      "error",
      "metadata",
    ]) {
      if (input[key] !== undefined) data[key] = input[key];
    }
    for (const key of ["started_at", "completed_at"]) {
      if (input[key] !== undefined) data[key] = toDate(input[key]);
    }
    const result = await this.prisma.ai_agent_step.updateMany({
      where: { id: stepId, user_id: userId },
      data,
    });
    if (!result.count) throw new Error("agent step not found");
    return normalizeStep(
      await this.prisma.ai_agent_step.findFirst({
        where: { id: stepId, user_id: userId },
      }),
    );
  }

  async createApproval(userId: string, input: Record<string, any>) {
    await this.assertOwner(userId, input.run_id);
    const record = await this.prisma.ai_agent_approval.create({
      data: {
        run_id: input.run_id,
        step_id: input.step_id ?? null,
        user_id: userId,
        workflow_id: input.workflow_id ?? null,
        tool_call_id: input.tool_call_id ?? null,
        tool_id: input.tool_id ?? null,
        status: input.status || "pending",
        scope: input.scope || "once",
        risk_level: input.risk_level || "read-public",
        input_summary: input.input_summary ?? null,
        impact_summary: input.impact_summary ?? null,
        expires_at: toDate(input.expires_at),
        metadata: input.metadata || {},
      },
    });
    return normalizeApproval(record);
  }

  async decideApproval(
    userId: string,
    approvalId: string,
    input: Record<string, any>,
  ) {
    const status = input.status;
    if (!["approved", "rejected", "cancelled"].includes(status)) {
      throw new Error("invalid approval decision");
    }
    const result = await this.prisma.ai_agent_approval.updateMany({
      where: { id: approvalId, user_id: userId },
      data: {
        status,
        scope: input.scope ?? undefined,
        decision_note: input.decision_note ?? null,
        decided_at: new Date(),
        metadata: input.metadata ?? undefined,
      },
    });
    if (!result.count) throw new Error("agent approval not found");
    return normalizeApproval(
      await this.prisma.ai_agent_approval.findFirst({
        where: { id: approvalId, user_id: userId },
      }),
    );
  }

  async listPendingApprovals(userId: string, limit = 50) {
    const records = await this.prisma.ai_agent_approval.findMany({
      where: { user_id: userId, status: "pending" },
      orderBy: { created_at: "asc" },
      take: Math.min(Math.max(Number(limit), 1), 100),
    });
    return normalizeJsonRecords(records, APPROVAL_JSON_FIELDS);
  }
}
