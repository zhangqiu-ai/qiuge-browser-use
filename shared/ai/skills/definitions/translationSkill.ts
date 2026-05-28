import type { AiSkillDefinition } from "../../contracts";

export const translationSkill: AiSkillDefinition = {
  id: "translation",
  name: "Translation",
  description: "Translate text using the configured translation agent.",
  defaultAgentId: "translation-agent",
  allowedToolIds: [],
  inputSchema: {
    type: "object",
    required: ["sourceText", "targetLanguage"],
    properties: {
      sourceText: { type: "string" },
      sourceLanguage: { type: "string" },
      targetLanguage: { type: "string" },
    },
  },
  executionScope: "local-or-cloud",
  allowedScopes: ["user"],
  allowBackgroundRun: false,
  allowWorkflowTrigger: false,
  auditStrategy: "summary-only",
};
