const parseJsonValue = (value: unknown): unknown => {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
};

export const normalizeJsonFields = <T extends Record<string, any>>(
  record: T | null,
  fields: string[],
): T | null => {
  if (!record) return record;
  const next: Record<string, unknown> = { ...record };
  for (const field of fields) {
    if (field in next) {
      next[field] = parseJsonValue(next[field]);
    }
  }
  return next as T;
};

export const normalizeJsonRecords = <T extends Record<string, any>>(
  records: T[],
  fields: string[],
): T[] => records.map((record) => normalizeJsonFields(record, fields) as T);

export const toDate = (value: unknown): Date | null | undefined => {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (value instanceof Date) return value;
  return new Date(String(value));
};
