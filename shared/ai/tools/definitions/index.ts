import type { AiToolDefinition } from "../../contracts";
import { businessToolDefinitions } from "./businessTools";
import { fileToolDefinitions } from "./fileTools";
import { folderToolDefinitions } from "./folderTools";
import { imageToolDefinitions } from "./imageTools";

export const AI_TOOL_DEFINITIONS: AiToolDefinition[] = [
  ...fileToolDefinitions,
  ...folderToolDefinitions,
  ...imageToolDefinitions,
  ...businessToolDefinitions,
];

export * from "./fileTools";
export * from "./folderTools";
export * from "./imageTools";
export * from "./businessTools";
