import { create } from "zustand";

import { aiApi, translationApi } from "../../api";
import {
  completeManagedQuotaRequest,
  releaseManagedQuotaRequest,
} from "../../ai/client/managedQuotaRuntime";
import { TRANSLATION_PROMPT_VERSION } from "../../config/translationAgent";
import { rendererIpc } from "../../ipc";
import { useCustomersStore } from "./useCustomersStore";
import { useJobTasksStore } from "./useJobTasksStore";
import { useMoldDevelopmentsStore } from "./useMoldDevelopmentsStore";
import { useMoldModificationsStore } from "./useMoldModificationsStore";
import { useMoldsStore } from "./useMoldsStore";
import { usePlasticsStore } from "./usePlasticsStore";
import { usePositionsStore } from "./usePositionsStore";
import { usePositionTypesStore } from "./usePositionTypesStore";
import { useProductStyleStore } from "./useProductStyleStore";
import { useProductsStore } from "./useProductsStore";
import { useProjectsStore } from "./useProjectsStore";
import { useQuotationsStore } from "./useQuotationsStore";
import { useRecurringTasksStore } from "./useRecurringTasksStore";
import { useSteelsStore } from "./useSteelsStore";
import { useSuppliersStore } from "./useSuppliersStore";
import type {
  AiAgentApproval,
  AiAgentPlan,
  AiAsset,
  AiBusinessEditDraftSummary,
  AiProviderConfig,
  TranslationLanguage,
} from "../../types";

type AiAssistantRunKind = "chat" | "image" | "translation";
type AiAssistantRunStatus = "streaming" | "image";

type TranslationRuntimeCache = {
  sourceText: string;
  sourceLanguage: TranslationLanguage;
  targetLanguage: Exclude<TranslationLanguage, "auto">;
  provider: AiProviderConfig;
  model: string;
  cacheEnabled: boolean;
  cacheMaxEntries: number;
};

export type AiAssistantActiveRun = {
  streamId: string;
  conversationId: string;
  assistantMessageId: string;
  kind: AiAssistantRunKind;
  status: AiAssistantRunStatus;
  content: string;
  providerId: string;
  model: string;
  prompt?: string;
  usageRecordId?: string;
  agentRunId?: string;
  agentStepIds?: Record<string, string>;
  businessEditDrafts?: Array<AiBusinessEditDraftSummary & Record<string, any>>;
  agentRunStatusOverride?: "waiting_confirmation" | "paused";
  translation?: TranslationRuntimeCache;
  updatedAt: number;
};

interface RegisterAiAssistantRunInput {
  streamId: string;
  conversationId: string;
  assistantMessageId: string;
  kind: AiAssistantRunKind;
  providerId: string;
  model: string;
  prompt?: string;
  usageRecordId?: string;
  agentRunId?: string;
  translation?: TranslationRuntimeCache;
}

interface AiAssistantRuntimeState {
  runs: Record<string, AiAssistantActiveRun>;
  completedRevision: number;
  registerRun: (run: RegisterAiAssistantRunInput) => void;
  attachUsageRecord: (streamId: string, usageRecordId: string) => void;
  attachAgentRunRecord: (streamId: string, agentRunId: string) => void;
  failRun: (streamId: string, errorMessage?: string) => Promise<void>;
  pendingApprovalNotice: AiAgentApproval | null;
  showApprovalNotice: (approval: AiAgentApproval | null) => void;
  clearApprovalNotice: (approvalId?: string) => void;
  getRunForConversation: (
    conversationId: string,
  ) => AiAssistantActiveRun | null;
}

let aiStreamUnsubscribe: (() => void) | null = null;
let translationStreamUnsubscribe: (() => void) | null = null;
const pendingAgentStepCreates = new Map<string, Promise<string | null>>();
const AI_BUSINESS_EDIT_APPLIED_EVENT = "ai-business-edit-applied";

type AiBusinessEditAppliedDetail = {
  draftId?: string | null;
  affectedEntityType?: string | null;
  affectedEntityId?: string | null;
};

