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

const fieldsPayloadSchema = {
  type: "object",
  additionalProperties: true,
} as const;

export const listBusinessEditActionsInputSchema = {
  type: "object",
  properties: {
    entityType: limitedString(80),
    operation: limitedString(40),
    moduleKey: limitedString(120),
  },
  additionalProperties: false,
} as const;

export const getBusinessEditSchemaInputSchema = {
  type: "object",
  required: ["actionId"],
  properties: {
    actionId: limitedString(120),
  },
  additionalProperties: false,
} as const;

export const resolveBusinessEntityInputSchema = {
  type: "object",
  required: ["entityType"],
  properties: {
    entityType: limitedString(80),
    entityId: limitedString(80),
    keyword: limitedString(160),
    fields: fieldsPayloadSchema,
    limit: limitedInteger(1, 20),
    includeInactive: { type: "boolean" },
  },
  additionalProperties: false,
} as const;

export const prepareBusinessEditDraftInputSchema = {
  type: "object",
  required: ["actionId", "fields"],
  properties: {
    actionId: limitedString(120),
    entityId: limitedString(80),
    userGoal: limitedString(1200),
    fields: fieldsPayloadSchema,
    idempotencyKey: limitedString(160),
    metadata: {
      type: "object",
      additionalProperties: true,
    },
  },
  additionalProperties: false,
} as const;

export const previewBusinessEditDraftInputSchema = {
  type: "object",
  required: ["draftId"],
  properties: {
    draftId: limitedString(80),
  },
  additionalProperties: false,
} as const;

export const applyBusinessEditDraftInputSchema = {
  type: "object",
  required: ["draftId"],
  properties: {
    draftId: limitedString(80),
    idempotencyKey: limitedString(160),
  },
  additionalProperties: false,
} as const;
