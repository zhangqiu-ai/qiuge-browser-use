export const searchFilesInputSchema = {
  type: "object",
  required: ["rootPath", "query"],
  properties: {
    rootPath: { type: "string" },
    query: { type: "string" },
    maxResults: { type: "number", minimum: 1, maximum: 200 },
  },
} as const;

export const readFileInputSchema = {
  type: "object",
  required: ["filePath"],
  properties: {
    filePath: { type: "string" },
    maxBytes: { type: "number", minimum: 1 },
  },
} as const;

export const writeFileInputSchema = {
  type: "object",
  required: ["filePath", "content"],
  properties: {
    filePath: { type: "string" },
    content: { type: "string" },
    overwrite: { type: "boolean" },
  },
} as const;

export const openFileInputSchema = {
  type: "object",
  required: ["filePath"],
  properties: {
    filePath: { type: "string" },
  },
} as const;
