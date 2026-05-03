export const summarizeFolderInputSchema = {
  type: "object",
  required: ["folderPath"],
  properties: {
    folderPath: { type: "string" },
    query: { type: "string" },
    maxFiles: { type: "number", minimum: 1, maximum: 200 },
  },
} as const;
