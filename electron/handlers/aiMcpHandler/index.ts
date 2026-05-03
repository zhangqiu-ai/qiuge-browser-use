import { localMcpToolRegistry, mcpConfigStore } from "../../ai-runtime";

export const aiMcpHandler = {
  listServers: async () => ({
    success: true,
    servers: mcpConfigStore.listServers(),
  }),

  listTools: async () => ({
    success: true,
    tools: localMcpToolRegistry.listTools(),
  }),
};
