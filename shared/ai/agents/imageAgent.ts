import type { AiAgentDefinition } from "../contracts";

export const imageAgent: AiAgentDefinition = {
  id: "image-agent",
  name: "Image agent",
  description: "AI image generation agent.",
  defaultPromptId: "image",
  allowedSkillIds: ["image-generation"],
  allowedToolIds: ["generateImage"],
};
