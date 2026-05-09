export interface AiAgentDefinition {
  id: string;
  name: string;
  description: string;
  defaultPromptId: string;
  allowedSkillIds: string[];
  allowedToolIds: string[];
}
