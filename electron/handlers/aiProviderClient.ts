import type {
  AiChatMessage,
  AiInputAttachment,
  AiProviderConfig,
  AiProviderType,
} from "../../shared/ai";
import { localAiExecutor, requireProviderApiKey } from "../ai-runtime";
import {
  assertProviderOk,
  normalizeBaseUrl,
  resolveProviderEndpoint,
} from "../ai-runtime/providers";
import { parseSseChunks } from "../ai-runtime/streaming";

export type {
  AiChatMessage,
  AiInputAttachment,
  AiProviderConfig,
  AiProviderType,
};

export interface AiTextRequest {
  provider: AiProviderConfig;
  model: string;
  messages: AiChatMessage[];
}

export {
  assertProviderOk,
  normalizeBaseUrl,
  parseSseChunks,
  requireProviderApiKey,
  resolveProviderEndpoint,
};

export const streamProviderText = async (
  request: AiTextRequest,
  signal: AbortSignal,
  onDelta: (delta: string) => void,
) => {
  await localAiExecutor.streamText(request, signal, onDelta);
};
