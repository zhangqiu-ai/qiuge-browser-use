import config from "../../../config";

const { aiMcpKeys } = config.ipcKeys;

const invoke = async <T>(channel: string, ...args: unknown[]) => {
  if (!window.ipcRenderer?.invoke) {
    throw new Error("AI MCP IPC is unavailable in web mode.");
  }
  return (await window.ipcRenderer.invoke(channel, ...args)) as T;
};

export const aiMcpClient = {
  listServers: async () => await invoke(aiMcpKeys.listServers),
  listTools: async () => await invoke(aiMcpKeys.listTools),
};
