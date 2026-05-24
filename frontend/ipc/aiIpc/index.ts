import config from "../../../config";
import type {
  AiExecutionRequest,
  AiProviderConfig,
  AiStreamEventEnvelope,
  AiStreamRequest,
} from "../../types/slice/aiType";
import { aiRuntimeTransport } from "../../ai/runtime/aiRuntimeTransport";

const { aiKeys } = config.ipcKeys;

type ProviderSecretStatus = {
  configured: boolean;
  encrypted: boolean;
  updatedAt?: string | null;
  preview?: string | null;
};

type ProviderSecretSaveResult = {
  success: boolean;
  message?: string;
  updatedAt?: string;
  preview?: string | null;
};

type ProviderSecretValueResult = {
  success: boolean;
  message?: string;
  apiKey?: string;
};

type ProviderActionResult = {
  success: boolean;
  message?: string;
};

type ProviderModelsResult = ProviderActionResult & {
  models?: Array<string | { id: string; name?: string }>;
};

const WEB_SECRET_STATUS: ProviderSecretStatus = {
  configured: false,
  encrypted: false,
  updatedAt: null,
  preview: null,
};

const getIpcRenderer = () => window.ipcRenderer;
const hasIpcRenderer = () => Boolean(getIpcRenderer()?.invoke);

const invokeAiIpc = async <T>(channel: string, ...args: unknown[]) => {
  const ipcRenderer = getIpcRenderer();
  if (!ipcRenderer?.invoke) {
    throw new Error("AI desktop IPC is unavailable in web mode.");
  }

  return (await ipcRenderer.invoke(channel, ...args)) as T;
};

export const aiIpc = {
  saveProviderSecret: async (providerId: string, apiKey: string) =>
    await invokeAiIpc<ProviderSecretSaveResult>(
      aiKeys.saveProviderSecret,
      providerId,
      apiKey,
    ),
  deleteProviderSecret: async (providerId: string) =>
    await invokeAiIpc<ProviderActionResult>(
      aiKeys.deleteProviderSecret,
      providerId,
    ),
  getProviderSecretStatus: async (providerId: string) => {
    if (!getIpcRenderer()?.invoke) {
      return WEB_SECRET_STATUS;
    }

    return await invokeAiIpc<ProviderSecretStatus>(
      aiKeys.getProviderSecretStatus,
      providerId,
    );
  },
  getProviderSecretValue: async (providerId: string) =>
    await invokeAiIpc<ProviderSecretValueResult>(
      aiKeys.getProviderSecretValue,
      providerId,
    ),
  fetchProviderModels: async (provider: AiProviderConfig) =>
    hasIpcRenderer()
      ? await invokeAiIpc<ProviderModelsResult>(
          aiKeys.fetchProviderModels,
          provider,
        )
      : await aiRuntimeTransport.fetchProviderModels(provider),
  testProvider: async (provider: AiProviderConfig, model: string) =>
    hasIpcRenderer()
      ? await invokeAiIpc<ProviderActionResult>(
          aiKeys.testProvider,
          provider,
          model,
        )
      : await aiRuntimeTransport.testProvider(provider, model),
  startAiStream: async (request: AiExecutionRequest | AiStreamRequest) =>
    hasIpcRenderer()
      ? await invokeAiIpc<ProviderActionResult>(aiKeys.startStream, request)
      : await aiRuntimeTransport.startStream(
          request as AiExecutionRequest,
          "ai",
        ),
  cancelAiStream: async (streamId: string) =>
    hasIpcRenderer()
      ? await invokeAiIpc<ProviderActionResult>(aiKeys.cancelStream, streamId)
      : await aiRuntimeTransport.cancelStream(streamId),
  pauseAiStream: async (streamId: string) =>
    hasIpcRenderer()
      ? await invokeAiIpc<ProviderActionResult>(aiKeys.pauseStream, streamId)
      : await aiRuntimeTransport.pauseStream(streamId),
  onAiStreamEvent: (listener: (payload: AiStreamEventEnvelope) => void) => {
    const ipcRenderer = getIpcRenderer();
    if (!ipcRenderer?.on || !ipcRenderer.off) {
      return aiRuntimeTransport.onAiStreamEvent(listener);
    }

    const wrapped = (_event: unknown, payload: any) => listener(payload);
    ipcRenderer.on(aiKeys.streamEvent, wrapped);
    return () => {
      ipcRenderer.off(aiKeys.streamEvent, wrapped);
    };
  },
};
