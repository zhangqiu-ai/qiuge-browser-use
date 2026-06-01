const limitedString = (maxLength = 200) =>
  ({
    type: "string",
    maxLength,
  }) as const;

const limitedInteger = (minimum: number, maximum: number) =>
  ({
    type: "integer",
    minimum,
    maximum,
  }) as const;

export const searchCustomersInputSchema = {
  type: "object",
  properties: {
    keyword: limitedString(120),
    limit: limitedInteger(1, 20),
    includeInactive: { type: "boolean" },
  },
  additionalProperties: false,
} as const;

export const searchMoldsInputSchema = {
  type: "object",
  properties: {
    keyword: limitedString(120),
    customerId: limitedString(80),
    status: limitedString(60),
    limit: limitedInteger(1, 20),
  },
  additionalProperties: false,
} as const;

export const searchQuotationsInputSchema = {
  type: "object",
  properties: {
    keyword: limitedString(120),
    customerId: limitedString(80),
    projectKeyword: limitedString(120),
    status: limitedString(60),
    startDate: limitedString(40),
    endDate: limitedString(40),
    limit: limitedInteger(1, 20),
  },
  additionalProperties: false,
} as const;

export const deleteQuotationsInputSchema = {
  type: "object",
  required: ["criteria"],
  properties: {
    criteria: {
      type: "string",
      enum: ["missing_customer_name"],
    },
    limit: limitedInteger(1, 50),
    reason: limitedString(500),
  },
  additionalProperties: false,
} as const;

export const searchTasksInputSchema = {
  type: "object",
  properties: {
    keyword: limitedString(120),
    status: limitedString(60),
    assigneeId: limitedString(80),
    startDate: limitedString(40),
    endDate: limitedString(40),
    includeArchived: { type: "boolean" },
    limit: limitedInteger(1, 20),
  },
  additionalProperties: false,
} as const;

export const getConversationContextInputSchema = {
  type: "object",
  required: ["conversationId"],
  properties: {
    conversationId: limitedString(80),
    maxMessages: limitedInteger(1, 20),
  },
  additionalProperties: false,
} as const;

export const createTaskDraftInputSchema = {
  type: "object",
  required: ["title", "taskContent"],
  properties: {
    title: limitedString(120),
    taskContent: limitedString(2000),
    taskType: limitedString(60),
    priority: limitedInteger(0, 5),
    assigneeId: limitedString(80),
    moldId: limitedString(80),
    requiredCompletionAt: limitedString(40),
  },
  additionalProperties: false,
} as const;

export const updateTaskStatusDraftInputSchema = {
  type: "object",
  required: ["taskId", "nextStatus"],
  properties: {
    taskId: limitedString(80),
    nextStatus: limitedString(60),
    reason: limitedString(1000),
  },
  additionalProperties: false,
} as const;

export const addTaskNoteDraftInputSchema = {
  type: "object",
  required: ["taskId", "note"],
  properties: {
    taskId: limitedString(80),
    note: limitedString(2000),
  },
  additionalProperties: false,
} as const;

export const createFollowUpReminderDraftInputSchema = {
  type: "object",
  required: ["title", "remindAt"],
  properties: {
    title: limitedString(120),
    content: limitedString(2000),
    remindAt: limitedString(40),
    customerId: limitedString(80),
    taskId: limitedString(80),
  },
  additionalProperties: false,
} as const;

export const generateQuotationDraftInputSchema = {
  type: "object",
  required: ["title"],
  properties: {
    title: limitedString(160),
    customerId: limitedString(80),
    moldId: limitedString(80),
    quotationType: limitedString(80),
    currency: limitedString(12),
    summary: limitedString(3000),
    termsAndConditions: limitedString(3000),
    estimatedTotal: { type: "number", minimum: 0 },
    fieldSuggestions: {
      type: "object",
      additionalProperties: {
        anyOf: [{ type: "string", maxLength: 300 }, { type: "number" }],
      },
    },
    itemSuggestions: {
      type: "array",
      maxItems: 30,
      items: {
        type: "object",
        properties: {
          category: limitedString(80),
          name: limitedString(160),
          quantity: { type: "number", minimum: 0 },
          unit: limitedString(24),
          unitPrice: { type: "number", minimum: 0 },
          description: limitedString(300),
        },
        additionalProperties: false,
      },
    },
    amountRationale: limitedString(3000),
  },
  additionalProperties: false,
} as const;
