import config from "../../../config";
import { aiApi } from "../../api";
import type { AiToolCallRequest } from "../../types";

const { aiToolKeys } = config.ipcKeys;
const hasIpcRenderer = () => Boolean(window.ipcRenderer?.invoke);

const invoke = async <T>(channel: string, ...args: unknown[]) => {
  if (!window.ipcRenderer?.invoke) {
    throw new Error("AI tool IPC is unavailable in web mode.");
  }
  return (await window.ipcRenderer.invoke(channel, ...args)) as T;
};

export const aiToolClient = {
  listDefinitions: async () =>
    hasIpcRenderer()
      ? await invoke(aiToolKeys.listDefinitions)
      : {
          success: true,
          tools: (await aiApi.listToolDefinitions()).data,
        },
  callTool: async (request: unknown) =>
    hasIpcRenderer()
      ? await invoke(aiToolKeys.callTool, request)
      : {
          success: true,
          result: await aiApi.callTool(request as AiToolCallRequest),
        },
};
