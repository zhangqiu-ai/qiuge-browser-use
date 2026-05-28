import { BrowserWindow } from "electron";
import config from "../../../config";
import type {
  AiExecutionRequest,
  AiProviderConfig,
  AiStreamRequest,
} from "../../../shared/ai";
import {
  localAgentRuntime,
  localAiExecutor,
  providerSecretVault,
} from "../../ai-runtime";

const { aiKeys } = config.ipcKeys;

const sendStreamEvent = (
  mainWindow: BrowserWindow,
  streamId: string,
  event: Record<string, any>,
) => {
  mainWindow.webContents.send(aiKeys.streamEvent, { streamId, event });
};

export const aiHandler = {
  saveProviderSecret: async (providerId: string, apiKey: string) =>
    providerSecretVault.saveProviderSecret(providerId, apiKey),

  deleteProviderSecret: async (providerId: string) =>
    providerSecretVault.deleteProviderSecret(providerId),

  getProviderSecretStatus: async (providerId: string) =>
    providerSecretVault.getProviderSecretStatus(providerId),

  getProviderSecretValue: async (providerId: string) =>
    providerSecretVault.getProviderSecretValue(providerId),

  fetchProviderModels: async (provider: AiProviderConfig) =>
    await localAiExecutor.fetchProviderModels(provider),

  testProvider: async (provider: AiProviderConfig, model: string) =>
    await localAiExecutor.testProvider(provider, model),

  startStream: async (
    mainWindow: BrowserWindow,
    request: AiExecutionRequest | AiStreamRequest,
  ) => {
    const forwardEvent = (streamId: string, event: Record<string, any>) => {
      sendStreamEvent(mainWindow, streamId, event);
    };
    if ("capability" in request) {
      return localAgentRuntime.execute(request, forwardEvent);
    }
    return localAiExecutor.startAiStream(request, forwardEvent);
  },

  cancelStream: async (streamId: string) =>
    localAgentRuntime.cancelStream(streamId),

  pauseStream: async (streamId: string) =>
    localAgentRuntime.pauseStream(streamId),
};
