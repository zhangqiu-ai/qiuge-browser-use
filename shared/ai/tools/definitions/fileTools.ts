import type { AiToolDefinition } from "../../contracts";
import { AI_TOOL_PERMISSIONS } from "../permissions";
import { AI_TOOL_IDS } from "../toolIds";
import {
  openFileInputSchema,
  readFileInputSchema,
  searchFilesInputSchema,
  writeFileInputSchema,
} from "../schemas";

export const fileToolDefinitions: AiToolDefinition[] = [
  {
    id: AI_TOOL_IDS.searchFiles,
    name: "Search files",
    description: "Search files under an authorized local root.",
    inputSchema: searchFilesInputSchema,
    executionScope: "local",
    permissions: [AI_TOOL_PERMISSIONS.fileSearch],
    riskLevel: "local-file",
    canRunInBackground: false,
    allowedApprovalScopes: ["once"],
  },
  {
    id: AI_TOOL_IDS.readFile,
    name: "Read file",
    description: "Read an authorized local file.",
    inputSchema: readFileInputSchema,
    executionScope: "local",
    permissions: [AI_TOOL_PERMISSIONS.fileRead],
    riskLevel: "local-file",
    canRunInBackground: false,
    allowedApprovalScopes: ["once"],
  },
  {
    id: AI_TOOL_IDS.writeFile,
    name: "Write file",
    description: "Write an authorized local file after explicit confirmation.",
    inputSchema: writeFileInputSchema,
    executionScope: "local",
    permissions: [AI_TOOL_PERMISSIONS.fileWrite],
    requiresConfirmation: true,
    riskLevel: "local-file",
    canRunInBackground: false,
    allowedApprovalScopes: ["once"],
  },
  {
    id: AI_TOOL_IDS.openFile,
    name: "Open file",
    description: "Open an authorized local file with the desktop shell.",
    inputSchema: openFileInputSchema,
    executionScope: "local",
    permissions: [AI_TOOL_PERMISSIONS.fileOpen],
    riskLevel: "local-file",
    canRunInBackground: false,
    allowedApprovalScopes: ["once"],
  },
];
