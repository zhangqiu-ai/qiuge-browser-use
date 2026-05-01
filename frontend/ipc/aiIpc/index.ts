import config from "../../../config";
import type {
  AiProviderConfig,
  AiStreamRequest,
} from "../../types/slice/aiType";

const { aiKeys } = config.ipcKeys;

export const aiIpc = {
  saveProviderSecret: async (providerId: string, apiKey: string) =>
    await window.ipcRenderer.invoke(
      aiKeys.saveProviderSecret,
      providerId,
      apiKey,
    ),
  deleteProviderSecret: async (providerId: string) =>
    await window.ipcRenderer.invoke(aiKeys.deleteProviderSecret, providerId),
  getProviderSecretStatus: async (providerId: string) =>
    await window.ipcRenderer.invoke(aiKeys.getProviderSecretStatus, providerId),
  testProvider: async (provider: AiProviderConfig, model: string) =>
    await window.ipcRenderer.invoke(aiKeys.testProvider, provider, model),
  startAiStream: async (request: AiStreamRequest) =>
    await window.ipcRenderer.invoke(aiKeys.startStream, request),
  cancelAiStream: async (streamId: string) =>
    await window.ipcRenderer.invoke(aiKeys.cancelStream, streamId),
  onAiStreamEvent: (
    listener: (payload: {
      streamId: string;
      event: Record<string, any>;
    }) => void,
  ) => {
    const wrapped = (_event: unknown, payload: any) => listener(payload);
    window.ipcRenderer.on(aiKeys.streamEvent, wrapped);
    return () => {
      window.ipcRenderer.off(aiKeys.streamEvent, wrapped);
    };
  },
};
