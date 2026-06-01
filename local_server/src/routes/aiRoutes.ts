import { Router, type Request, type Response } from "express";
import multer from "multer";
import config from "../../../config";
import type { AuthMiddleware } from "../middleware/authMiddleware";
import type {
  AiAgentApprovalCreate,
  AiAgentApprovalDecision,
  AiAgentRunCreate,
  AiAgentRunUpdate,
  AiAgentStepCreate,
  AiAgentStepUpdate,
  AiAgentWorkflowCreate,
  AiAgentWorkflowRunCreate,
  AiAgentWorkflowUpdate,
  AiMemoryEntryCreate,
  AiMemoryEntryUpdate,
  AiConversationCreate,
  AiConversationUpdate,
  AiMessageCreate,
  AiMessageUpdate,
  AiSkillRunCreate,
  AiSkillRunUpdate,
  AiUsageCreate,
  AiUsageUpdate,
} from "../models/ai";
import type { AiToolCallRequest } from "../../../shared/ai";
import { AiPolicyResolver } from "../ai/control-plane";
import { AiHttpRuntimeBridge } from "../ai/runtime/aiHttpRuntimeBridge";
import { AiService } from "../services/aiService";

const apiPaths = config.apiPaths;

export class AiRoutes {
  private router: Router;
  private service: AiService;
  private policyResolver = new AiPolicyResolver();
  private runtimeBridge = new AiHttpRuntimeBridge();
  private authMiddleware: AuthMiddleware;
  private upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: 25 * 1024 * 1024,
    },
  });

  constructor(service: AiService, authMiddleware: AuthMiddleware) {
    this.router = Router();
    this.service = service;
    this.authMiddleware = authMiddleware;
    this.setupRoutes();
  }

  private setupRoutes() {
    const basePath = "/api/v1/ai";
    this.router.use(basePath, this.authMiddleware.authenticateToken);

    this.router.get(
      apiPaths.ai.assetBlob.replace("{assetId}", ":assetId"),
      this.authMiddleware.authenticateToken,
      this.getAssetBlob.bind(this),
    );
    this.router.get(
      apiPaths.ai.conversations,
      this.listConversations.bind(this),
    );
    this.router.post(
      apiPaths.ai.executionPolicy,
      this.resolveExecutionPolicy.bind(this),
    );
    this.router.get(apiPaths.ai.tools, this.listToolDefinitions.bind(this));
    this.router.post(apiPaths.ai.toolCall, this.callTool.bind(this));
    this.router.post(
      apiPaths.ai.runtimeStreams,
      this.runtimeBridge.startStream.bind(this.runtimeBridge),
    );
    this.router.get(
      apiPaths.ai.runtimeStreamEvents.replace("{streamId}", ":streamId"),
      this.runtimeBridge.connectEvents.bind(this.runtimeBridge),
    );
    this.router.post(
      apiPaths.ai.runtimeStreamCancel.replace("{streamId}", ":streamId"),
      this.runtimeBridge.cancelStream.bind(this.runtimeBridge),
    );
    this.router.post(
      apiPaths.ai.runtimeStreamPause.replace("{streamId}", ":streamId"),
      this.runtimeBridge.pauseStream.bind(this.runtimeBridge),
    );
    this.router.post(
      apiPaths.ai.runtimeProviderModels,
      this.runtimeBridge.fetchProviderModels.bind(this.runtimeBridge),
    );
    this.router.post(
      apiPaths.ai.runtimeProviderTest,
      this.runtimeBridge.testProvider.bind(this.runtimeBridge),
    );
    this.router.get(
      apiPaths.ai.businessEditActions,
      this.listBusinessEditActions.bind(this),
    );
    this.router.get(
      apiPaths.ai.businessEditActionSchema.replace("{actionId}", ":actionId"),
      this.getBusinessEditSchema.bind(this),
    );
    this.router.post(
      apiPaths.ai.businessEntityResolve,
      this.resolveBusinessEntity.bind(this),
    );
    this.router.get(
      apiPaths.ai.businessEditDrafts,
      this.listBusinessEditDrafts.bind(this),
    );
    this.router.post(
      apiPaths.ai.businessEditDrafts,
      this.prepareBusinessEditDraft.bind(this),
    );
    this.router.get(
      apiPaths.ai.businessEditDraft.replace("{draftId}", ":draftId"),
      this.getBusinessEditDraft.bind(this),
    );
    this.router.patch(
      apiPaths.ai.businessEditDraft.replace("{draftId}", ":draftId"),
      this.updateBusinessEditDraft.bind(this),
    );
    this.router.post(
      apiPaths.ai.businessEditDraftPreview.replace("{draftId}", ":draftId"),
      this.previewBusinessEditDraft.bind(this),
    );
    this.router.post(
      apiPaths.ai.businessEditDraftApply.replace("{draftId}", ":draftId"),
      this.applyBusinessEditDraft.bind(this),
    );
    this.router.post(
      apiPaths.ai.businessEditDraftCancel.replace("{draftId}", ":draftId"),
      this.cancelBusinessEditDraft.bind(this),
    );
    this.router.post(
      apiPaths.ai.conversations,
      this.createConversation.bind(this),
    );
    this.router.post(
      apiPaths.ai.usageRecords,
      this.createUsageRecord.bind(this),
    );
    this.router.post(apiPaths.ai.skillRuns, this.createSkillRun.bind(this));
    this.router.patch(
      apiPaths.ai.skillRun.replace("{id}", ":id"),
      this.updateSkillRun.bind(this),
    );
    this.router.get(apiPaths.ai.agentRuns, this.listAgentRuns.bind(this));
    this.router.post(apiPaths.ai.agentRuns, this.createAgentRun.bind(this));
    this.router.get(
      apiPaths.ai.agentRun.replace("{runId}", ":runId"),
      this.getAgentRun.bind(this),
    );
    this.router.patch(
      apiPaths.ai.agentRun.replace("{runId}", ":runId"),
      this.updateAgentRun.bind(this),
    );
    this.router.post(
      apiPaths.ai.agentRunSteps.replace("{runId}", ":runId"),
      this.createAgentStep.bind(this),
    );
    this.router.patch(
      apiPaths.ai.agentStep.replace("{stepId}", ":stepId"),
      this.updateAgentStep.bind(this),
    );
    this.router.get(
      apiPaths.ai.agentApprovals,
      this.listAgentApprovals.bind(this),
    );
    this.router.post(
      apiPaths.ai.agentApprovals,
      this.createAgentApproval.bind(this),
    );
    this.router.patch(
      apiPaths.ai.agentApproval.replace("{approvalId}", ":approvalId"),
      this.decideAgentApproval.bind(this),
    );
    this.router.get(
      apiPaths.ai.agentWorkflows,
      this.listAgentWorkflows.bind(this),
    );
    this.router.post(
      apiPaths.ai.agentWorkflows,
      this.createAgentWorkflow.bind(this),
    );
    this.router.post(
      apiPaths.ai.agentWorkflowEvents.replace("{eventType}", ":eventType"),
      this.triggerAgentWorkflowEvent.bind(this),
    );
    this.router.get(
      apiPaths.ai.agentWorkflow.replace("{workflowId}", ":workflowId"),
      this.getAgentWorkflow.bind(this),
    );
    this.router.patch(
      apiPaths.ai.agentWorkflow.replace("{workflowId}", ":workflowId"),
      this.updateAgentWorkflow.bind(this),
    );
    this.router.delete(
      apiPaths.ai.agentWorkflow.replace("{workflowId}", ":workflowId"),
      this.deleteAgentWorkflow.bind(this),
    );
    this.router.get(
      apiPaths.ai.agentWorkflowRuns.replace("{workflowId}", ":workflowId"),
      this.listAgentWorkflowRuns.bind(this),
    );
    this.router.post(
      apiPaths.ai.agentWorkflowRuns.replace("{workflowId}", ":workflowId"),
      this.createAgentWorkflowRun.bind(this),
    );
    this.router.get(
      apiPaths.ai.agentMemoryEntries,
      this.listMemoryEntries.bind(this),
    );
    this.router.post(
      apiPaths.ai.agentMemoryEntries,
      this.createMemoryEntry.bind(this),
    );
    this.router.patch(
      apiPaths.ai.agentMemoryEntry.replace("{memoryId}", ":memoryId"),
      this.updateMemoryEntry.bind(this),
    );
    this.router.post(
      apiPaths.ai.agentMemoryConfirm.replace("{memoryId}", ":memoryId"),
      this.confirmMemoryEntry.bind(this),
    );
    this.router.delete(
      apiPaths.ai.agentMemoryEntry.replace("{memoryId}", ":memoryId"),
      this.deleteMemoryEntry.bind(this),
    );
    this.router.patch(
      apiPaths.ai.usageRecord.replace("{id}", ":id"),
      this.updateUsageRecord.bind(this),
    );
    this.router.get(
      apiPaths.ai.conversation.replace("{id}", ":id"),
      this.getConversation.bind(this),
    );
    this.router.put(
      apiPaths.ai.conversation.replace("{id}", ":id"),
      this.updateConversation.bind(this),
    );
    this.router.delete(
      apiPaths.ai.conversation.replace("{id}", ":id"),
      this.deleteConversation.bind(this),
    );
    this.router.post(apiPaths.ai.messages, this.createMessage.bind(this));
    this.router.put(
      apiPaths.ai.message.replace("{id}", ":id"),
      this.updateMessage.bind(this),
    );
    this.router.post(
      apiPaths.ai.assets,
      this.upload.single("file"),
      this.uploadAsset.bind(this),
    );
    this.router.get(apiPaths.ai.assets, this.listAssets.bind(this));
    this.router.delete(
      apiPaths.ai.asset.replace("{assetId}", ":assetId"),
      this.deleteAsset.bind(this),
    );
  }

  private getCurrentUserId(req: Request): string {
    return (req.user as any)?.sub || (req.user as any)?.id || "";
  }

  private isSubscriptionActive(subscription: unknown): boolean {
    const value = subscription as
      | { status?: unknown; expiresAt?: unknown; expires_at?: unknown }
      | null
      | undefined;
    if (!value || typeof value !== "object") return false;
    if (value.status !== "active") return false;
    const expiresAt = String(value.expiresAt || value.expires_at || "");
    return !expiresAt || new Date(expiresAt).getTime() > Date.now();
  }

  private async getExecutionPolicyContext(userId: string) {
    const prisma: any = this.service.getClient();
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { identity_source: true },
    });
    if (user?.identity_source === "offline") {
      return { isOfflineUser: true, hasActiveSubscription: false };
    }

    const membershipCache = await prisma.workspace_membership_cache.findUnique({
      where: { user_id: userId },
      select: { subscription: true },
    });
    let subscription: unknown = null;
    try {
      subscription = membershipCache?.subscription
        ? JSON.parse(membershipCache.subscription)
        : null;
    } catch {
      subscription = null;
    }
    return {
      isOfflineUser: false,
      hasActiveSubscription: this.isSubscriptionActive(subscription),
    };
  }

  private async listConversations(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const includeArchived = req.query.includeArchived === "true";
      const result = await this.service.listConversations(
        userId,
        includeArchived,
      );
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "failed" });
    }
  }

  private async createConversation(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.createConversation(
        userId,
        req.body as AiConversationCreate,
      );
      res.status(201).json(data);
    } catch (error: any) {
      res.status(400).json({ error: error.message || "create failed" });
    }
  }

  private async resolveExecutionPolicy(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const context = await this.getExecutionPolicyContext(userId);
      const data = this.policyResolver.resolveExecutionPolicy(
        req.body || {},
        context,
      );
      res.json(data);
    } catch (error: any) {
      const status = error?.code === "AI_MANAGED_CLOUD_DISABLED" ? 409 : 400;
      res.status(status).json({
        error: error?.code || "AI_POLICY_ERROR",
        errorCode: error?.code || "AI_POLICY_ERROR",
        message: error?.message || "resolve policy failed",
      });
    }
  }

  private async getConversation(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.getConversation(userId, req.params.id);
      res.json(data);
    } catch (error: any) {
      const status = error.message === "conversation not found" ? 404 : 500;
      res.status(status).json({ error: error.message || "failed" });
    }
  }

  private async createUsageRecord(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.createUsageRecord(
        userId,
        req.body as AiUsageCreate,
      );
      res.status(201).json(data);
    } catch (error: any) {
      res.status(400).json({ error: error.message || "create usage failed" });
    }
  }

  private async updateUsageRecord(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.updateUsageRecord(
        userId,
        req.params.id,
        req.body as AiUsageUpdate,
      );
      res.json(data);
    } catch (error: any) {
      const status = error.message === "usage record not found" ? 404 : 400;
      res
        .status(status)
        .json({ error: error.message || "update usage failed" });
    }
  }

  private async listToolDefinitions(req: Request, res: Response) {
    try {
      void req;
      res.json(this.service.listToolDefinitions());
    } catch (error: any) {
      res.status(500).json({ error: error.message || "tools failed" });
    }
  }

  private async callTool(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const user = req.user as any;
      const data = await this.service.callTool(
        userId,
        req.body as AiToolCallRequest,
        {
          permissions: Array.isArray(user?.permissions) ? user.permissions : [],
          isAdmin: Boolean(user?.is_admin),
          isSuperuser: Boolean(user?.is_superuser),
        },
      );
      const status = data.status === "waiting_confirmation" ? 202 : 200;
      res.status(status).json(data);
    } catch (error: any) {
      const status = error?.code === "AI_PERMISSION_DENIED" ? 403 : 400;
      res.status(status).json({
        error: error?.code || "AI_TOOL_CALL_FAILED",
        message: error.message || "tool call failed",
      });
    }
  }

  private async userAccessContext(req: Request) {
    const user = req.user as any;
    const userId = this.getCurrentUserId(req);
    return {
      permissions: Array.isArray(user?.permissions) ? user.permissions : [],
      enabledModuleKeys:
        await this.service.getEnabledBusinessEditModuleKeys(userId),
      isAdmin: Boolean(user?.is_admin),
      isSuperuser: Boolean(user?.is_superuser),
    };
  }

  private async listBusinessEditActions(req: Request, res: Response) {
    try {
      const data = this.service.listBusinessEditActions(
        await this.userAccessContext(req),
        {
          entityType: req.query.entityType
            ? String(req.query.entityType)
            : undefined,
          operation: req.query.operation
            ? String(req.query.operation)
            : undefined,
          moduleKey: req.query.moduleKey
            ? String(req.query.moduleKey)
            : undefined,
        },
      );
      res.json(data);
    } catch (error: any) {
      res
        .status(500)
        .json({ error: error.message || "business actions failed" });
    }
  }

  private async getBusinessEditSchema(req: Request, res: Response) {
    try {
      const data = this.service.getBusinessEditSchema(
        req.params.actionId,
        await this.userAccessContext(req),
      );
      res.json(data);
    } catch (error: any) {
      const status = /permission/i.test(error.message) ? 403 : 404;
      res.status(status).json({ error: error.message || "schema failed" });
    }
  }

  private async resolveBusinessEntity(req: Request, res: Response) {
    try {
      const data = await this.service.resolveBusinessEntity(
        req.body || {},
        await this.userAccessContext(req),
      );
      res.json(data);
    } catch (error: any) {
      const status = /permission/i.test(error.message) ? 403 : 400;
      res.status(status).json({ error: error.message || "resolve failed" });
    }
  }

  private async listBusinessEditDrafts(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.listBusinessEditDrafts(userId, {
        status: req.query.status ? String(req.query.status) : undefined,
        entity_type: req.query.entityType
          ? String(req.query.entityType)
          : undefined,
        run_id: req.query.runId ? String(req.query.runId) : undefined,
        created_from: req.query.createdFrom
          ? String(req.query.createdFrom)
          : undefined,
        created_to: req.query.createdTo
          ? String(req.query.createdTo)
          : undefined,
        limit: req.query.limit ? Number(req.query.limit) : undefined,
      });
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "drafts failed" });
    }
  }

  private async getBusinessEditDraft(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.getBusinessEditDraft(
        userId,
        req.params.draftId,
      );
      res.json(data);
    } catch (error: any) {
      const status = /not found/.test(error.message) ? 404 : 500;
      res.status(status).json({ error: error.message || "draft failed" });
    }
  }

  private async prepareBusinessEditDraft(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.prepareBusinessEditDraft(
        userId,
        req.body || {},
        await this.userAccessContext(req),
      );
      res.status(201).json(data);
    } catch (error: any) {
      const status = /permission/i.test(error.message) ? 403 : 400;
      res.status(status).json({ error: error.message || "prepare failed" });
    }
  }

  private async previewBusinessEditDraft(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.previewBusinessEditDraft(
        userId,
        req.params.draftId,
        await this.userAccessContext(req),
      );
      res.json(data);
    } catch (error: any) {
      const status = /not found/.test(error.message)
        ? 404
        : /permission/i.test(error.message)
          ? 403
          : 400;
      res.status(status).json({ error: error.message || "preview failed" });
    }
  }

  private async updateBusinessEditDraft(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.updateBusinessEditDraft(
        userId,
        req.params.draftId,
        req.body || {},
        await this.userAccessContext(req),
      );
      res.json(data);
    } catch (error: any) {
      const status = /not found/.test(error.message)
        ? 404
        : /permission/i.test(error.message)
          ? 403
          : 400;
      res
        .status(status)
        .json({ error: error.message || "update draft failed" });
    }
  }

  private async applyBusinessEditDraft(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.applyBusinessEditDraft(
        userId,
        req.params.draftId,
        req.body || {},
        await this.userAccessContext(req),
      );
      res.json(data);
    } catch (error: any) {
      const status = /approval/i.test(error.message)
        ? 409
        : /conflict/i.test(error.message)
          ? 409
          : /permission/i.test(error.message)
            ? 403
            : 400;
      res.status(status).json({ error: error.message || "apply failed" });
    }
  }

  private async cancelBusinessEditDraft(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.updateBusinessEditDraft(
        userId,
        req.params.draftId,
        { status: "cancelled" },
        await this.userAccessContext(req),
      );
      res.json(data);
    } catch (error: any) {
      const status = /not found/.test(error.message)
        ? 404
        : /permission/i.test(error.message)
          ? 403
          : 400;
      res.status(status).json({ error: error.message || "cancel failed" });
    }
  }

  private parseBooleanQuery(value: unknown): boolean | undefined {
    if (value === "true") return true;
    if (value === "false") return false;
    return undefined;
  }

  private async createSkillRun(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.createSkillRun(
        userId,
        req.body as AiSkillRunCreate,
      );
      res.status(201).json(data);
    } catch (error: any) {
      res
        .status(400)
        .json({ error: error.message || "create skill run failed" });
    }
  }

  private async updateSkillRun(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.updateSkillRun(
        userId,
        req.params.id,
        req.body as AiSkillRunUpdate,
      );
      res.json(data);
    } catch (error: any) {
      const status = /not found/.test(error.message) ? 404 : 400;
      res
        .status(status)
        .json({ error: error.message || "update skill run failed" });
    }
  }

  private async listAgentRuns(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.listAgentRuns(userId, {
        status: req.query.status ? String(req.query.status) : undefined,
        trigger_source: req.query.trigger_source
          ? String(req.query.trigger_source)
          : undefined,
        conversation_id: req.query.conversation_id
          ? String(req.query.conversation_id)
          : undefined,
        workflow_id: req.query.workflow_id
          ? String(req.query.workflow_id)
          : undefined,
        limit: req.query.limit ? Number(req.query.limit) : undefined,
      });
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "agent runs failed" });
    }
  }

  private async getAgentRun(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.getAgentRun(userId, req.params.runId);
      res.json(data);
    } catch (error: any) {
      const status = /not found/.test(error.message) ? 404 : 500;
      res.status(status).json({ error: error.message || "agent run failed" });
    }
  }

  private async createAgentRun(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.createAgentRun(
        userId,
        req.body as AiAgentRunCreate,
      );
      res.status(201).json(data);
    } catch (error: any) {
      res.status(400).json({ error: error.message || "create run failed" });
    }
  }

  private async updateAgentRun(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.updateAgentRun(
        userId,
        req.params.runId,
        req.body as AiAgentRunUpdate,
      );
      res.json(data);
    } catch (error: any) {
      const status = /not found/.test(error.message) ? 404 : 400;
      res.status(status).json({ error: error.message || "update run failed" });
    }
  }

  private async createAgentStep(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.createAgentStep(userId, {
        ...(req.body as AiAgentStepCreate),
        run_id: req.params.runId,
      });
      res.status(201).json(data);
    } catch (error: any) {
      const status = /not found/.test(error.message) ? 404 : 400;
      res.status(status).json({ error: error.message || "create step failed" });
    }
  }

  private async updateAgentStep(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.updateAgentStep(
        userId,
        req.params.stepId,
        req.body as AiAgentStepUpdate,
      );
      res.json(data);
    } catch (error: any) {
      const status = /not found/.test(error.message) ? 404 : 400;
      res.status(status).json({ error: error.message || "update step failed" });
    }
  }

  private async listAgentApprovals(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.listPendingAgentApprovals(
        userId,
        req.query.limit ? Number(req.query.limit) : undefined,
      );
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "approvals failed" });
    }
  }

  private async createAgentApproval(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.createAgentApproval(
        userId,
        req.body as AiAgentApprovalCreate,
      );
      res.status(201).json(data);
    } catch (error: any) {
      const status = /not found/.test(error.message) ? 404 : 400;
      res
        .status(status)
        .json({ error: error.message || "create approval failed" });
    }
  }

  private async decideAgentApproval(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.decideAgentApproval(
        userId,
        req.params.approvalId,
        req.body as AiAgentApprovalDecision,
      );
      res.json(data);
    } catch (error: any) {
      const status = /not found/.test(error.message) ? 404 : 400;
      res
        .status(status)
        .json({ error: error.message || "decide approval failed" });
    }
  }

  private async listAgentWorkflows(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.listAgentWorkflows(userId, {
        status: req.query.status ? String(req.query.status) : undefined,
        enabled: this.parseBooleanQuery(req.query.enabled),
        limit: req.query.limit ? Number(req.query.limit) : undefined,
      });
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "workflows failed" });
    }
  }

  private async getAgentWorkflow(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.getAgentWorkflow(
        userId,
        req.params.workflowId,
      );
      res.json(data);
    } catch (error: any) {
      const status = /not found/.test(error.message) ? 404 : 500;
      res.status(status).json({ error: error.message || "workflow failed" });
    }
  }

  private async createAgentWorkflow(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.createAgentWorkflow(
        userId,
        req.body as AiAgentWorkflowCreate,
      );
      res.status(201).json(data);
    } catch (error: any) {
      res
        .status(400)
        .json({ error: error.message || "create workflow failed" });
    }
  }

  private async updateAgentWorkflow(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.updateAgentWorkflow(
        userId,
        req.params.workflowId,
        req.body as AiAgentWorkflowUpdate,
      );
      res.json(data);
    } catch (error: any) {
      const status = /not found/.test(error.message) ? 404 : 400;
      res
        .status(status)
        .json({ error: error.message || "update workflow failed" });
    }
  }

  private async deleteAgentWorkflow(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.deleteAgentWorkflow(
        userId,
        req.params.workflowId,
      );
      res.json(data);
    } catch (error: any) {
      const status = /not found/.test(error.message) ? 404 : 400;
      res
        .status(status)
        .json({ error: error.message || "delete workflow failed" });
    }
  }

  private async listAgentWorkflowRuns(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.listAgentWorkflowRuns(
        userId,
        req.params.workflowId,
        req.query.limit ? Number(req.query.limit) : undefined,
      );
      res.json(data);
    } catch (error: any) {
      const status = /not found/.test(error.message) ? 404 : 500;
      res
        .status(status)
        .json({ error: error.message || "workflow runs failed" });
    }
  }

  private async createAgentWorkflowRun(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.createAgentWorkflowRun(userId, {
        ...(req.body as AiAgentWorkflowRunCreate),
        workflow_id: req.params.workflowId,
      });
      res.status(201).json(data);
    } catch (error: any) {
      const status = /not found/.test(error.message) ? 404 : 400;
      res
        .status(status)
        .json({ error: error.message || "create workflow run failed" });
    }
  }

  private async triggerAgentWorkflowEvent(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.triggerAgentWorkflowEvent(
        userId,
        req.params.eventType,
        req.body && typeof req.body === "object" ? req.body : {},
      );
      res.status(201).json(data);
    } catch (error: any) {
      res
        .status(400)
        .json({ error: error.message || "trigger workflow event failed" });
    }
  }

  private async listMemoryEntries(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.listMemoryEntries(userId, {
        status: req.query.status ? String(req.query.status) : undefined,
        category: req.query.category ? String(req.query.category) : undefined,
        workspace_id: req.query.workspace_id
          ? String(req.query.workspace_id)
          : undefined,
        server_profile_id: req.query.server_profile_id
          ? String(req.query.server_profile_id)
          : undefined,
        limit: req.query.limit ? Number(req.query.limit) : undefined,
      });
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "memory failed" });
    }
  }

  private async createMemoryEntry(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.createMemoryEntry(
        userId,
        req.body as AiMemoryEntryCreate,
      );
      res.status(201).json(data);
    } catch (error: any) {
      res.status(400).json({ error: error.message || "create memory failed" });
    }
  }

  private async updateMemoryEntry(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.updateMemoryEntry(
        userId,
        req.params.memoryId,
        req.body as AiMemoryEntryUpdate,
      );
      res.json(data);
    } catch (error: any) {
      const status = /not found/.test(error.message) ? 404 : 400;
      res
        .status(status)
        .json({ error: error.message || "update memory failed" });
    }
  }

  private async confirmMemoryEntry(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.confirmMemoryEntry(
        userId,
        req.params.memoryId,
      );
      res.json(data);
    } catch (error: any) {
      const status = /not found/.test(error.message) ? 404 : 400;
      res
        .status(status)
        .json({ error: error.message || "confirm memory failed" });
    }
  }

  private async deleteMemoryEntry(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.deleteMemoryEntry(
        userId,
        req.params.memoryId,
      );
      res.json(data);
    } catch (error: any) {
      const status = /not found/.test(error.message) ? 404 : 400;
      res
        .status(status)
        .json({ error: error.message || "delete memory failed" });
    }
  }

  private async updateConversation(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.updateConversation(
        userId,
        req.params.id,
        req.body as AiConversationUpdate,
      );
      res.json(data);
    } catch (error: any) {
      const status = error.message === "conversation not found" ? 404 : 400;
      res.status(status).json({ error: error.message || "update failed" });
    }
  }

  private async deleteConversation(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.deleteConversation(userId, req.params.id);
      res.json(data);
    } catch (error: any) {
      const status = error.message === "conversation not found" ? 404 : 400;
      res.status(status).json({ error: error.message || "delete failed" });
    }
  }

  private async createMessage(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.createMessage(
        userId,
        req.body as AiMessageCreate,
      );
      res.status(201).json(data);
    } catch (error: any) {
      const status = error.message === "conversation not found" ? 404 : 400;
      res.status(status).json({ error: error.message || "create failed" });
    }
  }

  private async updateMessage(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const data = await this.service.updateMessage(
        userId,
        req.params.id,
        req.body as AiMessageUpdate,
      );
      res.json(data);
    } catch (error: any) {
      const status = error.message === "message not found" ? 404 : 400;
      res.status(status).json({ error: error.message || "update failed" });
    }
  }

  private async uploadAsset(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const asset = await this.service.storeGeneratedAsset(userId, {
        conversation_id: req.body.conversation_id,
        message_id: req.body.message_id || null,
        prompt: req.body.prompt || null,
        provider_id: req.body.provider_id || null,
        model: req.body.model || null,
        metadata: req.body.metadata ? JSON.parse(req.body.metadata) : {},
        file: req.file,
        file_name: req.body.file_name,
        mime_type: req.body.mime_type,
      });
      res.status(201).json(asset);
    } catch (error: any) {
      const status = /not found/.test(error.message) ? 404 : 400;
      res.status(status).json({ error: error.message || "upload failed" });
    }
  }

  private async listAssets(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const limitValue = Number(req.query.limit || 30);
      const source =
        req.query.source === "generated" || req.query.source === "uploaded"
          ? req.query.source
          : undefined;
      const data = await this.service.listAssets(userId, {
        assetType: String(req.query.asset_type || "image"),
        source,
        limit: Number.isFinite(limitValue) ? limitValue : 30,
      });
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "获取图片失败" });
    }
  }

  private async getAssetBlob(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const { asset, absolutePath } = await this.service.resolveAssetPath(
        userId,
        req.params.assetId,
      );
      res.setHeader("Content-Type", asset.mime_type);
      res.setHeader("Cache-Control", "private, max-age=86400");
      res.sendFile(absolutePath);
    } catch (error: any) {
      const status = /not found/.test(error.message) ? 404 : 400;
      res.status(status).json({ error: error.message || "asset failed" });
    }
  }

  private async deleteAsset(req: Request, res: Response) {
    try {
      const userId = this.getCurrentUserId(req);
      const result = await this.service.deleteAsset(userId, req.params.assetId);
      res.json(result);
    } catch (error: any) {
      const status = /not found/.test(error.message) ? 404 : 400;
      res.status(status).json({ error: error.message || "delete failed" });
    }
  }

  getRouter(): Router {
    return this.router;
  }
}