const runSilentRefresh = async (refreshes: Array<Promise<void>>) => {
  await Promise.allSettled(refreshes);
};

const refreshStoresForBusinessEdit = async (
  detail: AiBusinessEditAppliedDetail,
) => {
  const entityType = String(detail.affectedEntityType || "");
  const refreshes: Array<Promise<void>> = [];

  if (entityType === "customer") {
    const store = useCustomersStore.getState();
    refreshes.push(store.fetchCustomers(store.queryParams));
  } else if (entityType === "supplier") {
    refreshes.push(useSuppliersStore.getState().fetchSuppliers());
  } else if (entityType === "project") {
    const store = useProjectsStore.getState();
    refreshes.push(store.fetchProjects(store.queryParams));
  } else if (entityType === "mold") {
    const store = useMoldsStore.getState();
    refreshes.push(store.fetchMolds(store.queryParams));
  } else if (entityType === "moldDevelopment") {
    const store = useMoldDevelopmentsStore.getState();
    refreshes.push(store.fetchMoldDevelopments(store.queryParams));
  } else if (entityType === "moldModification") {
    const store = useMoldModificationsStore.getState();
    refreshes.push(store.fetchMoldModifications(store.queryParams));
  } else if (entityType === "product" || entityType === "productAssembly") {
    const store = useProductsStore.getState();
    refreshes.push(store.fetchProducts(store.queryParams));
  } else if (entityType === "productStyle") {
    const store = useProductStyleStore.getState();
    refreshes.push(store.fetchStyles(store.queryParams));
  } else if (entityType === "jobTask") {
    const store = useJobTasksStore.getState();
    refreshes.push(store.fetchJobTasks(store.queryParams));
    if (store.isTreeView) {
      refreshes.push(store.fetchJobTasksTreeWithArchived(true));
    }
  } else if (entityType === "recurringTask") {
    const store = useRecurringTasksStore.getState();
    refreshes.push(store.fetchRecurringTasks(store.queryParams));
    if (detail.affectedEntityId) {
      refreshes.push(store.fetchRecurringTask(detail.affectedEntityId));
    }
  } else if (entityType === "quotation") {
    const store = useQuotationsStore.getState();
    refreshes.push(store.fetchQuotations(store.queryParams));
  } else if (entityType === "steel") {
    refreshes.push(useSteelsStore.getState().fetchSteels());
  } else if (entityType === "plastic") {
    const store = usePlasticsStore.getState();
    refreshes.push(store.fetchPlastics(store.queryParams));
  } else if (entityType === "position") {
    refreshes.push(usePositionsStore.getState().fetchPositions());
  } else if (entityType === "positionType") {
    refreshes.push(usePositionTypesStore.getState().fetchPositionTypes());
  }

  if (refreshes.length) {
    await runSilentRefresh(refreshes);
  }
};

const handleBusinessEditAppliedEvent = async (event: Record<string, any>) => {
  const metadata = event.metadata || {};
  const detail: AiBusinessEditAppliedDetail = {
    draftId: typeof metadata.draftId === "string" ? metadata.draftId : null,
    affectedEntityType:
      typeof metadata.affectedEntityType === "string"
        ? metadata.affectedEntityType
        : null,
    affectedEntityId:
      typeof metadata.affectedEntityId === "string"
        ? metadata.affectedEntityId
        : null,
  };
  window.dispatchEvent(
    new CustomEvent(AI_BUSINESS_EDIT_APPLIED_EVENT, { detail }),
  );
  await refreshStoresForBusinessEdit(detail);
};

export const notifyBusinessEditApplied = async (
  detail: AiBusinessEditAppliedDetail,
) => {
  window.dispatchEvent(
    new CustomEvent(AI_BUSINESS_EDIT_APPLIED_EVENT, { detail }),
  );
  await refreshStoresForBusinessEdit(detail);
};

const base64ToBlob = (base64: string, mimeType: string): Blob => {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new Blob([bytes], { type: mimeType });
};

