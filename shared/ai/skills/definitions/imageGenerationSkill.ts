import type { AiSkillDefinition } from "../../contracts";
import { AI_TOOL_IDS } from "../../tools";

export const imageGenerationSkill: AiSkillDefinition = {
  id: "image-generation",
  name: "Image generation",
  description: "Generate image assets through an enabled image model.",
  defaultAgentId: "image-agent",
  allowedToolIds: [AI_TOOL_IDS.generateImage],
  inputSchema: {
    type: "object",
    required: ["prompt"],
    properties: {
      prompt: { type: "string" },
    },
  },
  executionScope: "local-or-cloud",
  allowedScopes: ["user"],
  allowBackgroundRun: true,
  allowWorkflowTrigger: false,
  auditStrategy: "summary-only",
};
