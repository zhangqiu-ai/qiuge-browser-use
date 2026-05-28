import type { AiToolDefinition } from "../../contracts";
import { AI_TOOL_PERMISSIONS } from "../permissions";
import { generateImageInputSchema } from "../schemas";
import { AI_TOOL_IDS } from "../toolIds";

export const imageToolDefinitions: AiToolDefinition[] = [
  {
    id: AI_TOOL_IDS.generateImage,
    name: "Generate image",
    description: "Generate an image through an AI image model.",
    inputSchema: generateImageInputSchema,
    executionScope: "local-or-cloud",
    permissions: [AI_TOOL_PERMISSIONS.imageGenerate],
    riskLevel: "write-draft",
    canRunInBackground: true,
    allowedApprovalScopes: ["once", "run", "workflow"],
  },
];