const markRunCompleted = (streamId: string) => {
  useAiAssistantRuntimeStore.setState((state) => {
    const nextRuns = { ...state.runs };
    delete nextRuns[streamId];
    return {
      runs: nextRuns,
      completedRevision: state.completedRevision + 1,
    };
  });
};

const appendRunText = (streamId: string, delta: string) => {
  if (!delta) return;
  useAiAssistantRuntimeStore.setState((state) => {
    const run = state.runs[streamId];
    if (!run) return state;

    return {
      runs: {
        ...state.runs,
        [streamId]: {
          ...run,
          content: `${run.content}${delta}`,
          updatedAt: Date.now(),
        },
      },
    };
  });
};

const attachBusinessEditDraftToRun = (
  streamId: string,
  event: Record<string, any>,
): AiAssistantActiveRun | null => {
  const draft =
    event.result && typeof event.result === "object"
      ? (event.result as AiBusinessEditDraftSummary & Record<string, any>)
      : null;
  const draftId =
    draft?.id ||
    (typeof event.metadata?.draftId === "string"
      ? event.metadata.draftId
      : null);
  if (!draft || !draftId) return null;
  let updatedRun: AiAssistantActiveRun | null = null;

  useAiAssistantRuntimeStore.setState((state) => {
    const run = state.runs[streamId];
    if (!run) return state;
    const existingDrafts = run.businessEditDrafts || [];
    const nextDrafts = existingDrafts.some((item) => item.id === draftId)
      ? existingDrafts.map((item) => (item.id === draftId ? draft : item))
      : [...existingDrafts, draft];
    updatedRun = {
      ...run,
      businessEditDrafts: nextDrafts,
      updatedAt: Date.now(),
    };
    return {
      runs: {
        ...state.runs,
        [streamId]: updatedRun,
      },
    };
  });
  return updatedRun;
};

const handleBusinessEditDraftEvent = async (
  streamId: string,
  event: Record<string, any>,
) => {
  const updatedRun = attachBusinessEditDraftToRun(streamId, event);
  if (!updatedRun?.businessEditDrafts?.length) return;
  try {
    await aiApi.updateMessage(updatedRun.assistantMessageId, {
      metadata: {
        businessEditDrafts: updatedRun.businessEditDrafts,
      },
    });
  } catch (error) {
    console.error("[AI] Failed to persist business edit draft metadata", error);
  }
};

const markRunWaitingConfirmation = (streamId: string) => {
  useAiAssistantRuntimeStore.setState((state) => {
    const run = state.runs[streamId];
    if (!run) return state;
    return {
      runs: {
        ...state.runs,
        [streamId]: {
          ...run,
          agentRunStatusOverride: "waiting_confirmation",
          updatedAt: Date.now(),
        },
      },
    };
  });
};

const attachAgentStepRecord = (
  streamId: string,
  localStepId: string,
  agentStepId: string,
) => {
  useAiAssistantRuntimeStore.setState((state) => {
    const run = state.runs[streamId];
    if (!run) return state;
    return {
      runs: {
        ...state.runs,
        [streamId]: {
          ...run,
          agentStepIds: {
            ...(run.agentStepIds || {}),
            [localStepId]: agentStepId,
          },
          updatedAt: Date.now(),
        },
      },
    };
  });
};

const updateRunUsage = async (
  run: AiAssistantActiveRun,
  status: "completed" | "failed" | "cancelled",
  errorMessage?: string,
) => {
  if (run.usageRecordId) {
    try {
      await aiApi.updateUsageRecord(run.usageRecordId, {
        status,
        error: errorMessage || null,
      });
    } catch (error) {
      console.error("[AI] Failed to update usage record", error);
    }
  }
  if (
    run.agentRunId &&
    !(
      status === "completed" &&
      run.agentRunStatusOverride === "waiting_confirmation"
    )
  ) {
    try {
      await aiApi.updateAgentRun(run.agentRunId, {
        status,
        error: errorMessage || null,
        completed_at: new Date().toISOString(),
      });
    } catch (error) {
      console.error("[AI] Failed to update agent run", error);
    }
  }
};

