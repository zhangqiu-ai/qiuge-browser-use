import { create } from "zustand";

import { aiApi, translationApi } from "../../api";
import {
  completeManagedQuotaRequest,
  releaseManagedQuotaRequest,
} from "../../ai/client/managedQuotaRuntime";
import { TRANSLATION_PROMPT_VERSION } from "../../config/translationAgent";
import { rendererIpc } from "../../ipc";
import type {
  AiAsset,
  AiProviderConfig,
  TranslationLanguage,
} from "../../types";

type AiAssistantRunKind = "chat" | "image" | "translation";
type AiAssistantRunStatus = "streaming" | "image";

type TranslationRuntimeCache = {
  sourceText: string;
  sourceLanguage: TranslationLanguage;
  targetLanguage: Exclude<TranslationLanguage, "auto">;
  provider: AiProviderConfig;
  model: string;
  cacheEnabled: boolean;
  cacheMaxEntries: number;
};

export type AiAssistantActiveRun = {
  streamId: string;
  conversationId: string;
  assistantMessageId: string;
  kind: AiAssistantRunKind;
  status: AiAssistantRunStatus;
  content: string;
  providerId: string;
  model: string;
  prompt?: string;
  usageRecordId?: string;
  translation?: TranslationRuntimeCache;
  updatedAt: number;
};

interface RegisterAiAssistantRunInput {
  streamId: string;
  conversationId: string;
  assistantMessageId: string;
  kind: AiAssistantRunKind;
  providerId: string;
  model: string;
  prompt?: string;
  usageRecordId?: string;
  translation?: TranslationRuntimeCache;
}

interface AiAssistantRuntimeState {
  runs: Record<string, AiAssistantActiveRun>;
  completedRevision: number;
  registerRun: (run: RegisterAiAssistantRunInput) => void;
  attachUsageRecord: (streamId: string, usageRecordId: string) => void;
  failRun: (streamId: string, errorMessage?: string) => Promise<void>;
  getRunForConversation: (
    conversationId: string,
  ) => AiAssistantActiveRun | null;
}

let aiStreamUnsubscribe: (() => void) | null = null;
let translationStreamUnsubscribe: (() => void) | null = null;

const base64ToBlob = (base64: string, mimeType: string): Blob => {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new Blob([bytes], { type: mimeType });
};

const markRunCompleted = (streamId: string) => {
  useAiAssistantRuntimeStore.setState((state) => {
    const nextRuns = { ...state.runs };
    delete nextRuns[streamId];
    return {
      runs: nextRuns,
      completedRevision: state.completedRevision + 1,
    };
  });
};

const appendRunText = (streamId: string, delta: string) => {
  if (!delta) return;
  useAiAssistantRuntimeStore.setState((state) => {
    const run = state.runs[streamId];
    if (!run) return state;

    return {
      runs: {
        ...state.runs,
        [streamId]: {
          ...run,
          content: `${run.content}${delta}`,
          updatedAt: Date.now(),
        },
      },
    };
  });
};

const updateRunUsage = async (
  run: AiAssistantActiveRun,
  status: "completed" | "failed" | "cancelled",
  errorMessage?: string,
) => {
  if (!run.usageRecordId) return;
  try {
    await aiApi.updateUsageRecord(run.usageRecordId, {
      status,
      error: errorMessage || null,
    });
  } catch (error) {
    console.error("[AI] Failed to update usage record", error);
  }
};

const finishTextRun = async (
  streamId: string,
  status: "completed" | "failed" | "cancelled",
  errorMessage?: string,
) => {
  const run = useAiAssistantRuntimeStore.getState().runs[streamId];
  if (!run) return;

  const finalContent =
    run.content ||
    (status === "failed" ? errorMessage || "AI response failed" : "");

  await aiApi.updateMessage(run.assistantMessageId, {
    content: finalContent,
    status,
    metadata: errorMessage ? { error: errorMessage } : {},
  });
  await updateRunUsage(run, status, errorMessage);
  if (status === "completed") {
    completeManagedQuotaRequest(streamId);
  } else {
    releaseManagedQuotaRequest(streamId);
  }
  markRunCompleted(streamId);
};

const finishTranslationRun = async (
  streamId: string,
  status: "completed" | "failed" | "cancelled",
  errorMessage?: string,
) => {
  const run = useAiAssistantRuntimeStore.getState().runs[streamId];
  if (!run) return;

  const finalContent =
    run.content ||
    (status === "failed" ? errorMessage || "Translation failed" : "");
  const request = run.translation;

  if (
    status === "completed" &&
    request &&
    finalContent.trim() &&
    request.cacheEnabled
  ) {
    await translationApi.upsertCache({
      source_text: request.sourceText,
      translated_text: finalContent,
      source_language: request.sourceLanguage,
      target_language: request.targetLanguage,
      provider_id: request.provider.id,
      model: request.model,
      prompt_version: TRANSLATION_PROMPT_VERSION,
      max_entries: request.cacheMaxEntries,
    });
  }

  await aiApi.updateMessage(run.assistantMessageId, {
    content: finalContent,
    status,
    metadata: {
      ...(request
        ? {
            translation: {
              sourceLanguage: request.sourceLanguage,
              targetLanguage: request.targetLanguage,
              promptVersion: TRANSLATION_PROMPT_VERSION,
              fromCache: false,
            },
          }
        : {}),
      ...(errorMessage ? { error: errorMessage } : {}),
    },
  });
  await updateRunUsage(run, status, errorMessage);
  if (status === "completed") {
    completeManagedQuotaRequest(streamId);
  } else {
    releaseManagedQuotaRequest(streamId);
  }
  markRunCompleted(streamId);
};

