import { BrowserWindow, clipboard } from "electron";
import config from "../../../config";
import type {
  AiChatMessage,
  AiExecutionRequest,
  AiProviderConfig,
} from "../../../shared/ai";
import { TRANSLATION_SYSTEM_PROMPT } from "../../../shared/ai/prompts";
import { localAiExecutor } from "../../ai-runtime";
import {
  getPendingTranslationSelection,
  getTranslationSelectionState,
  handleMiniWindowAction,
  updateTranslationSelectionSettings,
} from "../../common/translationSelection";

type TranslationLanguage = "auto" | "zh-CN" | "en-US" | "ja-JP" | "ko-KR";

interface TranslationStreamRequest {
  streamId: string;
  provider: AiProviderConfig;
  model: string;
  sourceText: string;
  sourceLanguage?: TranslationLanguage | string | null;
  targetLanguage: TranslationLanguage;
}

type TranslationStartRequest = TranslationStreamRequest | AiExecutionRequest;

const { translationKeys } = config.ipcKeys;

const LANGUAGE_LABELS: Record<string, string> = {
  auto: "Auto",
  "zh-CN": "Chinese",
  "en-US": "English",
  "ja-JP": "Japanese",
  "ko-KR": "Korean",
};

const buildMessages = (request: TranslationStreamRequest): AiChatMessage[] => [
  {
    role: "system",
    content: TRANSLATION_SYSTEM_PROMPT,
  },
  {
    role: "user",
    content: [
      `Source language: ${
        LANGUAGE_LABELS[request.sourceLanguage || "auto"] || "Auto"
      }`,
      `Target language: ${
        LANGUAGE_LABELS[request.targetLanguage] || request.targetLanguage
      }`,
      "Text:",
      request.sourceText,
    ].join("\n"),
  },
];

const toExecutionRequest = (
  request: TranslationStartRequest,
): AiExecutionRequest => {
  if ("capability" in request) {
    return request;
  }
  return {
    streamId: request.streamId,
    mode: "byok-local",
    agentId: "translation-agent",
    capability: "translation",
    provider: request.provider,
    preferredModel: request.model,
    prompt: request.sourceText,
    messages: buildMessages(request),
    metadata: {
      sourceLanguage: request.sourceLanguage || "auto",
      targetLanguage: request.targetLanguage,
    },
  };
};

const getIncrementalDelta = (currentText: string, nextChunk: string) => {
  if (!nextChunk) return "";
  if (currentText && nextChunk === currentText && nextChunk.length > 1) {
    return "";
  }
  if (
    nextChunk.length > currentText.length &&
    nextChunk.startsWith(currentText)
  ) {
    return nextChunk.slice(currentText.length);
  }
  return nextChunk;
};

const sendEvent = (
  mainWindow: BrowserWindow,
  streamId: string,
  event: Record<string, any>,
) => {
  mainWindow.webContents.send(translationKeys.streamEvent, {
    streamId,
    event,
  });
};

export const translationHandler = {
  startStream: async (
    mainWindow: BrowserWindow,
    request: TranslationStartRequest,
  ) => {
    const executionRequest = toExecutionRequest(request);
    return localAiExecutor.execute(
      executionRequest,
      (streamId, event) => {
        sendEvent(mainWindow, streamId, event);
      },
      {
        onTextDelta: getIncrementalDelta,
        failureMessage: "Translation request failed",
      },
    );
  },

  cancelStream: async (streamId: string) => {
    return localAiExecutor.cancelStream(streamId);
  },

  getSelectionRequest: async () => getPendingTranslationSelection(),

  updateMiniWindow: async (action: string) =>
    await handleMiniWindowAction(action),

  copyResult: async (text: string) => {
    clipboard.writeText(text || "");
    return { success: true };
  },

  getGlobalSelectionState: async () => getTranslationSelectionState(),

  updateGlobalSelectionSettings: async (
    settings: Partial<{ enabled: boolean; shortcut: string }>,
  ) => updateTranslationSelectionSettings(settings),
};