const updateAgentRunStatus = async (
  event: Record<string, any>,
  status:
    | "completed"
    | "failed"
    | "cancelled"
    | "waiting_confirmation"
    | "paused"
    | "interrupted",
) => {
  if (!event.runId || typeof event.runId !== "string") return;
  try {
    await aiApi.updateAgentRun(event.runId, {
      status,
      error:
        (status === "failed" || status === "interrupted") &&
        typeof event.message === "string"
          ? event.message
          : null,
      completed_at:
        status === "waiting_confirmation" || status === "interrupted"
          ? null
          : status === "paused"
            ? null
            : new Date().toISOString(),
    });
  } catch (error) {
    console.error("[AI] Failed to update agent run", error);
  }
};

const getPlanFromEvent = (event: Record<string, any>): AiAgentPlan | null => {
  const plan = event.result;
  if (!plan || typeof plan !== "object" || !Array.isArray(plan.items)) {
    return null;
  }
  return plan as AiAgentPlan;
};

const updateAgentPlanFromEvent = async (event: Record<string, any>) => {
  if (!event.runId || typeof event.runId !== "string") return null;
  const plan = getPlanFromEvent(event);
  if (!plan) return null;

  try {
    const existing = await aiApi.getAgentRun(event.runId).catch(() => null);
    await aiApi.updateAgentRun(event.runId, {
      plan: plan.items,
      summary: plan.objective,
      metadata: {
        ...(existing?.metadata || {}),
        planVersion: plan.version,
        planRiskLevel: plan.risk_level,
        planRequiresConfirmation: plan.requires_confirmation,
        planStatus: plan.status,
        plannedToolIds:
          plan.metadata && Array.isArray(plan.metadata.plannedToolIds)
            ? plan.metadata.plannedToolIds
            : plan.items.flatMap((item) => item.tools),
      },
    });
    return existing;
  } catch (error) {
    console.error("[AI] Failed to update agent plan", error);
    return null;
  }
};

const createPlanApprovalFromEvent = async (event: Record<string, any>) => {
  if (!event.runId || typeof event.runId !== "string") return null;
  const plan = getPlanFromEvent(event);
  if (!plan) return null;
  const existing = await updateAgentPlanFromEvent(event);
  const existingPlanApproval = existing?.approvals?.some(
    (approval) =>
      approval.status === "pending" &&
      approval.metadata?.approvalKind === "plan",
  );
  if (existingPlanApproval) return null;

  const eventMetadata =
    event.metadata && typeof event.metadata === "object"
      ? (event.metadata as Record<string, unknown>)
      : {};
  const allowedApprovalScopes = Array.isArray(
    eventMetadata.allowedApprovalScopes,
  )
    ? eventMetadata.allowedApprovalScopes
    : ["once", "run"];
  const plannedToolIds = Array.isArray(eventMetadata.plannedToolIds)
    ? eventMetadata.plannedToolIds
    : plan.items.flatMap((item) => item.tools);

  try {
    return await aiApi.createAgentApproval({
      run_id: event.runId,
      step_id: null,
      tool_call_id: null,
      tool_id: null,
      status: "pending",
      scope: "once",
      risk_level:
        typeof plan.risk_level === "string" ? plan.risk_level : "read-public",
      input_summary: plan.objective,
      impact_summary: plan.items.map((item) => item.title).join(" / "),
      expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
      metadata: {
        approvalKind: "plan",
        planVersion: plan.version,
        plannedToolIds,
        allowedApprovalScopes,
      },
    });
  } catch (error) {
    console.error("[AI] Failed to create plan approval", error);
    return null;
  }
};

const getPendingToolApprovalFromEvent = async (event: Record<string, any>) => {
  const result =
    event.result && typeof event.result === "object"
      ? (event.result as Record<string, unknown>)
      : {};
  const approvalId =
    typeof result.approvalId === "string" ? result.approvalId : null;
  if (!approvalId) return null;
  try {
    const approvals = await aiApi.listAgentApprovals({ limit: 20 });
    return (
      approvals.data.find(
        (approval) =>
          approval.id === approvalId && approval.status === "pending",
      ) || null
    );
  } catch (error) {
    console.error("[AI] Failed to load tool approval", error);
    return null;
  }
};

