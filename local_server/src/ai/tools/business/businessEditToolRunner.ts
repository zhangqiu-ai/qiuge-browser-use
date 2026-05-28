import { AI_TOOL_IDS, type AiToolCallRequest } from "../../../../../shared/ai";
import {
  AiBusinessEditApplyService,
  AiBusinessEditDraftService,
} from "../../edit-actions";

interface BusinessEditToolContext {
  userId: string;
  permissions?: string[];
  enabledModuleKeys?: string[];
  isAdmin?: boolean;
  isSuperuser?: boolean;
  approvalId?: string | null;
  runId?: string | null;
  workflowId?: string | null;
  toolCallId?: string | null;
}

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

const asString = (value: unknown): string | undefined =>
  typeof value === "string" && value.trim() ? value.trim() : undefined;

export class BusinessEditToolRunner {
  private draftService: AiBusinessEditDraftService;
  private applyService: AiBusinessEditApplyService;

  constructor(private prisma: any) {
    this.draftService = new AiBusinessEditDraftService(prisma);
    this.applyService = new AiBusinessEditApplyService(prisma);
  }

  async run(request: AiToolCallRequest, context: BusinessEditToolContext) {
    const input = asRecord(request.input);
    const metadata = asRecord(request.metadata);
    const accessContext = {
      permissions: context.permissions || [],
      enabledModuleKeys: context.enabledModuleKeys || [],
      isAdmin: context.isAdmin,
      isSuperuser: context.isSuperuser,
    };

    switch (request.toolId) {
      case AI_TOOL_IDS.listBusinessEditActions:
        return this.draftService.listActions(accessContext, {
          entityType: asString(input.entityType),
          operation: asString(input.operation),
          moduleKey: asString(input.moduleKey),
        });
      case AI_TOOL_IDS.getBusinessEditSchema:
        return this.draftService.getSchema(
          String(input.actionId || ""),
          accessContext,
        );
      case AI_TOOL_IDS.resolveBusinessEntity:
        return await this.draftService.resolveEntity(
          {
            entityType: String(input.entityType || ""),
            entityId: asString(input.entityId),
            keyword: asString(input.keyword),
            fields: asRecord(input.fields),
            limit:
              typeof input.limit === "number"
                ? Math.floor(input.limit)
                : undefined,
            includeInactive:
              typeof input.includeInactive === "boolean"
                ? input.includeInactive
                : undefined,
          },
          accessContext,
        );
      case AI_TOOL_IDS.prepareBusinessEditDraft:
        return await this.draftService.prepareDraft(
          context.userId,
          input,
          accessContext,
          {
            ...metadata,
            runId: context.runId || metadata.runId,
            workflowId: context.workflowId || metadata.workflowId,
            toolCallId: context.toolCallId || metadata.toolCallId,
          },
        );
      case AI_TOOL_IDS.previewBusinessEditDraft:
        return await this.draftService.previewDraft(
          context.userId,
          String(input.draftId || ""),
          accessContext,
        );
      case AI_TOOL_IDS.applyBusinessEditDraft:
        return await this.applyService.applyDraft(
          context.userId,
          String(input.draftId || ""),
          {
            ...accessContext,
            approvalId:
              context.approvalId ||
              asString(metadata.approvalId) ||
              asString(input.approvalId),
            runId: context.runId || asString(metadata.runId),
            workflowId: context.workflowId || asString(metadata.workflowId),
            toolCallId: context.toolCallId || asString(metadata.toolCallId),
            idempotencyKey: asString(input.idempotencyKey),
          },
        );
      default:
        throw new Error(`Unsupported business edit tool: ${request.toolId}`);
    }
  }
}

export const isBusinessEditToolId = (toolId: string): boolean =>
  [
    AI_TOOL_IDS.listBusinessEditActions,
    AI_TOOL_IDS.getBusinessEditSchema,
    AI_TOOL_IDS.resolveBusinessEntity,
    AI_TOOL_IDS.prepareBusinessEditDraft,
    AI_TOOL_IDS.previewBusinessEditDraft,
    AI_TOOL_IDS.applyBusinessEditDraft,
  ].includes(toolId as any);
