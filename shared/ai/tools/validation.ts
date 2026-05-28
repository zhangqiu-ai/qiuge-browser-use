type JsonSchema = {
  type?: string | string[];
  required?: string[];
  properties?: Record<string, JsonSchema>;
  additionalProperties?: boolean;
  minimum?: number;
  maximum?: number;
  maxLength?: number;
};

export interface AiToolInputValidationResult {
  ok: boolean;
  errors: string[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === "object" && !Array.isArray(value));

const allowedTypes = (schema: JsonSchema): string[] => {
  if (Array.isArray(schema.type)) return schema.type;
  return schema.type ? [schema.type] : [];
};

const matchesType = (value: unknown, type: string) => {
  if (type === "integer") return Number.isInteger(value);
  if (type === "number")
    return typeof value === "number" && !Number.isNaN(value);
  if (type === "object") return isRecord(value);
  if (type === "array") return Array.isArray(value);
  if (type === "null") return value === null;
  return typeof value === type;
};

const validateValue = (
  path: string,
  value: unknown,
  schema: JsonSchema,
  errors: string[],
) => {
  const types = allowedTypes(schema);
  if (types.length > 0 && !types.some((type) => matchesType(value, type))) {
    errors.push(`${path} must be ${types.join(" or ")}`);
    return;
  }

  if (
    typeof value === "string" &&
    schema.maxLength &&
    value.length > schema.maxLength
  ) {
    errors.push(`${path} is longer than ${schema.maxLength}`);
  }

  if (typeof value === "number") {
    if (typeof schema.minimum === "number" && value < schema.minimum) {
      errors.push(`${path} must be >= ${schema.minimum}`);
    }
    if (typeof schema.maximum === "number" && value > schema.maximum) {
      errors.push(`${path} must be <= ${schema.maximum}`);
    }
  }

  if (!isRecord(value) || schema.type !== "object") return;

  const properties = schema.properties || {};
  for (const field of schema.required || []) {
    if (!(field in value)) {
      errors.push(`${path}.${field} is required`);
    }
  }

  if (schema.additionalProperties === false) {
    for (const key of Object.keys(value)) {
      if (!(key in properties)) {
        errors.push(`${path}.${key} is not allowed`);
      }
    }
  }

  for (const [key, childSchema] of Object.entries(properties)) {
    if (key in value && value[key] !== undefined) {
      validateValue(`${path}.${key}`, value[key], childSchema, errors);
    }
  }
};

export const validateAiToolInput = (
  schema: Record<string, unknown>,
  input: unknown,
): AiToolInputValidationResult => {
  const errors: string[] = [];
  validateValue("input", input, schema as JsonSchema, errors);
  return { ok: errors.length === 0, errors };
};
