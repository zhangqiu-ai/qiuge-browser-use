import type { AiToolDefinition } from "../../contracts";
import { AI_TOOL_PERMISSIONS } from "../permissions";
import { summarizeFolderInputSchema } from "../schemas";
import { AI_TOOL_IDS } from "../toolIds";

export const folderToolDefinitions: AiToolDefinition[] = [
  {
    id: AI_TOOL_IDS.summarizeFolder,
    name: "Summarize folder",
    description:
      "Summarize an authorized local folder through file search and read tools.",
    inputSchema: summarizeFolderInputSchema,
    executionScope: "local",
    permissions: [
      AI_TOOL_PERMISSIONS.fileSearch,
      AI_TOOL_PERMISSIONS.fileRead,
      AI_TOOL_PERMISSIONS.textGenerate,
    ],
    riskLevel: "local-file",
    canRunInBackground: false,
    allowedApprovalScopes: ["once"],
  },
];
