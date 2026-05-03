import config from "../../../config";

const { aiToolKeys } = config.ipcKeys;

const invoke = async <T>(channel: string, ...args: unknown[]) => {
  if (!window.ipcRenderer?.invoke) {
    throw new Error("AI tool IPC is unavailable in web mode.");
  }
  return (await window.ipcRenderer.invoke(channel, ...args)) as T;
};

export const aiToolClient = {
  listDefinitions: async () => await invoke(aiToolKeys.listDefinitions),
  callTool: async (request: unknown) =>
    await invoke(aiToolKeys.callTool, request),
};