const setPendingApprovalNotice = (approval: AiAgentApproval | null) => {
  useAiAssistantRuntimeStore.setState({
    pendingApprovalNotice: approval,
  });
};

const createAgentStepFromEvent = async (
  streamId: string,
  event: Record<string, any>,
): Promise<string | null> => {
  if (!event.runId || typeof event.runId !== "string") return null;
  const localStepId =
    typeof event.stepId === "string"
      ? event.stepId
      : `${event.runId}:step:${event.stepIndex ?? 0}`;
  const pendingKey = `${streamId}:${localStepId}`;
  const run = useAiAssistantRuntimeStore.getState().runs[streamId];
  if (run?.agentStepIds?.[localStepId]) return run.agentStepIds[localStepId];
  const pendingCreate = pendingAgentStepCreates.get(pendingKey);
  if (pendingCreate) {
    await pendingCreate;
    return (
      useAiAssistantRuntimeStore.getState().runs[streamId]?.agentStepIds?.[
        localStepId
      ] || null
    );
  }

  const createPromise = (async () => {
    const step = await aiApi.createAgentStep(event.runId, {
      step_index:
        typeof event.stepIndex === "number" ? event.stepIndex : undefined,
      step_type: typeof event.stepType === "string" ? event.stepType : "model",
      status: typeof event.status === "string" ? event.status : "running",
      title: typeof event.summary === "string" ? event.summary : null,
      summary: typeof event.summary === "string" ? event.summary : null,
      tool_call_id:
        typeof event.toolCallId === "string" ? event.toolCallId : null,
      input: {},
      metadata: {
        localStepId,
        toolId: typeof event.toolId === "string" ? event.toolId : null,
        riskLevel: typeof event.riskLevel === "string" ? event.riskLevel : null,
      },
      started_at: new Date().toISOString(),
    });
    attachAgentStepRecord(streamId, localStepId, step.id);
    return step.id;
  })();

  pendingAgentStepCreates.set(pendingKey, createPromise);
  try {
    return await createPromise;
  } catch (error) {
    console.error("[AI] Failed to create agent step", error);
    return null;
  } finally {
    pendingAgentStepCreates.delete(pendingKey);
  }
};

const updateAgentStepFromEvent = async (
  streamId: string,
  event: Record<string, any>,
) => {
  const localStepId =
    typeof event.stepId === "string" ? event.stepId : undefined;
  if (!localStepId) return;
  const run = useAiAssistantRuntimeStore.getState().runs[streamId];
  const stepId = run?.agentStepIds?.[localStepId];
  const targetStepId =
    stepId || (await createAgentStepFromEvent(streamId, event));
  if (!targetStepId) return;
  try {
    await aiApi.updateAgentStep(targetStepId, {
      status: typeof event.status === "string" ? event.status : "completed",
      summary: typeof event.summary === "string" ? event.summary : null,
      output:
        event.result && typeof event.result === "object"
          ? (event.result as Record<string, unknown>)
          : {},
      error: typeof event.message === "string" ? event.message : null,
      completed_at:
        event.status === "waiting_confirmation"
          ? null
          : new Date().toISOString(),
    });
  } catch (error) {
    console.error("[AI] Failed to update agent step", error);
  }
};

const finishTextRun = async (
  streamId: string,
  status: "completed" | "failed" | "cancelled",
  errorMessage?: string,
) => {
  const run = useAiAssistantRuntimeStore.getState().runs[streamId];
  if (!run) return;

  const finalContent =
    run.content ||
    (status === "failed" ? errorMessage || "AI response failed" : "");

  await aiApi.updateMessage(run.assistantMessageId, {
    content: finalContent,
    status,
    metadata: {
      ...(run.businessEditDrafts?.length
        ? { businessEditDrafts: run.businessEditDrafts }
        : {}),
      ...(errorMessage ? { error: errorMessage } : {}),
    },
  });
  await updateRunUsage(run, status, errorMessage);
  if (status === "completed") {
    completeManagedQuotaRequest(streamId);
  } else {
    releaseManagedQuotaRequest(streamId);
  }
  markRunCompleted(streamId);
};

