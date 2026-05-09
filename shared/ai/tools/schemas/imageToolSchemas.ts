export const generateImageInputSchema = {
  type: "object",
  required: ["prompt"],
  properties: {
    prompt: { type: "string" },
    providerId: { type: "string" },
    model: { type: "string" },
    size: { type: "string" },
  },
} as const;
