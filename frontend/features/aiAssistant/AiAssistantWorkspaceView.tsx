import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  BulbOutlined,
  CheckOutlined,
  CloseOutlined,
  CopyOutlined,
  DashboardOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  MessageOutlined,
  PaperClipOutlined,
  PlusOutlined,
  ReloadOutlined,
  RightOutlined,
  RollbackOutlined,
  SafetyCertificateOutlined,
  StopOutlined,
  ThunderboltOutlined,
  ToolOutlined,
  TranslationOutlined,
  WarningOutlined,
  FileImageOutlined,
} from "@ant-design/icons";
import { Dropdown, Input, Select, Tag, Tooltip } from "antd";
import type { TextAreaRef } from "antd/es/input/TextArea";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import type {
  ChangeEvent,
  ClipboardEvent as ReactClipboardEvent,
  KeyboardEvent as ReactKeyboardEvent,
  ReactNode,
  RefObject,
} from "react";
import { useTranslation } from "react-i18next";

import { aiApi } from "../../api";
import { rendererIpc } from "../../ipc";
import {
  notifyBusinessEditApplied,
  useAiAssistantRuntimeStore,
} from "../../stores";
import type {
  AiAgentApproval,
  AiAgentPlanItem,
  AiAgentRun,
  AiAgentWorkflow,
  AiAgentWorkflowRun,
  AiBusinessEditDraftSummary,
  AiBusinessEditDraftStatus,
  AiGenerationMode,
  AiMemoryEntry,
  AiMessage,
  TranslationLanguage,
} from "../../types";
import type { DailyQuotaSnapshot } from "../../../shared/ai/quota";
import { AI_TOOL_IDS, type AiAgentPermissionMode } from "../../../shared/ai";
import { AI_ASSISTANT_CARDS, type AiAssistantCard } from "./constants";
import BusinessDraftFieldEditor from "./BusinessDraftFieldEditor";
import QuotationTemplateDraftTableEditor from "./QuotationTemplateDraftTableEditor";
import {
  AiAssistantMarkdown,
  formatAttachmentSize,
  formatMessageTime,
  getAiAssetUrl,
  getMessageQuote,
  getQuoteSnippet,
  type AiImageViewerItem,
  type AiMessageQuote,
  type PendingImageAttachment,
} from "./shared";

const { TextArea } = Input;
const AiImageMarkupEditor = lazy(() => import("./AiImageMarkupEditor"));

const formatRunningElapsed = (startedAt: string, now: number) => {
  const startedAtMs = new Date(startedAt).getTime();
  if (!Number.isFinite(startedAtMs)) {
    return null;
  }

  const elapsedSeconds = Math.max(0, Math.floor((now - startedAtMs) / 1000));
  const hours = Math.floor(elapsedSeconds / 3600);
  const minutes = Math.floor((elapsedSeconds % 3600) / 60);
  const seconds = elapsedSeconds % 60;
  const twoDigits = (value: number) => String(value).padStart(2, "0");

  if (hours > 0) {
    return `${hours}:${twoDigits(minutes)}:${twoDigits(seconds)}`;
  }

  return `${twoDigits(minutes)}:${twoDigits(seconds)}`;
};

export type AgentWorkbenchTab = "runs" | "drafts" | "workflows" | "memory";

type AgentWorkbenchSnapshot = {
  runs: AiAgentRun[];
  approvals: AiAgentApproval[];
  workflows: AiAgentWorkflow[];
  memories: AiMemoryEntry[];
  drafts: Array<AiBusinessEditDraftSummary & Record<string, any>>;
};

type AgentMemoryScope = {
  workspaceId?: string | null;
  serverProfileId?: string | null;
};

type WorkflowDraftState = {
  name: string;
  goal: string;
  triggerType: "manual" | "schedule" | "event";
  scheduleType: "daily" | "weekly" | "interval";
  timeOfDay: string;
  intervalMinutes: string;
  weekDay: string;
  eventType: string;
  notificationMode: "important" | "silent";
  dailyRunLimit: string;
};

type DraftFilterState = {
  status: "" | AiBusinessEditDraftStatus;
  entityType: string;
  runId: string;
  createdRange: "" | "today" | "7d" | "30d";
};

const EMPTY_AGENT_WORKBENCH: AgentWorkbenchSnapshot = {
  runs: [],
  approvals: [],
  workflows: [],
  memories: [],
  drafts: [],
};

const EMPTY_DRAFT_FILTERS: DraftFilterState = {
  status: "",
  entityType: "",
  runId: "",
  createdRange: "",
};

const EMPTY_WORKFLOW_DRAFT: WorkflowDraftState = {
  name: "",
  goal: "",
  triggerType: "manual",
  scheduleType: "daily",
  timeOfDay: "09:00",
  intervalMinutes: "60",
  weekDay: "1",
  eventType: "task_due",
  notificationMode: "important",
  dailyRunLimit: "5",
};

const BUSINESS_EDIT_DRAFT_STATUS_OPTIONS: AiBusinessEditDraftStatus[] = [
  "draft",
  "waiting_confirmation",
  "approved",
  "applying",
  "applied",
  "rejected",
  "cancelled",
  "failed",
  "expired",
  "conflict",
];

const BUSINESS_EDIT_ENTITY_TYPE_OPTIONS = [
  "customer",
  "supplier",
  "project",
  "quotation",
  "mold",
  "moldDevelopment",
  "moldModification",
  "product",
  "productAssembly",
  "productStyle",
  "jobTask",
  "recurringTask",
  "steel",
  "plastic",
  "position",
  "positionType",
];

const BUSINESS_EDIT_CREATED_RANGE_OPTIONS: Array<
  Exclude<DraftFilterState["createdRange"], "">
> = ["today", "7d", "30d"];

const getDraftCreatedFrom = (
  range: DraftFilterState["createdRange"],
): string | undefined => {
  if (!range) return undefined;
  const date = new Date();
  if (range === "today") {
    date.setHours(0, 0, 0, 0);
    return date.toISOString();
  }
  const days = range === "7d" ? 7 : 30;
  date.setDate(date.getDate() - days);
  return date.toISOString();
};

const getRunStatusTone = (status: string) => {
  if (status === "completed") return "is-success";
  if (status === "failed" || status === "cancelled" || status === "expired") {
    return "is-danger";
  }
  if (
    status === "waiting_confirmation" ||
    status === "paused" ||
    status === "interrupted"
  ) {
    return "is-warning";
  }
  return "is-neutral";
};

const getDraftStatusTone = (status: string) => {
  if (status === "applied") return "is-success";
  if (
    ["failed", "rejected", "cancelled", "expired", "conflict"].includes(status)
  ) {
    return "is-danger";
  }
  if (status === "waiting_confirmation" || status === "applying") {
    return "is-warning";
  }
  return "is-neutral";
};

const formatAgentTime = (value?: string | null) => {
  if (!value) return "";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return date.toLocaleString([], {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatMemoryPreview = (value: string, maxLength = 32) => {
  const text = value.trim();
  if (!text) return "";
  return text.length > maxLength ? `${text.slice(0, maxLength)}...` : text;
};

const asRecord = (value: unknown): Record<string, any> => {
  if (typeof value === "string" && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as Record<string, any>)
        : {};
    } catch {
      return {};
    }
  }
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, any>)
    : {};
};

const getDraftFieldDiff = (draft: Record<string, any>) =>
  Array.isArray(draft.field_diff)
    ? draft.field_diff
    : Array.isArray(draft.fieldDiff)
      ? draft.fieldDiff
      : [];

const getDraftValidationIssues = (draft: Record<string, any>) => {
  const validation = draft.validation_result || draft.validationResult || {};
  return Array.isArray(validation.issues) ? validation.issues : [];
};

const getDraftRunId = (draft: Record<string, any>) => {
  const metadata =
    draft.metadata && typeof draft.metadata === "object" ? draft.metadata : {};
  return (
    draft.run_id ||
    draft.runId ||
    (typeof metadata.runId === "string" ? metadata.runId : null) ||
    null
  );
};

const loadPendingApprovalNotice = async (approvalId: string) => {
  const approvals = await aiApi.listAgentApprovals({ limit: 50 });
  return (
    approvals.data.find(
      (approval) => approval.id === approvalId && approval.status === "pending",
    ) || null
  );
};

const getMessageBusinessDrafts = (message: AiMessage) => {
  const drafts = message.metadata?.businessEditDrafts;
  return Array.isArray(drafts)
    ? drafts.filter(
        (draft): draft is AiBusinessEditDraftSummary & Record<string, any> =>
          Boolean(draft) &&
          typeof draft === "object" &&
          typeof draft.id === "string",
      )
    : [];
};

const getDraftResolvedRelation = (
  draft: Record<string, any>,
  fieldPath: string,
) => {
  const relation = asRecord(asRecord(draft.metadata).resolvedRelations)[
    fieldPath
  ];
  return relation && typeof relation === "object" ? relation : null;
};

const getDraftChangeValue = (
  draft: Record<string, any>,
  change: Record<string, any>,
  side: "before" | "after",
) => {
  const fieldPath = String(change.fieldPath || change.field_path || "");
  const rawValue =
    side === "before"
      ? change.beforeValueSummary || change.before_value_summary
      : change.afterValueSummary || change.after_value_summary;
  const relation = fieldPath
    ? getDraftResolvedRelation(draft, fieldPath)
    : null;
  if (relation?.displayName && side === "after") {
    return relation.displayName;
  }
  if (relation?.displayName && rawValue === relation.id) {
    return relation.displayName;
  }
  return rawValue;
};

const formatDraftValue = (value: unknown) => {
  if (value === null || value === undefined || value === "") return "-";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
};

const getLatestAgentStep = (run: AiAgentRun) => {
  const steps = run.steps || [];
  return steps.length ? steps[steps.length - 1] : null;
};

const getRunPlanItems = (run: AiAgentRun): AiAgentPlanItem[] =>
  Array.isArray(run.plan)
    ? run.plan.filter(
        (item): item is AiAgentPlanItem =>
          Boolean(item) &&
          typeof item === "object" &&
          typeof item.id === "string" &&
          typeof item.title === "string",
      )
    : [];

const getApprovalScopes = (approval: AiAgentApproval) => {
  const scopes = approval.metadata?.allowedApprovalScopes;
  return Array.isArray(scopes)
    ? scopes.filter(
        (scope): scope is "once" | "run" | "workflow" =>
          scope === "once" || scope === "run" || scope === "workflow",
      )
    : ["once"];
};

const isTerminalAgentRunStatus = (status?: string | null) =>
  Boolean(
    status && ["completed", "failed", "cancelled", "expired"].includes(status),
  );

const isResumableAgentRunStatus = (status?: string | null) =>
  Boolean(status && ["queued", "paused", "interrupted"].includes(status));

type AgentWorkbenchPanelProps = {
  initialTab?: AgentWorkbenchTab;
  onTriggerWorkflow?: (workflow: AiAgentWorkflow) => Promise<void> | void;
  onResumeRun?: (
    run: AiAgentRun,
    approvalContext?: Record<string, unknown>,
  ) => Promise<void> | void;
  onOpenRunResult?: (run: AiAgentRun) => Promise<void> | void;
  onOpenBusinessRecord?: (
    draft: AiBusinessEditDraftSummary & Record<string, any>,
  ) => Promise<void> | void;
  memoryScope?: AgentMemoryScope;
};

