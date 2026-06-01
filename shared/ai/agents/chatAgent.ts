import type { AiAgentDefinition } from "../contracts";
import { AI_TOOL_IDS } from "../tools";

export const chatAgent: AiAgentDefinition = {
  id: "chat-agent",
  name: "AI chat",
  description: "General purpose AI chat agent.",
  defaultPromptId: "chat",
  allowedSkillIds: [],
  allowedToolIds: [
    AI_TOOL_IDS.searchCustomers,
    AI_TOOL_IDS.searchMolds,
    AI_TOOL_IDS.searchQuotations,
    AI_TOOL_IDS.deleteQuotations,
    AI_TOOL_IDS.searchTasks,
    AI_TOOL_IDS.getConversationContext,
    AI_TOOL_IDS.createTaskDraft,
    AI_TOOL_IDS.updateTaskStatusDraft,
    AI_TOOL_IDS.addTaskNoteDraft,
    AI_TOOL_IDS.createFollowUpReminderDraft,
    AI_TOOL_IDS.generateQuotationDraft,
    AI_TOOL_IDS.listBusinessEditActions,
    AI_TOOL_IDS.getBusinessEditSchema,
    AI_TOOL_IDS.resolveBusinessEntity,
    AI_TOOL_IDS.prepareBusinessEditDraft,
    AI_TOOL_IDS.previewBusinessEditDraft,
    AI_TOOL_IDS.applyBusinessEditDraft,
  ],
};
