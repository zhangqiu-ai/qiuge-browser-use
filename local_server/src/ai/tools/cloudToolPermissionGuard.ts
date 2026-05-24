import type { AiToolDefinition } from "../../../../shared/ai";

export interface CloudToolPermissionContext {
  permissions?: string[];
}

export class CloudToolPermissionGuard {
  assertAllowed(
    tool: AiToolDefinition,
    context: CloudToolPermissionContext,
  ): { allowed: true } | { allowed: false; reason: string } {
    const requiredPermissions = tool.permissions || [];
    if (!requiredPermissions.length) return { allowed: true };

    const granted = new Set(context.permissions || []);
    const missing = requiredPermissions.filter(
      (permission) => !granted.has(permission),
    );
    if (missing.length) {
      return {
        allowed: false,
        reason: `Missing AI tool permissions: ${missing.join(", ")}`,
      };
    }

    return { allowed: true };
  }
}
