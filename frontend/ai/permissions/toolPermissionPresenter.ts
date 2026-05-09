import type { AiToolDefinition } from "../../../shared/ai";

export const toolPermissionPresenter = {
  summarize(tool: AiToolDefinition): string {
    return tool.permissions.join(", ");
  },
};
