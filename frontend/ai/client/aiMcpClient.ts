import config from "../../../config";

const { aiMcpKeys } = config.ipcKeys;
const hasIpcRenderer = () => Boolean(window.ipcRenderer?.invoke);

const invoke = async <T>(channel: string, ...args: unknown[]) => {
  if (!window.ipcRenderer?.invoke) {
    throw new Error("AI MCP IPC is unavailable in web mode.");
  }
  return (await window.ipcRenderer.invoke(channel, ...args)) as T;
};

export const aiMcpClient = {
  listServers: async () =>
    hasIpcRenderer()
      ? await invoke(aiMcpKeys.listServers)
      : { success: true, servers: [] },
  listTools: async () =>
    hasIpcRenderer()
      ? await invoke(aiMcpKeys.listTools)
      : { success: true, tools: [] },
};
