export const AI_TOOL_IDS = {
  searchFiles: "searchFiles",
  readFile: "readFile",
  writeFile: "writeFile",
  openFile: "openFile",
  generateImage: "generateImage",
  summarizeFolder: "summarizeFolder",
  searchCustomers: "searchCustomers",
  searchMolds: "searchMolds",
  searchQuotations: "searchQuotations",
  searchTasks: "searchTasks",
  getConversationContext: "getConversationContext",
  createTaskDraft: "createTaskDraft",
  updateTaskStatusDraft: "updateTaskStatusDraft",
  addTaskNoteDraft: "addTaskNoteDraft",
  createFollowUpReminderDraft: "createFollowUpReminderDraft",
  generateQuotationDraft: "generateQuotationDraft",
} as const;

export type AiToolId = (typeof AI_TOOL_IDS)[keyof typeof AI_TOOL_IDS];