const AgentWorkbenchPanel = ({
  initialTab = "runs",
  onTriggerWorkflow,
  onResumeRun,
  onOpenRunResult,
  onOpenBusinessRecord,
  memoryScope,
}: AgentWorkbenchPanelProps) => {
  const { t } = useTranslation();
  const showApprovalNotice = useAiAssistantRuntimeStore(
    (state) => state.showApprovalNotice,
  );
  const normalizeWorkbenchTab = (tab: AgentWorkbenchTab) =>
    tab === "runs" ||
    tab === "drafts" ||
    tab === "workflows" ||
    tab === "memory"
      ? tab
      : "runs";
  const [activeTab, setActiveTab] = useState<AgentWorkbenchTab>(
    normalizeWorkbenchTab(initialTab),
  );
  const [snapshot, setSnapshot] = useState<AgentWorkbenchSnapshot>(
    EMPTY_AGENT_WORKBENCH,
  );
  const [isLoading, setIsLoading] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [editingDraftError, setEditingDraftError] = useState<string | null>(
    null,
  );
  const [draftFilters, setDraftFilters] =
    useState<DraftFilterState>(EMPTY_DRAFT_FILTERS);
  const [workflowDraft, setWorkflowDraft] =
    useState<WorkflowDraftState>(EMPTY_WORKFLOW_DRAFT);
  const [editingWorkflowId, setEditingWorkflowId] = useState<string | null>(
    null,
  );
  const [workflowHistory, setWorkflowHistory] = useState<{
    workflowId: string;
    workflowName: string;
    runs: AiAgentWorkflowRun[];
  } | null>(null);

  useEffect(() => {
    setActiveTab(normalizeWorkbenchTab(initialTab));
  }, [initialTab]);

  const loadSnapshot = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!options?.silent) setIsLoading(true);
      try {
        const [runs, approvals, workflows, memories, drafts] =
          await Promise.all([
            aiApi.listAgentRuns({ limit: 6 }),
            aiApi.listAgentApprovals({ limit: 6 }),
            aiApi.listAgentWorkflows({ limit: 6 }),
            aiApi.listMemoryEntries({
              limit: 6,
              ...(memoryScope?.workspaceId
                ? { workspace_id: memoryScope.workspaceId }
                : {}),
              ...(memoryScope?.serverProfileId
                ? { server_profile_id: memoryScope.serverProfileId }
                : {}),
            }),
            aiApi.listBusinessEditDrafts({
              limit: 8,
              ...(draftFilters.status ? { status: draftFilters.status } : {}),
              ...(draftFilters.entityType
                ? { entityType: draftFilters.entityType }
                : {}),
              ...(draftFilters.runId.trim()
                ? { runId: draftFilters.runId.trim() }
                : {}),
              ...(draftFilters.createdRange
                ? {
                    createdFrom: getDraftCreatedFrom(draftFilters.createdRange),
                  }
                : {}),
            }),
          ]);
        setSnapshot({
          runs: runs.data,
          approvals: approvals.data,
          workflows: workflows.data,
          memories: memories.data,
          drafts: drafts.data,
        });
      } catch (error) {
        console.error("[AI] Failed to load agent workbench", error);
      } finally {
        if (!options?.silent) setIsLoading(false);
      }
    },
    [
      draftFilters.entityType,
      draftFilters.createdRange,
      draftFilters.runId,
      draftFilters.status,
      memoryScope?.serverProfileId,
      memoryScope?.workspaceId,
    ],
  );

  useEffect(() => {
    let disposed = false;
    const load = async () => {
      await loadSnapshot();
      if (disposed) return;
    };
    void load();
    const intervalId = window.setInterval(() => {
      void loadSnapshot({ silent: true });
    }, 15_000);
    const refreshAfterBusinessEdit = () => {
      void loadSnapshot({ silent: true });
    };
    window.addEventListener(
      "ai-business-edit-applied",
      refreshAfterBusinessEdit,
    );
    return () => {
      disposed = true;
      window.clearInterval(intervalId);
      window.removeEventListener(
        "ai-business-edit-applied",
        refreshAfterBusinessEdit,
      );
    };
  }, [loadSnapshot]);

  const runWorkbenchAction = useCallback(
    async (id: string, action: () => Promise<void>) => {
      setActionId(id);
      try {
        await action();
        await loadSnapshot({ silent: true });
      } catch (error) {
        console.error("[AI] Agent workbench action failed", error);
      } finally {
        setActionId(null);
      }
    },
    [loadSnapshot],
  );

  const updateRunStatus = useCallback(
    async (
      run: AiAgentRun,
      status: "queued" | "paused" | "cancelled",
      error?: string,
    ) => {
      await runWorkbenchAction(`run:${run.id}:${status}`, async () => {
        if ((status === "cancelled" || status === "paused") && run.stream_id) {
          if (run.capability === "translation") {
            if (status === "paused") {
              await rendererIpc.pauseTranslationStream(run.stream_id);
            } else {
              await rendererIpc.cancelTranslationStream(run.stream_id);
            }
          } else {
            if (status === "paused") {
              await rendererIpc.pauseAiStream(run.stream_id);
            } else {
              await rendererIpc.cancelAiStream(run.stream_id);
            }
          }
        }
        await aiApi.updateAgentRun(run.id, {
          status,
          error: error || null,
          completed_at:
            status === "cancelled" ? new Date().toISOString() : null,
        });
      });
    },
    [runWorkbenchAction],
  );

  const decideApproval = useCallback(
    async (
      approval: AiAgentApproval,
      status: "approved" | "rejected",
      scope: "once" | "run" | "workflow" = "once",
    ) => {
      await runWorkbenchAction(
        `approval:${approval.id}:${status}:${scope}`,
        async () => {
          await aiApi.decideAgentApproval(approval.id, {
            status,
            scope,
          });
          if (onResumeRun && status === "approved") {
            const run = await aiApi.getAgentRun(approval.run_id);
            if (
              run.status === "queued" ||
              run.status === "waiting_confirmation"
            ) {
              await onResumeRun(run, {
                approvalId: approval.id,
                approvedToolId: approval.tool_id || undefined,
                approvalScope: scope,
              });
            }
          }
          if (
            onResumeRun &&
            status === "rejected" &&
            approval.metadata?.approvalKind !== "plan"
          ) {
            const run = await aiApi.getAgentRun(approval.run_id);
            if (
              run.status === "queued" ||
              run.status === "waiting_confirmation"
            ) {
              await onResumeRun(run, {
                rejectedApprovalId: approval.id,
                rejectedToolId: approval.tool_id || undefined,
                rejectedToolObservation:
                  approval.decision_note ||
                  t(
                    "aiAssistant.page.agentWorkbench.approvalModal.rejectedObservation",
                  ),
              });
            }
          }
        },
      );
    },
    [onResumeRun, runWorkbenchAction, t],
  );

  const toggleWorkflow = useCallback(
    async (workflow: AiAgentWorkflow) => {
      const nextEnabled = !workflow.enabled;
      await runWorkbenchAction(`workflow:${workflow.id}:toggle`, async () => {
        await aiApi.updateAgentWorkflow(workflow.id, {
          enabled: nextEnabled,
          status: nextEnabled ? "active" : "paused",
        });
      });
    },
    [runWorkbenchAction],
  );

  const startWorkflowEdit = useCallback((workflow: AiAgentWorkflow) => {
    const triggerConfig = workflow.trigger_config || {};
    const executionBudget = workflow.execution_budget || {};
    const notificationPolicy = workflow.notification_policy || {};
    const notifyOn = Array.isArray(notificationPolicy.notifyOn)
      ? notificationPolicy.notifyOn
      : [];
    setEditingWorkflowId(workflow.id);
    setWorkflowDraft({
      name: workflow.name || "",
      goal:
        typeof workflow.input_template?.goal === "string"
          ? workflow.input_template.goal
          : workflow.description || "",
      triggerType:
        workflow.trigger_type === "schedule" ||
        workflow.trigger_type === "event"
          ? workflow.trigger_type
          : "manual",
      scheduleType:
        triggerConfig.scheduleType === "weekly" ||
        triggerConfig.scheduleType === "interval"
          ? triggerConfig.scheduleType
          : "daily",
      timeOfDay:
        typeof triggerConfig.timeOfDay === "string"
          ? triggerConfig.timeOfDay
          : "09:00",
      intervalMinutes:
        typeof triggerConfig.intervalMinutes === "number"
          ? String(triggerConfig.intervalMinutes)
          : "60",
      weekDay: Array.isArray(triggerConfig.daysOfWeek)
        ? String(triggerConfig.daysOfWeek[0] ?? 1)
        : "1",
      eventType:
        typeof triggerConfig.eventType === "string"
          ? triggerConfig.eventType
          : "task_due",
      notificationMode: notifyOn.length ? "important" : "silent",
      dailyRunLimit:
        typeof executionBudget.dailyRunLimit === "number"
          ? String(executionBudget.dailyRunLimit)
          : "5",
    });
  }, []);

  const resetWorkflowDraft = useCallback(() => {
    setEditingWorkflowId(null);
    setWorkflowDraft(EMPTY_WORKFLOW_DRAFT);
  }, []);

  const buildWorkflowPayload = useCallback(() => {
    const triggerConfig =
      workflowDraft.triggerType === "schedule"
        ? {
            scheduleType: workflowDraft.scheduleType,
            timeOfDay: workflowDraft.timeOfDay,
            intervalMinutes: Number(workflowDraft.intervalMinutes) || 60,
            ...(workflowDraft.scheduleType === "weekly"
              ? { daysOfWeek: [Number(workflowDraft.weekDay) || 1] }
              : {}),
          }
        : workflowDraft.triggerType === "event"
          ? { eventType: workflowDraft.eventType || "task_due" }
          : {};

    return {
      name: workflowDraft.name.trim(),
      description: workflowDraft.goal.trim(),
      enabled: false,
      trigger_type: workflowDraft.triggerType,
      trigger_config: triggerConfig,
      agent_id: "chat-agent",
      capability: "chat",
      input_template: {
        goal: workflowDraft.goal.trim(),
      },
      tool_scope: [
        AI_TOOL_IDS.searchTasks,
        AI_TOOL_IDS.searchCustomers,
        AI_TOOL_IDS.searchMolds,
        AI_TOOL_IDS.getConversationContext,
        AI_TOOL_IDS.createFollowUpReminderDraft,
        AI_TOOL_IDS.listBusinessEditActions,
        AI_TOOL_IDS.getBusinessEditSchema,
        AI_TOOL_IDS.resolveBusinessEntity,
        AI_TOOL_IDS.prepareBusinessEditDraft,
        AI_TOOL_IDS.previewBusinessEditDraft,
      ],
      risk_level: "read-sensitive",
      execution_budget: {
        maxSteps: 12,
        maxToolCalls: 6,
        maxModelCalls: 8,
        maxRuntimeSeconds: 600,
        maxStepSeconds: 90,
        dailyRunLimit: Math.max(Number(workflowDraft.dailyRunLimit) || 5, 1),
      },
      approval_policy: {
        defaultScope: "once",
        requireApprovalFor: ["local-file-mutation", "business-mutation"],
      },
      notification_policy: {
        notifyOn:
          workflowDraft.notificationMode === "silent"
            ? []
            : ["waiting_confirmation", "failed", "completed"],
      },
      status: "active",
      metadata: {
        workspaceId: memoryScope?.workspaceId || null,
        serverProfileId: memoryScope?.serverProfileId || null,
      },
    };
  }, [memoryScope?.serverProfileId, memoryScope?.workspaceId, workflowDraft]);

  const saveWorkflow = useCallback(async () => {
    if (!workflowDraft.name.trim() || !workflowDraft.goal.trim()) return;
    await runWorkbenchAction(
      editingWorkflowId
        ? `workflow:${editingWorkflowId}:save`
        : "workflow:create",
      async () => {
        const payload = buildWorkflowPayload();
        if (editingWorkflowId) {
          await aiApi.updateAgentWorkflow(editingWorkflowId, payload);
        } else {
          await aiApi.createAgentWorkflow(payload);
        }
        resetWorkflowDraft();
      },
    );
  }, [
    buildWorkflowPayload,
    editingWorkflowId,
    resetWorkflowDraft,
    runWorkbenchAction,
    workflowDraft.goal,
    workflowDraft.name,
  ]);

  const duplicateWorkflow = useCallback(
    async (workflow: AiAgentWorkflow) => {
      await runWorkbenchAction(`workflow:${workflow.id}:copy`, async () => {
        await aiApi.createAgentWorkflow({
          name: t("aiAssistant.page.agentWorkbench.workflows.copyName", {
            name: workflow.name,
          }),
          description: workflow.description || null,
          enabled: false,
          trigger_type: workflow.trigger_type,
          trigger_config: workflow.trigger_config || {},
          agent_id: workflow.agent_id,
          capability: workflow.capability,
          input_template: workflow.input_template || {},
          tool_scope: workflow.tool_scope || [],
          risk_level: workflow.risk_level,
          execution_budget: workflow.execution_budget || {},
          approval_policy: workflow.approval_policy || {},
          notification_policy: workflow.notification_policy || {},
          status: "active",
          metadata: workflow.metadata || {},
        });
      });
    },
    [runWorkbenchAction, t],
  );

  const triggerWorkflow = useCallback(
    async (workflow: AiAgentWorkflow) => {
      await runWorkbenchAction(`workflow:${workflow.id}:run`, async () => {
        if (onTriggerWorkflow) {
          await onTriggerWorkflow(workflow);
          return;
        }
        await aiApi.createAgentWorkflowRun(workflow.id, {
          trigger_source: "manual",
          trigger_payload: {
            requestedAt: new Date().toISOString(),
          },
        });
      });
    },
    [onTriggerWorkflow, runWorkbenchAction],
  );

  const deleteWorkflow = useCallback(
    async (workflow: AiAgentWorkflow) => {
      await runWorkbenchAction(`workflow:${workflow.id}:delete`, async () => {
        await aiApi.deleteAgentWorkflow(workflow.id);
        if (workflowHistory?.workflowId === workflow.id) {
          setWorkflowHistory(null);
        }
      });
    },
    [runWorkbenchAction, workflowHistory?.workflowId],
  );

  const loadWorkflowHistory = useCallback(
    async (workflow: AiAgentWorkflow) => {
      await runWorkbenchAction(`workflow:${workflow.id}:history`, async () => {
        const history = await aiApi.listAgentWorkflowRuns(workflow.id, {
          limit: 5,
        });
        setWorkflowHistory({
          workflowId: workflow.id,
          workflowName: workflow.name,
          runs: history.data,
        });
      });
    },
    [runWorkbenchAction],
  );

  const resumeRun = useCallback(
    async (run: AiAgentRun, actionLabel: string) => {
      await runWorkbenchAction(`run:${run.id}:${actionLabel}`, async () => {
        if (onResumeRun) {
          await onResumeRun(run);
          return;
        }
        await updateRunStatus(run, "queued");
      });
    },
    [onResumeRun, runWorkbenchAction, updateRunStatus],
  );

  const openRunResult = useCallback(
    async (run: AiAgentRun) => {
      if (!onOpenRunResult || !run.conversation_id) return;
      await runWorkbenchAction(`run:${run.id}:open`, async () => {
        await onOpenRunResult(run);
      });
    },
    [onOpenRunResult, runWorkbenchAction],
  );

  const confirmMemory = useCallback(
    async (memory: AiMemoryEntry) => {
      await runWorkbenchAction(`memory:${memory.id}:confirm`, async () => {
        await aiApi.confirmMemoryEntry(memory.id);
      });
    },
    [runWorkbenchAction],
  );

  const disableMemory = useCallback(
    async (memory: AiMemoryEntry) => {
      await runWorkbenchAction(`memory:${memory.id}:disable`, async () => {
        await aiApi.updateMemoryEntry(memory.id, { status: "disabled" });
      });
    },
    [runWorkbenchAction],
  );

  const deleteMemory = useCallback(
    async (memory: AiMemoryEntry) => {
      await runWorkbenchAction(`memory:${memory.id}:delete`, async () => {
        await aiApi.deleteMemoryEntry(memory.id);
      });
    },
    [runWorkbenchAction],
  );

  const previewBusinessDraft = useCallback(
    async (draft: AiBusinessEditDraftSummary & Record<string, any>) => {
      await runWorkbenchAction(
        `business-draft:${draft.id}:preview`,
        async () => {
          await aiApi.previewBusinessEditDraft(draft.id);
        },
      );
    },
    [runWorkbenchAction],
  );

  const requestBusinessDraftApply = useCallback(
    async (draft: AiBusinessEditDraftSummary & Record<string, any>) => {
      await runWorkbenchAction(`business-draft:${draft.id}:apply`, async () => {
        const result = await aiApi.callTool({
          toolId: AI_TOOL_IDS.applyBusinessEditDraft,
          input: { draftId: draft.id },
          metadata: {
            approvalKind: "ui-business-draft-apply",
            draftApplySource: "workbench",
            runId: getDraftRunId(draft),
            inputSummary: `${draft.action_id || draft.actionId || draft.entity_type || draft.entityType}`,
            impactSummary:
              draft.metadata?.impactSummary ||
              t("aiAssistant.page.agentWorkbench.drafts.applyImpact"),
          },
        });
        if (
          result.status === "waiting_confirmation" &&
          typeof result.approvalId === "string"
        ) {
          const approval = await loadPendingApprovalNotice(result.approvalId);
          if (approval) {
            showApprovalNotice(approval);
          }
          return;
        }
        if (result.success) {
          const appliedDraft =
            result.output &&
            typeof result.output === "object" &&
            !Array.isArray(result.output) &&
            (result.output as Record<string, any>).draft
              ? ((result.output as Record<string, any>)
                  .draft as AiBusinessEditDraftSummary & Record<string, any>)
              : await aiApi.getBusinessEditDraft(draft.id);
          await notifyBusinessEditApplied({
            draftId: draft.id,
            affectedEntityType:
              appliedDraft.apply_result?.affectedEntityType ||
              appliedDraft.applyResult?.affectedEntityType ||
              appliedDraft.entity_type ||
              appliedDraft.entityType ||
              null,
            affectedEntityId:
              appliedDraft.apply_result?.affectedEntityId ||
              appliedDraft.applyResult?.affectedEntityId ||
              appliedDraft.entity_id ||
              appliedDraft.entityId ||
              null,
          });
        }
      });
    },
    [runWorkbenchAction, showApprovalNotice, t],
  );

  const rejectBusinessDraft = useCallback(
    async (draft: AiBusinessEditDraftSummary & Record<string, any>) => {
      await runWorkbenchAction(
        `business-draft:${draft.id}:reject`,
        async () => {
          await aiApi.updateBusinessEditDraft(draft.id, { status: "rejected" });
        },
      );
    },
    [runWorkbenchAction],
  );

  const cancelBusinessDraft = useCallback(
    async (draft: AiBusinessEditDraftSummary & Record<string, any>) => {
      await runWorkbenchAction(
        `business-draft:${draft.id}:cancel`,
        async () => {
          await aiApi.cancelBusinessEditDraft(draft.id);
        },
      );
    },
    [runWorkbenchAction],
  );

  const rejectAllVisibleBusinessDrafts = useCallback(async () => {
    await runWorkbenchAction("business-draft:reject-all", async () => {
      const pendingDrafts = snapshot.drafts.filter(
        (draft) =>
          !["applied", "rejected", "cancelled"].includes(String(draft.status)),
      );
      await Promise.all(
        pendingDrafts.map((draft) =>
          aiApi.updateBusinessEditDraft(draft.id, { status: "rejected" }),
        ),
      );
    });
  }, [runWorkbenchAction, snapshot.drafts]);

  const startEditingBusinessDraft = useCallback(
    (draft: AiBusinessEditDraftSummary & Record<string, any>) => {
      setEditingDraftId(draft.id);
      setEditingDraftError(null);
    },
    [],
  );

  const saveBusinessDraftEdits = useCallback(
    async (
      draft: AiBusinessEditDraftSummary & Record<string, any>,
      fields: Record<string, unknown>,
    ) => {
      await runWorkbenchAction(`business-draft:${draft.id}:save`, async () => {
        await aiApi.updateBusinessEditDraft(draft.id, { fields });
        setEditingDraftId(null);
        setEditingDraftError(null);
      });
    },
    [runWorkbenchAction],
  );

  const openBusinessRecord = useCallback(
    async (draft: AiBusinessEditDraftSummary & Record<string, any>) => {
      if (!onOpenBusinessRecord) return;
      await runWorkbenchAction(`business-draft:${draft.id}:open`, async () => {
        await onOpenBusinessRecord(draft);
      });
    },
    [onOpenBusinessRecord, runWorkbenchAction],
  );

  const copyBusinessDraftSummary = useCallback(
    async (draft: AiBusinessEditDraftSummary & Record<string, any>) => {
      const changes = getDraftFieldDiff(draft)
        .map(
          (change: any) =>
            `${change.fieldLabel || change.field_path || change.fieldPath}: ${formatDraftValue(getDraftChangeValue(draft, change, "before"))} -> ${formatDraftValue(getDraftChangeValue(draft, change, "after"))}`,
        )
        .join("\n");
      await navigator.clipboard?.writeText(
        [
          `${draft.action_id || draft.actionId} ${draft.status}`,
          draft.metadata?.impactSummary,
          changes,
        ]
          .filter(Boolean)
          .join("\n"),
      );
    },
    [],
  );

  const activeRuns = snapshot.runs.filter(
    (run) => !isTerminalAgentRunStatus(String(run.status)),
  );
  const activeRun = activeRuns[0] || null;
  const recentRuns = activeRun
    ? snapshot.runs.filter((run) => run.id !== activeRun.id)
    : snapshot.runs;
  const waitingApproval = snapshot.approvals[0] || null;
  const runningStep = activeRun ? getLatestAgentStep(activeRun) : null;
  const activeRunPlan = activeRun ? getRunPlanItems(activeRun) : [];
  const waitingApprovalScopes = waitingApproval
    ? getApprovalScopes(waitingApproval)
    : [];
  const showRunPanel = activeTab === "runs";
  const showApprovalPanel = activeTab === "runs";
  const showDraftPanel = activeTab === "drafts";
  const showWorkflowPanel = activeTab === "workflows";
  const showMemoryPanel = activeTab === "memory";

  return (
    <section
      className="ai-agent-workbench"
      aria-label={t("aiAssistant.page.agentWorkbench.title")}
    >
      <div className="ai-agent-workbench__header">
        <div>
          <h1>{t("aiAssistant.page.agentWorkbench.title")}</h1>
          <p>{t("aiAssistant.page.agentWorkbench.subtitle")}</p>
        </div>
        <div className="ai-agent-workbench__tabs" role="tablist">
          {(
            ["runs", "drafts", "workflows", "memory"] as AgentWorkbenchTab[]
          ).map((tab) => (
            <button
              key={tab}
              type="button"
              className={activeTab === tab ? "is-active" : ""}
              onClick={() => setActiveTab(tab)}
              role="tab"
              aria-selected={activeTab === tab}
            >
              {t(`aiAssistant.page.agentWorkbench.tabs.${tab}`)}
            </button>
          ))}
          <button
            type="button"
            onClick={() => void loadSnapshot()}
            disabled={isLoading}
          >
            {t("common.actions.refresh")}
          </button>
        </div>
      </div>

      <div
        className={`ai-agent-workbench__grid ai-agent-workbench__grid--${activeTab}`}
      >
        {showRunPanel ? (
          <article className="ai-agent-workbench__panel ai-agent-workbench__panel--wide">
            <div className="ai-agent-workbench__panel-title">
              <strong>
                {t("aiAssistant.page.agentWorkbench.running.title")}
              </strong>
              <span>
                {isLoading
                  ? t("common.status.loading")
                  : `${activeRuns.length}`}
              </span>
            </div>
            {activeRun ? (
              <>
                <div className="ai-agent-workbench__run-head">
                  <span>{activeRun.title || activeRun.agent_id}</span>
                  <em
                    className={`ai-agent-status ${getRunStatusTone(String(activeRun.status))}`}
                  >
                    {t(
                      `aiAssistant.page.agentWorkbench.status.${activeRun.status}`,
                      {
                        defaultValue: activeRun.status,
                      },
                    )}
                  </em>
                </div>
                <div className="ai-agent-workbench__timeline">
                  {[
                    "plan",
                    "model",
                    "tool",
                    activeRun.status === "waiting_confirmation"
                      ? "approval"
                      : "final",
                  ].map((step, index) => (
                    <div
                      key={`${step}-${index}`}
                      className={`ai-agent-workbench__timeline-step${
                        index <= (runningStep?.step_index ?? 0)
                          ? " is-done"
                          : ""
                      }`}
                    >
                      <span>{index + 1}</span>
                      <strong>
                        {t(`aiAssistant.page.agentWorkbench.steps.${step}`)}
                      </strong>
                    </div>
                  ))}
                </div>
                <div className="ai-agent-workbench__meta">
                  <span>
                    {t("aiAssistant.page.agentWorkbench.running.step", {
                      step: runningStep?.summary || activeRun.summary || "-",
                    })}
                  </span>
                  <span>
                    {t("aiAssistant.page.agentWorkbench.running.budget", {
                      used: activeRun.steps?.length || 0,
                      total: activeRun.budget?.maxSteps || 5,
                    })}
                  </span>
                  <span>{formatAgentTime(activeRun.updated_at)}</span>
                </div>
                {activeRunPlan.length ? (
                  <div className="ai-agent-workbench__plan">
                    <div className="ai-agent-workbench__plan-title">
                      <strong>
                        {t("aiAssistant.page.agentWorkbench.plan.title")}
                      </strong>
                      <span>
                        {t("aiAssistant.page.agentWorkbench.plan.count", {
                          count: activeRunPlan.length,
                        })}
                      </span>
                    </div>
                    <div className="ai-agent-workbench__plan-list">
                      {activeRunPlan.slice(0, 4).map((item, index) => (
                        <div
                          key={item.id || `${item.title}-${index}`}
                          className="ai-agent-workbench__plan-item"
                        >
                          <span>{index + 1}</span>
                          <div>
                            <strong>{item.title}</strong>
                            <small>
                              {item.tools.length
                                ? item.tools.join(" / ")
                                : t(
                                    "aiAssistant.page.agentWorkbench.plan.noTools",
                                  )}
                            </small>
                          </div>
                          <em
                            className={`ai-agent-status ${
                              item.requires_confirmation
                                ? "is-warning"
                                : "is-neutral"
                            }`}
                          >
                            {item.requires_confirmation
                              ? t(
                                  "aiAssistant.page.agentWorkbench.plan.needsApproval",
                                )
                              : item.risk_level}
                          </em>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
                <div className="ai-agent-workbench__actions">
                  {isResumableAgentRunStatus(String(activeRun.status)) ? (
                    <button
                      type="button"
                      disabled={actionId === `run:${activeRun.id}:resume`}
                      onClick={() => void resumeRun(activeRun, "resume")}
                    >
                      {t("aiAssistant.page.agentWorkbench.actions.resume")}
                    </button>
                  ) : null}
                  {activeRun.status === "failed" ? (
                    <button
                      type="button"
                      disabled={actionId === `run:${activeRun.id}:retry`}
                      onClick={() => void resumeRun(activeRun, "retry")}
                    >
                      {t("aiAssistant.page.agentWorkbench.actions.retrySafe")}
                    </button>
                  ) : null}
                  {activeRun.conversation_id && onOpenRunResult ? (
                    <button
                      type="button"
                      disabled={actionId === `run:${activeRun.id}:open`}
                      onClick={() => void openRunResult(activeRun)}
                    >
                      {t("aiAssistant.page.agentWorkbench.actions.openResult")}
                    </button>
                  ) : null}
                  {["running", "queued", "waiting_confirmation"].includes(
                    String(activeRun.status),
                  ) ? (
                    <button
                      type="button"
                      disabled={actionId === `run:${activeRun.id}:paused`}
                      onClick={() => void updateRunStatus(activeRun, "paused")}
                    >
                      {t("aiAssistant.page.agentWorkbench.actions.pause")}
                    </button>
                  ) : null}
                  {!isTerminalAgentRunStatus(String(activeRun.status)) ? (
                    <button
                      type="button"
                      disabled={actionId === `run:${activeRun.id}:cancelled`}
                      onClick={() =>
                        void updateRunStatus(activeRun, "cancelled")
                      }
                    >
                      {t("common.actions.stop")}
                    </button>
                  ) : null}
                </div>
              </>
            ) : (
              <p className="ai-agent-workbench__empty">
                {t("aiAssistant.page.agentWorkbench.running.empty")}
              </p>
            )}
            {recentRuns.length ? (
              <div className="ai-agent-workbench__recent-runs">
                <div className="ai-agent-workbench__plan-title">
                  <strong>
                    {t("aiAssistant.page.agentWorkbench.running.recent")}
                  </strong>
                  <span>{recentRuns.length}</span>
                </div>
                <div className="ai-agent-workbench__list">
                  {recentRuns.slice(0, 4).map((run) => (
                    <div key={run.id} className="ai-agent-workbench__list-row">
                      <span>{run.title || run.agent_id}</span>
                      <div className="ai-agent-workbench__row-actions">
                        <em
                          className={`ai-agent-status ${getRunStatusTone(String(run.status))}`}
                        >
                          {t(
                            `aiAssistant.page.agentWorkbench.status.${run.status}`,
                            {
                              defaultValue: run.status,
                            },
                          )}
                        </em>
                        {isResumableAgentRunStatus(String(run.status)) ? (
                          <button
                            type="button"
                            disabled={actionId === `run:${run.id}:resume`}
                            onClick={() => void resumeRun(run, "resume")}
                          >
                            {t(
                              "aiAssistant.page.agentWorkbench.actions.resume",
                            )}
                          </button>
                        ) : null}
                        {run.status === "failed" ? (
                          <button
                            type="button"
                            disabled={actionId === `run:${run.id}:retry`}
                            onClick={() => void resumeRun(run, "retry")}
                          >
                            {t(
                              "aiAssistant.page.agentWorkbench.actions.retrySafe",
                            )}
                          </button>
                        ) : null}
                        {run.conversation_id && onOpenRunResult ? (
                          <button
                            type="button"
                            disabled={actionId === `run:${run.id}:open`}
                            onClick={() => void openRunResult(run)}
                          >
                            {t(
                              "aiAssistant.page.agentWorkbench.actions.openResult",
                            )}
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </article>
        ) : null}

        {showApprovalPanel ? (
          <article className="ai-agent-workbench__panel">
            <div className="ai-agent-workbench__panel-title">
              <strong>
                {t("aiAssistant.page.agentWorkbench.approvals.title")}
              </strong>
              <span>{snapshot.approvals.length}</span>
            </div>
            {waitingApproval ? (
              <div className="ai-agent-workbench__approval">
                <strong>
                  {waitingApproval.tool_id || waitingApproval.risk_level}
                </strong>
                <p>
                  {waitingApproval.impact_summary ||
                    waitingApproval.input_summary}
                </p>
                <div>
                  <em className="ai-agent-status is-warning">
                    {waitingApproval.risk_level}
                  </em>
                  {waitingApprovalScopes.includes("once") ? (
                    <button
                      type="button"
                      disabled={
                        actionId ===
                        `approval:${waitingApproval.id}:approved:once`
                      }
                      onClick={() =>
                        void decideApproval(waitingApproval, "approved", "once")
                      }
                    >
                      {t("aiAssistant.page.agentWorkbench.actions.allowOnce")}
                    </button>
                  ) : null}
                  {waitingApprovalScopes.includes("run") ? (
                    <button
                      type="button"
                      disabled={
                        actionId ===
                        `approval:${waitingApproval.id}:approved:run`
                      }
                      onClick={() =>
                        void decideApproval(waitingApproval, "approved", "run")
                      }
                    >
                      {t("aiAssistant.page.agentWorkbench.actions.allowRun")}
                    </button>
                  ) : null}
                  {waitingApprovalScopes.includes("workflow") ? (
                    <button
                      type="button"
                      disabled={
                        actionId ===
                        `approval:${waitingApproval.id}:approved:workflow`
                      }
                      onClick={() =>
                        void decideApproval(
                          waitingApproval,
                          "approved",
                          "workflow",
                        )
                      }
                    >
                      {t(
                        "aiAssistant.page.agentWorkbench.actions.allowWorkflow",
                      )}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    disabled={
                      actionId ===
                      `approval:${waitingApproval.id}:rejected:once`
                    }
                    onClick={() =>
                      void decideApproval(waitingApproval, "rejected", "once")
                    }
                  >
                    {t("aiAssistant.page.agentWorkbench.actions.reject")}
                  </button>
                </div>
              </div>
            ) : (
              <p className="ai-agent-workbench__empty">
                {t("aiAssistant.page.agentWorkbench.approvals.empty")}
              </p>
            )}
          </article>
        ) : null}

        {showDraftPanel ? (
          <article className="ai-agent-workbench__panel ai-agent-workbench__panel--wide">
            <div className="ai-agent-workbench__panel-title">
              <strong>
                {t("aiAssistant.page.agentWorkbench.drafts.title")}
              </strong>
              <span>{snapshot.drafts.length}</span>
              {snapshot.drafts.some(
                (draft) =>
                  !["applied", "rejected", "cancelled"].includes(
                    String(draft.status),
                  ),
              ) ? (
                <button
                  type="button"
                  disabled={actionId === "business-draft:reject-all"}
                  onClick={() => void rejectAllVisibleBusinessDrafts()}
                >
                  {t("aiAssistant.page.agentWorkbench.actions.rejectAll")}
                </button>
              ) : null}
            </div>
            <div
              className="ai-agent-workbench__draft-filters"
              aria-label={t("aiAssistant.page.agentWorkbench.drafts.filters")}
            >
              <select
                value={draftFilters.status}
                aria-label={t(
                  "aiAssistant.page.agentWorkbench.drafts.filterStatus",
                )}
                onChange={(event) =>
                  setDraftFilters((current) => ({
                    ...current,
                    status: event.target.value as DraftFilterState["status"],
                  }))
                }
              >
                <option value="">
                  {t("aiAssistant.page.agentWorkbench.drafts.allStatuses")}
                </option>
                {BUSINESS_EDIT_DRAFT_STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>
                    {t(
                      `aiAssistant.page.agentWorkbench.draftStatus.${status}`,
                      { defaultValue: status },
                    )}
                  </option>
                ))}
              </select>
              <select
                value={draftFilters.entityType}
                aria-label={t(
                  "aiAssistant.page.agentWorkbench.drafts.filterEntity",
                )}
                onChange={(event) =>
                  setDraftFilters((current) => ({
                    ...current,
                    entityType: event.target.value,
                  }))
                }
              >
                <option value="">
                  {t("aiAssistant.page.agentWorkbench.drafts.allEntities")}
                </option>
                {BUSINESS_EDIT_ENTITY_TYPE_OPTIONS.map((entityType) => (
                  <option key={entityType} value={entityType}>
                    {t(
                      `aiAssistant.page.agentWorkbench.entityTypes.${entityType}`,
                      { defaultValue: entityType },
                    )}
                  </option>
                ))}
              </select>
              <select
                value={draftFilters.createdRange}
                aria-label={t(
                  "aiAssistant.page.agentWorkbench.drafts.filterCreated",
                )}
                onChange={(event) =>
                  setDraftFilters((current) => ({
                    ...current,
                    createdRange: event.target
                      .value as DraftFilterState["createdRange"],
                  }))
                }
              >
                <option value="">
                  {t("aiAssistant.page.agentWorkbench.drafts.allCreatedRanges")}
                </option>
                {BUSINESS_EDIT_CREATED_RANGE_OPTIONS.map((range) => (
                  <option key={range} value={range}>
                    {t(
                      `aiAssistant.page.agentWorkbench.createdRanges.${range}`,
                    )}
                  </option>
                ))}
              </select>
              <input
                value={draftFilters.runId}
                aria-label={t(
                  "aiAssistant.page.agentWorkbench.drafts.filterRun",
                )}
                placeholder={t(
                  "aiAssistant.page.agentWorkbench.drafts.runPlaceholder",
                )}
                onChange={(event) =>
                  setDraftFilters((current) => ({
                    ...current,
                    runId: event.target.value,
                  }))
                }
              />
              <button
                type="button"
                disabled={isLoading}
                onClick={() => void loadSnapshot({ silent: true })}
              >
                {t("aiAssistant.page.agentWorkbench.actions.refresh")}
              </button>
              <button
                type="button"
                onClick={() => setDraftFilters(EMPTY_DRAFT_FILTERS)}
              >
                {t("aiAssistant.page.agentWorkbench.actions.resetFilters")}
              </button>
            </div>
            {snapshot.drafts.length ? (
              <div className="ai-agent-workbench__list ai-agent-workbench__draft-list">
                {snapshot.drafts.map((draft) => {
                  const changes = getDraftFieldDiff(draft);
                  const issues = getDraftValidationIssues(draft);
                  const actionLabel =
                    draft.action_id || draft.actionId || draft.entity_type;
                  return (
                    <div
                      key={draft.id}
                      className="ai-agent-workbench__list-row ai-agent-workbench__draft-row"
                    >
                      <div className="ai-agent-workbench__draft-main">
                        <span>{actionLabel}</span>
                        <small>
                          {draft.entity_type || draft.entityType || "-"}
                          {draft.entity_id || draft.entityId
                            ? ` · ${draft.entity_id || draft.entityId}`
                            : ""}
                        </small>
                        {changes.length ? (
                          <div className="ai-agent-workbench__draft-diff">
                            {changes.map((change: any) => (
                              <p
                                key={
                                  change.fieldPath ||
                                  change.field_path ||
                                  change.fieldLabel
                                }
                              >
                                <strong>
                                  {change.fieldLabel ||
                                    change.field_label ||
                                    change.fieldPath ||
                                    change.field_path}
                                </strong>
                                <span>
                                  {formatDraftValue(
                                    getDraftChangeValue(
                                      draft,
                                      change,
                                      "before",
                                    ),
                                  )}
                                </span>
                                <em>-&gt;</em>
                                <span>
                                  {formatDraftValue(
                                    getDraftChangeValue(draft, change, "after"),
                                  )}
                                </span>
                              </p>
                            ))}
                          </div>
                        ) : null}
                        {issues.length ? (
                          <small className="ai-agent-workbench__draft-issues">
                            {issues
                              .slice(0, 2)
                              .map((item: any) => item.message || item.code)
                              .join(" · ")}
                          </small>
                        ) : null}
                        {editingDraftId === draft.id ? (
                          <div className="ai-agent-workbench__draft-editor">
                            <BusinessDraftFieldEditor
                              draft={draft}
                              isSaving={
                                actionId === `business-draft:${draft.id}:save`
                              }
                              errorMessage={editingDraftError}
                              saveLabel={t(
                                "aiAssistant.page.agentWorkbench.actions.saveDraft",
                              )}
                              onCancel={() => {
                                setEditingDraftId(null);
                                setEditingDraftError(null);
                              }}
                              onSave={(fields) =>
                                saveBusinessDraftEdits(draft, fields)
                              }
                            />
                          </div>
                        ) : null}
                      </div>
                      <div className="ai-agent-workbench__row-actions">
                        <em
                          className={`ai-agent-status ${getDraftStatusTone(String(draft.status))}`}
                        >
                          {t(
                            `aiAssistant.page.agentWorkbench.draftStatus.${draft.status}`,
                            { defaultValue: draft.status },
                          )}
                        </em>
                        <button
                          type="button"
                          disabled={
                            actionId === `business-draft:${draft.id}:preview`
                          }
                          onClick={() => void previewBusinessDraft(draft)}
                        >
                          {t("aiAssistant.page.agentWorkbench.actions.preview")}
                        </button>
                        {!["applied", "rejected", "cancelled"].includes(
                          String(draft.status),
                        ) ? (
                          <button
                            type="button"
                            disabled={
                              actionId === `business-draft:${draft.id}:edit`
                            }
                            onClick={() => startEditingBusinessDraft(draft)}
                          >
                            {t(
                              "aiAssistant.page.agentWorkbench.actions.modify",
                            )}
                          </button>
                        ) : null}
                        {draft.status !== "applied" ? (
                          <button
                            type="button"
                            disabled={
                              actionId === `business-draft:${draft.id}:apply` ||
                              !getDraftRunId(draft)
                            }
                            onClick={() =>
                              void requestBusinessDraftApply(draft)
                            }
                          >
                            {t(
                              "aiAssistant.page.agentWorkbench.actions.applyDraft",
                            )}
                          </button>
                        ) : null}
                        {!["applied", "rejected", "cancelled"].includes(
                          String(draft.status),
                        ) ? (
                          <button
                            type="button"
                            disabled={
                              actionId === `business-draft:${draft.id}:reject`
                            }
                            onClick={() => void rejectBusinessDraft(draft)}
                          >
                            {t(
                              "aiAssistant.page.agentWorkbench.actions.reject",
                            )}
                          </button>
                        ) : null}
                        {!["applied", "rejected", "cancelled"].includes(
                          String(draft.status),
                        ) ? (
                          <button
                            type="button"
                            disabled={
                              actionId === `business-draft:${draft.id}:cancel`
                            }
                            onClick={() => void cancelBusinessDraft(draft)}
                          >
                            {t(
                              "aiAssistant.page.agentWorkbench.actions.cancelDraft",
                            )}
                          </button>
                        ) : null}
                        {onOpenBusinessRecord ? (
                          <button
                            type="button"
                            disabled={
                              actionId === `business-draft:${draft.id}:open`
                            }
                            onClick={() => void openBusinessRecord(draft)}
                          >
                            {t(
                              "aiAssistant.page.agentWorkbench.actions.openRecord",
                            )}
                          </button>
                        ) : null}
                        <button
                          type="button"
                          disabled={
                            actionId === `business-draft:${draft.id}:copy`
                          }
                          onClick={() =>
                            void runWorkbenchAction(
                              `business-draft:${draft.id}:copy`,
                              async () => {
                                await copyBusinessDraftSummary(draft);
                              },
                            )
                          }
                        >
                          {t("aiAssistant.page.agentWorkbench.actions.copy")}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="ai-agent-workbench__empty">
                {t("aiAssistant.page.agentWorkbench.drafts.empty")}
              </p>
            )}
          </article>
        ) : null}

        {showWorkflowPanel ? (
          <article
            className={`ai-agent-workbench__panel ai-agent-workbench__panel--workflow${
              activeTab === "workflows"
                ? " ai-agent-workbench__panel--wide"
                : ""
            }`}
          >
            <div className="ai-agent-workbench__panel-title">
              <strong>
                {t("aiAssistant.page.agentWorkbench.workflows.title")}
              </strong>
              <span>{snapshot.workflows.length}</span>
            </div>
            <div className="ai-agent-workbench__form">
              <div className="ai-agent-workbench__form-section">
                <span className="ai-agent-workbench__section-label">
                  {t("aiAssistant.page.agentWorkbench.workflows.basicSection")}
                </span>
                <input
                  value={workflowDraft.name}
                  onChange={(event) =>
                    setWorkflowDraft((draft) => ({
                      ...draft,
                      name: event.target.value,
                    }))
                  }
                  placeholder={t(
                    "aiAssistant.page.agentWorkbench.workflows.namePlaceholder",
                  )}
                />
                <textarea
                  value={workflowDraft.goal}
                  onChange={(event) =>
                    setWorkflowDraft((draft) => ({
                      ...draft,
                      goal: event.target.value,
                    }))
                  }
                  placeholder={t(
                    "aiAssistant.page.agentWorkbench.workflows.goalPlaceholder",
                  )}
                />
              </div>
              <div className="ai-agent-workbench__form-section">
                <span className="ai-agent-workbench__section-label">
                  {t(
                    "aiAssistant.page.agentWorkbench.workflows.triggerSection",
                  )}
                </span>
                <div className="ai-agent-workbench__form-row">
                  <select
                    value={workflowDraft.triggerType}
                    onChange={(event) =>
                      setWorkflowDraft((draft) => ({
                        ...draft,
                        triggerType: event.target
                          .value as WorkflowDraftState["triggerType"],
                      }))
                    }
                  >
                    {(["manual", "schedule", "event"] as const).map(
                      (trigger) => (
                        <option key={trigger} value={trigger}>
                          {t(
                            `aiAssistant.page.agentWorkbench.workflows.triggers.${trigger}`,
                          )}
                        </option>
                      ),
                    )}
                  </select>
                  {workflowDraft.triggerType === "schedule" ? (
                    <>
                      <select
                        value={workflowDraft.scheduleType}
                        onChange={(event) =>
                          setWorkflowDraft((draft) => ({
                            ...draft,
                            scheduleType: event.target
                              .value as WorkflowDraftState["scheduleType"],
                          }))
                        }
                      >
                        {(["daily", "weekly", "interval"] as const).map(
                          (schedule) => (
                            <option key={schedule} value={schedule}>
                              {t(
                                `aiAssistant.page.agentWorkbench.workflows.schedules.${schedule}`,
                              )}
                            </option>
                          ),
                        )}
                      </select>
                      {workflowDraft.scheduleType === "interval" ? (
                        <input
                          value={workflowDraft.intervalMinutes}
                          onChange={(event) =>
                            setWorkflowDraft((draft) => ({
                              ...draft,
                              intervalMinutes: event.target.value,
                            }))
                          }
                          inputMode="numeric"
                          placeholder={t(
                            "aiAssistant.page.agentWorkbench.workflows.intervalPlaceholder",
                          )}
                        />
                      ) : workflowDraft.scheduleType === "weekly" ? (
                        <select
                          value={workflowDraft.weekDay}
                          onChange={(event) =>
                            setWorkflowDraft((draft) => ({
                              ...draft,
                              weekDay: event.target.value,
                            }))
                          }
                        >
                          {[1, 2, 3, 4, 5, 6, 0].map((day) => (
                            <option key={day} value={day}>
                              {t(
                                `aiAssistant.page.agentWorkbench.workflows.weekdays.${day}`,
                              )}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          value={workflowDraft.timeOfDay}
                          onChange={(event) =>
                            setWorkflowDraft((draft) => ({
                              ...draft,
                              timeOfDay: event.target.value,
                            }))
                          }
                          placeholder="09:00"
                        />
                      )}
                    </>
                  ) : null}
                  {workflowDraft.triggerType === "event" ? (
                    <select
                      value={workflowDraft.eventType}
                      onChange={(event) =>
                        setWorkflowDraft((draft) => ({
                          ...draft,
                          eventType: event.target.value,
                        }))
                      }
                    >
                      {(
                        [
                          "task_due",
                          "task_status_changed",
                          "quotation_drafted",
                        ] as const
                      ).map((eventType) => (
                        <option key={eventType} value={eventType}>
                          {t(
                            `aiAssistant.page.agentWorkbench.workflows.events.${eventType}`,
                          )}
                        </option>
                      ))}
                    </select>
                  ) : null}
                </div>
              </div>
              <div className="ai-agent-workbench__form-section">
                <span className="ai-agent-workbench__section-label">
                  {t(
                    "aiAssistant.page.agentWorkbench.workflows.guardrailSection",
                  )}
                </span>
                <div className="ai-agent-workbench__form-row">
                  <p className="ai-agent-workbench__policy-note">
                    {t(
                      "aiAssistant.page.agentWorkbench.workflows.approvalPolicyHint",
                    )}
                  </p>
                  <select
                    value={workflowDraft.notificationMode}
                    onChange={(event) =>
                      setWorkflowDraft((draft) => ({
                        ...draft,
                        notificationMode: event.target
                          .value as WorkflowDraftState["notificationMode"],
                      }))
                    }
                  >
                    {(["important", "silent"] as const).map((mode) => (
                      <option key={mode} value={mode}>
                        {t(
                          `aiAssistant.page.agentWorkbench.workflows.notificationModes.${mode}`,
                        )}
                      </option>
                    ))}
                  </select>
                  <input
                    value={workflowDraft.dailyRunLimit}
                    onChange={(event) =>
                      setWorkflowDraft((draft) => ({
                        ...draft,
                        dailyRunLimit: event.target.value,
                      }))
                    }
                    inputMode="numeric"
                    placeholder={t(
                      "aiAssistant.page.agentWorkbench.workflows.dailyRunLimitPlaceholder",
                    )}
                  />
                </div>
              </div>
              <div className="ai-agent-workbench__form-actions">
                <button
                  type="button"
                  disabled={
                    actionId === "workflow:create" ||
                    Boolean(
                      editingWorkflowId &&
                        actionId === `workflow:${editingWorkflowId}:save`,
                    ) ||
                    !workflowDraft.name.trim() ||
                    !workflowDraft.goal.trim()
                  }
                  onClick={() => void saveWorkflow()}
                >
                  {editingWorkflowId
                    ? t("common.actions.save")
                    : t("common.actions.create")}
                </button>
                {editingWorkflowId ? (
                  <button type="button" onClick={resetWorkflowDraft}>
                    {t("common.actions.cancel")}
                  </button>
                ) : null}
              </div>
            </div>
            <div className="ai-agent-workbench__list">
              {snapshot.workflows.length ? (
                snapshot.workflows.slice(0, 3).map((workflow) => (
                  <div
                    key={workflow.id}
                    className="ai-agent-workbench__list-row"
                  >
                    <span>{workflow.name}</span>
                    <div className="ai-agent-workbench__row-actions">
                      <em
                        className={`ai-agent-status ${workflow.enabled ? "is-success" : "is-neutral"}`}
                      >
                        {workflow.enabled
                          ? t("common.status.active")
                          : t("common.status.inactive")}
                      </em>
                      <button
                        type="button"
                        disabled={actionId === `workflow:${workflow.id}:run`}
                        onClick={() => void triggerWorkflow(workflow)}
                      >
                        {t("aiAssistant.page.agentWorkbench.actions.run")}
                      </button>
                      <button
                        type="button"
                        disabled={actionId === `workflow:${workflow.id}:toggle`}
                        onClick={() => void toggleWorkflow(workflow)}
                      >
                        {workflow.enabled
                          ? t("aiAssistant.page.agentWorkbench.actions.pause")
                          : t("aiAssistant.page.agentWorkbench.actions.enable")}
                      </button>
                      <button
                        type="button"
                        onClick={() => startWorkflowEdit(workflow)}
                      >
                        {t("common.actions.edit")}
                      </button>
                      <button
                        type="button"
                        disabled={
                          actionId === `workflow:${workflow.id}:history`
                        }
                        onClick={() => void loadWorkflowHistory(workflow)}
                      >
                        {t("aiAssistant.page.agentWorkbench.actions.history")}
                      </button>
                      <button
                        type="button"
                        disabled={actionId === `workflow:${workflow.id}:copy`}
                        onClick={() => void duplicateWorkflow(workflow)}
                      >
                        {t("common.actions.copy")}
                      </button>
                      <button
                        type="button"
                        disabled={actionId === `workflow:${workflow.id}:delete`}
                        onClick={() => void deleteWorkflow(workflow)}
                      >
                        {t("common.actions.delete")}
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <p className="ai-agent-workbench__empty">
                  {t("aiAssistant.page.agentWorkbench.workflows.empty")}
                </p>
              )}
            </div>
            {workflowHistory ? (
              <div className="ai-agent-workbench__history">
                <div className="ai-agent-workbench__plan-title">
                  <strong>
                    {t(
                      "aiAssistant.page.agentWorkbench.workflows.historyTitle",
                      {
                        name: workflowHistory.workflowName,
                      },
                    )}
                  </strong>
                  <span>{workflowHistory.runs.length}</span>
                </div>
                <div className="ai-agent-workbench__list">
                  {workflowHistory.runs.length ? (
                    workflowHistory.runs.map((run) => (
                      <div
                        key={run.id}
                        className="ai-agent-workbench__list-row"
                      >
                        <span>{formatAgentTime(run.created_at)}</span>
                        <div className="ai-agent-workbench__row-actions">
                          <em
                            className={`ai-agent-status ${getRunStatusTone(String(run.status))}`}
                          >
                            {t(
                              `aiAssistant.page.agentWorkbench.status.${run.status}`,
                              {
                                defaultValue: run.status,
                              },
                            )}
                          </em>
                          {run.agent_run ? (
                            <button
                              type="button"
                              disabled={
                                actionId === `run:${run.agent_run.id}:open`
                              }
                              onClick={() => void openRunResult(run.agent_run!)}
                            >
                              {t(
                                "aiAssistant.page.agentWorkbench.actions.openResult",
                              )}
                            </button>
                          ) : null}
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="ai-agent-workbench__empty">
                      {t(
                        "aiAssistant.page.agentWorkbench.workflows.historyEmpty",
                      )}
                    </p>
                  )}
                </div>
              </div>
            ) : null}
          </article>
        ) : null}

        {showMemoryPanel ? (
          <article
            className={`ai-agent-workbench__panel${
              activeTab === "memory" ? " ai-agent-workbench__panel--wide" : ""
            }`}
          >
            <div className="ai-agent-workbench__panel-title">
              <strong>
                {t("aiAssistant.page.agentWorkbench.memory.title")}
              </strong>
              <span>{snapshot.memories.length}</span>
            </div>
            <div className="ai-agent-workbench__list">
              {snapshot.memories.length ? (
                snapshot.memories.slice(0, 3).map((memory) => (
                  <div key={memory.id} className="ai-agent-workbench__list-row">
                    <span>
                      {formatMemoryPreview(memory.content_text) ||
                        memory.category}
                    </span>
                    <div className="ai-agent-workbench__row-actions">
                      <em className="ai-agent-status is-success">
                        {t(
                          `aiAssistant.page.agentWorkbench.memoryStatus.${memory.status}`,
                          {
                            defaultValue: memory.status,
                          },
                        )}
                      </em>
                      {memory.status === "candidate" ? (
                        <button
                          type="button"
                          disabled={actionId === `memory:${memory.id}:confirm`}
                          onClick={() => void confirmMemory(memory)}
                        >
                          {t("common.actions.confirm")}
                        </button>
                      ) : null}
                      {memory.status === "active" ? (
                        <button
                          type="button"
                          disabled={actionId === `memory:${memory.id}:disable`}
                          onClick={() => void disableMemory(memory)}
                        >
                          {t("aiAssistant.page.agentWorkbench.actions.disable")}
                        </button>
                      ) : null}
                      <button
                        type="button"
                        disabled={actionId === `memory:${memory.id}:delete`}
                        onClick={() => void deleteMemory(memory)}
                      >
                        {t("common.actions.delete")}
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <p className="ai-agent-workbench__empty">
                  {t("aiAssistant.page.agentWorkbench.memory.empty")}
                </p>
              )}
            </div>
          </article>
        ) : null}
      </div>
    </section>
  );
};

export type AiAssistantModelOption = {
  label: ReactNode;
  searchLabel?: string;
  value: string;
  providerId?: string;
  providerName?: string;
  model?: string;
};

export type AiAssistantModelOptionGroup = {
  label: ReactNode;
  options: AiAssistantModelOption[];
};

export type AiAssistantSelectionToolbar = {
  messageId: string;
  content: string;
  x: number;
  y: number;
};

type ActiveAssistantRunView = {
  assistantMessageId: string;
  content: string;
  businessEditDrafts?: Array<AiBusinessEditDraftSummary & Record<string, any>>;
};

type TranslationTargetLanguage = Exclude<TranslationLanguage, "auto">;

type AiAssistantWorkspaceViewProps = {
  messages: AiMessage[];
  isTranslationMode: boolean;
  mode: AiGenerationMode;
  currentAssistantRun: ActiveAssistantRunView | null;
  currentStreamingStatus: "idle" | "streaming" | "image" | "error";
  isCurrentConversationRunning: boolean;
  isRegeneratingMessage?: boolean;
  draft: string;
  isComposerDisabled?: boolean;
  selectedModelValue: string;
  managedGeneralMode?: boolean;
  quotaItems?: DailyQuotaSnapshot[];
  translationTargetLanguage: TranslationTargetLanguage;
  modelOptions: AiAssistantModelOptionGroup[];
  targetLanguageOptions: Array<{
    label: ReactNode;
    value: TranslationTargetLanguage;
  }>;
  pendingImageAttachments: PendingImageAttachment[];
  imageEditorItem?: AiImageViewerItem | null;
  imageEditorCounter?: string | null;
  quotedMessage?: AiMessageQuote | null;
  highlightedMessageId?: string | null;
  editingMessageId?: string | null;
  editingContent?: string;
  isSubmittingEdit?: boolean;
  agentPermissionMode: AiAgentPermissionMode;
  selectionToolbar?: AiAssistantSelectionToolbar | null;
  showScrollToBottom?: boolean;
  assistantCards?: AiAssistantCard[];
  enableSelectionToolbar?: boolean;
  enableQuote?: boolean;
  enableEdit?: boolean;
  enableRegenerate?: boolean;
  showEmptyHero?: boolean;
  messageListRef: RefObject<HTMLElement | null>;
  threadBottomSentinelRef: RefObject<HTMLDivElement | null>;
  composerInputRef: RefObject<TextAreaRef | null>;
  attachmentInputRef: RefObject<HTMLInputElement | null>;
  onThreadScroll?: () => void;
  onThreadWheelCapture?: () => void;
  onThreadPointerDownCapture?: () => void;
  onThreadKeyDownCapture?: (event: ReactKeyboardEvent<HTMLElement>) => void;
  onThreadSelectionMouseUp?: () => void;
  onThreadSelectionKeyUp?: (event: ReactKeyboardEvent<HTMLElement>) => void;
  onAttachmentInputChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onComposerPaste: (event: ReactClipboardEvent<HTMLTextAreaElement>) => void;
  onPasteFromClipboard?: () => void | Promise<void>;
  onDraftChange: (value: string) => void;
  onSubmitPrompt: () => void | Promise<void>;
  onSubmitBackgroundRun?: () => void | Promise<void>;
  onStopStream: () => void | Promise<void>;
  onModelChange: (providerId: string, model: string) => void;
  onTranslationTargetChange: (language: TranslationTargetLanguage) => void;
  onRemovePendingImageAttachment: (attachmentId: string) => void;
  onClearQuote?: () => void;
  onApplyCardPrompt?: (card: AiAssistantCard) => void;
  onCopyViewerImage?: (item: AiImageViewerItem) => void | Promise<void>;
  onEditViewerImage?: (item: AiImageViewerItem) => void;
  onDeleteViewerImage?: (item: AiImageViewerItem) => void | Promise<void>;
  onAddViewerImageToInput?: (item: AiImageViewerItem) => void | Promise<void>;
  onCloseImageEditor?: () => void;
  onSaveEditedImage?: (
    item: AiImageViewerItem,
    file: File,
  ) => boolean | void | Promise<boolean | void>;
  onCopyMessageOrSelection?: (
    messageId: string,
    content: string,
  ) => void | Promise<void>;
  onCopyMessageContent?: (content: string) => void | Promise<void>;
  onQuoteAssistantMessage?: (
    item: AiMessage,
    content: string,
  ) => void | Promise<void>;
  onRegenerateAssistantMessage?: (item: AiMessage) => void | Promise<void>;
  onStartEditingMessage?: (item: AiMessage) => void;
  onCancelEditingMessage?: () => void;
  onSubmitEditedMessage?: (item: AiMessage) => void | Promise<void>;
  onEditingContentChange?: (value: string) => void;
  onAgentPermissionModeChange: (mode: AiAgentPermissionMode) => void;
  onScrollToMessage?: (messageId: string) => void;
  onCopySelectedText?: () => void | Promise<void>;
  onQuoteSelectedText?: () => void;
  onScrollThreadToBottom?: () => void;
  onImagePreview: (image: AiImageViewerItem) => void;
  onTriggerWorkflow?: (workflow: AiAgentWorkflow) => Promise<void> | void;
  onResumeRun?: (run: AiAgentRun) => Promise<void> | void;
  onOpenRunResult?: (run: AiAgentRun) => Promise<void> | void;
  onOpenBusinessRecord?: (
    draft: AiBusinessEditDraftSummary & Record<string, any>,
  ) => Promise<void> | void;
  agentWorkbenchTab?: AgentWorkbenchTab | null;
  memoryScope?: AgentMemoryScope;
};

export const AiAssistantWorkspaceView = ({
  messages,
  isTranslationMode,
  mode,
  currentAssistantRun,
  currentStreamingStatus,
  isCurrentConversationRunning,
  isRegeneratingMessage = false,
  draft,
  isComposerDisabled = false,
  selectedModelValue,
  managedGeneralMode = false,
  quotaItems = [],
  translationTargetLanguage,
  modelOptions,
  targetLanguageOptions,
  pendingImageAttachments,
  imageEditorItem = null,
  imageEditorCounter = null,
  quotedMessage = null,
  highlightedMessageId = null,
  editingMessageId = null,
  editingContent = "",
  isSubmittingEdit = false,
  agentPermissionMode,
  selectionToolbar = null,
  showScrollToBottom = false,
  assistantCards = AI_ASSISTANT_CARDS,
  enableSelectionToolbar = true,
  enableQuote = true,
  enableEdit = true,
  enableRegenerate = true,
  showEmptyHero = true,
  messageListRef,
  threadBottomSentinelRef,
  composerInputRef,
  attachmentInputRef,
  onThreadScroll,
  onThreadWheelCapture,
  onThreadPointerDownCapture,
  onThreadKeyDownCapture,
  onThreadSelectionMouseUp,
  onThreadSelectionKeyUp,
  onAttachmentInputChange,
  onComposerPaste,
  onPasteFromClipboard,
  onDraftChange,
  onSubmitPrompt,
  onSubmitBackgroundRun,
  onStopStream,
  onModelChange,
  onTranslationTargetChange,
  onRemovePendingImageAttachment,
  onClearQuote,
  onApplyCardPrompt,
  onCopyViewerImage,
  onEditViewerImage,
  onDeleteViewerImage,
  onAddViewerImageToInput,
  onCloseImageEditor,
  onSaveEditedImage,
  onCopyMessageOrSelection,
  onCopyMessageContent,
  onQuoteAssistantMessage,
  onRegenerateAssistantMessage,
  onStartEditingMessage,
  onCancelEditingMessage,
  onSubmitEditedMessage,
  onEditingContentChange,
  onAgentPermissionModeChange,
  onScrollToMessage,
  onCopySelectedText,
  onQuoteSelectedText,
  onScrollThreadToBottom,
  onImagePreview,
  onTriggerWorkflow,
  onResumeRun,
  onOpenRunResult,
  onOpenBusinessRecord,
  agentWorkbenchTab = null,
  memoryScope,
}: AiAssistantWorkspaceViewProps) => {
  const { t } = useTranslation();
  const showApprovalNotice = useAiAssistantRuntimeStore(
    (state) => state.showApprovalNotice,
  );
  const visibleMessages = useMemo(() => {
    const nextMessages: AiMessage[] = [];
    const indexById = new Map<string, number>();
    messages.forEach((message) => {
      const existingIndex = indexById.get(message.id);
      if (existingIndex === undefined) {
        indexById.set(message.id, nextMessages.length);
        nextMessages.push(message);
        return;
      }
      nextMessages[existingIndex] = message;
    });
    return nextMessages;
  }, [messages]);
  const hasMessages = visibleMessages.length > 0;
  const canUseQuote = enableQuote && !isTranslationMode;
  const canUseEdit = enableEdit && !isTranslationMode;
  const canUseRegenerate = enableRegenerate && !isTranslationMode;
  const canInteractWithComposer = !isComposerDisabled;
  const effectiveMode = imageEditorItem ? "image" : mode;
  const [isImageEditorDirty, setIsImageEditorDirty] = useState(false);
  const [openImageContextKey, setOpenImageContextKey] = useState<string | null>(
    null,
  );
  const [inlineDraftOverrides, setInlineDraftOverrides] = useState<
    Record<string, AiBusinessEditDraftSummary & Record<string, any>>
  >({});
  const [editingInlineDraftId, setEditingInlineDraftId] = useState<
    string | null
  >(null);
  const [inlineDraftErrors, setInlineDraftErrors] = useState<
    Record<string, string>
  >({});
  const [inlineDraftActionId, setInlineDraftActionId] = useState<string | null>(
    null,
  );
  const hasLiveElapsedMessage = useMemo(
    () =>
      messages.some(
        (message) =>
          message.role === "assistant" &&
          currentAssistantRun?.assistantMessageId === message.id &&
          (message.status === "pending" || message.status === "streaming"),
      ),
    [currentAssistantRun?.assistantMessageId, messages],
  );
  const [elapsedNow, setElapsedNow] = useState(() => Date.now());

  useEffect(() => {
    if (!hasLiveElapsedMessage) {
      return undefined;
    }

    setElapsedNow(Date.now());
    const timer = window.setInterval(() => {
      setElapsedNow(Date.now());
    }, 1000);

    return () => window.clearInterval(timer);
  }, [hasLiveElapsedMessage]);

  useEffect(() => {
    setIsImageEditorDirty(false);
  }, [imageEditorItem?.key]);

  useEffect(() => {
    let disposed = false;
    const refreshInlineDraft = async (event: Event) => {
      const detail = (event as CustomEvent<Record<string, any>>).detail || {};
      const draftId =
        typeof detail.draftId === "string" ? detail.draftId : null;
      if (!draftId) return;
      try {
        const latestDraft = await aiApi.getBusinessEditDraft(draftId);
        if (disposed) return;
        setInlineDraftOverrides((current) => ({
          ...current,
          [draftId]: latestDraft,
        }));
      } catch (error) {
        console.error("[AI] Failed to refresh inline business draft", error);
      }
    };
    window.addEventListener("ai-business-edit-applied", refreshInlineDraft);
    return () => {
      disposed = true;
      window.removeEventListener(
        "ai-business-edit-applied",
        refreshInlineDraft,
      );
    };
  }, []);

  const startInlineDraftEdit = useCallback(
    (draft: AiBusinessEditDraftSummary & Record<string, any>) => {
      setEditingInlineDraftId(draft.id);
      setInlineDraftErrors((current) => ({ ...current, [draft.id]: "" }));
    },
    [],
  );

  const cancelInlineDraftEdit = useCallback((draftId: string) => {
    setEditingInlineDraftId((current) =>
      current === draftId ? null : current,
    );
    setInlineDraftErrors((current) => ({ ...current, [draftId]: "" }));
  }, []);

  const previewInlineDraft = useCallback(
    async (draft: AiBusinessEditDraftSummary & Record<string, any>) => {
      const actionKey = `inline-draft:${draft.id}:preview`;
      setInlineDraftActionId(actionKey);
      setInlineDraftErrors((current) => ({ ...current, [draft.id]: "" }));
      try {
        const nextDraft = await aiApi.previewBusinessEditDraft(draft.id);
        setInlineDraftOverrides((current) => ({
          ...current,
          [draft.id]: nextDraft,
        }));
      } catch (error: any) {
        setInlineDraftErrors((current) => ({
          ...current,
          [draft.id]: error?.message || "重新预览失败",
        }));
      } finally {
        setInlineDraftActionId((current) =>
          current === actionKey ? null : current,
        );
      }
    },
    [],
  );

  const saveInlineDraftEdit = useCallback(
    async (
      draft: AiBusinessEditDraftSummary & Record<string, any>,
      fields: Record<string, unknown>,
    ) => {
      const actionKey = `inline-draft:${draft.id}:save`;
      setInlineDraftActionId(actionKey);
      setInlineDraftErrors((current) => ({ ...current, [draft.id]: "" }));
      try {
        const updatedDraft = await aiApi.updateBusinessEditDraft(draft.id, {
          fields,
        });
        const previewDraft = await aiApi.previewBusinessEditDraft(draft.id);
        const nextDraft = previewDraft || updatedDraft;
        setInlineDraftOverrides((current) => ({
          ...current,
          [draft.id]: nextDraft,
        }));
        setEditingInlineDraftId(null);
      } catch (error: any) {
        setInlineDraftErrors((current) => ({
          ...current,
          [draft.id]: error?.message || "保存草稿失败",
        }));
      } finally {
        setInlineDraftActionId((current) =>
          current === actionKey ? null : current,
        );
      }
    },
    [],
  );

  const requestInlineDraftApply = useCallback(
    async (draft: AiBusinessEditDraftSummary & Record<string, any>) => {
      const actionKey = `inline-draft:${draft.id}:apply`;
      setInlineDraftActionId(actionKey);
      setInlineDraftErrors((current) => ({ ...current, [draft.id]: "" }));
      try {
        const result = await aiApi.callTool({
          toolId: AI_TOOL_IDS.applyBusinessEditDraft,
          input: { draftId: draft.id },
          metadata: {
            approvalKind: "ui-business-draft-apply",
            draftApplySource: "chat-inline",
            runId: getDraftRunId(draft),
            inputSummary: `${draft.action_id || draft.actionId || draft.entity_type || draft.entityType}`,
            impactSummary:
              draft.metadata?.impactSummary || "确认后会正式写入业务数据。",
          },
        });
        if (
          result.status === "waiting_confirmation" &&
          typeof result.approvalId === "string"
        ) {
          const approval = await loadPendingApprovalNotice(result.approvalId);
          if (approval) {
            showApprovalNotice(approval);
          }
          return;
        }
        if (result.success) {
          const latestDraft = await aiApi.getBusinessEditDraft(draft.id);
          setInlineDraftOverrides((current) => ({
            ...current,
            [draft.id]: latestDraft,
          }));
          await notifyBusinessEditApplied({
            draftId: draft.id,
            affectedEntityType:
              latestDraft.apply_result?.affectedEntityType ||
              latestDraft.applyResult?.affectedEntityType ||
              latestDraft.entity_type ||
              latestDraft.entityType ||
              null,
            affectedEntityId:
              latestDraft.apply_result?.affectedEntityId ||
              latestDraft.applyResult?.affectedEntityId ||
              latestDraft.entity_id ||
              latestDraft.entityId ||
              null,
          });
        }
      } catch (error: any) {
        setInlineDraftErrors((current) => ({
          ...current,
          [draft.id]: error?.message || "正式应用失败",
        }));
      } finally {
        setInlineDraftActionId((current) =>
          current === actionKey ? null : current,
        );
      }
    },
    [showApprovalNotice],
  );

  const renderInlineBusinessDraftCard = useCallback(
    (draftInput: AiBusinessEditDraftSummary & Record<string, any>) => {
      const draft = inlineDraftOverrides[draftInput.id] || draftInput;
      const changes = getDraftFieldDiff(draft);
      const issues = getDraftValidationIssues(draft);
      const actionId = draft.action_id || draft.actionId || draft.entity_type;
      const isQuotationTemplateDraft =
        String(actionId).startsWith("quotationTemplate.") ||
        String(draft.entity_type || draft.entityType) === "quotationTemplate";
      const isEditingDraft = editingInlineDraftId === draft.id;
      const saveActionKey = `inline-draft:${draft.id}:save`;
      const previewActionKey = `inline-draft:${draft.id}:preview`;
      const applyActionKey = `inline-draft:${draft.id}:apply`;
      const isSaving = inlineDraftActionId === saveActionKey;
      const isPreviewing = inlineDraftActionId === previewActionKey;
      const isApplying = inlineDraftActionId === applyActionKey;
      const errorMessage = inlineDraftErrors[draft.id];
      const hasBlockingIssues = issues.some(
        (issue: Record<string, any>) =>
          String(issue.severity || "error") !== "warning",
      );
      const canApplyDirectly =
        !["applied", "applying", "rejected", "cancelled", "expired"].includes(
          String(draft.status),
        ) &&
        !hasBlockingIssues &&
        Boolean(getDraftRunId(draft));

      return (
        <div key={draft.id} className="ai-assistant-business-draft">
          <div className="ai-assistant-business-draft__header">
            <div>
              <strong>{actionId || "业务编辑草稿"}</strong>
              <small>{draft.id}</small>
            </div>
            <span
              className={`ai-agent-status ${getDraftStatusTone(String(draft.status))}`}
            >
              {String(draft.status || "draft")}
            </span>
          </div>

          {changes.length ? (
            <div className="ai-assistant-business-draft__diff">
              {changes.map((change: Record<string, any>) => (
                <p key={String(change.fieldPath || change.field_path)}>
                  <strong>
                    {change.fieldLabel ||
                      change.field_label ||
                      change.fieldPath ||
                      change.field_path}
                  </strong>
                  <span>
                    {formatDraftValue(
                      getDraftChangeValue(draft, change, "before"),
                    )}
                  </span>
                  <em>→</em>
                  <span>
                    {formatDraftValue(
                      getDraftChangeValue(draft, change, "after"),
                    )}
                  </span>
                </p>
              ))}
            </div>
          ) : (
            <p className="ai-assistant-business-draft__muted">
              暂无字段差异，请补充字段后重新预览。
            </p>
          )}

          {issues.length ? (
            <div className="ai-assistant-business-draft__issues">
              {issues
                .slice(0, 4)
                .map((issue: Record<string, any>, index: number) => (
                  <p key={`${issue.code || "issue"}:${index}`}>
                    {issue.message || String(issue.code || "字段需要处理")}
                  </p>
                ))}
            </div>
          ) : null}

          {isQuotationTemplateDraft ? (
            <div className="ai-assistant-business-draft__editor">
              <QuotationTemplateDraftTableEditor
                draft={draft}
                isSaving={isSaving}
                errorMessage={errorMessage}
                saveLabel={isSaving ? "保存中" : "保存并重新预览"}
                onSave={(fields) => saveInlineDraftEdit(draft, fields)}
                t={t}
              />
              <div className="ai-assistant-business-draft__actions">
                <button
                  type="button"
                  onClick={() => void previewInlineDraft(draft)}
                  disabled={isPreviewing}
                >
                  {isPreviewing ? "预览中" : "重新预览"}
                </button>
                {String(draft.status) !== "applied" ? (
                  <button
                    type="button"
                    onClick={() => void requestInlineDraftApply(draft)}
                    disabled={!canApplyDirectly || isApplying}
                  >
                    {isApplying ? "应用中" : "正式应用"}
                  </button>
                ) : null}
                {String(draft.status) === "applied" && onOpenBusinessRecord ? (
                  <button
                    type="button"
                    onClick={() => void onOpenBusinessRecord(draft)}
                  >
                    打开记录
                  </button>
                ) : null}
              </div>
            </div>
          ) : isEditingDraft ? (
            <div className="ai-assistant-business-draft__editor">
              <BusinessDraftFieldEditor
                draft={draft}
                isSaving={isSaving}
                errorMessage={errorMessage}
                saveLabel={isSaving ? "保存中" : "保存并重新预览"}
                onCancel={() => cancelInlineDraftEdit(draft.id)}
                onSave={(fields) => saveInlineDraftEdit(draft, fields)}
              />
            </div>
          ) : (
            <>
              {errorMessage ? (
                <p className="ai-assistant-business-draft__error">
                  {errorMessage}
                </p>
              ) : null}
              <div className="ai-assistant-business-draft__actions">
                {!isQuotationTemplateDraft ? (
                  <button
                    type="button"
                    onClick={() => startInlineDraftEdit(draft)}
                    disabled={isPreviewing}
                  >
                    编辑字段
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => void previewInlineDraft(draft)}
                  disabled={isPreviewing}
                >
                  {isPreviewing ? "预览中" : "重新预览"}
                </button>
                {String(draft.status) !== "applied" ? (
                  <button
                    type="button"
                    onClick={() => void requestInlineDraftApply(draft)}
                    disabled={!canApplyDirectly || isApplying}
                  >
                    {isApplying ? "应用中" : "正式应用"}
                  </button>
                ) : null}
                {String(draft.status) === "applied" && onOpenBusinessRecord ? (
                  <button
                    type="button"
                    onClick={() => void onOpenBusinessRecord(draft)}
                  >
                    打开记录
                  </button>
                ) : null}
              </div>
            </>
          )}
        </div>
      );
    },
    [
      cancelInlineDraftEdit,
      editingInlineDraftId,
      inlineDraftActionId,
      inlineDraftErrors,
      inlineDraftOverrides,
      onOpenBusinessRecord,
      previewInlineDraft,
      requestInlineDraftApply,
      saveInlineDraftEdit,
      startInlineDraftEdit,
      t,
    ],
  );

  const closeImageEditor = () => {
    if (
      isImageEditorDirty &&
      !window.confirm(t("aiAssistant.imageEditor.unsavedChanges"))
    ) {
      return;
    }
    setIsImageEditorDirty(false);
    onCloseImageEditor?.();
  };

  const saveEditedImage = async (file: File) => {
    if (!imageEditorItem || !onSaveEditedImage) return false;
    const saved = await onSaveEditedImage(imageEditorItem, file);
    if (saved === false) return false;
    setIsImageEditorDirty(false);
    return true;
  };

  const renderImageHoverActions = (viewerItem: AiImageViewerItem) => (
    <div className="ai-assistant-image-actions">
      <Tooltip title={t("aiAssistant.chat.actions.previewImage")}>
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onImagePreview(viewerItem);
          }}
          aria-label={t("aiAssistant.chat.actions.previewImage")}
        >
          <EyeOutlined />
        </button>
      </Tooltip>
      {onEditViewerImage ? (
        <Tooltip title={t("aiAssistant.chat.actions.editImage")}>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onEditViewerImage(viewerItem);
            }}
            aria-label={t("aiAssistant.chat.actions.editImage")}
          >
            <EditOutlined />
          </button>
        </Tooltip>
      ) : null}
    </div>
  );

  const composerField = (
    <div
      className={`ai-assistant-composer__field${
        isComposerDisabled ? " is-disabled" : ""
      }`}
      onClick={() => {
        if (canInteractWithComposer) {
          composerInputRef.current?.focus();
        }
      }}
    >
      <TextArea
        ref={composerInputRef as RefObject<TextAreaRef>}
        value={draft}
        disabled={isComposerDisabled}
        autoSize={{ minRows: 2, maxRows: 4 }}
        placeholder={
          isTranslationMode
            ? t("translationAgent.sourcePlaceholder")
            : effectiveMode === "image"
              ? t("aiAssistant.chat.imagePlaceholder")
              : t("aiAssistant.page.composer.placeholder")
        }
        onChange={(event) => onDraftChange(event.target.value)}
        onPaste={onComposerPaste}
        onPressEnter={(event) => {
          if (!event.shiftKey && canInteractWithComposer) {
            event.preventDefault();
            void onSubmitPrompt();
          }
        }}
      />
    </div>
  );

  const isWorkbenchMode = Boolean(agentWorkbenchTab);
  const composerPlusItems = [
    {
      key: "attach",
      icon: <PaperClipOutlined />,
      onClick: () => attachmentInputRef.current?.click(),
    },
    ...(!isTranslationMode
      ? [
          {
            key: "tools",
            icon: <ToolOutlined />,
          },
          {
            key: "magic",
            icon: <ThunderboltOutlined />,
          },
          {
            key: "background",
            icon: <MessageOutlined />,
            onClick: onSubmitBackgroundRun
              ? () => void onSubmitBackgroundRun()
              : undefined,
          },
        ]
      : []),
  ];
  const agentPermissionModes: AiAgentPermissionMode[] = [
    "full-access",
    "smart",
    "manual",
  ];
  const selectedPermissionLabel = t(
    `aiAssistant.page.composer.agentPermissions.options.${agentPermissionMode}.label`,
  );
  const permissionModeMeta: Record<
    AiAgentPermissionMode,
    { icon: ReactNode; tone: "full" | "smart" | "manual" }
  > = {
    "full-access": {
      icon: <WarningOutlined />,
      tone: "full",
    },
    smart: {
      icon: <BulbOutlined />,
      tone: "smart",
    },
    manual: {
      icon: <SafetyCertificateOutlined />,
      tone: "manual",
    },
  };
  const selectedPermissionMeta = permissionModeMeta[agentPermissionMode];
  const quotaLabel = quotaItems
    .map((quota) => `${quota.label} ${quota.remaining}/${quota.limit}`)
    .join("，");
  const quotaTooltip = (
    <span className="ai-assistant-quota-tooltip">
      {quotaItems.map((quota) => (
        <span
          key={quota.key}
          className={quota.remaining <= 0 ? "is-empty" : undefined}
        >
          <span>{quota.label}</span>
          <strong>
            {quota.remaining}/{quota.limit}
          </strong>
        </span>
      ))}
    </span>
  );

  return (
    <section className="ai-assistant-workspace">
      <div className="ai-assistant-workspace__halo ai-assistant-workspace__halo--top" />
      <div className="ai-assistant-workspace__halo ai-assistant-workspace__halo--bottom" />

      <div
        className={`ai-assistant-overview${
          isWorkbenchMode ? " ai-assistant-overview--workbench" : ""
        }`}
      >
        {imageEditorItem ? (
          <section
            className="ai-assistant-image-edit-page"
            aria-label={t("aiAssistant.imageEditor.title")}
          >
            <div className="ai-assistant-image-edit-page__topbar">
              <div className="ai-assistant-image-edit-page__meta">
                <span className="ai-assistant-image-edit-page__file-icon">
                  <FileImageOutlined />
                </span>
                <strong>{imageEditorItem.fileName}</strong>
                {imageEditorCounter ? <span>{imageEditorCounter}</span> : null}
              </div>
              <button
                type="button"
                className="ai-assistant-image-edit-page__close"
                onClick={closeImageEditor}
                aria-label={t("common.actions.close")}
                title={t("common.actions.close")}
              >
                <CloseOutlined />
              </button>
            </div>
            <Suspense
              fallback={
                <div className="ai-assistant-image-edit-page__loading">
                  {t("aiAssistant.imageEditor.loading")}
                </div>
              }
            >
              <AiImageMarkupEditor
                src={imageEditorItem.src}
                fileName={imageEditorItem.fileName}
                onCancel={closeImageEditor}
                onDirtyChange={setIsImageEditorDirty}
                onSave={saveEditedImage}
              />
            </Suspense>
          </section>
        ) : agentWorkbenchTab ? (
          <AgentWorkbenchPanel
            initialTab={agentWorkbenchTab}
            onTriggerWorkflow={onTriggerWorkflow}
            onResumeRun={onResumeRun}
            onOpenRunResult={onOpenRunResult}
            onOpenBusinessRecord={onOpenBusinessRecord}
            memoryScope={memoryScope}
          />
        ) : hasMessages ? (
          <>
            <section
              ref={messageListRef as RefObject<HTMLElement>}
              className="ai-assistant-thread"
              aria-label={t("aiAssistant.chat.title")}
              tabIndex={0}
              onScroll={onThreadScroll}
              onWheelCapture={onThreadWheelCapture}
              onPointerDownCapture={onThreadPointerDownCapture}
              onKeyDownCapture={onThreadKeyDownCapture}
              onMouseUp={onThreadSelectionMouseUp}
              onKeyUp={onThreadSelectionKeyUp}
            >
              {visibleMessages.map((item) => {
                const isPending =
                  currentAssistantRun?.assistantMessageId === item.id;
                const content =
                  isPending && currentAssistantRun?.content
                    ? currentAssistantRun.content
                    : item.content;
                const messageTime = formatMessageTime(item.created_at);
                const assets = item.assets || [];
                const quote = getMessageQuote(item);
                const isEditing =
                  item.role === "user" && editingMessageId === item.id;
                const isWaiting =
                  isPending &&
                  !content &&
                  (item.status === "pending" || item.status === "streaming");
                const isRunningAssistantMessage =
                  item.role === "assistant" &&
                  isPending &&
                  (item.status === "pending" || item.status === "streaming");
                const runningElapsed = isRunningAssistantMessage
                  ? formatRunningElapsed(item.created_at, elapsedNow)
                  : null;
                const completedElapsed =
                  item.role === "assistant" &&
                  !isRunningAssistantMessage &&
                  (item.status === "completed" ||
                    item.status === "failed" ||
                    item.status === "cancelled")
                    ? formatRunningElapsed(
                        item.created_at,
                        new Date(item.updated_at).getTime(),
                      )
                    : null;
                const messageElapsed = runningElapsed || completedElapsed;
                const messageElapsedLabel = messageElapsed
                  ? t(
                      runningElapsed
                        ? "aiAssistant.chat.elapsed"
                        : "aiAssistant.chat.elapsedTotal",
                      { time: messageElapsed },
                    )
                  : "";
                const waitingMode =
                  item.status === "pending" ? "image" : "text";
                const waitingLabel = isTranslationMode
                  ? t("translationAgent.actions.translating")
                  : waitingMode === "image"
                    ? t("aiAssistant.chat.generatingImage")
                    : t("aiAssistant.chat.thinking");
                const fallbackLabel =
                  item.status === "pending" || item.status === "streaming"
                    ? waitingLabel
                    : t(`aiAssistant.chat.status.${item.status}`);
                const messageTextContent = (
                  <div className="ai-assistant-message__text-region">
                    {item.status !== "completed" && !isWaiting ? (
                      <Tag className="ai-assistant-message__status">
                        {t(`aiAssistant.chat.status.${item.status}`)}
                      </Tag>
                    ) : null}
                    {quote && canUseQuote && onScrollToMessage ? (
                      <button
                        type="button"
                        className="ai-assistant-message__quote"
                        onClick={() => onScrollToMessage(quote.messageId)}
                        aria-label={t("aiAssistant.chat.actions.jumpQuote")}
                      >
                        <RollbackOutlined />
                        <span>“{getQuoteSnippet(quote.content)}”</span>
                      </button>
                    ) : null}
                    {isEditing ? (
                      <div className="ai-assistant-message__edit">
                        <TextArea
                          value={editingContent}
                          autoSize={{ minRows: 1, maxRows: 6 }}
                          onChange={(event) =>
                            onEditingContentChange?.(event.target.value)
                          }
                          onPressEnter={(event) => {
                            if (!event.shiftKey) {
                              event.preventDefault();
                              void onSubmitEditedMessage?.(item);
                            }
                          }}
                        />
                        <div className="ai-assistant-message__edit-actions">
                          <button
                            type="button"
                            className="ai-assistant-message__edit-cancel"
                            onClick={onCancelEditingMessage}
                          >
                            {t("common.actions.cancel")}
                          </button>
                          <button
                            type="button"
                            className="ai-assistant-message__edit-submit"
                            disabled={isSubmittingEdit}
                            onClick={() => void onSubmitEditedMessage?.(item)}
                          >
                            {t("aiAssistant.chat.actions.saveEdit")}
                          </button>
                        </div>
                      </div>
                    ) : content ? (
                      <AiAssistantMarkdown content={content} />
                    ) : isWaiting ? (
                      <div
                        className={`ai-assistant-message__waiting ai-assistant-message__waiting--${waitingMode}`}
                        role="status"
                        aria-live="polite"
                      >
                        <span className="ai-assistant-message__waiting-copy">
                          <span>{waitingLabel}</span>
                          <span
                            className="ai-assistant-message__waiting-dots"
                            aria-hidden="true"
                          >
                            <i />
                            <i />
                            <i />
                          </span>
                        </span>
                      </div>
                    ) : (
                      <p className="ai-assistant-message__muted">
                        {fallbackLabel}
                      </p>
                    )}
                  </div>
                );
                const messageImageNodes = assets.map((asset) => {
                  const imageUrl = getAiAssetUrl(asset);
                  const imageAlt = asset.prompt || asset.file_name;
                  const viewerItem: AiImageViewerItem = {
                    key: `asset:${asset.id}`,
                    src: imageUrl,
                    alt: imageAlt,
                    fileName: asset.file_name,
                    mimeType: asset.mime_type,
                    source: "asset",
                    messageId: item.id,
                    assetId: asset.id,
                  };
                  const imagePreview = (
                    <div
                      className={`ai-assistant-generated-image-wrap${
                        openImageContextKey === viewerItem.key
                          ? " is-context-open"
                          : ""
                      }`}
                      onMouseDown={(event) => event.stopPropagation()}
                      onMouseUp={(event) => event.stopPropagation()}
                      onClick={(event) => event.stopPropagation()}
                      onContextMenu={(event) => event.stopPropagation()}
                    >
                      <button
                        type="button"
                        className="ai-assistant-generated-image-button"
                        onClick={(event) => {
                          event.stopPropagation();
                          onImagePreview(viewerItem);
                        }}
                        aria-label={imageAlt}
                      >
                        <img
                          className="ai-assistant-generated-image"
                          src={imageUrl}
                          alt={imageAlt}
                        />
                      </button>
                      {renderImageHoverActions(viewerItem)}
                    </div>
                  );
                  const imageMenuItems = [
                    onCopyViewerImage
                      ? {
                          key: "copyImage",
                          icon: <CopyOutlined />,
                          label: t("aiAssistant.chat.actions.copyImage"),
                          onClick: () => void onCopyViewerImage(viewerItem),
                        }
                      : null,
                    onEditViewerImage
                      ? {
                          key: "editImage",
                          icon: <EditOutlined />,
                          label: t("aiAssistant.chat.actions.editImage"),
                          onClick: () => onEditViewerImage(viewerItem),
                        }
                      : null,
                    onAddViewerImageToInput
                      ? {
                          key: "addImageToInput",
                          icon: <PaperClipOutlined />,
                          label: t("aiAssistant.chat.actions.addImageToInput"),
                          onClick: () =>
                            void onAddViewerImageToInput(viewerItem),
                        }
                      : null,
                    {
                      type: "divider" as const,
                    },
                    onDeleteViewerImage
                      ? {
                          key: "deleteImage",
                          danger: true,
                          icon: <DeleteOutlined />,
                          label: t("aiAssistant.chat.actions.deleteImage"),
                          onClick: () => void onDeleteViewerImage(viewerItem),
                        }
                      : null,
                  ].filter(Boolean);

                  return imageMenuItems.length > 1 ? (
                    <Dropdown
                      key={asset.id}
                      trigger={["contextMenu"]}
                      overlayClassName="ai-assistant-image-context-menu"
                      menu={{ items: imageMenuItems }}
                      onOpenChange={(open) =>
                        setOpenImageContextKey((current) =>
                          open
                            ? viewerItem.key
                            : current === viewerItem.key
                              ? null
                              : current,
                        )
                      }
                    >
                      {imagePreview}
                    </Dropdown>
                  ) : (
                    <span key={asset.id}>{imagePreview}</span>
                  );
                });
                const messageBusinessDraftNodes =
                  item.role === "assistant"
                    ? (isPending &&
                      currentAssistantRun?.businessEditDrafts?.length
                        ? currentAssistantRun.businessEditDrafts
                        : getMessageBusinessDrafts(item)
                      ).map((draftItem) =>
                        renderInlineBusinessDraftCard(draftItem),
                      )
                    : [];
                const messageElapsedNode = messageElapsed ? (
                  <span
                    className={`ai-assistant-message__elapsed${
                      runningElapsed
                        ? " ai-assistant-message__elapsed--running"
                        : ""
                    }`}
                    aria-label={messageElapsedLabel}
                    title={messageElapsedLabel}
                  >
                    {messageElapsed}
                  </span>
                ) : null;
                const messageContent = (
                  <div className="ai-assistant-message__content">
                    {onCopyMessageOrSelection ? (
                      <Dropdown
                        trigger={["contextMenu"]}
                        disabled={!content || isEditing}
                        menu={{
                          items: [
                            {
                              key: "copy",
                              icon: <CopyOutlined />,
                              label: t("aiAssistant.chat.actions.copy"),
                              onClick: () =>
                                void onCopyMessageOrSelection(item.id, content),
                            },
                          ],
                        }}
                      >
                        {messageTextContent}
                      </Dropdown>
                    ) : (
                      messageTextContent
                    )}
                    {messageImageNodes}
                    {messageBusinessDraftNodes}
                    {messageElapsedNode}
                  </div>
                );

                return (
                  <article
                    id={`ai-message-${item.id}`}
                    key={item.id}
                    data-message-id={item.id}
                    className={`ai-assistant-message ai-assistant-message--${item.role}${highlightedMessageId === item.id ? " is-highlighted" : ""}`}
                  >
                    <div
                      className={`ai-assistant-message__body${isWaiting ? " is-waiting" : ""}${isWaiting && waitingMode === "image" ? " is-image-waiting" : ""}`}
                    >
                      {messageContent}

                      <div className="ai-assistant-message__hover-row">
                        {item.role === "assistant" ? (
                          <div className="ai-assistant-message__actions">
                            {onCopyMessageContent ? (
                              <Tooltip
                                title={t("aiAssistant.chat.actions.copy")}
                              >
                                <button
                                  type="button"
                                  aria-label={t(
                                    "aiAssistant.chat.actions.copy",
                                  )}
                                  onClick={() =>
                                    void onCopyMessageContent(content)
                                  }
                                >
                                  <CopyOutlined />
                                </button>
                              </Tooltip>
                            ) : null}
                            {canUseQuote && onQuoteAssistantMessage ? (
                              <Tooltip
                                title={t("aiAssistant.chat.actions.quote")}
                              >
                                <button
                                  type="button"
                                  aria-label={t(
                                    "aiAssistant.chat.actions.quote",
                                  )}
                                  onClick={() =>
                                    void onQuoteAssistantMessage(item, content)
                                  }
                                >
                                  <RollbackOutlined />
                                </button>
                              </Tooltip>
                            ) : null}
                            {canUseRegenerate &&
                            onRegenerateAssistantMessage ? (
                              <Tooltip
                                title={t("aiAssistant.chat.actions.regenerate")}
                              >
                                <button
                                  type="button"
                                  aria-label={t(
                                    "aiAssistant.chat.actions.regenerate",
                                  )}
                                  disabled={
                                    isCurrentConversationRunning ||
                                    isRegeneratingMessage ||
                                    item.status === "pending" ||
                                    item.status === "streaming"
                                  }
                                  onClick={() =>
                                    void onRegenerateAssistantMessage(item)
                                  }
                                >
                                  <ReloadOutlined />
                                </button>
                              </Tooltip>
                            ) : null}
                          </div>
                        ) : (
                          <div className="ai-assistant-message__actions">
                            {onCopyMessageContent ? (
                              <Tooltip
                                title={t("aiAssistant.chat.actions.copy")}
                              >
                                <button
                                  type="button"
                                  aria-label={t(
                                    "aiAssistant.chat.actions.copy",
                                  )}
                                  onClick={() =>
                                    void onCopyMessageContent(content)
                                  }
                                >
                                  <CopyOutlined />
                                </button>
                              </Tooltip>
                            ) : null}
                            {canUseEdit && onStartEditingMessage ? (
                              <Tooltip title={t("common.actions.edit")}>
                                <button
                                  type="button"
                                  aria-label={t("common.actions.edit")}
                                  onClick={() => onStartEditingMessage(item)}
                                >
                                  <EditOutlined />
                                </button>
                              </Tooltip>
                            ) : null}
                          </div>
                        )}
                        {messageTime ? (
                          <time
                            className="ai-assistant-message__time"
                            dateTime={item.created_at}
                          >
                            {messageTime}
                          </time>
                        ) : null}
                      </div>
                    </div>
                  </article>
                );
              })}
              <div
                ref={threadBottomSentinelRef as RefObject<HTMLDivElement>}
                className="ai-assistant-thread__bottom-sentinel"
                aria-hidden="true"
              />
            </section>
            {enableSelectionToolbar &&
            selectionToolbar &&
            onCopySelectedText ? (
              <div
                className="ai-assistant-selection-toolbar"
                style={{
                  left: `${selectionToolbar.x}px`,
                  top: `${selectionToolbar.y}px`,
                }}
                onMouseDown={(event) => event.preventDefault()}
                role="toolbar"
                aria-label={t("aiAssistant.chat.actions.selectionToolbar")}
              >
                <button
                  type="button"
                  onClick={() => void onCopySelectedText()}
                  aria-label={t("aiAssistant.chat.actions.copy")}
                >
                  <CopyOutlined />
                  <span>{t("aiAssistant.chat.actions.copy")}</span>
                </button>
                {canUseQuote && onQuoteSelectedText ? (
                  <button
                    type="button"
                    onClick={onQuoteSelectedText}
                    aria-label={t("aiAssistant.chat.actions.quote")}
                  >
                    <RollbackOutlined />
                    <span>{t("aiAssistant.chat.actions.quote")}</span>
                  </button>
                ) : null}
              </div>
            ) : null}
          </>
        ) : isTranslationMode || !showEmptyHero ? null : (
          <section
            className="ai-assistant-card-grid"
            aria-label={t("aiAssistant.page.sections.capabilities")}
          >
            {assistantCards.map((card) => (
              <button
                key={card.key}
                type="button"
                className={`ai-assistant-card ai-assistant-card--${card.key}`}
                onClick={() => onApplyCardPrompt?.(card)}
              >
                <span className="ai-assistant-card__icon">{card.icon}</span>
                <span className="ai-assistant-card__body">
                  <strong>
                    {t(`aiAssistant.page.cards.${card.key}.title`)}
                  </strong>
                  <span>
                    {t(`aiAssistant.page.cards.${card.key}.description`)}
                  </span>
                </span>
                <RightOutlined className="ai-assistant-card__arrow" />
              </button>
            ))}
          </section>
        )}
      </div>

      {!isWorkbenchMode ? (
        <div className="ai-assistant-bottom">
          {onScrollThreadToBottom ? (
            <button
              type="button"
              className={`ai-assistant-scroll-bottom${showScrollToBottom ? " is-visible" : ""}`}
              tabIndex={showScrollToBottom ? 0 : -1}
              aria-hidden={!showScrollToBottom}
              onClick={() => void onScrollThreadToBottom()}
              aria-label={t("aiAssistant.chat.actions.scrollBottom")}
            >
              <ArrowDownOutlined />
            </button>
          ) : null}

          <section
            className="ai-assistant-composer"
            aria-label={
              isTranslationMode
                ? t("translationAgent.chat.composerLabel")
                : t("aiAssistant.page.composer.label")
            }
          >
            <input
              ref={attachmentInputRef as RefObject<HTMLInputElement>}
              className="ai-assistant-composer__file-input"
              type="file"
              accept="image/*"
              multiple
              disabled={isComposerDisabled}
              onChange={onAttachmentInputChange}
            />
            {quotedMessage && canUseQuote ? (
              <div className="ai-assistant-composer__quote">
                <span className="ai-assistant-composer__quote-icon">
                  <RollbackOutlined />
                </span>
                <span className="ai-assistant-composer__quote-copy">
                  “{getQuoteSnippet(quotedMessage.content, 72)}”
                </span>
                <button
                  type="button"
                  className="ai-assistant-composer__quote-remove"
                  onClick={onClearQuote}
                  aria-label={t("common.actions.close")}
                >
                  <CloseOutlined />
                </button>
              </div>
            ) : null}
            {pendingImageAttachments.length > 0 ? (
              <div
                className="ai-assistant-composer__attachments"
                aria-label={t("aiAssistant.page.composer.attachmentsLabel")}
              >
                {pendingImageAttachments.map((attachment) => {
                  const viewerItem: AiImageViewerItem = {
                    key: `pending:${attachment.id}`,
                    src: attachment.previewUrl,
                    alt: attachment.fileName,
                    fileName: attachment.fileName,
                    mimeType: attachment.mimeType,
                    source: "pending",
                    pendingAttachmentId: attachment.id,
                  };
                  const attachmentMenuItems = [
                    onCopyViewerImage
                      ? {
                          key: "copyImage",
                          icon: <CopyOutlined />,
                          label: t("aiAssistant.chat.actions.copyImage"),
                          onClick: () => void onCopyViewerImage(viewerItem),
                        }
                      : null,
                    onEditViewerImage
                      ? {
                          key: "editImage",
                          icon: <EditOutlined />,
                          label: t("aiAssistant.chat.actions.editImage"),
                          onClick: () => onEditViewerImage(viewerItem),
                        }
                      : null,
                    {
                      type: "divider" as const,
                    },
                    onDeleteViewerImage
                      ? {
                          key: "deleteImage",
                          danger: true,
                          icon: <DeleteOutlined />,
                          label: t("aiAssistant.chat.actions.deleteImage"),
                          onClick: () => void onDeleteViewerImage(viewerItem),
                        }
                      : null,
                  ].filter(Boolean);
                  const attachmentPreview = (
                    <div
                      key={attachment.id}
                      className="ai-assistant-composer__attachment"
                    >
                      <button
                        type="button"
                        className="ai-assistant-composer__attachment-preview"
                        onClick={() => onImagePreview(viewerItem)}
                        aria-label={attachment.fileName}
                      >
                        <img
                          src={attachment.previewUrl}
                          alt={attachment.fileName}
                        />
                      </button>
                      <button
                        type="button"
                        className="ai-assistant-composer__attachment-copy"
                        onClick={() => onImagePreview(viewerItem)}
                        aria-label={attachment.fileName}
                      >
                        <strong>{attachment.fileName}</strong>
                        <small>{formatAttachmentSize(attachment.size)}</small>
                      </button>
                      <button
                        type="button"
                        className="ai-assistant-composer__attachment-remove"
                        onClick={() =>
                          onRemovePendingImageAttachment(attachment.id)
                        }
                        aria-label={t("aiAssistant.chat.removeAttachment")}
                      >
                        <CloseOutlined />
                      </button>
                    </div>
                  );

                  return attachmentMenuItems.length > 1 ? (
                    <Dropdown
                      key={attachment.id}
                      trigger={["contextMenu"]}
                      menu={{ items: attachmentMenuItems }}
                    >
                      {attachmentPreview}
                    </Dropdown>
                  ) : (
                    attachmentPreview
                  );
                })}
              </div>
            ) : null}
            {onPasteFromClipboard ? (
              <Dropdown
                trigger={["contextMenu"]}
                menu={{
                  items: [
                    {
                      key: "paste",
                      icon: <CopyOutlined />,
                      label: t("common.actions.paste"),
                      onClick: () => void onPasteFromClipboard(),
                    },
                  ],
                }}
              >
                {composerField}
              </Dropdown>
            ) : (
              composerField
            )}

            <div className="ai-assistant-composer__footer">
              <div className="ai-assistant-composer__tools">
                <Dropdown
                  trigger={["click"]}
                  disabled={isComposerDisabled}
                  menu={{
                    items: composerPlusItems.map((item) => ({
                      key: item.key,
                      icon: item.icon,
                      label: t(`aiAssistant.page.composer.tools.${item.key}`),
                      onClick: item.onClick,
                      disabled:
                        item.key === "background" && !onSubmitBackgroundRun,
                    })),
                  }}
                >
                  <Tooltip title={t("aiAssistant.page.composer.moreTools")}>
                    <button
                      type="button"
                      className="ai-assistant-composer__tool"
                      disabled={isComposerDisabled}
                      aria-label={t("aiAssistant.page.composer.moreTools")}
                    >
                      <PlusOutlined />
                    </button>
                  </Tooltip>
                </Dropdown>
                {!isTranslationMode ? (
                  <Dropdown
                    trigger={["click"]}
                    disabled={isComposerDisabled}
                    overlayClassName="ai-assistant-permission-menu"
                    menu={{
                      selectedKeys: [agentPermissionMode],
                      items: agentPermissionModes.map((item) => {
                        const modeMeta = permissionModeMeta[item];
                        return {
                          key: item,
                          label: (
                            <span
                              className={`ai-assistant-permission-menu__item ai-assistant-permission-menu__item--${modeMeta.tone}`}
                            >
                              <span
                                className="ai-assistant-permission-menu__icon"
                                aria-hidden="true"
                              >
                                {modeMeta.icon}
                              </span>
                              <span className="ai-assistant-permission-menu__copy">
                                <strong>
                                  {t(
                                    `aiAssistant.page.composer.agentPermissions.options.${item}.label`,
                                  )}
                                </strong>
                                <span>
                                  {t(
                                    `aiAssistant.page.composer.agentPermissions.options.${item}.description`,
                                  )}
                                </span>
                              </span>
                              <span className="ai-assistant-permission-menu__check">
                                {item === agentPermissionMode ? (
                                  <CheckOutlined />
                                ) : null}
                              </span>
                            </span>
                          ),
                          onClick: () => onAgentPermissionModeChange(item),
                        };
                      }),
                    }}
                  >
                    <Tooltip
                      title={t(
                        "aiAssistant.page.composer.agentPermissions.title",
                      )}
                    >
                      <button
                        type="button"
                        className={`ai-assistant-composer__tool ai-assistant-composer__permission ai-assistant-composer__permission--${selectedPermissionMeta.tone}`}
                        disabled={isComposerDisabled}
                        aria-label={t(
                          "aiAssistant.page.composer.agentPermissions.title",
                        )}
                      >
                        <span
                          className="ai-assistant-composer__permission-icon"
                          aria-hidden="true"
                        >
                          {selectedPermissionMeta.icon}
                        </span>
                        <span className="ai-assistant-composer__permission-label">
                          {selectedPermissionLabel}
                        </span>
                      </button>
                    </Tooltip>
                  </Dropdown>
                ) : null}
                {!isTranslationMode ? (
                  <Tooltip title={t("aiAssistant.page.composer.tools.ideas")}>
                    <button
                      type="button"
                      className="ai-assistant-composer__tool"
                      disabled={isComposerDisabled}
                      aria-label={t("aiAssistant.page.composer.tools.ideas")}
                    >
                      <BulbOutlined />
                    </button>
                  </Tooltip>
                ) : null}
              </div>

              {!isTranslationMode && !managedGeneralMode ? (
                <div className="ai-assistant-model-strip">
                  <Select
                    className="ai-assistant-model-strip__select ai-assistant-model-strip__select--model"
                    value={selectedModelValue}
                    showSearch
                    optionLabelProp="label"
                    popupMatchSelectWidth={false}
                    options={modelOptions}
                    classNames={{
                      popup: { root: "ai-assistant-model-dropdown" },
                    }}
                    filterOption={(input, option) => {
                      const keyword = input.toLowerCase();
                      const searchLabel = String(
                        (option as { searchLabel?: string })?.searchLabel || "",
                      ).toLowerCase();
                      const label = String(option?.label || "").toLowerCase();
                      const providerName = String(
                        (option as { providerName?: string })?.providerName ||
                          "",
                      ).toLowerCase();
                      return (
                        searchLabel.includes(keyword) ||
                        label.includes(keyword) ||
                        providerName.includes(keyword)
                      );
                    }}
                    disabled={isComposerDisabled}
                    onChange={(_, option) => {
                      const selectedOption = Array.isArray(option)
                        ? option[0]
                        : option;
                      const typedOption =
                        selectedOption as unknown as AiAssistantModelOption;
                      const nextProviderId = typedOption?.providerId;
                      const nextModel = typedOption?.model;

                      if (!nextProviderId || !nextModel) return;
                      onModelChange(nextProviderId, nextModel);
                    }}
                  />
                </div>
              ) : isTranslationMode ? (
                <div className="ai-assistant-model-strip ai-assistant-language-strip">
                  <span
                    className="ai-assistant-model-strip__icon"
                    aria-hidden="true"
                  >
                    <TranslationOutlined />
                  </span>
                  <Select
                    className="ai-assistant-model-strip__select ai-assistant-model-strip__select--model"
                    value={translationTargetLanguage}
                    optionLabelProp="label"
                    popupMatchSelectWidth={false}
                    options={targetLanguageOptions}
                    classNames={{
                      popup: { root: "ai-assistant-model-dropdown" },
                    }}
                    aria-label={t("translationAgent.targetLanguage")}
                    onChange={(value) => {
                      onTranslationTargetChange(
                        value as TranslationTargetLanguage,
                      );
                    }}
                    disabled={isComposerDisabled}
                  />
                </div>
              ) : null}

              {managedGeneralMode && quotaItems.length > 0 ? (
                <Tooltip title={quotaTooltip}>
                  <span
                    className="ai-assistant-quota-strip"
                    aria-label={`${t("aiAssistant.quota.label")} ${quotaLabel}`}
                    role="status"
                  >
                    <DashboardOutlined />
                  </span>
                </Tooltip>
              ) : null}

              <div className="ai-assistant-composer__actions">
                {currentStreamingStatus === "streaming" ||
                currentStreamingStatus === "image" ? (
                  <button
                    type="button"
                    className="ai-assistant-composer__send is-danger"
                    disabled={isComposerDisabled}
                    onClick={() => void onStopStream()}
                    aria-label={t("common.actions.stop")}
                  >
                    <StopOutlined />
                    <span>{t("common.actions.stop")}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="ai-assistant-composer__send ai-assistant-composer__send--submit"
                    disabled={isComposerDisabled}
                    onClick={() => void onSubmitPrompt()}
                    aria-label={
                      isTranslationMode
                        ? t("translationAgent.actions.translate")
                        : t("common.actions.send")
                    }
                  >
                    <span className="ai-assistant-composer__send-core">
                      <ArrowUpOutlined />
                    </span>
                  </button>
                )}
              </div>
            </div>
          </section>
        </div>
      ) : null}
    </section>
  );
};
