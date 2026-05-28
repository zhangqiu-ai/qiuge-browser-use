import type { AiSkillDefinition } from "../../contracts";
import { AI_TOOL_IDS } from "../../tools";

export const folderSummarySkill: AiSkillDefinition = {
  id: "folder-summary",
  name: "Folder summary",
  description: "Inspect and summarize an authorized local folder.",
  defaultAgentId: "file-agent",
  allowedToolIds: [AI_TOOL_IDS.searchFiles, AI_TOOL_IDS.readFile],
  inputSchema: {
    type: "object",
    required: ["folderPath"],
    properties: {
      folderPath: { type: "string" },
      query: { type: "string" },
    },
  },
  executionScope: "local",
  allowedScopes: ["user"],
  allowBackgroundRun: false,
  allowWorkflowTrigger: false,
  auditStrategy: "step-and-tool-summary",
};
