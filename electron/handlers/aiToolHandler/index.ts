import { localToolRegistry } from "../../ai-runtime";

export const aiToolHandler = {
  listDefinitions: async () => ({
    success: true,
    tools: localToolRegistry.listDefinitions(),
  }),

  callTool: async (request: any) => {
    try {
      const result = await localToolRegistry.callTool(request);
      return { success: true, result };
    } catch (error: any) {
      return {
        success: false,
        code: error?.code || "AI_TOOL_EXECUTION_DISABLED",
        message: error?.message || "AI tool execution is disabled",
      };
    }
  },
};
