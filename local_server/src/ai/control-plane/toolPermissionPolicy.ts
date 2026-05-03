export class ToolPermissionPolicy {
  canUseTool() {
    return { allowed: false, reason: "AI tool execution is hidden in v1." };
  }
}
