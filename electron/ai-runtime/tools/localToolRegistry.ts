import {
  AI_TOOL_DEFINITIONS,
  AI_TOOL_EXECUTION_DISABLED,
  AiRuntimeError,
} from "../../../shared/ai";

export const localToolRegistry = {
  listDefinitions() {
    return AI_TOOL_DEFINITIONS;
  },

  async callTool(request?: unknown) {
    void request;
    throw new AiRuntimeError(
      AI_TOOL_EXECUTION_DISABLED,
      "AI tool execution is defined but hidden in this release.",
    );
  },
};
