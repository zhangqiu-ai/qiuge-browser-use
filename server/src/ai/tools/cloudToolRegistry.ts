import {
  AI_TOOL_DEFINITIONS,
  AI_TOOL_EXECUTION_DISABLED,
  AiRuntimeError,
} from "../../../../shared/ai";

export class CloudToolRegistry {
  listDefinitions() {
    return AI_TOOL_DEFINITIONS.filter(
      (tool) =>
        tool.executionScope === "cloud" ||
        tool.executionScope === "local-or-cloud",
    );
  }

  async callTool(request?: unknown) {
    void request;
    throw new AiRuntimeError(
      AI_TOOL_EXECUTION_DISABLED,
      "Cloud AI tool execution is reserved but not enabled.",
    );
  }
}
