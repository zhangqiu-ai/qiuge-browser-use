import type { AiAgentDefinition } from "../contracts";

export const chatAgent: AiAgentDefinition = {
  id: "chat-agent",
  name: "AI chat",
  description: "General purpose AI chat agent.",
  defaultPromptId: "chat",
  allowedSkillIds: [],
  allowedToolIds: [],
};
