import type { AiSkillDefinition } from "../../contracts";
import { AI_TOOL_IDS } from "../../tools";

export const fileEditingSkill: AiSkillDefinition = {
  id: "file-editing",
  name: "File editing",
  description:
    "Prepare local file edits that require user confirmation before write.",
  defaultAgentId: "file-agent",
  allowedToolIds: [AI_TOOL_IDS.readFile, AI_TOOL_IDS.writeFile],
  inputSchema: {
    type: "object",
    required: ["filePath", "instruction"],
    properties: {
      filePath: { type: "string" },
      instruction: { type: "string" },
    },
  },
  executionScope: "local",
  allowedScopes: ["user"],
  allowBackgroundRun: false,
  allowWorkflowTrigger: false,
  auditStrategy: "step-and-tool-summary",
};
