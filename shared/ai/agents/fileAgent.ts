import type { AiAgentDefinition } from "../contracts";

export const fileAgent: AiAgentDefinition = {
  id: "file-agent",
  name: "File agent",
  description: "Local file assistant agent.",
  defaultPromptId: "folderSummary",
  allowedSkillIds: ["folder-summary", "file-editing"],
  allowedToolIds: ["searchFiles", "readFile", "writeFile", "openFile"],
};