const finishTranslationRun = async (
  streamId: string,
  status: "completed" | "failed" | "cancelled",
  errorMessage?: string,
) => {
  const run = useAiAssistantRuntimeStore.getState().runs[streamId];
  if (!run) return;

  const finalContent =
    run.content ||
    (status === "failed" ? errorMessage || "Translation failed" : "");
  const request = run.translation;

  if (
    status === "completed" &&
    request &&
    finalContent.trim() &&
    request.cacheEnabled
  ) {
    await translationApi.upsertCache({
      source_text: request.sourceText,
      translated_text: finalContent,
      source_language: request.sourceLanguage,
      target_language: request.targetLanguage,
      provider_id: request.provider.id,
      model: request.model,
      prompt_version: TRANSLATION_PROMPT_VERSION,
      max_entries: request.cacheMaxEntries,
    });
  }

  await aiApi.updateMessage(run.assistantMessageId, {
    content: finalContent,
    status,
    metadata: {
      ...(request
        ? {
            translation: {
              sourceLanguage: request.sourceLanguage,
              targetLanguage: request.targetLanguage,
              promptVersion: TRANSLATION_PROMPT_VERSION,
              fromCache: false,
            },
          }
        : {}),
      ...(errorMessage ? { error: errorMessage } : {}),
    },
  });
  await updateRunUsage(run, status, errorMessage);
  if (status === "completed") {
    completeManagedQuotaRequest(streamId);
  } else {
    releaseManagedQuotaRequest(streamId);
  }
  markRunCompleted(streamId);
};

const finishImageRun = async (streamId: string, event: Record<string, any>) => {
  const run = useAiAssistantRuntimeStore.getState().runs[streamId];
  if (!run) return;

  let asset: AiAsset | null = null;
  const revisedPrompt =
    typeof event.revisedPrompt === "string" ? event.revisedPrompt.trim() : "";
  const hasGeneratedImage = Boolean(event.imageBase64 || event.imageUrl);
  const assistantContent = hasGeneratedImage ? "" : revisedPrompt;
  if (event.imageBase64) {
    const mimeType = event.mimeType || "image/png";
    const blob = base64ToBlob(String(event.imageBase64), mimeType);
    asset = await aiApi.uploadAsset({
      conversation_id: run.conversationId,
      message_id: run.assistantMessageId,
      file: blob,
      file_name: "generated-image.png",
      mime_type: mimeType,
      prompt: run.prompt,
      provider_id: run.providerId,
      model: run.model,
      metadata: revisedPrompt ? { revisedPrompt } : {},
    });
  }

  await aiApi.updateMessage(run.assistantMessageId, {
    content: assistantContent,
    status: "completed",
    metadata: {
      ...(asset ? { assetIds: [asset.id] } : { imageUrl: event.imageUrl }),
      ...(revisedPrompt ? { revisedPrompt } : {}),
    },
  });
  await updateRunUsage(run, "completed");
  completeManagedQuotaRequest(streamId);
};

const finishInterruptedRun = async (
  streamId: string,
  event: Record<string, any>,
) => {
  const run = useAiAssistantRuntimeStore.getState().runs[streamId];
  if (!run) return;

  const message =
    typeof event.message === "string" && event.message.trim()
      ? event.message
      : "Agent Run interrupted";
  const finalContent = run.content || message;

  await aiApi.updateMessage(run.assistantMessageId, {
    content: finalContent,
    status: "failed",
    metadata: {
      error: message,
      agentRunStatus: "interrupted",
    },
  });

  if (event.runId || run.agentRunId) {
    await updateAgentRunStatus(
      {
        ...event,
        runId: typeof event.runId === "string" ? event.runId : run.agentRunId,
        message,
      },
      "interrupted",
    );
  }

  if (run.usageRecordId) {
    try {
      await aiApi.updateUsageRecord(run.usageRecordId, {
        status: "failed",
        error: message,
      });
    } catch (error) {
      console.error("[AI] Failed to update interrupted usage record", error);
    }
  }

  releaseManagedQuotaRequest(streamId);
  markRunCompleted(streamId);
};

