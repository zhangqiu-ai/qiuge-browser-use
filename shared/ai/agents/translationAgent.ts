import type { AiAgentDefinition } from "../contracts";

export const translationAgent: AiAgentDefinition = {
  id: "translation-agent",
  name: "Translation agent",
  description: "Natural translation agent.",
  defaultPromptId: "translation",
  allowedSkillIds: ["translation"],
  allowedToolIds: [],
};