const finishImageRun = async (streamId: string, event: Record<string, any>) => {
  const run = useAiAssistantRuntimeStore.getState().runs[streamId];
  if (!run) return;

  let asset: AiAsset | null = null;
  const revisedPrompt =
    typeof event.revisedPrompt === "string" ? event.revisedPrompt.trim() : "";
  const hasGeneratedImage = Boolean(event.imageBase64 || event.imageUrl);
  const assistantContent = hasGeneratedImage ? "" : revisedPrompt;
  if (event.imageBase64) {
    const mimeType = event.mimeType || "image/png";
    const blob = base64ToBlob(String(event.imageBase64), mimeType);
    asset = await aiApi.uploadAsset({
      conversation_id: run.conversationId,
      message_id: run.assistantMessageId,
      file: blob,
      file_name: "generated-image.png",
      mime_type: mimeType,
      prompt: run.prompt,
      provider_id: run.providerId,
      model: run.model,
      metadata: revisedPrompt ? { revisedPrompt } : {},
    });
  }

  await aiApi.updateMessage(run.assistantMessageId, {
    content: assistantContent,
    status: "completed",
    metadata: {
      ...(asset ? { assetIds: [asset.id] } : { imageUrl: event.imageUrl }),
      ...(revisedPrompt ? { revisedPrompt } : {}),
    },
  });
  await updateRunUsage(run, "completed");
  completeManagedQuotaRequest(streamId);
  markRunCompleted(streamId);
};

const handleAiStreamEvent = async ({
  streamId,
  event,
}: {
  streamId: string;
  event: Record<string, any>;
}) => {
  const run = useAiAssistantRuntimeStore.getState().runs[streamId];
  if (!run) return;

  if (event.type === "text_delta") {
    if (run.kind === "image") return;
    appendRunText(streamId, String(event.delta || ""));
    return;
  }
  if (event.type === "image_final") {
    await finishImageRun(streamId, event);
    return;
  }
  if (event.type === "done") {
    await finishTextRun(streamId, "completed");
    return;
  }
  if (event.type === "cancelled") {
    await finishTextRun(streamId, "cancelled");
    return;
  }
  if (event.type === "error") {
    await finishTextRun(streamId, "failed", event.message);
  }
};

const handleTranslationStreamEvent = async ({
  streamId,
  event,
}: {
  streamId: string;
  event: Record<string, any>;
}) => {
  const run = useAiAssistantRuntimeStore.getState().runs[streamId];
  if (!run) return;

  if (event.type === "text_delta") {
    appendRunText(streamId, String(event.delta || ""));
    return;
  }
  if (event.type === "done") {
    await finishTranslationRun(streamId, "completed");
    return;
  }
  if (event.type === "cancelled") {
    await finishTranslationRun(streamId, "cancelled");
    return;
  }
  if (event.type === "error") {
    await finishTranslationRun(streamId, "failed", event.message);
  }
};

const ensureAiAssistantRuntimeListeners = () => {
  if (!aiStreamUnsubscribe) {
    aiStreamUnsubscribe = rendererIpc.onAiStreamEvent((payload) => {
      void handleAiStreamEvent(payload);
    });
  }

  if (!translationStreamUnsubscribe) {
    translationStreamUnsubscribe = rendererIpc.onTranslationStreamEvent(
      (payload) => {
        void handleTranslationStreamEvent(payload);
      },
    );
  }
};

export const useAiAssistantRuntimeStore = create<AiAssistantRuntimeState>()(
  (set, get) => ({
    runs: {},
    completedRevision: 0,
    registerRun: (run) => {
      ensureAiAssistantRuntimeListeners();
      set((state) => ({
        runs: {
          ...state.runs,
          [run.streamId]: {
            ...run,
            content: "",
            status: run.kind === "image" ? "image" : "streaming",
            updatedAt: Date.now(),
          },
        },
      }));
    },
    attachUsageRecord: (streamId, usageRecordId) => {
      set((state) => {
        const run = state.runs[streamId];
        if (!run) return state;
        return {
          runs: {
            ...state.runs,
            [streamId]: {
              ...run,
              usageRecordId,
              updatedAt: Date.now(),
            },
          },
        };
      });
    },
    failRun: async (streamId, errorMessage) => {
      const run = get().runs[streamId];
      if (!run) return;
      if (run.kind === "translation") {
        await finishTranslationRun(streamId, "failed", errorMessage);
        return;
      }
      await finishTextRun(streamId, "failed", errorMessage);
    },
    getRunForConversation: (conversationId) =>
      Object.values(get().runs).find(
        (run) => run.conversationId === conversationId,
      ) || null,
  }),
);
