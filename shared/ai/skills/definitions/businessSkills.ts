import type { AiSkillDefinition } from "../../contracts";
import { AI_TOOL_IDS } from "../../tools";

export const businessDataQaSkill: AiSkillDefinition = {
  id: "business-data-qa",
  name: "Business data Q&A",
  description:
    "Answer business questions using authorized customer, mold, quotation, task, and conversation context tools.",
  defaultAgentId: "chat-agent",
  allowedToolIds: [
    AI_TOOL_IDS.searchCustomers,
    AI_TOOL_IDS.searchMolds,
    AI_TOOL_IDS.searchQuotations,
    AI_TOOL_IDS.searchTasks,
    AI_TOOL_IDS.getConversationContext,
  ],
  inputSchema: {
    type: "object",
    required: ["question"],
    properties: {
      question: { type: "string", maxLength: 2000 },
      conversationId: { type: "string" },
    },
  },
  executionScope: "cloud",
  allowedScopes: ["user", "workspace"],
  allowBackgroundRun: true,
  allowWorkflowTrigger: false,
  auditStrategy: "step-and-tool-summary",
};

export const taskFollowUpSkill: AiSkillDefinition = {
  id: "task-follow-up",
  name: "Task follow-up",
  description:
    "Review task status, prepare follow-up plans, and create task or reminder drafts after approval.",
  defaultAgentId: "chat-agent",
  allowedToolIds: [
    AI_TOOL_IDS.searchTasks,
    AI_TOOL_IDS.searchCustomers,
    AI_TOOL_IDS.searchMolds,
    AI_TOOL_IDS.createTaskDraft,
    AI_TOOL_IDS.updateTaskStatusDraft,
    AI_TOOL_IDS.addTaskNoteDraft,
    AI_TOOL_IDS.createFollowUpReminderDraft,
  ],
  inputSchema: {
    type: "object",
    required: ["goal"],
    properties: {
      goal: { type: "string", maxLength: 2000 },
      status: { type: "string" },
      assigneeId: { type: "string" },
      dueBefore: { type: "string" },
    },
  },
  executionScope: "cloud",
  allowedScopes: ["user", "workspace"],
  allowBackgroundRun: true,
  allowWorkflowTrigger: true,
  auditStrategy: "step-and-tool-summary",
};

export const quotationDraftSkill: AiSkillDefinition = {
  id: "quotation-draft",
  name: "Quotation draft",
  description:
    "Gather authorized quotation and mold context, then prepare quotation or quotation template drafts and calculation suggestions for approval.",
  defaultAgentId: "chat-agent",
  allowedToolIds: [
    AI_TOOL_IDS.searchCustomers,
    AI_TOOL_IDS.searchMolds,
    AI_TOOL_IDS.searchQuotations,
    AI_TOOL_IDS.generateQuotationDraft,
    AI_TOOL_IDS.listBusinessEditActions,
    AI_TOOL_IDS.getBusinessEditSchema,
    AI_TOOL_IDS.resolveBusinessEntity,
    AI_TOOL_IDS.prepareBusinessEditDraft,
    AI_TOOL_IDS.previewBusinessEditDraft,
    AI_TOOL_IDS.applyBusinessEditDraft,
  ],
  inputSchema: {
    type: "object",
    required: ["goal"],
    properties: {
      goal: { type: "string", maxLength: 2000 },
      customerId: { type: "string" },
      moldId: { type: "string" },
    },
  },
  executionScope: "cloud",
  allowedScopes: ["user", "workspace"],
  allowBackgroundRun: true,
  allowWorkflowTrigger: true,
  auditStrategy: "step-and-tool-summary",
};

export const businessEditSkill: AiSkillDefinition = {
  id: "business-edit",
  name: "Business edit",
  description:
    "Prepare, preview, and apply approved business edit drafts through the action registry and service-layer handlers.",
  defaultAgentId: "chat-agent",
  allowedToolIds: [
    AI_TOOL_IDS.searchCustomers,
    AI_TOOL_IDS.searchMolds,
    AI_TOOL_IDS.searchQuotations,
    AI_TOOL_IDS.searchTasks,
    AI_TOOL_IDS.getConversationContext,
    AI_TOOL_IDS.listBusinessEditActions,
    AI_TOOL_IDS.getBusinessEditSchema,
    AI_TOOL_IDS.resolveBusinessEntity,
    AI_TOOL_IDS.prepareBusinessEditDraft,
    AI_TOOL_IDS.previewBusinessEditDraft,
    AI_TOOL_IDS.applyBusinessEditDraft,
  ],
  inputSchema: {
    type: "object",
    required: ["goal"],
    properties: {
      goal: { type: "string", maxLength: 2000 },
      entityType: { type: "string", maxLength: 80 },
      entityId: { type: "string", maxLength: 80 },
    },
  },
  executionScope: "cloud",
  allowedScopes: ["user", "workspace"],
  allowBackgroundRun: true,
  allowWorkflowTrigger: true,
  auditStrategy: "step-and-tool-summary",
};

export const dailyTaskSummarySkill: AiSkillDefinition = {
  id: "daily-task-summary",
  name: "Daily task summary",
  description:
    "Summarize due, overdue, and recently updated tasks through authorized task search.",
  defaultAgentId: "chat-agent",
  allowedToolIds: [AI_TOOL_IDS.searchTasks, AI_TOOL_IDS.getConversationContext],
  inputSchema: {
    type: "object",
    properties: {
      date: { type: "string" },
      assigneeId: { type: "string" },
      includeArchived: { type: "boolean" },
    },
  },
  executionScope: "cloud",
  allowedScopes: ["user", "workspace"],
  allowBackgroundRun: true,
  allowWorkflowTrigger: true,
  auditStrategy: "step-and-tool-summary",
};
