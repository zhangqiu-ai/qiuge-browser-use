export const AI_TOOL_IDS = {
  searchFiles: "searchFiles",
  readFile: "readFile",
  writeFile: "writeFile",
  openFile: "openFile",
  generateImage: "generateImage",
  summarizeFolder: "summarizeFolder",
} as const;

export type AiToolId = (typeof AI_TOOL_IDS)[keyof typeof AI_TOOL_IDS];
