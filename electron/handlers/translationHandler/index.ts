import { BrowserWindow, clipboard } from "electron";
import config from "../../../config";
import {
  getPendingTranslationSelection,
  getTranslationSelectionState,
  handleMiniWindowAction,
  updateTranslationSelectionSettings,
} from "../../common/translationSelection";
import {
  streamProviderText,
  type AiChatMessage,
  type AiProviderConfig,
} from "../aiProviderClient";

type TranslationLanguage = "auto" | "zh-CN" | "en-US" | "ja-JP" | "ko-KR";

interface TranslationStreamRequest {
  streamId: string;
  provider: AiProviderConfig;
  model: string;
  sourceText: string;
  sourceLanguage?: TranslationLanguage | string | null;
  targetLanguage: TranslationLanguage;
}

const controllers = new Map<string, AbortController>();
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
    content:
      "You are QiuGe Helper's translation agent. Translate accurately and naturally. Return only the translated text. Do not add explanations, quotes, markdown, or alternative versions.",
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
    request: TranslationStreamRequest,
  ) => {
    const controller = new AbortController();
    controllers.set(request.streamId, controller);

    void (async () => {
      let emittedText = "";
      try {
        sendEvent(mainWindow, request.streamId, { type: "started" });
        await streamProviderText(
          {
            provider: request.provider,
            model: request.model,
            messages: buildMessages(request),
          },
          controller.signal,
          (delta) => {
            const incrementalDelta = getIncrementalDelta(emittedText, delta);
            if (!incrementalDelta) return;
            emittedText += incrementalDelta;
            sendEvent(mainWindow, request.streamId, {
              type: "text_delta",
              delta: incrementalDelta,
            });
          },
        );
        sendEvent(mainWindow, request.streamId, { type: "done" });
      } catch (error: any) {
        const aborted = controller.signal.aborted;
        sendEvent(mainWindow, request.streamId, {
          type: aborted ? "cancelled" : "error",
          message: aborted
            ? "cancelled"
            : error?.message || "Translation request failed",
        });
      } finally {
        controllers.delete(request.streamId);
      }
    })();

    return { success: true };
  },

  cancelStream: async (streamId: string) => {
    const controller = controllers.get(streamId);
    if (controller) {
      controller.abort();
      controllers.delete(streamId);
    }
    return { success: true };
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