const finishPausedRun = async (
  streamId: string,
  event: Record<string, any>,
) => {
  const run = useAiAssistantRuntimeStore.getState().runs[streamId];
  if (!run) return;

  const message =
    typeof event.message === "string" && event.message.trim()
      ? event.message
      : "Agent Run paused";
  const finalContent = run.content || message;

  await aiApi.updateMessage(run.assistantMessageId, {
    content: finalContent,
    status: "cancelled",
    metadata: {
      agentRunStatus: "paused",
      pauseReason: message,
    },
  });

  if (event.runId || run.agentRunId) {
    await updateAgentRunStatus(
      {
        ...event,
        runId: typeof event.runId === "string" ? event.runId : run.agentRunId,
        message,
      },
      "paused",
    );
  }

  if (run.usageRecordId) {
    try {
      await aiApi.updateUsageRecord(run.usageRecordId, {
        status: "cancelled",
        error: message,
      });
    } catch (error) {
      console.error("[AI] Failed to update paused usage record", error);
    }
  }

  releaseManagedQuotaRequest(streamId);
  markRunCompleted(streamId);
};

const handleAiStreamEvent = async ({
  streamId,
  event,
}: {
  streamId: string;
  event: Record<string, any>;
}) => {
  const run = useAiAssistantRuntimeStore.getState().runs[streamId];
  if (!run) return;

  if (event.type === "text_delta") {
    if (run.kind === "image") return;
    appendRunText(streamId, String(event.delta || ""));
    return;
  }
  if (event.type === "run_completed") {
    await updateAgentRunStatus(event, "completed");
    return;
  }
  if (event.type === "run_failed") {
    await updateAgentRunStatus(event, "failed");
    return;
  }
  if (event.type === "run_cancelled") {
    await updateAgentRunStatus(event, "cancelled");
    return;
  }
  if (event.type === "run_paused") {
    await finishPausedRun(streamId, event);
    return;
  }
  if (event.type === "run_interrupted") {
    await finishInterruptedRun(streamId, event);
    return;
  }
  if (event.type === "plan_proposed") {
    await updateAgentPlanFromEvent(event);
    return;
  }
  if (event.type === "plan_waiting_confirmation") {
    markRunWaitingConfirmation(streamId);
    const approval = await createPlanApprovalFromEvent(event);
    if (approval) {
      setPendingApprovalNotice(approval);
    }
    await updateAgentRunStatus(event, "waiting_confirmation");
    return;
  }
  if (event.type === "step_started") {
    await createAgentStepFromEvent(streamId, event);
    return;
  }
  if (event.type === "step_completed") {
    await updateAgentStepFromEvent(streamId, event);
    return;
  }
  if (event.type === "tool_call_waiting_confirmation") {
    markRunWaitingConfirmation(streamId);
    const approval = await getPendingToolApprovalFromEvent(event);
    if (approval) {
      setPendingApprovalNotice(approval);
    }
    await updateAgentRunStatus(event, "waiting_confirmation");
    return;
  }
  if (event.type === "business_edit_applied") {
    await handleBusinessEditAppliedEvent(event);
    return;
  }
  if (
    event.type === "business_edit_draft_created" ||
    event.type === "business_edit_preview_ready"
  ) {
    await handleBusinessEditDraftEvent(streamId, event);
    return;
  }
  if (event.type === "image_final") {
    await finishImageRun(streamId, event);
    return;
  }
  if (event.type === "done") {
    if (run.kind === "image") {
      markRunCompleted(streamId);
      return;
    }
    await finishTextRun(streamId, "completed");
    return;
  }
  if (event.type === "cancelled") {
    await finishTextRun(streamId, "cancelled");
    return;
  }
  if (event.type === "error") {
    await finishTextRun(streamId, "failed", event.message);
  }
};

