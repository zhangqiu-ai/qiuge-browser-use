import config from "../../../config";
import type {
  AiExecutionRequest,
  AiProviderConfig,
  AiStreamEventEnvelope,
  TranslationLanguage,
} from "../../types/slice/aiType";
import { aiRuntimeTransport } from "../../ai/runtime/aiRuntimeTransport";

const { translationKeys } = config.ipcKeys;

const getIpcRenderer = () => window.ipcRenderer;
const hasIpcRenderer = () => Boolean(getIpcRenderer()?.invoke);

const invokeTranslationIpc = async <T>(channel: string, ...args: unknown[]) => {
  const ipcRenderer = getIpcRenderer();
  if (!ipcRenderer?.invoke) {
    throw new Error("Translation desktop IPC is unavailable in web mode.");
  }
  return (await ipcRenderer.invoke(channel, ...args)) as T;
};

export const translationIpc = {
  startTranslationStream: async (
    request:
      | AiExecutionRequest
      | {
          streamId: string;
          provider: AiProviderConfig;
          model: string;
          sourceText: string;
          sourceLanguage?: TranslationLanguage | string | null;
          targetLanguage: TranslationLanguage;
        },
  ) =>
    hasIpcRenderer()
      ? await invokeTranslationIpc<{ success: boolean; message?: string }>(
          translationKeys.startStream,
          request,
        )
      : await aiRuntimeTransport.startStream(
          request as AiExecutionRequest,
          "translation",
        ),

  cancelTranslationStream: async (streamId: string) =>
    hasIpcRenderer()
      ? await invokeTranslationIpc<{ success: boolean }>(
          translationKeys.cancelStream,
          streamId,
        )
      : await aiRuntimeTransport.cancelStream(streamId),

  pauseTranslationStream: async (streamId: string) =>
    hasIpcRenderer()
      ? await invokeTranslationIpc<{ success: boolean }>(
          translationKeys.pauseStream,
          streamId,
        )
      : await aiRuntimeTransport.pauseStream(streamId),

  getSelectionRequest: async () => {
    if (!getIpcRenderer()?.invoke) return null;
    return await invokeTranslationIpc<{
      text: string;
      source: "global-selection" | "shortcut";
      createdAt: string;
    } | null>(translationKeys.getSelectionRequest);
  },

  updateMiniWindow: async (action: string) =>
    await invokeTranslationIpc<{ success: boolean; pinned?: boolean }>(
      translationKeys.updateMiniWindow,
      action,
    ),

  copyTranslationResult: async (text: string) =>
    await invokeTranslationIpc<{ success: boolean }>(
      translationKeys.copyResult,
      text,
    ),

  getGlobalSelectionState: async () => {
    if (!getIpcRenderer()?.invoke)
      return { success: false, hookStarted: false };
    return await invokeTranslationIpc<{
      success: boolean;
      hookStarted: boolean;
      settings?: Record<string, any>;
    }>(translationKeys.getGlobalSelectionState);
  },

  updateGlobalSelectionSettings: async (settings: {
    enabled?: boolean;
    shortcut?: string;
  }) => {
    if (!getIpcRenderer()?.invoke) return { success: false };
    return await invokeTranslationIpc<{ success: boolean }>(
      translationKeys.updateGlobalSelectionSettings,
      settings,
    );
  },

  onTranslationStreamEvent: (
    listener: (payload: AiStreamEventEnvelope) => void,
  ) => {
    const ipcRenderer = getIpcRenderer();
    if (!ipcRenderer?.on || !ipcRenderer.off) {
      return aiRuntimeTransport.onTranslationStreamEvent(listener);
    }

    const wrapped = (_event: unknown, payload: any) => listener(payload);
    ipcRenderer.on(translationKeys.streamEvent, wrapped);
    return () => {
      ipcRenderer.off(translationKeys.streamEvent, wrapped);
    };
  },

  onSelectionRequest: (
    listener: (payload: {
      text: string;
      source: "global-selection" | "shortcut";
      createdAt: string;
    }) => void,
  ) => {
    const ipcRenderer = getIpcRenderer();
    if (!ipcRenderer?.on || !ipcRenderer.off) return () => undefined;

    const wrapped = (_event: unknown, payload: any) => listener(payload);
    ipcRenderer.on(translationKeys.getSelectionRequest, wrapped);
    return () => {
      ipcRenderer.off(translationKeys.getSelectionRequest, wrapped);
    };
  },
};
