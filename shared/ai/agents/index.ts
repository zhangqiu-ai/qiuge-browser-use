import type { AiAgentDefinition } from "../contracts";
import { chatAgent } from "./chatAgent";
import { fileAgent } from "./fileAgent";
import { imageAgent } from "./imageAgent";
import { translationAgent } from "./translationAgent";

export const AI_AGENT_DEFINITIONS: AiAgentDefinition[] = [
  chatAgent,
  translationAgent,
  imageAgent,
  fileAgent,
];

export * from "./chatAgent";
export * from "./translationAgent";
export * from "./imageAgent";
export * from "./fileAgent";