const handleTranslationStreamEvent = async ({
  streamId,
  event,
}: {
  streamId: string;
  event: Record<string, any>;
}) => {
  const run = useAiAssistantRuntimeStore.getState().runs[streamId];
  if (!run) return;

  if (event.type === "text_delta") {
    appendRunText(streamId, String(event.delta || ""));
    return;
  }
  if (event.type === "done") {
    await finishTranslationRun(streamId, "completed");
    return;
  }
  if (event.type === "cancelled") {
    await finishTranslationRun(streamId, "cancelled");
    return;
  }
  if (event.type === "run_completed") {
    await updateAgentRunStatus(event, "completed");
    return;
  }
  if (event.type === "run_failed") {
    await updateAgentRunStatus(event, "failed");
    return;
  }
  if (event.type === "run_cancelled") {
    await updateAgentRunStatus(event, "cancelled");
    return;
  }
  if (event.type === "run_paused") {
    await finishPausedRun(streamId, event);
    return;
  }
  if (event.type === "run_interrupted") {
    await finishInterruptedRun(streamId, event);
    return;
  }
  if (event.type === "step_started") {
    await createAgentStepFromEvent(streamId, event);
    return;
  }
  if (event.type === "step_completed") {
    await updateAgentStepFromEvent(streamId, event);
    return;
  }
  if (event.type === "error") {
    await finishTranslationRun(streamId, "failed", event.message);
  }
};

const ensureAiAssistantRuntimeListeners = () => {
  if (!aiStreamUnsubscribe) {
    aiStreamUnsubscribe = rendererIpc.onAiStreamEvent((payload) => {
      void handleAiStreamEvent(payload);
    });
  }

  if (!translationStreamUnsubscribe) {
    translationStreamUnsubscribe = rendererIpc.onTranslationStreamEvent(
      (payload) => {
        void handleTranslationStreamEvent(payload);
      },
    );
  }
};

export const useAiAssistantRuntimeStore = create<AiAssistantRuntimeState>()(
  (set, get) => ({
    runs: {},
    completedRevision: 0,
    pendingApprovalNotice: null,
    registerRun: (run) => {
      ensureAiAssistantRuntimeListeners();
      set((state) => ({
        runs: {
          ...state.runs,
          [run.streamId]: {
            ...run,
            content: "",
            status: run.kind === "image" ? "image" : "streaming",
            updatedAt: Date.now(),
          },
        },
      }));
    },
    attachUsageRecord: (streamId, usageRecordId) => {
      set((state) => {
        const run = state.runs[streamId];
        if (!run) return state;
        return {
          runs: {
            ...state.runs,
            [streamId]: {
              ...run,
              usageRecordId,
              updatedAt: Date.now(),
            },
          },
        };
      });
    },
    attachAgentRunRecord: (streamId, agentRunId) => {
      set((state) => {
        const run = state.runs[streamId];
        if (!run) return state;
        return {
          runs: {
            ...state.runs,
            [streamId]: {
              ...run,
              agentRunId,
              updatedAt: Date.now(),
            },
          },
        };
      });
    },
    failRun: async (streamId, errorMessage) => {
      const run = get().runs[streamId];
      if (!run) return;
      if (run.kind === "translation") {
        await finishTranslationRun(streamId, "failed", errorMessage);
        return;
      }
      await finishTextRun(streamId, "failed", errorMessage);
    },
    showApprovalNotice: (approval) => {
      set({ pendingApprovalNotice: approval });
    },
    clearApprovalNotice: (approvalId) => {
      set((state) => {
        if (
          approvalId &&
          state.pendingApprovalNotice &&
          state.pendingApprovalNotice.id !== approvalId
        ) {
          return state;
        }
        return { pendingApprovalNotice: null };
      });
    },
    getRunForConversation: (conversationId) =>
      Object.values(get().runs).find(
        (run) => run.conversationId === conversationId,
      ) || null,
  }),
);
