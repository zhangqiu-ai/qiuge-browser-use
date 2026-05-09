import type {
  AiSkillDefinition,
  AiToolDefinition,
} from "../../../../shared/ai";

export const bindSkillTools = (
  skill: AiSkillDefinition,
  tools: AiToolDefinition[],
) => tools.filter((tool) => skill.allowedToolIds.includes(tool.id));
