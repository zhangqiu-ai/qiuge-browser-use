import {
  AI_TOOL_DEFINITIONS,
  AI_TOOL_IDS,
  AiRuntimeError,
  requiresAiToolApprovalForMode,
  validateAiToolInput,
  type AiToolCallRequest,
  type AiToolCallResult,
  type AiToolDefinition,
} from "../../../../shared/ai";
import { BusinessToolRunner } from "./business/businessToolRunner";
import { CloudToolPermissionGuard } from "./cloudToolPermissionGuard";

export class CloudToolRegistry {
  private runner: BusinessToolRunner;
  private permissionGuard = new CloudToolPermissionGuard();

  constructor(private prisma?: any) {
    this.runner = new BusinessToolRunner(prisma);
  }

  listDefinitions() {
    return AI_TOOL_DEFINITIONS.filter(
      (tool) =>
        tool.executionScope === "cloud" ||
        tool.executionScope === "local-or-cloud",
    );
  }

  getDefinition(toolId: string): AiToolDefinition | null {
    return this.listDefinitions().find((tool) => tool.id === toolId) || null;
  }

  async callTool(
    request: AiToolCallRequest,
    context: {
      userId: string;
      permissions?: string[];
      enabledModuleKeys?: string[];
      isAdmin?: boolean;
      isSuperuser?: boolean;
      approved?: boolean;
      approvalId?: string | null;
      runId?: string | null;
      workflowId?: string | null;
      toolCallId?: string | null;
      agentPermissionMode?: unknown;
    },
  ): Promise<AiToolCallResult> {
    const tool = this.getDefinition(request.toolId);
    if (!tool) {
      throw new AiRuntimeError(
        "AI_PERMISSION_DENIED",
        `AI tool is not available: ${request.toolId}`,
      );
    }
    if (tool.riskLevel === "local-file" || tool.riskLevel === "shell") {
      throw new AiRuntimeError(
        "AI_PERMISSION_DENIED",
        `AI tool risk level is disabled: ${tool.riskLevel}`,
      );
    }

    const validation = validateAiToolInput(
      tool.inputSchema,
      request.input || {},
    );
    if (!validation.ok) {
      return {
        toolId: request.toolId,
        success: false,
        status: "failed",
        error: validation.errors.join("; "),
      };
    }

    const permission = this.permissionGuard.assertAllowed(tool, context);
    if (permission.allowed === false) {
      throw new AiRuntimeError("AI_PERMISSION_DENIED", permission.reason);
    }

    const requiresConfirmation = requiresAiToolApprovalForMode(
      tool,
      context.agentPermissionMode,
    );

    if (requiresConfirmation && !context.approved) {
      return {
        toolId: request.toolId,
        success: false,
        status: "waiting_confirmation",
        requiresConfirmation: true,
        output: {
          toolId: tool.id,
          toolName: tool.name,
          riskLevel: tool.riskLevel,
          allowedApprovalScopes: tool.allowedApprovalScopes || ["once"],
        },
      };
    }

    const output = await this.runner.run(request, context);
    return {
      toolId: request.toolId,
      success: true,
      status: "completed",
      output,
    };
  }
}

export const isCloudBusinessToolId = (toolId: string): boolean =>
  [
    AI_TOOL_IDS.searchCustomers,
    AI_TOOL_IDS.searchMolds,
    AI_TOOL_IDS.searchQuotations,
    AI_TOOL_IDS.deleteQuotations,
    AI_TOOL_IDS.searchTasks,
    AI_TOOL_IDS.getConversationContext,
    AI_TOOL_IDS.createTaskDraft,
    AI_TOOL_IDS.updateTaskStatusDraft,
    AI_TOOL_IDS.addTaskNoteDraft,
    AI_TOOL_IDS.createFollowUpReminderDraft,
    AI_TOOL_IDS.generateQuotationDraft,
    AI_TOOL_IDS.listBusinessEditActions,
    AI_TOOL_IDS.getBusinessEditSchema,
    AI_TOOL_IDS.resolveBusinessEntity,
    AI_TOOL_IDS.prepareBusinessEditDraft,
    AI_TOOL_IDS.previewBusinessEditDraft,
    AI_TOOL_IDS.applyBusinessEditDraft,
  ].includes(toolId as any);
