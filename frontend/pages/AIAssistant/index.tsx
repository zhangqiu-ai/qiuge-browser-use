import { type InputRef, Dropdown, Input, Modal, Tooltip, message } from "antd";
import type { TextAreaRef } from "antd/es/input/TextArea";
import {
  AppstoreOutlined,
  DeleteOutlined,
  EditOutlined,
  LeftOutlined,
  MessageOutlined,
  MoreOutlined,
  PictureOutlined,
  PlusOutlined,
  PushpinOutlined,
  RightOutlined,
  SearchOutlined,
  TranslationOutlined,
} from "@ant-design/icons";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent as ReactClipboardEvent,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";

import config from "../../../config";
import {
  beginManagedQuotaRequest,
  getManagedQuotaAccountId,
  prewarmManagedCredentialLease,
  releaseManagedQuotaRequest,
  setManagedQuotaSnapshots,
  startAiExecution,
} from "../../ai/client";
import {
  aiApi,
  cloudAuthApi,
  translationApi,
  type CloudQuotaSnapshot,
} from "../../api";
import { userSettingApi } from "../../api/slice/user-setting";
import { AiProviderIcon } from "../../components/AiProviderIcon";
import { HighlightText } from "../../components/HighlightText";
import { matchSearchValues } from "../../../shared/search";
import {
  AI_MODEL_SETTINGS_KEY,
  DEFAULT_AI_MODEL_SETTINGS,
} from "../../config/aiProviders";
import { UiButton, UiModal } from "../../components/ui";
import {
  AI_ASSISTANT_ATTACHMENT_MAX_BYTES,
  AI_ASSISTANT_ATTACHMENT_MAX_COUNT,
  AI_MODEL_SETTINGS_UPDATED_EVENT,
  SYSTEM_PROMPT,
  blobToBase64Data,
  buildPromptWithQuote,
  createAssistantStreamId,
  createAttachmentId,
  createMessageQuote,
  dedupeProviders,
  fileToBase64Data,
  getAiAssetUrl as toAssetUrl,
  getImageExtension,
  getMessageQuote,
  getModelsForVisionChat,
  getModelsForMode,
  isImageEditPrompt,
  isImageGenerationPrompt,
  isImageUnderstandingPrompt,
  mergeAiSettings as mergeSettings,
  renderAiModelLabel,
  renderAiProviderLabel,
  supportsMode,
  supportsVisionChat,
  toStreamMessage,
  type AiImageViewerItem,
  type AiMessageQuote,
  type PendingImageAttachment,
} from "../../features/aiAssistant/shared";
import {
  AiAssistantWorkspaceView,
  type AgentWorkbenchTab,
} from "../../features/aiAssistant/AiAssistantWorkspaceView";
import { AiImageHomeView } from "../../features/aiAssistant/AiImageHomeView";
import { AiImageViewerModal } from "../../features/aiAssistant/AiImageViewerModal";
import {
  resolveThreadAutoFollowState,
  shouldExitThreadStickyFollowOnScroll,
  shouldDetachThreadStickyFollow,
} from "../../features/aiAssistant/threadAutoFollow";
import {
  AI_ASSISTANT_CARDS,
  type AiAssistantCard,
} from "../../features/aiAssistant/constants";
import {
  DEFAULT_TRANSLATION_AGENT_SETTINGS,
  TRANSLATION_AGENT_SETTINGS_KEY,
  TRANSLATION_LANGUAGES,
  TRANSLATION_PROMPT_VERSION,
  detectSourceLanguage,
  mergeTranslationAgentSettings,
  resolveDefaultTargetLanguage,
} from "../../config/translationAgent";
import { TRANSLATION_SYSTEM_PROMPT } from "../../../shared/ai/prompts";
import {
  DEFAULT_AI_AGENT_PERMISSION_MODE,
  normalizeAiAgentPermissionMode,
  type AiAgentPermissionMode,
} from "../../../shared/ai";
import {
  getAiCapabilityQuotaKey,
  type DailyQuotaBucketKey,
} from "../../../shared/ai/quota";
import { rendererIpc } from "../../ipc";
import {
  notifyBusinessEditApplied,
  useAiAssistantRuntimeStore,
  useAuthStore,
  useBackendServerStore,
} from "../../stores";
import {
  MANAGED_GENERAL_MODEL,
  MANAGED_GENERAL_PROVIDER_ID,
  isActiveSubscription,
} from "../../utils/subscription";
import { SubscriptionSettingsPanel } from "../Settings/SubscriptionSettingsPanel";
import type {
  AiAsset,
  AiAgentApproval,
  AiAgentRun,
  AiAgentWorkflow,
  AiBusinessEditDraftSummary,
  AiChatMessage,
  AiConversation,
  AiGenerationMode,
  AiConversationMode,
  AiInputAttachment,
  AiMessage,
  AiModelSettings,
  AiProviderConfig,
  TranslationAgentSettings,
  TranslationLanguage,
} from "../../types";

export type AssistantWorkspaceMode = "chat" | "translation" | "image";
type SidebarActionKey =
  | "newChat"
  | "search"
  | "image"
  | "agentRuns"
  | "switchMode"
  | "plugins";

type SidebarAction = {
  key: SidebarActionKey;
  icon: ReactNode;
};

type AiRequestTarget = {
  provider: AiProviderConfig;
  model: string;
  mode: AiGenerationMode;
};

const MANAGED_GENERAL_PROVIDER: AiProviderConfig = {
  id: MANAGED_GENERAL_PROVIDER_ID,
  name: "General AI",
  type: "openai-compatible",
  baseUrl: "",
  enabled: true,
  textModels: [MANAGED_GENERAL_MODEL],
  imageModels: [MANAGED_GENERAL_MODEL],
  capabilities: { text: true, image: true, vision: true },
};

const TRANSLATION_LANGUAGE_LABELS: Record<string, string> = {
  auto: "Auto",
  "zh-CN": "Chinese",
  "en-US": "English",
  "ja-JP": "Japanese",
  "ko-KR": "Korean",
};

const buildTranslationExecutionMessages = ({
  sourceText,
  sourceLanguage,
  targetLanguage,
}: {
  sourceText: string;
  sourceLanguage: TranslationLanguage | string | null;
  targetLanguage: TranslationLanguage;
}): AiChatMessage[] => [
  {
    role: "system",
    content: TRANSLATION_SYSTEM_PROMPT,
  },
  {
    role: "user",
    content: [
      `Source language: ${
        TRANSLATION_LANGUAGE_LABELS[sourceLanguage || "auto"] || "Auto"
      }`,
      `Target language: ${
        TRANSLATION_LANGUAGE_LABELS[targetLanguage] || targetLanguage
      }`,
      "Text:",
      sourceText,
    ].join("\n"),
  },
];

const extractExplicitMemoryCandidate = (text: string) => {
  const normalized = text.trim();
  const matched = normalized.match(
    /(?:请)?记住[:：]?\s*([\s\S]+)$|remember(?: that)?[:：]?\s*([\s\S]+)$/i,
  );
  const value = (matched?.[1] || matched?.[2] || "").trim();
  if (!value || value.length < 4) return null;
  return value.slice(0, 800);
};

const mergeAiMessagesById = (items: AiMessage[]): AiMessage[] => {
  const indexById = new Map<string, number>();
  const merged: AiMessage[] = [];
  for (const item of items) {
    if (!item?.id) continue;
    const existingIndex = indexById.get(item.id);
    if (existingIndex === undefined) {
      indexById.set(item.id, merged.length);
      merged.push(item);
      continue;
    }
    merged[existingIndex] = {
      ...merged[existingIndex],
      ...item,
      metadata: {
        ...(merged[existingIndex].metadata || {}),
        ...(item.metadata || {}),
      },
      assets: item.assets || merged[existingIndex].assets,
    };
  }
  return merged;
};

const loadActiveMemoryPromptEntries = async (scope?: {
  workspaceId?: string | null;
  serverProfileId?: string | null;
}) => {
  try {
    const response = await aiApi.listMemoryEntries({
      status: "active",
      ...(scope?.workspaceId ? { workspace_id: scope.workspaceId } : {}),
      ...(scope?.serverProfileId
        ? { server_profile_id: scope.serverProfileId }
        : {}),
      limit: 8,
    });
    return response.data
      .map((memory) => {
        const content = memory.content_text?.trim();
        if (!content) return "";
        return `[${memory.category}] ${content}`;
      })
      .filter(Boolean);
  } catch (error) {
    console.warn("[AI] Failed to load memory entries", error);
    return [];
  }
};

const resolveRunPrompt = (run: AiAgentRun) => {
  const input = run.input || {};
  if (typeof input.prompt === "string" && input.prompt.trim()) {
    return input.prompt.trim();
  }
  if (input.workflowInput && typeof input.workflowInput === "object") {
    const workflowInput = input.workflowInput as Record<string, unknown>;
    if (typeof workflowInput.goal === "string" && workflowInput.goal.trim()) {
      return workflowInput.goal.trim();
    }
  }
  if (run.title?.trim()) return run.title.trim();
  return run.agent_id;
};

type AiSelectionToolbar = {
  messageId: string;
  content: string;
  x: number;
  y: number;
};

type TranslationTargetLanguage = Exclude<TranslationLanguage, "auto">;

export type AIAssistantFloatingContext = {
  workspaceMode: AssistantWorkspaceMode;
  conversationId?: string;
  draft?: string;
};

type AIAssistantProps = {
  variant?: "page" | "floating";
  workspaceMode?: AssistantWorkspaceMode;
  onWorkspaceModeChange?: (mode: AssistantWorkspaceMode) => void;
  onFloatingContextChange?: (context: AIAssistantFloatingContext) => void;
};

const sidebarActions: SidebarAction[] = [
  { key: "newChat", icon: <PlusOutlined /> },
  { key: "search", icon: <SearchOutlined /> },
  { key: "image", icon: <PictureOutlined /> },
  { key: "agentRuns", icon: <MessageOutlined /> },
  { key: "switchMode", icon: <TranslationOutlined /> },
];

const AI_ASSISTANT_SIDEBAR_WIDTH_STORAGE_KEY = "ai_assistant_sidebar_width";
const AI_AGENT_PERMISSION_MODE_STORAGE_KEY = "ai_agent_permission_mode";
const AI_ASSISTANT_SIDEBAR_MIN_WIDTH = 150;
const AI_ASSISTANT_SIDEBAR_MAX_WIDTH = 260;
const AI_ASSISTANT_SIDEBAR_DEFAULT_WIDTH = 200;
const AI_ASSISTANT_SIDEBAR_COLLAPSED_WIDTH = 40;
const AI_ASSISTANT_STAGE_SIDE_INSET = 0;
const AI_ASSISTANT_SIDEBAR_EDGE_HOVER_RANGE = 22;
const AI_ASSISTANT_THREAD_STICKY_DISTANCE = 120;
const AI_ASSISTANT_SCROLL_BUTTON_SHOW_DISTANCE = 320;
const AI_ASSISTANT_SCROLL_BUTTON_HIDE_DISTANCE = 160;

const clampSidebarWidth = (width: number) =>
  Math.min(
    AI_ASSISTANT_SIDEBAR_MAX_WIDTH,
    Math.max(AI_ASSISTANT_SIDEBAR_MIN_WIDTH, width),
  );

const getConversationPinnedAt = (conversation: AiConversation) => {
  const pinnedAt = conversation.metadata?.pinnedAt;
  return typeof pinnedAt === "string" && pinnedAt ? pinnedAt : null;
};

const isConversationPinned = (conversation: AiConversation) =>
  Boolean(getConversationPinnedAt(conversation));

const getRouteWorkspaceMode = (
  pathname: string,
  search: string,
): AssistantWorkspaceMode => {
  const normalizedPath = pathname.replace(/\/+$/, "");
  const params = new URLSearchParams(search);
  if (normalizedPath.endsWith("/images") || params.get("mode") === "image") {
    return "image";
  }
  if (
    normalizedPath.endsWith("/translation") ||
    params.get("mode") === "translation"
  ) {
    return "translation";
  }
  return "chat";
};

const getRouteWorkbenchTab = (
  pathname: string,
  search: string,
): AgentWorkbenchTab | null => {
  const normalizedPath = pathname.replace(/\/+$/, "");
  if (!normalizedPath.endsWith("/agents")) {
    return null;
  }

  const requestedTab = new URLSearchParams(search).get("tab");
  if (
    requestedTab === "drafts" ||
    requestedTab === "workflows" ||
    requestedTab === "memory"
  ) {
    return requestedTab;
  }
  return "runs";
};

const isSameCalendarDay = (left: Date, right: Date) =>
  left.getFullYear() === right.getFullYear() &&
  left.getMonth() === right.getMonth() &&
  left.getDate() === right.getDate();

const getYesterday = () => {
  const date = new Date();
  date.setDate(date.getDate() - 1);
  return date;
};

const formatConversationTime = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const today = new Date();
  const yesterday = getYesterday();
  if (isSameCalendarDay(date, today) || isSameCalendarDay(date, yesterday)) {
    return date.toLocaleTimeString(undefined, {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  }

  return date.toLocaleDateString(undefined, { weekday: "short" });
};

const joinRoute = (parent: string, child: string) =>
  `${parent.replace(/\/+$/, "")}/${child.replace(/^\/+/, "")}`;

const businessEditEntityRoutes: Record<string, string> = {
  customer: joinRoute(
    config.routeKeys.partners.path,
    config.routeKeys.customersManagement.path,
  ),
  supplier: joinRoute(
    config.routeKeys.partners.path,
    config.routeKeys.suppliersManagement.path,
  ),
  project: joinRoute(
    config.routeKeys.business.path,
    config.routeKeys.projectsManagement.path,
  ),
  quotation: joinRoute(
    config.routeKeys.business.path,
    config.routeKeys.quotationsManagement.path,
  ),
  quotationTemplate: joinRoute(
    config.routeKeys.business.path,
    config.routeKeys.quotationsManagement.path,
  ),
  mold: joinRoute(
    config.routeKeys.moldManagement.path,
    config.routeKeys.moldList.path,
  ),
  moldDevelopment: joinRoute(
    config.routeKeys.moldManagement.path,
    config.routeKeys.moldDevelopments.path,
  ),
  moldModification: joinRoute(
    config.routeKeys.moldManagement.path,
    config.routeKeys.moldModifications.path,
  ),
  product: joinRoute(
    config.routeKeys.products.path,
    config.routeKeys.productManagement.path,
  ),
  productAssembly: joinRoute(
    config.routeKeys.products.path,
    config.routeKeys.productManagement.path,
  ),
  productStyle: joinRoute(
    config.routeKeys.products.path,
    config.routeKeys.styleManagement.path,
  ),
  jobTask: joinRoute(
    config.routeKeys.jobTasks.path,
    config.routeKeys.regularTasks.path,
  ),
  recurringTask: joinRoute(
    config.routeKeys.jobTasks.path,
    config.routeKeys.recurringTasks.path,
  ),
  steel: joinRoute(
    config.routeKeys.materials.path,
    config.routeKeys.steelsManagement.path,
  ),
  plastic: joinRoute(
    config.routeKeys.materials.path,
    config.routeKeys.plasticsManagement.path,
  ),
  position: joinRoute(
    config.routeKeys.admin.path,
    config.routeKeys.positionsManagement.path,
  ),
  positionType: joinRoute(
    config.routeKeys.admin.path,
    config.routeKeys.positionTypesManagement.path,
  ),
};

const findQuotaSnapshot = (
  quotas: CloudQuotaSnapshot[],
  key: DailyQuotaBucketKey,
) => quotas.find((quota) => quota.key === key);

const getAgentApprovalScopes = (approval: AiAgentApproval | null) => {
  const scopes = approval?.metadata?.allowedApprovalScopes;
  const normalized = Array.isArray(scopes)
    ? scopes.filter(
        (scope): scope is "once" | "run" | "workflow" =>
          scope === "once" || scope === "run" || scope === "workflow",
      )
    : [];
  return normalized.length ? normalized : ["once"];
};

export const AIAssistant = ({
  variant = "page",
  workspaceMode: workspaceModeOverride,
  onWorkspaceModeChange,
  onFloatingContextChange,
}: AIAssistantProps = {}) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const isFloatingVariant = variant === "floating";
  const routeState = isFloatingVariant
    ? null
    : (location.state as {
        initialPrompt?: string;
        initialConversationId?: string;
      } | null);
  const initialPrompt = routeState?.initialPrompt;
  const initialConversationId = routeState?.initialConversationId;
  const routeWorkspaceMode = useMemo(
    () => getRouteWorkspaceMode(location.pathname, location.search),
    [location.pathname, location.search],
  );
  const routeWorkbenchTab = useMemo(
    () => getRouteWorkbenchTab(location.pathname, location.search),
    [location.pathname, location.search],
  );
  const workspaceMode = workspaceModeOverride || routeWorkspaceMode;
  const isRouteWorkbenchMode = !isFloatingVariant && routeWorkbenchTab !== null;
  const activeAssistantRuns = useAiAssistantRuntimeStore((state) => state.runs);
  const completedRunRevision = useAiAssistantRuntimeStore(
    (state) => state.completedRevision,
  );
  const registerAssistantRun = useAiAssistantRuntimeStore(
    (state) => state.registerRun,
  );
  const attachUsageRecord = useAiAssistantRuntimeStore(
    (state) => state.attachUsageRecord,
  );
  const attachAgentRunRecord = useAiAssistantRuntimeStore(
    (state) => state.attachAgentRunRecord,
  );
  const failAssistantRun = useAiAssistantRuntimeStore((state) => state.failRun);
  const pendingApprovalNotice = useAiAssistantRuntimeStore(
    (state) => state.pendingApprovalNotice,
  );
  const clearApprovalNotice = useAiAssistantRuntimeStore(
    (state) => state.clearApprovalNotice,
  );
  const userInfo = useAuthStore((state) => state.userInfo);
  const cloudToken = useAuthStore((state) => state.cloudToken);
  const logout = useAuthStore((state) => state.logout);
  const activeServerProfile = useBackendServerStore((state) =>
    state.getActiveProfile(),
  );
  const isOfflineUser = userInfo?.identity_source === "offline";
  const hasManagedGeneralAi = isActiveSubscription(userInfo?.subscription);
  const managedQuotaAccountId = getManagedQuotaAccountId(userInfo);
  const aiMemoryScope = useMemo(
    () => ({
      workspaceId:
        activeServerProfile.workspaceInstanceId ||
        activeServerProfile.workspaceFingerprint ||
        activeServerProfile.id,
      serverProfileId: activeServerProfile.id,
    }),
    [
      activeServerProfile.id,
      activeServerProfile.workspaceFingerprint,
      activeServerProfile.workspaceInstanceId,
    ],
  );

  const [settings, setSettings] = useState<AiModelSettings>(
    DEFAULT_AI_MODEL_SETTINGS,
  );
  const [translationSettings, setTranslationSettings] =
    useState<TranslationAgentSettings>(DEFAULT_TRANSLATION_AGENT_SETTINGS);
  const [conversations, setConversations] = useState<AiConversation[]>([]);
  const [currentConversation, setCurrentConversation] =
    useState<AiConversation | null>(null);
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [imageAssets, setImageAssets] = useState<AiAsset[]>([]);
  const [isImageAssetsLoading, setIsImageAssetsLoading] = useState(false);
  const [draft, setDraft] = useState(initialPrompt || "");
  const [mode, setMode] = useState<AiGenerationMode>("chat");
  const [translationTargetLanguage, setTranslationTargetLanguage] =
    useState<TranslationTargetLanguage>(
      DEFAULT_TRANSLATION_AGENT_SETTINGS.lastTargetLanguage || "zh-CN",
    );
  const [translationTargetTouched, setTranslationTargetTouched] =
    useState(false);
  const [selectedProviderId, setSelectedProviderId] = useState(
    DEFAULT_AI_MODEL_SETTINGS.defaultTextProviderId,
  );
  const [selectedModel, setSelectedModel] = useState(
    DEFAULT_AI_MODEL_SETTINGS.defaultTextModel,
  );
  const [streamId, setStreamId] = useState<string | null>(null);
  const [streamingStatus, setStreamingStatus] = useState<
    "idle" | "streaming" | "image" | "error"
  >("idle");
  const [loading, setLoading] = useState(true);
  const [isSidebarExpanded, setIsSidebarExpanded] = useState(true);
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [searchModalKeyword, setSearchModalKeyword] = useState("");
  const [shouldFocusSearch, setShouldFocusSearch] = useState(false);
  const [isSidebarEdgeHovered, setIsSidebarEdgeHovered] = useState(false);
  const [imageViewer, setImageViewer] = useState<{
    activeKey: string;
    fallbackIndex: number;
    mode?: "preview" | "edit";
  } | null>(null);
  const [pendingImageAttachments, setPendingImageAttachments] = useState<
    PendingImageAttachment[]
  >([]);
  const [quotedMessage, setQuotedMessage] = useState<AiMessageQuote | null>(
    null,
  );
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState("");
  const [isSubmittingEdit, setIsSubmittingEdit] = useState(false);
  const [isRegeneratingMessage, setIsRegeneratingMessage] = useState(false);
  const [agentPermissionMode, setAgentPermissionModeState] =
    useState<AiAgentPermissionMode>(() =>
      normalizeAiAgentPermissionMode(
        localStorage.getItem(AI_AGENT_PERMISSION_MODE_STORAGE_KEY) ||
          DEFAULT_AI_AGENT_PERMISSION_MODE,
      ),
    );
  const [renamingConversation, setRenamingConversation] =
    useState<AiConversation | null>(null);
  const [renameTitleDraft, setRenameTitleDraft] = useState("");
  const [isRenamingConversation, setIsRenamingConversation] = useState(false);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);
  const [highlightedMessageId, setHighlightedMessageId] = useState<
    string | null
  >(null);
  const [selectionToolbar, setSelectionToolbar] =
    useState<AiSelectionToolbar | null>(null);
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
    const saved = localStorage.getItem(AI_ASSISTANT_SIDEBAR_WIDTH_STORAGE_KEY);
    const parsedWidth = saved ? Number.parseInt(saved, 10) : NaN;
    return Number.isFinite(parsedWidth)
      ? clampSidebarWidth(parsedWidth)
      : AI_ASSISTANT_SIDEBAR_DEFAULT_WIDTH;
  });
  const [isResizingSidebar, setIsResizingSidebar] = useState(false);
  const [managedQuota, setManagedQuota] = useState<CloudQuotaSnapshot[]>([]);
  const [subscriptionModalOpen, setSubscriptionModalOpen] = useState(false);
  const [agentWorkbenchTab, setAgentWorkbenchTab] =
    useState<AgentWorkbenchTab | null>(routeWorkbenchTab);
  const [approvalNoticeAction, setApprovalNoticeAction] = useState<
    "once" | "run" | "workflow" | "reject" | null
  >(null);

  const setAgentPermissionMode = useCallback(
    (nextMode: AiAgentPermissionMode) => {
      const normalized = normalizeAiAgentPermissionMode(nextMode);
      setAgentPermissionModeState(normalized);
      localStorage.setItem(AI_AGENT_PERMISSION_MODE_STORAGE_KEY, normalized);
    },
    [],
  );

  const pendingAssistantRef = useRef<AiMessage | null>(null);
  const currentConversationRef = useRef<AiConversation | null>(null);
  const messagesRef = useRef<AiMessage[]>([]);
  const messageListStateRef = useRef<{
    conversationId: string | null;
    messageCount: number;
  }>({
    conversationId: null,
    messageCount: 0,
  });
  const translationSettingsRef = useRef<TranslationAgentSettings>(
    DEFAULT_TRANSLATION_AGENT_SETTINGS,
  );
  const translationTargetLanguageRef = useRef<TranslationTargetLanguage>(
    DEFAULT_TRANSLATION_AGENT_SETTINGS.lastTargetLanguage || "zh-CN",
  );
  const draftSubmittedRef = useRef(false);
  const sidebarSideRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<InputRef | null>(null);
  const composerInputRef = useRef<TextAreaRef | null>(null);
  const renameInputRef = useRef<InputRef | null>(null);
  const skipNextRenameBlurRef = useRef(false);
  const renameRequestPendingRef = useRef(false);
  const attachmentInputRef = useRef<HTMLInputElement | null>(null);
  const messageListRef = useRef<HTMLElement | null>(null);
  const threadBottomSentinelRef = useRef<HTMLDivElement | null>(null);
  const pendingImageAttachmentsRef = useRef<PendingImageAttachment[]>([]);
  const isThreadNearBottomRef = useRef(true);
  const threadDetachedFromBottomRef = useRef(false);
  const programmaticThreadScrollRef = useRef(0);
  const lastThreadScrollTopRef = useRef(0);
  const showScrollToBottomRef = useRef(false);
  const threadResizeFrameRef = useRef<number | null>(null);
  const threadLayoutMetricsRef = useRef<{
    scrollHeight: number;
    clientHeight: number;
  } | null>(null);
  const shouldStickToBottomRef = useRef(true);
  const pendingThreadJumpToBottomRef = useRef(false);
  const openConversationRequestRef = useRef(0);
  const initialConversationOpenedRef = useRef(false);
  const skipConversationAutoOpenRef = useRef(false);
  const manualBlankConversationRef = useRef(false);
  const queuedWorkflowAutoRunIdsRef = useRef<Set<string>>(new Set());
  const resizeStartXRef = useRef(0);
  const resizeStartWidthRef = useRef(sidebarWidth);
  const latestSidebarWidthRef = useRef(sidebarWidth);
  const sidebarResizeRafRef = useRef<number | null>(null);
  const isTranslationMode = workspaceMode === "translation";
  const isImageHomeMode = workspaceMode === "image";
  const activeRunList = useMemo(
    () => Object.values(activeAssistantRuns),
    [activeAssistantRuns],
  );
  const runningConversationIds = useMemo(
    () => new Set(activeRunList.map((run) => run.conversationId)),
    [activeRunList],
  );
  const currentAssistantRun = useMemo(
    () =>
      currentConversation
        ? activeRunList.find(
            (run) => run.conversationId === currentConversation.id,
          ) || null
        : null,
    [activeRunList, currentConversation],
  );
  const currentStreamingStatus = currentAssistantRun?.status || streamingStatus;
  const isCurrentConversationRunning = Boolean(currentAssistantRun);
  const displayMessages = useMemo(
    () => mergeAiMessagesById(messages),
    [messages],
  );

  const getThreadBottomDistance = useCallback((element: HTMLElement) => {
    return Math.max(
      0,
      element.scrollHeight - element.scrollTop - element.clientHeight,
    );
  }, []);

  const shouldShowThreadScrollButton = useCallback(
    (element: HTMLElement) => {
      const bottomDistance = getThreadBottomDistance(element);
      return showScrollToBottomRef.current
        ? bottomDistance > AI_ASSISTANT_SCROLL_BUTTON_HIDE_DISTANCE
        : bottomDistance > AI_ASSISTANT_SCROLL_BUTTON_SHOW_DISTANCE;
    },
    [getThreadBottomDistance],
  );

  const setThreadScrollButtonVisible = useCallback((visible: boolean) => {
    showScrollToBottomRef.current = visible;
    setShowScrollToBottom((current) =>
      current === visible ? current : visible,
    );
  }, []);

  const armThreadStickyFollow = useCallback(() => {
    threadDetachedFromBottomRef.current = false;
    shouldStickToBottomRef.current = true;
    isThreadNearBottomRef.current = true;
  }, []);

  const stopThreadStickyFollow = useCallback(() => {
    threadDetachedFromBottomRef.current = true;
    shouldStickToBottomRef.current = false;
    isThreadNearBottomRef.current = false;
  }, []);

  const handleThreadKeyDownCapture = useCallback(
    (event: ReactKeyboardEvent<HTMLElement>) => {
      if (
        event.key === "PageUp" ||
        event.key === "Home" ||
        event.key === "ArrowUp" ||
        (event.key === " " && event.shiftKey)
      ) {
        stopThreadStickyFollow();
      }
    },
    [stopThreadStickyFollow],
  );

  const syncThreadLayoutMetrics = useCallback((element: HTMLElement) => {
    threadLayoutMetricsRef.current = {
      scrollHeight: element.scrollHeight,
      clientHeight: element.clientHeight,
    };
    lastThreadScrollTopRef.current = element.scrollTop;
  }, []);

  const runProgrammaticThreadScroll = useCallback((action: () => void) => {
    programmaticThreadScrollRef.current += 1;
    action();
    window.requestAnimationFrame(() => {
      programmaticThreadScrollRef.current = Math.max(
        0,
        programmaticThreadScrollRef.current - 1,
      );
    });
  }, []);

  const inferThreadDetachFromPosition = useCallback(
    (element: HTMLElement) => {
      if (
        shouldDetachThreadStickyFollow({
          previousScrollTop: lastThreadScrollTopRef.current,
          nextScrollTop: element.scrollTop,
        })
      ) {
        stopThreadStickyFollow();
        return true;
      }
      return false;
    },
    [stopThreadStickyFollow],
  );

  const hasThreadVerticalLayoutChanged = useCallback((element: HTMLElement) => {
    const nextMetrics = {
      scrollHeight: element.scrollHeight,
      clientHeight: element.clientHeight,
    };
    const previousMetrics = threadLayoutMetricsRef.current;
    threadLayoutMetricsRef.current = nextMetrics;
    return (
      !previousMetrics ||
      previousMetrics.scrollHeight !== nextMetrics.scrollHeight ||
      previousMetrics.clientHeight !== nextMetrics.clientHeight
    );
  }, []);

  const updateThreadScrollState = useCallback(
    (options?: {
      clearSelection?: boolean;
      inferDetachFromPosition?: boolean;
    }) => {
      const element = messageListRef.current;
      if (!element) return null;

      if (options?.inferDetachFromPosition) {
        inferThreadDetachFromPosition(element);
      }

      const bottomDistance = getThreadBottomDistance(element);
      const nextFollowState = resolveThreadAutoFollowState({
        bottomDistance,
        detachedFromBottom: threadDetachedFromBottomRef.current,
        stickyDistance: AI_ASSISTANT_THREAD_STICKY_DISTANCE,
      });
      threadDetachedFromBottomRef.current = nextFollowState.detachedFromBottom;
      isThreadNearBottomRef.current = nextFollowState.isNearBottom;
      syncThreadLayoutMetrics(element);
      setThreadScrollButtonVisible(
        nextFollowState.isAtBottom
          ? false
          : shouldShowThreadScrollButton(element),
      );
      if (options?.clearSelection !== false) {
        setSelectionToolbar(null);
      }
      return nextFollowState;
    },
    [
      getThreadBottomDistance,
      inferThreadDetachFromPosition,
      setThreadScrollButtonVisible,
      syncThreadLayoutMetrics,
      shouldShowThreadScrollButton,
    ],
  );

  const handleThreadScroll = useCallback(() => {
    const element = messageListRef.current;
    if (
      element &&
      shouldExitThreadStickyFollowOnScroll({
        bottomDistance: getThreadBottomDistance(element),
        isProgrammatic: programmaticThreadScrollRef.current > 0,
      })
    ) {
      stopThreadStickyFollow();
    }
    updateThreadScrollState({ inferDetachFromPosition: true });
  }, [
    getThreadBottomDistance,
    stopThreadStickyFollow,
    updateThreadScrollState,
  ]);

  const scrollThreadToBottom = useCallback(() => {
    const element = messageListRef.current;
    if (!element) return;

    armThreadStickyFollow();
    runProgrammaticThreadScroll(() => {
      element.scrollTop = element.scrollHeight;
    });
    setThreadScrollButtonVisible(false);
    syncThreadLayoutMetrics(element);

    window.requestAnimationFrame(() => {
      const currentElement = messageListRef.current;
      if (!currentElement) return;
      armThreadStickyFollow();
      runProgrammaticThreadScroll(() => {
        currentElement.scrollTop = currentElement.scrollHeight;
      });
      setThreadScrollButtonVisible(false);
      syncThreadLayoutMetrics(currentElement);
    });
  }, [
    armThreadStickyFollow,
    runProgrammaticThreadScroll,
    setThreadScrollButtonVisible,
    syncThreadLayoutMetrics,
  ]);

  const refreshManagedQuota = useCallback(async () => {
    if (!hasManagedGeneralAi || !cloudToken) {
      setManagedQuota([]);
      return [];
    }
    try {
      const response = await cloudAuthApi.quota(cloudToken);
      setManagedQuotaSnapshots(managedQuotaAccountId, response.quotas);
      setManagedQuota(response.quotas);
      return response.quotas;
    } catch (error) {
      console.warn("[AI] Failed to refresh cloud quota", error);
      return [];
    }
  }, [cloudToken, hasManagedGeneralAi, managedQuotaAccountId]);

  const beginManagedQuotaRun = useCallback(
    (quotaKey: DailyQuotaBucketKey, streamId: string) => {
      if (!hasManagedGeneralAi) return true;
      const result = beginManagedQuotaRequest({
        accountId: managedQuotaAccountId,
        quotaKey,
        streamId,
      });
      if (result.allowed) return true;

      const quota = result.quota || findQuotaSnapshot(managedQuota, quotaKey);
      message.warning(
        t("aiAssistant.quota.exceeded", {
          label: quota?.label || quotaKey,
          limit: quota?.limit ?? 0,
        }),
      );
      return false;
    },
    [hasManagedGeneralAi, managedQuota, managedQuotaAccountId, t],
  );

  const managedQuotaItems = useMemo(() => {
    if (!hasManagedGeneralAi) return [];
    const keys: DailyQuotaBucketKey[] = isTranslationMode
      ? ["ai_translation"]
      : ["ai_chat", "ai_image"];
    return keys
      .map((key) => findQuotaSnapshot(managedQuota, key))
      .filter(Boolean) as CloudQuotaSnapshot[];
  }, [hasManagedGeneralAi, isTranslationMode, managedQuota]);

  useEffect(() => {
    currentConversationRef.current = currentConversation;
  }, [currentConversation]);

  useEffect(() => {
    if (isFloatingVariant) return;
    setAgentWorkbenchTab(routeWorkbenchTab);
  }, [isFloatingVariant, routeWorkbenchTab]);

  useEffect(() => {
    void refreshManagedQuota();
  }, [refreshManagedQuota]);

  useEffect(() => {
    if (!hasManagedGeneralAi || !cloudToken) return;
    void prewarmManagedCredentialLease(
      isTranslationMode ? "translation" : "chat",
    );
  }, [cloudToken, hasManagedGeneralAi, isTranslationMode]);

  useEffect(() => {
    if (!currentAssistantRun) {
      if (streamingStatus === "streaming" || streamingStatus === "image") {
        pendingAssistantRef.current = null;
        setStreamId(null);
        setStreamingStatus("idle");
      }
      return;
    }

    const pendingMessage =
      messagesRef.current.find(
        (messageItem) =>
          messageItem.id === currentAssistantRun.assistantMessageId,
      ) || null;
    pendingAssistantRef.current = pendingMessage;
    setStreamId(currentAssistantRun.streamId);
    setStreamingStatus(currentAssistantRun.status);
  }, [currentAssistantRun, streamingStatus]);

  useEffect(() => {
    translationSettingsRef.current = translationSettings;
  }, [translationSettings]);

  useEffect(() => {
    translationTargetLanguageRef.current = translationTargetLanguage;
  }, [translationTargetLanguage]);

  useEffect(() => {
    const previousState = messageListStateRef.current;
    const nextConversationId = currentConversation?.id || null;
    const conversationChanged =
      previousState.conversationId !== nextConversationId;
    const messageCountIncreased =
      !conversationChanged && messages.length > previousState.messageCount;

    messagesRef.current = messages;
    messageListStateRef.current = {
      conversationId: nextConversationId,
      messageCount: messages.length,
    };

    const frame = window.requestAnimationFrame(() => {
      const liveFollowState = updateThreadScrollState({
        inferDetachFromPosition: true,
      });
      if (!liveFollowState) {
        return;
      }

      if (
        shouldStickToBottomRef.current ||
        (messageCountIncreased && liveFollowState.isNearBottom)
      ) {
        scrollThreadToBottom();
        shouldStickToBottomRef.current = false;
        return;
      }

      shouldStickToBottomRef.current = false;
    });

    return () => window.cancelAnimationFrame(frame);
  }, [
    currentConversation?.id,
    messages,
    scrollThreadToBottom,
    updateThreadScrollState,
  ]);

  useLayoutEffect(() => {
    if (!pendingThreadJumpToBottomRef.current) return;
    const element = messageListRef.current;
    if (!element) return;

    armThreadStickyFollow();
    runProgrammaticThreadScroll(() => {
      element.scrollTop = element.scrollHeight;
    });
    shouldStickToBottomRef.current = false;
    pendingThreadJumpToBottomRef.current = false;
    setThreadScrollButtonVisible(false);
    syncThreadLayoutMetrics(element);
  }, [
    armThreadStickyFollow,
    currentConversation?.id,
    messages,
    runProgrammaticThreadScroll,
    setThreadScrollButtonVisible,
    syncThreadLayoutMetrics,
  ]);

  useEffect(() => {
    if (!currentAssistantRun?.content) return;
    const frame = window.requestAnimationFrame(() => {
      const liveFollowState = updateThreadScrollState({
        inferDetachFromPosition: true,
      });
      if (!liveFollowState) {
        return;
      }

      if (shouldStickToBottomRef.current || liveFollowState.isNearBottom) {
        scrollThreadToBottom();
        shouldStickToBottomRef.current = false;
        return;
      }

      shouldStickToBottomRef.current = false;
    });

    return () => window.cancelAnimationFrame(frame);
  }, [
    currentAssistantRun?.content,
    scrollThreadToBottom,
    updateThreadScrollState,
  ]);

  useEffect(() => {
    const element = messageListRef.current;
    const sentinel = threadBottomSentinelRef.current;
    if (!element || !sentinel) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        const nextFollowState = resolveThreadAutoFollowState({
          bottomDistance: getThreadBottomDistance(element),
          detachedFromBottom: threadDetachedFromBottomRef.current,
          stickyDistance: AI_ASSISTANT_THREAD_STICKY_DISTANCE,
        });
        threadDetachedFromBottomRef.current =
          nextFollowState.detachedFromBottom;
        isThreadNearBottomRef.current = nextFollowState.isNearBottom;
        if (entry.isIntersecting && nextFollowState.isNearBottom) {
          setThreadScrollButtonVisible(false);
          return;
        }
        setThreadScrollButtonVisible(shouldShowThreadScrollButton(element));
      },
      {
        root: element,
        rootMargin: `0px 0px ${AI_ASSISTANT_THREAD_STICKY_DISTANCE}px 0px`,
        threshold: 0,
      },
    );

    observer.observe(sentinel);

    return () => observer.disconnect();
  }, [
    currentConversation?.id,
    getThreadBottomDistance,
    messages.length,
    setThreadScrollButtonVisible,
    shouldShowThreadScrollButton,
  ]);

  useEffect(() => {
    const element = messageListRef.current;
    if (!element || messages.length === 0) return;
    threadLayoutMetricsRef.current = null;

    const scheduleThreadLayoutSync = (force = false) => {
      if (threadResizeFrameRef.current !== null) {
        window.cancelAnimationFrame(threadResizeFrameRef.current);
      }
      threadResizeFrameRef.current = window.requestAnimationFrame(() => {
        threadResizeFrameRef.current = null;
        if (!force && !hasThreadVerticalLayoutChanged(element)) {
          return;
        }
        const liveFollowState = updateThreadScrollState({
          clearSelection: false,
          inferDetachFromPosition: true,
        });
        if (!liveFollowState) {
          return;
        }
        if (shouldStickToBottomRef.current || liveFollowState.isNearBottom) {
          scrollThreadToBottom();
          shouldStickToBottomRef.current = false;
          return;
        }
        shouldStickToBottomRef.current = false;
      });
    };

    const observer = new ResizeObserver(() => {
      scheduleThreadLayoutSync();
    });
    observer.observe(element);
    Array.from(element.children).forEach((child) => observer.observe(child));
    scheduleThreadLayoutSync(true);

    return () => {
      observer.disconnect();
      if (threadResizeFrameRef.current !== null) {
        window.cancelAnimationFrame(threadResizeFrameRef.current);
        threadResizeFrameRef.current = null;
      }
    };
  }, [
    currentConversation?.id,
    hasThreadVerticalLayoutChanged,
    messages.length,
    scrollThreadToBottom,
    updateThreadScrollState,
  ]);

  useEffect(
    () => () => {
      if (threadResizeFrameRef.current !== null) {
        window.cancelAnimationFrame(threadResizeFrameRef.current);
        threadResizeFrameRef.current = null;
      }
    },
    [],
  );

  useEffect(() => {
    const handleSelectionChange = () => {
      const selection = window.getSelection();
      if (!selection?.toString().trim()) {
        setSelectionToolbar(null);
      }
    };

    document.addEventListener("selectionchange", handleSelectionChange);
    return () =>
      document.removeEventListener("selectionchange", handleSelectionChange);
  }, []);

  useEffect(() => {
    pendingImageAttachmentsRef.current = pendingImageAttachments;
  }, [pendingImageAttachments]);

  useEffect(
    () => () => {
      pendingImageAttachmentsRef.current.forEach((attachment) => {
        URL.revokeObjectURL(attachment.previewUrl);
      });
    },
    [],
  );

  useEffect(() => {
    if (!isSearchModalOpen || !shouldFocusSearch) {
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      searchInputRef.current?.focus();
      setShouldFocusSearch(false);
    });

    return () => window.cancelAnimationFrame(frame);
  }, [isSearchModalOpen, shouldFocusSearch]);

  useEffect(() => {
    latestSidebarWidthRef.current = sidebarWidth;
  }, [sidebarWidth]);

  useEffect(() => {
    localStorage.setItem(
      AI_ASSISTANT_SIDEBAR_WIDTH_STORAGE_KEY,
      sidebarWidth.toString(),
    );
  }, [sidebarWidth]);

  useEffect(() => {
    if (!isResizingSidebar) {
      return;
    }

    const handleMouseMove = (event: MouseEvent) => {
      const delta = event.clientX - resizeStartXRef.current;
      latestSidebarWidthRef.current = clampSidebarWidth(
        resizeStartWidthRef.current + delta,
      );

      if (sidebarResizeRafRef.current !== null) {
        return;
      }

      sidebarResizeRafRef.current = window.requestAnimationFrame(() => {
        setSidebarWidth(latestSidebarWidthRef.current);
        sidebarResizeRafRef.current = null;
      });
    };

    const handleMouseUp = () => {
      if (sidebarResizeRafRef.current !== null) {
        window.cancelAnimationFrame(sidebarResizeRafRef.current);
        sidebarResizeRafRef.current = null;
      }

      setSidebarWidth(latestSidebarWidthRef.current);
      setIsResizingSidebar(false);
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };

    document.body.style.userSelect = "none";
    document.body.style.cursor = "col-resize";
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);

    return () => {
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
      if (sidebarResizeRafRef.current !== null) {
        window.cancelAnimationFrame(sidebarResizeRafRef.current);
        sidebarResizeRafRef.current = null;
      }
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isResizingSidebar]);

  useEffect(
    () => () => {
      if (sidebarResizeRafRef.current !== null) {
        window.cancelAnimationFrame(sidebarResizeRafRef.current);
      }
    },
    [],
  );

  const selectedProvider = useMemo(
    () =>
      hasManagedGeneralAi
        ? MANAGED_GENERAL_PROVIDER
        : settings.providers.find(
            (provider) => provider.id === selectedProviderId,
          ),
    [hasManagedGeneralAi, selectedProviderId, settings.providers],
  );

  const imageViewerItems = useMemo<AiImageViewerItem[]>(() => {
    const imageHomeItems = isImageHomeMode
      ? imageAssets.map((asset) => ({
          key: `image-home:${asset.id}`,
          src: toAssetUrl(asset),
          alt: asset.prompt || asset.file_name,
          fileName: asset.file_name,
          mimeType: asset.mime_type,
          source: "asset" as const,
          messageId: asset.message_id || undefined,
          assetId: asset.id,
        }))
      : [];
    const messageItems = messages.flatMap((item) =>
      (item.assets || []).map((asset) => {
        const src = toAssetUrl(asset);
        const alt = asset.prompt || asset.file_name;
        return {
          key: `asset:${asset.id}`,
          src,
          alt,
          fileName: asset.file_name,
          mimeType: asset.mime_type,
          source: "asset" as const,
          messageId: item.id,
          assetId: asset.id,
        };
      }),
    );
    const pendingItems = pendingImageAttachments.map((attachment) => ({
      key: `pending:${attachment.id}`,
      src: attachment.previewUrl,
      alt: attachment.fileName,
      fileName: attachment.fileName,
      mimeType: attachment.mimeType,
      source: "pending" as const,
      pendingAttachmentId: attachment.id,
    }));

    return [...imageHomeItems, ...messageItems, ...pendingItems];
  }, [imageAssets, isImageHomeMode, messages, pendingImageAttachments]);

  const imageViewerActiveIndex = imageViewer
    ? imageViewerItems.findIndex((item) => item.key === imageViewer.activeKey)
    : -1;
  const activeImageViewerIndex =
    imageViewer && imageViewerActiveIndex >= 0
      ? imageViewerActiveIndex
      : imageViewer
        ? Math.min(imageViewer.fallbackIndex, imageViewerItems.length - 1)
        : -1;
  const activeImageEditorItem =
    imageViewer?.mode === "edit" && activeImageViewerIndex >= 0
      ? imageViewerItems[activeImageViewerIndex]
      : null;
  const activeImageEditorCounter =
    activeImageEditorItem && activeImageViewerIndex >= 0
      ? t("aiAssistant.imageViewer.counter", {
          current: activeImageViewerIndex + 1,
          total: imageViewerItems.length,
        })
      : null;

  useEffect(() => {
    if (!imageViewer) return;
    if (imageViewerItems.length === 0) {
      setImageViewer(null);
      return;
    }
    if (imageViewerItems.some((item) => item.key === imageViewer.activeKey)) {
      return;
    }

    const nextIndex = Math.min(
      Math.max(0, imageViewer.fallbackIndex),
      imageViewerItems.length - 1,
    );
    setImageViewer({
      activeKey: imageViewerItems[nextIndex].key,
      fallbackIndex: nextIndex,
      mode: imageViewer.mode,
    });
  }, [imageViewer, imageViewerItems]);

  const textProviders = useMemo(
    () =>
      hasManagedGeneralAi
        ? [MANAGED_GENERAL_PROVIDER]
        : settings.providers.filter((provider) =>
            supportsMode(provider, "chat"),
          ),
    [hasManagedGeneralAi, settings.providers],
  );

  const selectedTranslationProvider = useMemo(() => {
    return (
      textProviders.find(
        (provider) => provider.id === translationSettings.defaultProviderId,
      ) ||
      textProviders.find(
        (provider) => provider.id === settings.defaultTextProviderId,
      ) ||
      textProviders[0]
    );
  }, [
    settings.defaultTextProviderId,
    textProviders,
    translationSettings.defaultProviderId,
  ]);

  const selectedTranslationModel = useMemo(() => {
    if (hasManagedGeneralAi) return MANAGED_GENERAL_MODEL;
    if (!selectedTranslationProvider) return translationSettings.defaultModel;
    const models = getModelsForMode(selectedTranslationProvider, "chat");
    return models.includes(translationSettings.defaultModel)
      ? translationSettings.defaultModel
      : models[0] || translationSettings.defaultModel;
  }, [
    hasManagedGeneralAi,
    selectedTranslationProvider,
    translationSettings.defaultModel,
  ]);

  const targetLanguageOptions = useMemo(
    () =>
      TRANSLATION_LANGUAGES.map((language) => ({
        label: t(language.labelKey),
        value: language.value,
      })),
    [t],
  );

  const modelOptions = useMemo(() => {
    if (hasManagedGeneralAi) {
      const managedProvider = {
        ...MANAGED_GENERAL_PROVIDER,
        name: t("aiAssistant.chat.generalAi"),
      };
      return [
        {
          label: renderAiProviderLabel(managedProvider),
          options: [
            {
              label: renderAiProviderLabel(managedProvider),
              searchLabel: `${t("aiAssistant.chat.generalAi")} general ai`,
              value: `${MANAGED_GENERAL_PROVIDER_ID}::${MANAGED_GENERAL_MODEL}`,
              providerId: MANAGED_GENERAL_PROVIDER_ID,
              providerName: t("aiAssistant.chat.generalAi"),
              model: MANAGED_GENERAL_MODEL,
            },
          ],
        },
      ];
    }
    return settings.providers
      .filter((provider) =>
        mode === "image"
          ? supportsMode(provider, "image")
          : supportsMode(provider, "chat"),
      )
      .map((provider) => {
        const models = getModelsForMode(provider, mode);
        return {
          label: renderAiProviderLabel(provider),
          options: models.map((model) => ({
            label: renderAiModelLabel(provider, model),
            searchLabel: `${provider.name} ${model}`,
            value: `${provider.id}::${model}`,
            providerId: provider.id,
            providerName: provider.name,
            model,
          })),
        };
      })
      .filter((group) => group.options.length > 0);
  }, [hasManagedGeneralAi, mode, settings.providers, t]);

  const hasNoEnabledModel = !hasManagedGeneralAi && modelOptions.length === 0;

  const selectedModelValue = hasManagedGeneralAi
    ? `${MANAGED_GENERAL_PROVIDER_ID}::${MANAGED_GENERAL_MODEL}`
    : `${selectedProviderId}::${selectedModel}`;
  const visibleConversations = useMemo(
    () =>
      conversations
        .filter((conversation) =>
          workspaceMode === "translation"
            ? conversation.mode === "translation"
            : conversation.mode !== "translation",
        )
        .sort((first, second) => {
          const firstPinnedAt = getConversationPinnedAt(first);
          const secondPinnedAt = getConversationPinnedAt(second);
          if (firstPinnedAt || secondPinnedAt) {
            if (!firstPinnedAt) return 1;
            if (!secondPinnedAt) return -1;
            return (
              new Date(secondPinnedAt).getTime() -
              new Date(firstPinnedAt).getTime()
            );
          }

          return (
            new Date(second.updated_at || second.created_at).getTime() -
            new Date(first.updated_at || first.created_at).getTime()
          );
        }),
    [conversations, workspaceMode],
  );
  useEffect(() => {
    if (!isTranslationMode || translationTargetTouched) return;
    const sourceText = draft.trim();
    if (!sourceText) {
      setTranslationTargetLanguage(
        translationSettings.lastTargetLanguage || "zh-CN",
      );
      return;
    }
    setTranslationTargetLanguage(
      resolveDefaultTargetLanguage(sourceText, translationSettings),
    );
  }, [draft, isTranslationMode, translationSettings, translationTargetTouched]);

  const conversationGroups = useMemo(() => {
    if (visibleConversations.length === 0) {
      return [];
    }

    return [
      {
        key: "recent",
        title: t("aiAssistant.page.sidebar.groups.recent"),
        items: visibleConversations,
      },
    ];
  }, [t, visibleConversations]);

  const filteredConversations = useMemo(() => {
    const keyword = searchModalKeyword.trim();
    if (!keyword) {
      return visibleConversations;
    }

    return visibleConversations.filter((item) =>
      matchSearchValues(
        [{ value: item.title, weight: 2 }, { value: item.model || "" }],
        keyword,
      ).matched,
    );
  }, [searchModalKeyword, visibleConversations]);

  const loadConversations = useCallback(async () => {
    const result = await aiApi.listConversations();
    setConversations(result.data);
    return result.data;
  }, []);

  const loadImageAssets = useCallback(async () => {
    setIsImageAssetsLoading(true);
    try {
      const result = await aiApi.listAssets({
        asset_type: "image",
        source: "generated",
        limit: 30,
      });
      setImageAssets(result.data);
      return result.data;
    } catch (error) {
      console.error("Load AI image assets failed:", error);
      message.error(t("aiAssistant.imageHome.loadMineFailed"));
      return [];
    } finally {
      setIsImageAssetsLoading(false);
    }
  }, [t]);

  const loadModelSettings = useCallback(async () => {
    let nextAiSettings = DEFAULT_AI_MODEL_SETTINGS;
    try {
      const record = await userSettingApi.getUserSetting(AI_MODEL_SETTINGS_KEY);
      nextAiSettings = mergeSettings(record.setting_value as AiModelSettings);
    } catch {
      nextAiSettings = DEFAULT_AI_MODEL_SETTINGS;
    }

    setSettings(nextAiSettings);

    try {
      const record = await userSettingApi.getUserSetting(
        TRANSLATION_AGENT_SETTINGS_KEY,
      );
      const mergedTranslation = mergeTranslationAgentSettings(
        record.setting_value as TranslationAgentSettings,
        nextAiSettings,
      );
      translationSettingsRef.current = mergedTranslation;
      setTranslationSettings(mergedTranslation);
      const nextTarget = mergedTranslation.lastTargetLanguage || "zh-CN";
      translationTargetLanguageRef.current = nextTarget;
      setTranslationTargetLanguage(nextTarget);
    } catch {
      const mergedTranslation = mergeTranslationAgentSettings(
        undefined,
        nextAiSettings,
      );
      translationSettingsRef.current = mergedTranslation;
      setTranslationSettings(mergedTranslation);
      const nextTarget = mergedTranslation.lastTargetLanguage || "zh-CN";
      translationTargetLanguageRef.current = nextTarget;
      setTranslationTargetLanguage(nextTarget);
    }

    return nextAiSettings;
  }, []);

  const persistTranslationTargetLanguage = useCallback(
    async (language: TranslationTargetLanguage) => {
      const nextSettings = {
        ...translationSettingsRef.current,
        lastTargetLanguage: language,
      };
      translationSettingsRef.current = nextSettings;
      setTranslationSettings(nextSettings);
      setTranslationTargetLanguage(language);
      try {
        await userSettingApi.updateUserSetting(TRANSLATION_AGENT_SETTINGS_KEY, {
          setting_value: nextSettings,
          description: "Translation agent settings",
        });
      } catch {
        // Preference persistence is non-blocking for translation.
      }
    },
    [],
  );

  const clearPendingImageAttachments = useCallback(() => {
    setPendingImageAttachments((current) => {
      current.forEach((attachment) => {
        URL.revokeObjectURL(attachment.previewUrl);
      });
      return [];
    });
  }, []);

  const removePendingImageAttachment = useCallback((attachmentId: string) => {
    setPendingImageAttachments((current) => {
      const attachment = current.find((item) => item.id === attachmentId);
      if (attachment) {
        URL.revokeObjectURL(attachment.previewUrl);
      }
      return current.filter((item) => item.id !== attachmentId);
    });
  }, []);

  const addPendingImageFiles = useCallback(
    (files: FileList | File[], source: PendingImageAttachment["source"]) => {
      const incomingFiles = Array.from(files);
      if (incomingFiles.length === 0) return 0;

      const availableSlots =
        AI_ASSISTANT_ATTACHMENT_MAX_COUNT -
        pendingImageAttachmentsRef.current.length;
      if (availableSlots <= 0) {
        message.warning(
          t("aiAssistant.chat.attachmentLimit", {
            count: AI_ASSISTANT_ATTACHMENT_MAX_COUNT,
          }),
        );
        return 0;
      }

      const accepted: PendingImageAttachment[] = [];
      let invalidCount = 0;
      let oversizedCount = 0;

      for (const file of incomingFiles) {
        if (accepted.length >= availableSlots) break;

        if (!file.type.startsWith("image/")) {
          invalidCount += 1;
          continue;
        }

        if (file.size > AI_ASSISTANT_ATTACHMENT_MAX_BYTES) {
          oversizedCount += 1;
          continue;
        }

        const extension = getImageExtension(file.type);
        const fileName = file.name || `pasted-image-${Date.now()}.${extension}`;
        accepted.push({
          id: createAttachmentId(),
          file,
          fileName,
          mimeType: file.type || "image/png",
          size: file.size,
          previewUrl: URL.createObjectURL(file),
          source,
        });
      }

      if (accepted.length > 0) {
        setPendingImageAttachments((current) => [...current, ...accepted]);
        message.success(
          t("aiAssistant.chat.imagesAttached", { count: accepted.length }),
        );
      }

      if (invalidCount > 0) {
        message.warning(t("aiAssistant.chat.imageOnly"));
      }

      if (oversizedCount > 0) {
        message.warning(
          t("aiAssistant.chat.imageTooLarge", {
            size: "25 MB",
          }),
        );
      }

      if (
        incomingFiles.length >
        accepted.length + invalidCount + oversizedCount
      ) {
        message.warning(
          t("aiAssistant.chat.attachmentLimit", {
            count: AI_ASSISTANT_ATTACHMENT_MAX_COUNT,
          }),
        );
      }

      return accepted.length;
    },
    [t],
  );

  const insertDraftTextAtCursor = useCallback(
    (text: string) => {
      if (!text) return;

      const textarea = composerInputRef.current?.resizableTextArea?.textArea;
      const selectionStart = textarea?.selectionStart ?? draft.length;
      const selectionEnd = textarea?.selectionEnd ?? selectionStart;
      const nextCursorPosition = selectionStart + text.length;

      setDraft((current) => {
        const start = Math.min(selectionStart, current.length);
        const end = Math.min(selectionEnd, current.length);
        return `${current.slice(0, start)}${text}${current.slice(end)}`;
      });

      window.requestAnimationFrame(() => {
        const nextTextarea =
          composerInputRef.current?.resizableTextArea?.textArea;
        nextTextarea?.focus();
        nextTextarea?.setSelectionRange(nextCursorPosition, nextCursorPosition);
      });
    },
    [draft],
  );

  const pasteFromClipboard = useCallback(async () => {
    try {
      const clipboardWithRead = navigator.clipboard as Clipboard & {
        read?: () => Promise<ClipboardItem[]>;
      };

      if (clipboardWithRead.read) {
        try {
          const clipboardItems = await clipboardWithRead.read();
          const imageFiles: File[] = [];
          for (const item of clipboardItems) {
            const imageType = item.types.find((type) =>
              type.startsWith("image/"),
            );
            if (!imageType) continue;

            const blob = await item.getType(imageType);
            const fileName = `pasted-image-${Date.now()}.${getImageExtension(
              blob.type || imageType,
            )}`;
            imageFiles.push(
              new File([blob], fileName, { type: blob.type || imageType }),
            );
          }

          if (imageFiles.length > 0) {
            addPendingImageFiles(imageFiles, "clipboard");
            return;
          }
        } catch {
          // Some environments expose clipboard.read but only allow readText.
        }
      }

      const text = await navigator.clipboard.readText();
      if (!text) {
        message.info(t("aiAssistant.chat.nothingToPaste"));
        return;
      }
      insertDraftTextAtCursor(text);
    } catch {
      message.error(t("aiAssistant.chat.pasteFailed"));
    }
  }, [addPendingImageFiles, insertDraftTextAtCursor, t]);

  const handleComposerPaste = useCallback(
    (event: ReactClipboardEvent<HTMLTextAreaElement>) => {
      const items = Array.from(event.clipboardData?.items || []);
      const imageFiles = items
        .filter((item) => item.type.startsWith("image/"))
        .map((item) => item.getAsFile())
        .filter((file): file is File => Boolean(file));

      if (imageFiles.length === 0) return;

      event.preventDefault();
      addPendingImageFiles(imageFiles, "clipboard");
    },
    [addPendingImageFiles],
  );

  const handleAttachmentInputChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const { files } = event.target;
      if (files) {
        addPendingImageFiles(files, "picker");
      }
      event.target.value = "";
    },
    [addPendingImageFiles],
  );

  const openConversation = useCallback(
    async (
      conversationId: string,
      options: { jumpToBottom?: boolean } = {},
    ) => {
      const requestId = (openConversationRequestRef.current += 1);
      const shouldJumpToBottom = options.jumpToBottom !== false;
      const conversation = await aiApi.getConversation(conversationId);
      if (requestId !== openConversationRequestRef.current) return;

      manualBlankConversationRef.current = false;
      skipConversationAutoOpenRef.current = false;
      const nextWorkspaceMode =
        conversation.mode === "translation" ? "translation" : "chat";
      clearPendingImageAttachments();
      setQuotedMessage(null);
      setEditingMessageId(null);
      setEditingContent("");
      setThreadScrollButtonVisible(false);
      setHighlightedMessageId(null);
      setSelectionToolbar(null);
      setAgentWorkbenchTab(null);
      pendingThreadJumpToBottomRef.current = shouldJumpToBottom;
      if (shouldJumpToBottom) {
        armThreadStickyFollow();
      } else {
        stopThreadStickyFollow();
      }
      setCurrentConversation(conversation);
      setMessages(mergeAiMessagesById(conversation.messages || []));
      if (conversation.provider_id) {
        setSelectedProviderId(conversation.provider_id);
      }
      if (conversation.model) {
        setSelectedModel(conversation.model);
      }
      setMode(conversation.mode === "image" ? "image" : "chat");
      setIsSearchModalOpen(false);
      const nextPath =
        nextWorkspaceMode === "translation"
          ? config.routeKeys.aiAssistantTranslation.path
          : config.routeKeys.aiAssistantChat.path;
      if (isFloatingVariant) {
        onWorkspaceModeChange?.(nextWorkspaceMode);
      } else if (location.pathname !== nextPath) {
        navigate(nextPath, {
          replace: true,
        });
      }
    },
    [
      armThreadStickyFollow,
      clearPendingImageAttachments,
      isFloatingVariant,
      location.pathname,
      navigate,
      onWorkspaceModeChange,
      setThreadScrollButtonVisible,
      stopThreadStickyFollow,
    ],
  );

  useEffect(() => {
    if (loading || completedRunRevision === 0) return;

    void loadConversations();
    void refreshManagedQuota();
    if (!currentConversation) return;

    const stillRunning = activeRunList.some(
      (run) => run.conversationId === currentConversation.id,
    );
    const hasUnfinishedAssistantMessage = messagesRef.current.some(
      (messageItem) =>
        messageItem.conversation_id === currentConversation.id &&
        messageItem.role === "assistant" &&
        (messageItem.status === "streaming" ||
          messageItem.status === "pending"),
    );
    if (!stillRunning && hasUnfinishedAssistantMessage) {
      const shouldKeepThreadAtBottom =
        isThreadNearBottomRef.current || !showScrollToBottomRef.current;
      void openConversation(currentConversation.id, {
        jumpToBottom: shouldKeepThreadAtBottom,
      }).catch((error) => {
        console.error("[AI] Failed to refresh conversation", error);
      });
    }
  }, [
    activeRunList,
    completedRunRevision,
    currentConversation,
    loadConversations,
    loading,
    openConversation,
    refreshManagedQuota,
  ]);

  const startNewConversation = useCallback(
    (options?: { skipAutoOpen?: boolean }) => {
      openConversationRequestRef.current += 1;
      const shouldKeepBlankConversation = options?.skipAutoOpen === true;
      manualBlankConversationRef.current = shouldKeepBlankConversation;
      skipConversationAutoOpenRef.current = shouldKeepBlankConversation;

      setCurrentConversation(null);
      setMessages([]);
      setDraft("");
      setQuotedMessage(null);
      setEditingMessageId(null);
      setEditingContent("");
      setThreadScrollButtonVisible(false);
      setHighlightedMessageId(null);
      setSelectionToolbar(null);
      setAgentWorkbenchTab(null);
      clearPendingImageAttachments();
      pendingAssistantRef.current = null;
      setStreamId(null);
      setStreamingStatus("idle");
      armThreadStickyFollow();
      composerInputRef.current?.focus();
    },
    [
      armThreadStickyFollow,
      clearPendingImageAttachments,
      setThreadScrollButtonVisible,
    ],
  );

  const switchWorkspaceMode = useCallback(
    (nextMode: AssistantWorkspaceMode) => {
      setAgentWorkbenchTab(null);
      if (isFloatingVariant) {
        onWorkspaceModeChange?.(nextMode);
        setMode("chat");
        startNewConversation({ skipAutoOpen: nextMode === "image" });
        return;
      }
      const nextPath =
        nextMode === "translation"
          ? config.routeKeys.aiAssistantTranslation.path
          : nextMode === "image"
            ? config.routeKeys.aiAssistantImages.path
            : config.routeKeys.aiAssistantChat.path;
      navigate(nextPath);
      setMode("chat");
      startNewConversation({ skipAutoOpen: nextMode === "image" });
    },
    [isFloatingVariant, navigate, onWorkspaceModeChange, startNewConversation],
  );

  useEffect(() => {
    const init = async () => {
      try {
        const merged = await loadModelSettings();
        setSelectedProviderId(merged.defaultTextProviderId);
        setSelectedModel(merged.defaultTextModel);
        await loadConversations();
      } finally {
        setLoading(false);
      }
    };
    void init();
  }, [loadConversations, loadModelSettings]);

  useEffect(() => {
    if (loading || !isImageHomeMode) return;
    void loadImageAssets();
  }, [completedRunRevision, isImageHomeMode, loadImageAssets, loading]);

  useEffect(() => {
    if (
      loading ||
      !initialConversationId ||
      initialConversationOpenedRef.current
    ) {
      return;
    }

    initialConversationOpenedRef.current = true;
    skipConversationAutoOpenRef.current = true;
    void openConversation(initialConversationId);
  }, [initialConversationId, loading, openConversation]);

  useEffect(() => {
    if (loading) return;
    if (initialConversationId && !initialConversationOpenedRef.current) {
      return;
    }
    if (isRouteWorkbenchMode) {
      return;
    }
    if (isImageHomeMode) {
      if (currentConversation || messagesRef.current.length > 0) {
        startNewConversation({ skipAutoOpen: true });
      }
      return;
    }
    if (
      currentConversation &&
      (workspaceMode === "translation"
        ? currentConversation.mode === "translation"
        : currentConversation.mode !== "translation")
    ) {
      return;
    }
    if (manualBlankConversationRef.current) {
      return;
    }
    if (skipConversationAutoOpenRef.current) {
      skipConversationAutoOpenRef.current = false;
      return;
    }
    const firstVisible = visibleConversations[0];
    if (firstVisible) {
      void openConversation(firstVisible.id);
      return;
    }
    startNewConversation();
  }, [
    currentConversation,
    isImageHomeMode,
    isRouteWorkbenchMode,
    loading,
    openConversation,
    startNewConversation,
    visibleConversations,
    workspaceMode,
    initialConversationId,
  ]);

  useEffect(() => {
    const refreshSettings = () => {
      void loadModelSettings();
    };
    const refreshSettingsWhenVisible = () => {
      if (document.visibilityState === "visible") {
        refreshSettings();
      }
    };

    window.addEventListener(AI_MODEL_SETTINGS_UPDATED_EVENT, refreshSettings);
    window.addEventListener("focus", refreshSettings);
    document.addEventListener("visibilitychange", refreshSettingsWhenVisible);

    return () => {
      window.removeEventListener(
        AI_MODEL_SETTINGS_UPDATED_EVENT,
        refreshSettings,
      );
      window.removeEventListener("focus", refreshSettings);
      document.removeEventListener(
        "visibilitychange",
        refreshSettingsWhenVisible,
      );
    };
  }, [loadModelSettings]);

  useEffect(() => {
    if (!isFloatingVariant || !onFloatingContextChange) return;
    onFloatingContextChange({
      workspaceMode,
      conversationId: currentConversation?.id,
      draft,
    });
  }, [
    currentConversation?.id,
    draft,
    isFloatingVariant,
    onFloatingContextChange,
    workspaceMode,
  ]);

  const createConversationIfNeeded = useCallback(
    async (
      prompt: string,
      provider: AiProviderConfig,
      conversationMode: AiConversationMode,
      model: string,
      options: { forceNew?: boolean } = {},
    ) => {
      const current = currentConversationRef.current;
      const canReuseCurrent =
        !options.forceNew &&
        current &&
        (conversationMode === "translation"
          ? current.mode === "translation"
          : current.mode !== "translation");
      if (canReuseCurrent) return current;
      const fallbackTitle =
        conversationMode === "translation"
          ? t("translationAgent.chat.newTranslation")
          : t("aiAssistant.chat.newChat");
      const title = prompt.trim().slice(0, 32) || fallbackTitle;
      const created = await aiApi.createConversation({
        title,
        provider_id: provider.id,
        model,
        mode: conversationMode,
      });
      manualBlankConversationRef.current = false;
      skipConversationAutoOpenRef.current = false;
      setCurrentConversation(created);
      setConversations((current) => [created, ...current]);
      return created;
    },
    [t],
  );

  const resolveRequestTarget = useCallback(
    async (
      prompt: string,
      hasAttachments: boolean,
      forceMode?: AiGenerationMode,
    ): Promise<AiRequestTarget | null> => {
      const shouldGenerateImage =
        isImageGenerationPrompt(prompt) &&
        !(hasAttachments && isImageUnderstandingPrompt(prompt));
      const shouldEditImage = hasAttachments && isImageEditPrompt(prompt);
      const requestMode: AiGenerationMode =
        forceMode ||
        (shouldGenerateImage ? "image" : shouldEditImage ? "image" : "chat");
      if (hasManagedGeneralAi) {
        return {
          provider: MANAGED_GENERAL_PROVIDER,
          model: MANAGED_GENERAL_MODEL,
          mode: requestMode,
        };
      }
      let provider: AiProviderConfig | undefined;
      let requestModel = settings.defaultTextModel;

      if (requestMode === "image") {
        const defaultImageProvider = settings.providers.find(
          (item) => item.id === settings.defaultImageProviderId,
        );
        const imageCandidates = dedupeProviders([
          supportsMode(selectedProvider, "image")
            ? selectedProvider
            : undefined,
          defaultImageProvider,
          ...settings.providers,
        ]).filter((item) => supportsMode(item, "image"));

        if (imageCandidates.length === 0) {
          message.warning(t("aiAssistant.chat.imageProviderRequired"));
          return null;
        }

        let configuredImageProvider: AiProviderConfig | null = null;
        for (const candidate of imageCandidates) {
          const secret = await rendererIpc.getProviderSecretStatus(
            candidate.id,
          );
          if (secret?.configured) {
            configuredImageProvider = candidate;
            break;
          }
        }

        provider = configuredImageProvider || imageCandidates[0];
        const imageModels = getModelsForMode(provider, "image");
        requestModel =
          provider.id === settings.defaultImageProviderId &&
          imageModels.includes(settings.defaultImageModel)
            ? settings.defaultImageModel
            : imageModels[0];
      } else {
        const defaultTextProvider = settings.providers.find(
          (item) => item.id === settings.defaultTextProviderId,
        );
        if (hasAttachments) {
          const visionCandidates = dedupeProviders([
            supportsVisionChat(selectedProvider) ? selectedProvider : undefined,
            supportsVisionChat(defaultTextProvider)
              ? defaultTextProvider
              : undefined,
            ...settings.providers,
          ]).filter(supportsVisionChat);

          if (visionCandidates.length === 0) {
            message.warning(t("aiAssistant.chat.visionProviderRequired"));
            return null;
          }

          let configuredVisionProvider: AiProviderConfig | null = null;
          for (const candidate of visionCandidates) {
            const secret = await rendererIpc.getProviderSecretStatus(
              candidate.id,
            );
            if (secret?.configured) {
              configuredVisionProvider = candidate;
              break;
            }
          }

          provider = configuredVisionProvider || visionCandidates[0];
          const visionModels = getModelsForVisionChat(provider);
          requestModel =
            provider.id === selectedProvider?.id &&
            visionModels.includes(selectedModel)
              ? selectedModel
              : provider.id === settings.defaultTextProviderId &&
                  visionModels.includes(settings.defaultTextModel)
                ? settings.defaultTextModel
                : visionModels[0];
        } else {
          const textProvider = supportsMode(selectedProvider, "chat")
            ? selectedProvider
            : supportsMode(defaultTextProvider, "chat")
              ? defaultTextProvider
              : settings.providers.find((item) => supportsMode(item, "chat"));
          if (!textProvider) {
            message.warning(t("aiAssistant.chat.providerRequired"));
            return null;
          }
          provider = textProvider;
          requestModel = supportsMode(selectedProvider, "chat")
            ? selectedModel
            : settings.defaultTextModel;
          const textModels = getModelsForMode(textProvider, "chat");
          if (!textModels.includes(requestModel)) {
            requestModel = textModels[0];
          }
        }
      }

      if (!provider) return null;
      return {
        provider,
        model: requestModel,
        mode: requestMode,
      };
    },
    [
      selectedModel,
      selectedProvider,
      hasManagedGeneralAi,
      settings.defaultImageModel,
      settings.defaultImageProviderId,
      settings.defaultTextModel,
      settings.defaultTextProviderId,
      settings.providers,
      t,
    ],
  );

  const startAssistantExecution = useCallback(
    async ({
      streamId,
      conversationId,
      provider,
      model,
      requestMode,
      prompt,
      messages,
      metadata,
    }: {
      streamId: string;
      conversationId: string;
      provider: AiProviderConfig;
      model: string;
      requestMode: AiGenerationMode;
      prompt: string;
      messages: AiChatMessage[];
      metadata?: Record<string, unknown>;
    }) => {
      const memoryEntries =
        requestMode === "chat" || requestMode === "image"
          ? await loadActiveMemoryPromptEntries(aiMemoryScope)
          : [];
      await startAiExecution({
        request: {
          streamId,
          mode: "auto",
          agentId: requestMode === "image" ? "image-agent" : "chat-agent",
          capability: requestMode === "image" ? "image" : "chat",
          conversationId,
          provider,
          preferredModel: model,
          imageModel: requestMode === "image" ? model : undefined,
          prompt,
          messages,
          metadata: {
            source: "ai-assistant",
            agentPermissionMode,
            ...(memoryEntries.length ? { memoryEntries } : {}),
            ...metadata,
          },
        },
        channel: "ai",
        onUsageRecord: (usageRecordId) => {
          attachUsageRecord(streamId, usageRecordId);
        },
        onAgentRunRecord: (agentRunId) => {
          attachAgentRunRecord(streamId, agentRunId);
        },
      });
    },
    [
      agentPermissionMode,
      aiMemoryScope,
      attachAgentRunRecord,
      attachUsageRecord,
    ],
  );

  const triggerAgentWorkflowExecution = useCallback(
    async (workflow: AiAgentWorkflow) => {
      const workflowGoal =
        typeof workflow.input_template?.goal === "string"
          ? workflow.input_template.goal
          : workflow.description || workflow.name;
      const prompt = t("aiAssistant.page.agentWorkbench.workflows.runPrompt", {
        name: workflow.name,
        goal: workflowGoal,
      });
      let startedStreamId: string | null = null;
      let reservedAgentRunId: string | null = null;
      try {
        const target = await resolveRequestTarget(prompt, false, "chat");
        if (!target) return;

        const { provider, model: requestModel } = target;
        const secret = hasManagedGeneralAi
          ? { configured: true }
          : await rendererIpc.getProviderSecretStatus(provider.id);
        if (!secret?.configured) {
          message.warning(t("aiAssistant.chat.apiKeyRequired"));
          setSelectedProviderId(provider.id);
          setSelectedModel(requestModel);
          navigate(config.routeKeys.settings.path, {
            state: {
              settingsCategory: "ai",
            },
          });
          return;
        }

        const nextStreamId = createAssistantStreamId("workflow");
        startedStreamId = nextStreamId;
        if (
          !beginManagedQuotaRun(getAiCapabilityQuotaKey("chat"), nextStreamId)
        ) {
          startedStreamId = null;
          return;
        }

        const workflowRun = await aiApi.createAgentWorkflowRun(workflow.id, {
          trigger_source: "manual",
          trigger_payload: {
            requestedAt: new Date().toISOString(),
          },
        });
        reservedAgentRunId = workflowRun.agent_run?.id || null;
        const conversation = await createConversationIfNeeded(
          workflow.name,
          provider,
          "chat",
          requestModel,
          { forceNew: true },
        );
        const userMessage = await aiApi.createMessage({
          conversation_id: conversation.id,
          role: "user",
          content: prompt,
          status: "completed",
          provider_id: provider.id,
          model: requestModel,
          metadata: {
            workflowId: workflow.id,
            workflowRunId: workflowRun.id,
          },
        });
        const assistantMessage = await aiApi.createMessage({
          conversation_id: conversation.id,
          role: "assistant",
          content: "",
          status: "streaming",
          provider_id: provider.id,
          model: requestModel,
          metadata: {
            workflowId: workflow.id,
            workflowRunId: workflowRun.id,
          },
        });

        pendingAssistantRef.current = assistantMessage;
        armThreadStickyFollow();
        setMessages([userMessage, assistantMessage]);
        setDraft("");
        setQuotedMessage(null);
        clearPendingImageAttachments();
        setMode("chat");
        setStreamingStatus("streaming");
        registerAssistantRun({
          streamId: nextStreamId,
          conversationId: conversation.id,
          assistantMessageId: assistantMessage.id,
          kind: "chat",
          providerId: provider.id,
          model: requestModel,
          prompt,
          agentRunId: reservedAgentRunId || undefined,
        });
        setStreamId(nextStreamId);
        if (!isFloatingVariant) {
          navigate(config.routeKeys.aiAssistantChat.path);
        }
        await startAssistantExecution({
          streamId: nextStreamId,
          conversationId: conversation.id,
          provider,
          model: requestModel,
          requestMode: "chat",
          prompt,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            {
              role: "user",
              content: prompt,
            },
          ],
          metadata: {
            backgroundRun: true,
            workflowId: workflow.id,
            workflowRunId: workflowRun.id,
            existingAgentRunId: reservedAgentRunId,
            allowedToolIds: workflow.tool_scope || [],
            budget: workflow.execution_budget || {},
            workspaceContext: {
              workflowName: workflow.name,
              triggerSource: "manual",
            },
            extraInstructions: [
              t("aiAssistant.page.agentWorkbench.workflows.manualInstruction"),
            ],
          },
        });
        void refreshManagedQuota();
      } catch (error: any) {
        message.error(error?.message || t("aiAssistant.chat.sendFailed"));
        void refreshManagedQuota();
        if (reservedAgentRunId) {
          void aiApi.updateAgentRun(reservedAgentRunId, {
            status: "failed",
            error: error?.message || t("aiAssistant.chat.sendFailed"),
            completed_at: new Date().toISOString(),
          });
        }
        if (startedStreamId) {
          releaseManagedQuotaRequest(startedStreamId);
          void failAssistantRun(
            startedStreamId,
            error?.message || t("aiAssistant.chat.sendFailed"),
          );
        }
      }
    },
    [
      armThreadStickyFollow,
      beginManagedQuotaRun,
      clearPendingImageAttachments,
      createConversationIfNeeded,
      failAssistantRun,
      hasManagedGeneralAi,
      isFloatingVariant,
      navigate,
      refreshManagedQuota,
      registerAssistantRun,
      resolveRequestTarget,
      startAssistantExecution,
      t,
    ],
  );

  const resumeAgentRunExecution = useCallback(
    async (run: AiAgentRun, approvalContext: Record<string, unknown> = {}) => {
      if (
        (run.server_profile_id &&
          run.server_profile_id !== aiMemoryScope.serverProfileId) ||
        (run.workspace_id && run.workspace_id !== aiMemoryScope.workspaceId)
      ) {
        message.error(
          t("aiAssistant.page.agentWorkbench.running.workspaceMismatch"),
        );
        return;
      }
      const prompt = t("aiAssistant.page.agentWorkbench.running.resumePrompt", {
        title: run.title || run.agent_id,
        goal: resolveRunPrompt(run),
      });
      let startedStreamId: string | null = null;
      try {
        const requestMode: AiGenerationMode =
          run.capability === "image" ? "image" : "chat";
        const target = await resolveRequestTarget(prompt, false, requestMode);
        if (!target) return;

        const { provider, model: requestModel } = target;
        const secret = hasManagedGeneralAi
          ? { configured: true }
          : await rendererIpc.getProviderSecretStatus(provider.id);
        if (!secret?.configured) {
          message.warning(t("aiAssistant.chat.apiKeyRequired"));
          setSelectedProviderId(provider.id);
          setSelectedModel(requestModel);
          navigate(config.routeKeys.settings.path, {
            state: {
              settingsCategory: "ai",
            },
          });
          return;
        }

        const nextStreamId = createAssistantStreamId("run");
        startedStreamId = nextStreamId;
        if (
          !beginManagedQuotaRun(
            getAiCapabilityQuotaKey(requestMode === "image" ? "image" : "chat"),
            nextStreamId,
          )
        ) {
          startedStreamId = null;
          return;
        }

        const conversation = run.conversation_id
          ? await aiApi.getConversation(run.conversation_id).catch(() => null)
          : null;
        const targetConversation =
          conversation ||
          (await createConversationIfNeeded(
            prompt,
            provider,
            requestMode,
            requestModel,
            { forceNew: true },
          ));
        const userMessage = await aiApi.createMessage({
          conversation_id: targetConversation.id,
          role: "user",
          content: prompt,
          status: "completed",
          provider_id: provider.id,
          model: requestModel,
          metadata: {
            resumedAgentRunId: run.id,
            workflowId: run.workflow_id,
            workflowRunId: run.workflow_run_id,
          },
        });
        const assistantMessage = await aiApi.createMessage({
          conversation_id: targetConversation.id,
          role: "assistant",
          content: "",
          status: requestMode === "image" ? "pending" : "streaming",
          provider_id: provider.id,
          model: requestModel,
          metadata: {
            resumedAgentRunId: run.id,
            workflowId: run.workflow_id,
            workflowRunId: run.workflow_run_id,
          },
        });

        setCurrentConversation(targetConversation);
        pendingAssistantRef.current = assistantMessage;
        armThreadStickyFollow();
        setMessages((current) =>
          mergeAiMessagesById(
            targetConversation.id === currentConversation?.id
              ? [...current, userMessage, assistantMessage]
              : [
                  ...(targetConversation.messages || []),
                  userMessage,
                  assistantMessage,
                ],
          ),
        );
        setDraft("");
        setQuotedMessage(null);
        clearPendingImageAttachments();
        setMode(requestMode);
        setStreamingStatus(requestMode === "image" ? "image" : "streaming");
        registerAssistantRun({
          streamId: nextStreamId,
          conversationId: targetConversation.id,
          assistantMessageId: assistantMessage.id,
          kind: requestMode === "image" ? "image" : "chat",
          providerId: provider.id,
          model: requestModel,
          prompt,
          agentRunId: run.id,
        });
        setStreamId(nextStreamId);
        if (!isFloatingVariant) {
          navigate(config.routeKeys.aiAssistantChat.path);
        }
        await startAssistantExecution({
          streamId: nextStreamId,
          conversationId: targetConversation.id,
          provider,
          model: requestModel,
          requestMode,
          prompt,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            {
              role: "user",
              content: prompt,
            },
          ],
          metadata: {
            ...(run.metadata || {}),
            ...approvalContext,
            existingAgentRunId: run.id,
            backgroundRun: run.trigger_source === "background",
            workflowId: run.workflow_id || undefined,
            workflowRunId: run.workflow_run_id || undefined,
            budget: run.budget || {},
            workspaceContext: {
              resumedAgentRunId: run.id,
              triggerSource: run.trigger_source,
            },
          },
        });
        void refreshManagedQuota();
      } catch (error: any) {
        message.error(error?.message || t("aiAssistant.chat.sendFailed"));
        void refreshManagedQuota();
        void aiApi.updateAgentRun(run.id, {
          status: "failed",
          error: error?.message || t("aiAssistant.chat.sendFailed"),
          completed_at: new Date().toISOString(),
        });
        if (startedStreamId) {
          releaseManagedQuotaRequest(startedStreamId);
          void failAssistantRun(
            startedStreamId,
            error?.message || t("aiAssistant.chat.sendFailed"),
          );
        }
      }
    },
    [
      armThreadStickyFollow,
      beginManagedQuotaRun,
      clearPendingImageAttachments,
      createConversationIfNeeded,
      currentConversation?.id,
      failAssistantRun,
      hasManagedGeneralAi,
      aiMemoryScope,
      isFloatingVariant,
      navigate,
      refreshManagedQuota,
      registerAssistantRun,
      resolveRequestTarget,
      startAssistantExecution,
      t,
    ],
  );

  const openAgentRunResult = useCallback(
    async (run: AiAgentRun) => {
      if (!run.conversation_id) return;
      await openConversation(run.conversation_id, { jumpToBottom: true });
    },
    [openConversation],
  );

  const openBusinessEditRecord = useCallback(
    async (draft: AiBusinessEditDraftSummary & Record<string, any>) => {
      const entityType = String(draft.entity_type || draft.entityType || "");
      const route = businessEditEntityRoutes[entityType];
      if (!route) return;
      const applyResult = draft.apply_result || draft.applyResult || {};
      const entityId =
        applyResult.affectedEntityId ||
        applyResult.affected_entity_id ||
        draft.entity_id ||
        draft.entityId ||
        "";
      const search = entityId
        ? `?recordId=${encodeURIComponent(String(entityId))}`
        : "";
      navigate(`${route}${search}`);
    },
    [navigate],
  );

  const decideApprovalNotice = useCallback(
    async (
      status: "approved" | "rejected",
      scope: "once" | "run" | "workflow" = "once",
    ) => {
      if (!pendingApprovalNotice) return;
      const approval = pendingApprovalNotice;
      const action = status === "rejected" ? "reject" : scope;
      setApprovalNoticeAction(action);
      try {
        await aiApi.decideAgentApproval(approval.id, {
          status,
          scope,
        });
        const approvalKind =
          typeof approval.metadata?.approvalKind === "string"
            ? approval.metadata.approvalKind
            : "";
        const businessEditDraftId =
          typeof approval.metadata?.businessEditDraftId === "string"
            ? approval.metadata.businessEditDraftId
            : null;
        if (approvalKind === "ui-business-draft-apply") {
          clearApprovalNotice(approval.id);
          if (status === "approved") {
            if (!businessEditDraftId) {
              throw new Error(
                t(
                  "aiAssistant.page.agentWorkbench.approvalModal.draftApplyMissing",
                ),
              );
            }
            try {
              const result = await aiApi.applyBusinessEditDraft(
                businessEditDraftId,
                {
                  approvalId: approval.id,
                },
              );
              await notifyBusinessEditApplied({
                draftId: businessEditDraftId,
                affectedEntityType:
                  result?.applyResult?.affectedEntityType ||
                  result?.draft?.apply_result?.affectedEntityType ||
                  result?.draft?.entity_type ||
                  result?.draft?.entityType ||
                  null,
                affectedEntityId:
                  result?.applyResult?.affectedEntityId ||
                  result?.draft?.apply_result?.affectedEntityId ||
                  result?.draft?.entity_id ||
                  result?.draft?.entityId ||
                  null,
              });
            } catch (error) {
              const latestDraft = businessEditDraftId
                ? await aiApi
                    .getBusinessEditDraft(businessEditDraftId)
                    .catch(() => null)
                : null;
              if (latestDraft) {
                await notifyBusinessEditApplied({
                  draftId: businessEditDraftId,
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
              throw error;
            }
          }
          message.success(
            t(
              status === "approved"
                ? "aiAssistant.page.agentWorkbench.approvalModal.approved"
                : "aiAssistant.page.agentWorkbench.approvalModal.rejected",
            ),
          );
          return;
        }
        clearApprovalNotice(approval.id);
        const shouldResume =
          status === "approved" || approval.metadata?.approvalKind !== "plan";
        if (shouldResume) {
          const run = await aiApi.getAgentRun(approval.run_id);
          if (
            run.status === "queued" ||
            run.status === "waiting_confirmation"
          ) {
            await resumeAgentRunExecution(
              run,
              status === "approved"
                ? {
                    approvalId: approval.id,
                    approvedToolId: approval.tool_id || undefined,
                    approvalScope: scope,
                  }
                : {
                    rejectedApprovalId: approval.id,
                    rejectedToolId: approval.tool_id || undefined,
                    rejectedToolObservation:
                      approval.decision_note ||
                      t(
                        "aiAssistant.page.agentWorkbench.approvalModal.rejectedObservation",
                      ),
                  },
            );
          }
        }
        message.success(
          t(
            status === "approved"
              ? "aiAssistant.page.agentWorkbench.approvalModal.approved"
              : "aiAssistant.page.agentWorkbench.approvalModal.rejected",
          ),
        );
      } catch (error: any) {
        message.error(
          error?.message ||
            t("aiAssistant.page.agentWorkbench.approvalModal.failed"),
        );
      } finally {
        setApprovalNoticeAction(null);
      }
    },
    [clearApprovalNotice, pendingApprovalNotice, resumeAgentRunExecution, t],
  );

  const pendingApprovalScopes = useMemo(
    () => getAgentApprovalScopes(pendingApprovalNotice),
    [pendingApprovalNotice],
  );

  useEffect(() => {
    if (isOfflineUser || Object.keys(activeAssistantRuns).length > 0) {
      return undefined;
    }

    let disposed = false;
    const pickQueuedWorkflowRun = async () => {
      try {
        const result = await aiApi.listAgentRuns({
          status: "queued",
          limit: 8,
        });
        if (disposed || Object.keys(activeAssistantRuns).length > 0) return;
        const nextRun = result.data.find((run) => {
          if (queuedWorkflowAutoRunIdsRef.current.has(run.id)) return false;
          const metadata = run.metadata || {};
          return (
            metadata.queuedForAgentRuntime === true &&
            (run.trigger_source === "workflow" ||
              run.trigger_source === "event") &&
            (!run.server_profile_id ||
              run.server_profile_id === aiMemoryScope.serverProfileId) &&
            (!run.workspace_id ||
              run.workspace_id === aiMemoryScope.workspaceId)
          );
        });
        if (!nextRun) return;
        queuedWorkflowAutoRunIdsRef.current.add(nextRun.id);
        await resumeAgentRunExecution(nextRun);
      } catch (error) {
        console.warn("[AI] Failed to pick queued workflow Agent Run", error);
      }
    };

    void pickQueuedWorkflowRun();
    const intervalId = window.setInterval(() => {
      void pickQueuedWorkflowRun();
    }, 30_000);

    return () => {
      disposed = true;
      window.clearInterval(intervalId);
    };
  }, [
    activeAssistantRuns,
    aiMemoryScope.serverProfileId,
    aiMemoryScope.workspaceId,
    isOfflineUser,
    resumeAgentRunExecution,
  ]);

  const startTranslationExecution = useCallback(
    async ({
      streamId,
      conversationId,
      provider,
      model,
      sourceText,
      sourceLanguage,
      targetLanguage,
    }: {
      streamId: string;
      conversationId: string;
      provider: AiProviderConfig;
      model: string;
      sourceText: string;
      sourceLanguage: TranslationLanguage | string | null;
      targetLanguage: TranslationLanguage;
    }) => {
      const memoryEntries = await loadActiveMemoryPromptEntries(aiMemoryScope);
      await startAiExecution({
        request: {
          streamId,
          mode: "auto",
          agentId: "translation-agent",
          capability: "translation",
          conversationId,
          provider,
          preferredModel: model,
          prompt: sourceText,
          messages: buildTranslationExecutionMessages({
            sourceText,
            sourceLanguage,
            targetLanguage,
          }),
          metadata: {
            source: "ai-assistant-translation",
            sourceLanguage: sourceLanguage || "auto",
            targetLanguage,
            promptVersion: TRANSLATION_PROMPT_VERSION,
            ...(memoryEntries.length ? { memoryEntries } : {}),
          },
        },
        channel: "translation",
        onUsageRecord: (usageRecordId) => {
          attachUsageRecord(streamId, usageRecordId);
        },
        onAgentRunRecord: (agentRunId) => {
          attachAgentRunRecord(streamId, agentRunId);
        },
      });
    },
    [aiMemoryScope, attachAgentRunRecord, attachUsageRecord],
  );

  const submitTranslation = useCallback(
    async (overridePrompt?: string) => {
      const pendingAttachments = pendingImageAttachmentsRef.current;
      const sourceText = (overridePrompt ?? draft).trim();
      if (isCurrentConversationRunning) {
        return;
      }
      if (!sourceText) {
        if (pendingAttachments.length > 0) {
          message.warning(t("translationAgent.errors.textRequired"));
        }
        return;
      }
      if (!selectedTranslationProvider || !selectedTranslationModel) {
        message.warning(t("translationAgent.errors.modelRequired"));
        return;
      }
      if (pendingAttachments.length > 0) {
        message.info(t("translationAgent.messages.attachmentsTextOnly"));
      }

      let startedStreamId: string | null = null;
      let nextStreamId: string | null = null;
      const targetLanguage = translationTargetTouched
        ? translationTargetLanguageRef.current
        : resolveDefaultTargetLanguage(
            sourceText,
            translationSettingsRef.current,
          );
      const sourceLanguage = detectSourceLanguage(sourceText);
      setTranslationTargetLanguage(targetLanguage);

      try {
        const secret = hasManagedGeneralAi
          ? { configured: true }
          : await rendererIpc.getProviderSecretStatus(
              selectedTranslationProvider.id,
            );
        if (!secret?.configured) {
          message.warning(t("aiAssistant.chat.apiKeyRequired"));
          setSelectedProviderId(selectedTranslationProvider.id);
          setSelectedModel(selectedTranslationModel);
          navigate(config.routeKeys.settings.path, {
            state: {
              settingsCategory: "ai",
            },
          });
          return;
        }

        const cachedTranslation = translationSettingsRef.current.cacheEnabled
          ? await translationApi.lookupCache({
              source_text: sourceText,
              source_language: sourceLanguage,
              target_language: targetLanguage,
              provider_id: selectedTranslationProvider.id,
              model: selectedTranslationModel,
              prompt_version: TRANSLATION_PROMPT_VERSION,
            })
          : null;
        if (!(cachedTranslation?.hit && cachedTranslation.data)) {
          nextStreamId = createAssistantStreamId("translation");
          startedStreamId = nextStreamId;
          if (!beginManagedQuotaRun("ai_translation", nextStreamId)) {
            startedStreamId = null;
            return;
          }
        }

        const conversation = await createConversationIfNeeded(
          sourceText,
          selectedTranslationProvider,
          "translation",
          selectedTranslationModel,
        );
        const userMessage = await aiApi.createMessage({
          conversation_id: conversation.id,
          role: "user",
          content: sourceText,
          status: "completed",
          provider_id: selectedTranslationProvider.id,
          model: selectedTranslationModel,
          metadata: {
            translation: {
              sourceLanguage,
              targetLanguage,
              promptVersion: TRANSLATION_PROMPT_VERSION,
            },
            ...(pendingAttachments.length > 0
              ? { attachmentCount: pendingAttachments.length }
              : {}),
          },
        });
        const userAssets =
          pendingAttachments.length > 0
            ? await Promise.all(
                pendingAttachments.map((attachment) =>
                  aiApi.uploadAsset({
                    conversation_id: conversation.id,
                    message_id: userMessage.id,
                    file: attachment.file,
                    file_name: attachment.fileName,
                    mime_type: attachment.mimeType,
                    prompt: sourceText,
                    provider_id: selectedTranslationProvider.id,
                    model: selectedTranslationModel,
                    metadata: {
                      source: attachment.source,
                      size: attachment.size,
                      originalName: attachment.file.name || attachment.fileName,
                    },
                  }),
                ),
              )
            : [];
        const userMessageWithAssets =
          userAssets.length > 0
            ? { ...userMessage, assets: userAssets }
            : userMessage;

        if (cachedTranslation?.hit && cachedTranslation.data) {
          const assistantMessage = await aiApi.createMessage({
            conversation_id: conversation.id,
            role: "assistant",
            content: cachedTranslation.data.translated_text,
            status: "completed",
            provider_id: selectedTranslationProvider.id,
            model: selectedTranslationModel,
            metadata: {
              translation: {
                sourceLanguage,
                targetLanguage,
                promptVersion: TRANSLATION_PROMPT_VERSION,
                fromCache: true,
              },
            },
          });
          armThreadStickyFollow();
          setMessages((current) => [
            ...current,
            userMessageWithAssets,
            assistantMessage,
          ]);
          setDraft("");
          clearPendingImageAttachments();
          setStreamingStatus("idle");
          void persistTranslationTargetLanguage(targetLanguage);
          void loadConversations();
          return;
        }

        if (!nextStreamId) return;
        const assistantMessage = await aiApi.createMessage({
          conversation_id: conversation.id,
          role: "assistant",
          content: "",
          status: "streaming",
          provider_id: selectedTranslationProvider.id,
          model: selectedTranslationModel,
          metadata: {
            translation: {
              sourceLanguage,
              targetLanguage,
              promptVersion: TRANSLATION_PROMPT_VERSION,
              fromCache: false,
            },
          },
        });
        pendingAssistantRef.current = assistantMessage;
        armThreadStickyFollow();
        setMessages((current) => [
          ...current,
          userMessageWithAssets,
          assistantMessage,
        ]);
        setDraft("");
        clearPendingImageAttachments();
        setStreamingStatus("streaming");
        void persistTranslationTargetLanguage(targetLanguage);
        registerAssistantRun({
          streamId: nextStreamId,
          conversationId: conversation.id,
          assistantMessageId: assistantMessage.id,
          kind: "translation",
          providerId: selectedTranslationProvider.id,
          model: selectedTranslationModel,
          prompt: sourceText,
          translation: {
            sourceText,
            sourceLanguage,
            targetLanguage,
            provider: selectedTranslationProvider,
            model: selectedTranslationModel,
            cacheEnabled: translationSettingsRef.current.cacheEnabled,
            cacheMaxEntries: translationSettingsRef.current.cacheMaxEntries,
          },
        });
        setStreamId(nextStreamId);
        await startTranslationExecution({
          streamId: nextStreamId,
          conversationId: conversation.id,
          provider: selectedTranslationProvider,
          model: selectedTranslationModel,
          sourceText,
          sourceLanguage,
          targetLanguage,
        });
        void refreshManagedQuota();
      } catch (error: any) {
        message.error(error?.message || t("translationAgent.errors.failed"));
        void refreshManagedQuota();
        pendingAssistantRef.current = null;
        setStreamingStatus("error");
        if (startedStreamId) {
          releaseManagedQuotaRequest(startedStreamId);
          void failAssistantRun(
            startedStreamId,
            error?.message || t("translationAgent.errors.failed"),
          );
        } else {
          setStreamId(null);
        }
      }
    },
    [
      armThreadStickyFollow,
      clearPendingImageAttachments,
      beginManagedQuotaRun,
      createConversationIfNeeded,
      draft,
      failAssistantRun,
      hasManagedGeneralAi,
      isCurrentConversationRunning,
      loadConversations,
      navigate,
      persistTranslationTargetLanguage,
      registerAssistantRun,
      refreshManagedQuota,
      selectedTranslationModel,
      selectedTranslationProvider,
      startTranslationExecution,
      t,
      translationTargetTouched,
    ],
  );

  const submitPrompt = useCallback(
    async (
      overridePrompt?: string,
      options: {
        forceMode?: AiGenerationMode;
        forceNewConversation?: boolean;
        navigateToChat?: boolean;
        closeImageEditorOnSubmit?: boolean;
        backgroundRun?: boolean;
      } = {},
    ) => {
      if (hasNoEnabledModel) {
        return;
      }
      if (workspaceMode === "translation") {
        await submitTranslation(overridePrompt);
        return;
      }
      const pendingAttachments = pendingImageAttachmentsRef.current;
      const promptText = (overridePrompt ?? draft).trim();
      const prompt =
        promptText ||
        (pendingAttachments.length > 0
          ? t("aiAssistant.chat.imageAttachmentPrompt")
          : "");
      if (
        (!prompt && pendingAttachments.length === 0) ||
        isCurrentConversationRunning
      ) {
        return;
      }

      let startedStreamId: string | null = null;
      try {
        setAgentWorkbenchTab(null);
        const requestAttachments: AiInputAttachment[] =
          pendingAttachments.length > 0
            ? await Promise.all(
                pendingAttachments.map(async (attachment) => ({
                  mimeType: attachment.mimeType,
                  data: await fileToBase64Data(attachment.file),
                  fileName: attachment.fileName,
                })),
              )
            : [];
        const target = await resolveRequestTarget(
          prompt,
          requestAttachments.length > 0,
          options.forceMode,
        );
        if (!target) return;

        const { provider, model: requestModel, mode: requestMode } = target;
        const quotaKey = getAiCapabilityQuotaKey(
          requestMode === "image" ? "image" : "chat",
        );
        const secret = hasManagedGeneralAi
          ? { configured: true }
          : await rendererIpc.getProviderSecretStatus(provider.id);
        if (!secret?.configured) {
          message.warning(t("aiAssistant.chat.apiKeyRequired"));
          setSelectedProviderId(provider.id);
          setSelectedModel(requestModel);
          setMode(requestMode);
          navigate(config.routeKeys.settings.path, {
            state: {
              settingsCategory: "ai",
            },
          });
          return;
        }
        const nextStreamId = createAssistantStreamId();
        startedStreamId = nextStreamId;
        if (!beginManagedQuotaRun(quotaKey, nextStreamId)) {
          startedStreamId = null;
          return;
        }
        const quote = quotedMessage;
        setSelectedProviderId(provider.id);
        setSelectedModel(requestModel);
        setMode(requestMode);
        const conversation = await createConversationIfNeeded(
          prompt,
          provider,
          requestMode,
          requestModel,
          { forceNew: options.forceNewConversation },
        );
        const userMessage = await aiApi.createMessage({
          conversation_id: conversation.id,
          role: "user",
          content: prompt,
          status: "completed",
          provider_id: provider.id,
          model: requestModel,
          metadata: {
            ...(requestAttachments.length > 0
              ? { attachmentCount: requestAttachments.length }
              : {}),
            ...(quote ? { quote } : {}),
          },
        });
        const explicitMemory = extractExplicitMemoryCandidate(prompt);
        if (explicitMemory) {
          void aiApi
            .createMemoryEntry({
              workspace_id: aiMemoryScope.workspaceId,
              server_profile_id: aiMemoryScope.serverProfileId,
              category: "user_preference",
              status: "candidate",
              content_text: explicitMemory,
              source_type: "message",
              source_id: userMessage.id,
              conversation_id: conversation.id,
              message_id: userMessage.id,
              sensitivity: "normal",
              tags: ["explicit"],
            })
            .catch((error) => {
              console.warn("[AI] Failed to create memory candidate", error);
            });
        }
        const userAssets =
          pendingAttachments.length > 0
            ? await Promise.all(
                pendingAttachments.map((attachment) =>
                  aiApi.uploadAsset({
                    conversation_id: conversation.id,
                    message_id: userMessage.id,
                    file: attachment.file,
                    file_name: attachment.fileName,
                    mime_type: attachment.mimeType,
                    prompt,
                    provider_id: provider.id,
                    model: requestModel,
                    metadata: {
                      source: attachment.source,
                      size: attachment.size,
                      originalName: attachment.file.name || attachment.fileName,
                    },
                  }),
                ),
              )
            : [];
        const userMessageWithAssets =
          userAssets.length > 0
            ? { ...userMessage, assets: userAssets }
            : userMessage;
        const assistantMessage = await aiApi.createMessage({
          conversation_id: conversation.id,
          role: "assistant",
          content: "",
          status: requestMode === "image" ? "pending" : "streaming",
          provider_id: provider.id,
          model: requestModel,
        });
        pendingAssistantRef.current = assistantMessage;
        armThreadStickyFollow();
        setMessages((current) => [
          ...current,
          userMessageWithAssets,
          assistantMessage,
        ]);
        setDraft("");
        setQuotedMessage(null);
        clearPendingImageAttachments();
        setStreamingStatus(requestMode === "image" ? "image" : "streaming");
        registerAssistantRun({
          streamId: nextStreamId,
          conversationId: conversation.id,
          assistantMessageId: assistantMessage.id,
          kind: requestMode === "image" ? "image" : "chat",
          providerId: provider.id,
          model: requestModel,
          prompt,
        });
        setStreamId(nextStreamId);
        if (options.closeImageEditorOnSubmit) {
          setImageViewer(null);
        }
        if (options.navigateToChat && !isFloatingVariant) {
          navigate(config.routeKeys.aiAssistantChat.path);
        }
        await startAssistantExecution({
          streamId: nextStreamId,
          conversationId: conversation.id,
          provider,
          model: requestModel,
          requestMode,
          prompt,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            ...messagesRef.current
              .filter(
                (item) => item.role === "user" || item.role === "assistant",
              )
              .map(toStreamMessage),
            {
              role: "user",
              content: buildPromptWithQuote(prompt, quote),
              attachments: requestAttachments,
            },
          ],
          metadata: options.backgroundRun ? { backgroundRun: true } : undefined,
        });
        void refreshManagedQuota();
      } catch (error: any) {
        message.error(error?.message || t("aiAssistant.chat.sendFailed"));
        void refreshManagedQuota();
        setStreamingStatus("error");
        if (startedStreamId) {
          releaseManagedQuotaRequest(startedStreamId);
          void failAssistantRun(
            startedStreamId,
            error?.message || t("aiAssistant.chat.sendFailed"),
          );
        } else {
          setStreamId(null);
        }
      }
    },
    [
      armThreadStickyFollow,
      aiMemoryScope,
      createConversationIfNeeded,
      clearPendingImageAttachments,
      beginManagedQuotaRun,
      draft,
      failAssistantRun,
      hasNoEnabledModel,
      hasManagedGeneralAi,
      isFloatingVariant,
      isCurrentConversationRunning,
      navigate,
      quotedMessage,
      registerAssistantRun,
      resolveRequestTarget,
      refreshManagedQuota,
      startAssistantExecution,
      submitTranslation,
      t,
      workspaceMode,
    ],
  );

  useEffect(() => {
    if (
      !initialPrompt ||
      initialConversationId ||
      draftSubmittedRef.current ||
      loading
    ) {
      return;
    }
    draftSubmittedRef.current = true;
    void submitPrompt(initialPrompt);
  }, [initialConversationId, initialPrompt, loading, submitPrompt]);

  useEffect(() => {
    if (!renamingConversation) return;
    const focusTimer = window.setTimeout(() => {
      renameInputRef.current?.focus({ cursor: "all" });
    }, 0);
    return () => window.clearTimeout(focusTimer);
  }, [renamingConversation]);

  const stopStream = async () => {
    const runningRun = currentAssistantRun;
    const targetStreamId = runningRun?.streamId || streamId;
    if (!targetStreamId) return;
    if (runningRun?.kind === "translation") {
      await rendererIpc.cancelTranslationStream(targetStreamId);
      return;
    }
    await rendererIpc.cancelAiStream(targetStreamId);
  };

  const renameConversation = (conversation: AiConversation) => {
    skipNextRenameBlurRef.current = false;
    setRenamingConversation(conversation);
    setRenameTitleDraft(conversation.title || "");
  };

  const closeRenameConversation = (force = false) => {
    if (force) {
      skipNextRenameBlurRef.current = true;
      setRenamingConversation(null);
      setRenameTitleDraft("");
      return;
    }
    if (isRenamingConversation) return;
    setRenamingConversation(null);
    setRenameTitleDraft("");
  };

  const submitRenameConversation = async (
    options: { cancelOnEmpty?: boolean } = {},
  ) => {
    if (skipNextRenameBlurRef.current) {
      skipNextRenameBlurRef.current = false;
      return;
    }

    if (!renamingConversation || renameRequestPendingRef.current) return;
    const nextTitle = renameTitleDraft.trim();
    if (!nextTitle) {
      if (options.cancelOnEmpty) {
        closeRenameConversation();
        return;
      }
      message.warning(t("aiAssistant.chat.renameEmpty"));
      renameInputRef.current?.focus({ cursor: "all" });
      return;
    }

    if (nextTitle === renamingConversation.title) {
      closeRenameConversation();
      return;
    }

    try {
      renameRequestPendingRef.current = true;
      setIsRenamingConversation(true);
      const updated = await aiApi.updateConversation(renamingConversation.id, {
        title: nextTitle,
      });
      setConversations((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      if (currentConversation?.id === updated.id) {
        setCurrentConversation(updated);
      }
      setRenamingConversation(null);
      setRenameTitleDraft("");
    } catch (error: any) {
      message.error(error?.message || t("aiAssistant.chat.renameFailed"));
    } finally {
      renameRequestPendingRef.current = false;
      setIsRenamingConversation(false);
    }
  };

  const togglePinConversation = async (conversation: AiConversation) => {
    try {
      const nextMetadata = { ...(conversation.metadata || {}) };
      if (isConversationPinned(conversation)) {
        delete nextMetadata.pinnedAt;
      } else {
        nextMetadata.pinnedAt = new Date().toISOString();
      }

      const updated = await aiApi.updateConversation(conversation.id, {
        metadata: nextMetadata,
      });
      setConversations((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      if (currentConversation?.id === updated.id) {
        setCurrentConversation(updated);
      }
    } catch (error: any) {
      message.error(error?.message || t("aiAssistant.chat.pinFailed"));
    }
  };

  const handleHistoryItemKeyDown = (
    event: ReactKeyboardEvent<HTMLElement>,
    conversationId: string,
  ) => {
    if (renamingConversation) return;
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    void openConversation(conversationId);
  };

  const deleteConversation = async (conversation: AiConversation) => {
    await aiApi.deleteConversation(conversation.id);
    setConversations((current) =>
      current.filter((item) => item.id !== conversation.id),
    );
    if (currentConversation?.id === conversation.id) {
      startNewConversation();
    }
  };

  const openSidebar = () => {
    setIsSidebarExpanded(true);
  };

  const openSearchModal = () => {
    setIsSearchModalOpen(true);
    setShouldFocusSearch(true);
  };

  const handleSidebarAction = (actionKey: SidebarActionKey) => {
    if (actionKey === "newChat") {
      setAgentWorkbenchTab(null);
      if (isImageHomeMode) {
        switchWorkspaceMode("chat");
        return;
      }
      startNewConversation({ skipAutoOpen: true });
      return;
    }

    if (actionKey === "search") {
      openSearchModal();
      return;
    }

    if (actionKey === "image") {
      setAgentWorkbenchTab(null);
      switchWorkspaceMode("image");
      return;
    }

    if (actionKey === "agentRuns") {
      setAgentWorkbenchTab("runs");
      setMode("chat");
      if (isFloatingVariant) {
        onWorkspaceModeChange?.("chat");
      } else if (
        location.pathname !== config.routeKeys.aiAssistantAgents.path
      ) {
        navigate(config.routeKeys.aiAssistantAgents.path);
      }
      return;
    }

    if (actionKey === "switchMode") {
      setAgentWorkbenchTab(null);
      switchWorkspaceMode(isTranslationMode ? "chat" : "translation");
      return;
    }

    if (actionKey === "plugins") {
      navigate(config.routeKeys.discover.path);
      return;
    }
  };

  const startSidebarResize = (
    event: ReactMouseEvent<HTMLDivElement, MouseEvent>,
  ) => {
    if (!isSidebarExpanded) {
      return;
    }

    event.preventDefault();
    resizeStartXRef.current = event.clientX;
    resizeStartWidthRef.current = latestSidebarWidthRef.current;
    setIsResizingSidebar(true);
  };

  const handleStageMouseMove = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (!isSidebarExpanded) {
      return;
    }

    const sidebarEdgeX =
      sidebarSideRef.current?.getBoundingClientRect().right ??
      event.currentTarget.getBoundingClientRect().left +
        AI_ASSISTANT_STAGE_SIDE_INSET +
        latestSidebarWidthRef.current;
    const shouldShowEdgeControl =
      Math.abs(event.clientX - sidebarEdgeX) <=
      AI_ASSISTANT_SIDEBAR_EDGE_HOVER_RANGE;

    setIsSidebarEdgeHovered((current) =>
      current === shouldShowEdgeControl ? current : shouldShowEdgeControl,
    );
  };

  const handleStageMouseLeave = () => {
    setIsSidebarEdgeHovered(false);
  };

  const applyCardPrompt = (card: AiAssistantCard) => {
    const prompt = t(`aiAssistant.page.cards.${card.promptKey}.description`);
    setDraft(prompt);
    composerInputRef.current?.focus();
  };

  const applyImagePreset = (prompt: string) => {
    setDraft(prompt);
  };

  const submitImageHomePrompt = () =>
    submitPrompt(undefined, {
      forceMode: "image",
      forceNewConversation: true,
      navigateToChat: true,
    });

  const getClosestAssistantMessage = (node: Node | null) => {
    const element =
      node instanceof Element
        ? node
        : node?.parentNode instanceof Element
          ? node.parentNode
          : null;
    const messageElement = element?.closest<HTMLElement>(
      ".ai-assistant-message--assistant",
    );
    if (!messageElement?.dataset.messageId) return null;
    return messageElement;
  };

  const syncSelectionToolbar = useCallback(() => {
    window.requestAnimationFrame(() => {
      const selection = window.getSelection();
      const selectedText = selection?.toString().trim() || "";
      if (!selection || selection.rangeCount === 0 || !selectedText) {
        setSelectionToolbar(null);
        return;
      }

      const anchorMessage = getClosestAssistantMessage(selection.anchorNode);
      const focusMessage = getClosestAssistantMessage(selection.focusNode);
      const messageId = anchorMessage?.dataset.messageId;
      if (
        !anchorMessage ||
        !focusMessage ||
        anchorMessage !== focusMessage ||
        !messageId
      ) {
        setSelectionToolbar(null);
        return;
      }

      const threadElement = messageListRef.current;
      if (!threadElement || !threadElement.contains(anchorMessage)) {
        setSelectionToolbar(null);
        return;
      }

      const range = selection.getRangeAt(0);
      const rect =
        range.getBoundingClientRect() || range.getClientRects().item(0);
      if (!rect || (rect.width === 0 && rect.height === 0)) {
        setSelectionToolbar(null);
        return;
      }

      const toolbarWidth = 156;
      const x = Math.min(
        window.innerWidth - toolbarWidth / 2 - 10,
        Math.max(toolbarWidth / 2 + 10, rect.left + rect.width / 2),
      );
      const y = Math.max(54, rect.top - 10);
      setSelectionToolbar({
        messageId,
        content: selectedText,
        x,
        y,
      });
    });
  }, []);

  const handleThreadSelectionMouseUp = () => {
    syncSelectionToolbar();
  };

  const handleThreadSelectionKeyUp = (
    event: ReactKeyboardEvent<HTMLElement>,
  ) => {
    if (
      event.key === "Shift" ||
      event.key.startsWith("Arrow") ||
      event.key === "Home" ||
      event.key === "End"
    ) {
      syncSelectionToolbar();
    }
  };

  const copyMessageContent = async (content: string) => {
    if (!content) return;

    try {
      await navigator.clipboard.writeText(content);
      message.success(t("aiAssistant.chat.copied"));
      return;
    } catch {
      try {
        const result = await rendererIpc.copyTranslationResult(content);
        if (!result?.success) {
          throw new Error("electron clipboard copy failed");
        }
        message.success(t("aiAssistant.chat.copied"));
      } catch {
        message.error(t("aiAssistant.chat.copyFailed"));
      }
    }
  };

  const getMessageSelectionContent = (messageId: string) => {
    const currentSelection = window.getSelection();
    const selectedContent = currentSelection?.toString().trim() || "";
    if (currentSelection && !currentSelection.isCollapsed && selectedContent) {
      const getMessageElement = (node: Node | null) => {
        if (!node) return null;
        const element =
          node instanceof Element ? node : node.parentElement || null;
        return element?.closest<HTMLElement>("[data-message-id]") || null;
      };
      const anchorMessage = getMessageElement(currentSelection.anchorNode);
      const focusMessage = getMessageElement(currentSelection.focusNode);
      if (
        anchorMessage?.dataset.messageId === messageId ||
        focusMessage?.dataset.messageId === messageId
      ) {
        return selectedContent;
      }
    }

    return selectionToolbar?.messageId === messageId
      ? selectionToolbar.content.trim()
      : "";
  };

  const copyMessageOrSelection = async (messageId: string, content: string) => {
    const selectedContent = getMessageSelectionContent(messageId);
    await copyMessageContent(selectedContent || content);
    if (selectedContent) {
      setSelectionToolbar(null);
      window.getSelection()?.removeAllRanges();
    }
  };

  const copyImageFromUrl = async (imageUrl: string, mimeType?: string) => {
    try {
      const response = await fetch(imageUrl);
      if (!response.ok) {
        throw new Error("image fetch failed");
      }
      const blob = await response.blob();
      const clipboard = navigator.clipboard as Clipboard & {
        write?: (items: ClipboardItem[]) => Promise<void>;
      };

      if (clipboard.write && typeof ClipboardItem !== "undefined") {
        await clipboard.write([
          new ClipboardItem({
            [blob.type || mimeType || "image/png"]: blob,
          }),
        ]);
      } else {
        await navigator.clipboard.writeText(imageUrl);
      }

      message.success(t("aiAssistant.chat.imageCopied"));
    } catch {
      message.error(t("aiAssistant.chat.copyFailed"));
    }
  };

  const openImageViewer = useCallback(
    (item: AiImageViewerItem, viewerMode: "preview" | "edit" = "preview") => {
      const itemIndex = imageViewerItems.findIndex(
        (viewerItem) => viewerItem.key === item.key,
      );
      setImageViewer({
        activeKey: item.key,
        fallbackIndex: itemIndex >= 0 ? itemIndex : 0,
        mode: viewerMode,
      });
      if (viewerMode === "edit") {
        setMode("image");
      }
    },
    [imageViewerItems],
  );

  const copyViewerImage = async (item: AiImageViewerItem) => {
    await copyImageFromUrl(item.src, item.mimeType);
  };

  const buildPendingImageAttachment = (
    file: File,
    source: PendingImageAttachment["source"],
    originKey?: string,
  ): PendingImageAttachment => {
    const extension = getImageExtension(file.type || "image/png");
    const fileName =
      file.name ||
      `${source === "editor" ? "edited-image" : "image"}-${Date.now()}.${extension}`;
    return {
      id: createAttachmentId(),
      file,
      fileName,
      mimeType: file.type || "image/png",
      size: file.size,
      previewUrl: URL.createObjectURL(file),
      source,
      originKey,
    };
  };

  const validatePendingImageFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      message.warning(t("aiAssistant.chat.imageOnly"));
      return false;
    }
    if (file.size > AI_ASSISTANT_ATTACHMENT_MAX_BYTES) {
      message.warning(
        t("aiAssistant.chat.imageTooLarge", {
          size: "25 MB",
        }),
      );
      return false;
    }
    return true;
  };

  const fetchViewerImageAsFile = async (
    item: AiImageViewerItem,
    fileName = item.fileName,
  ) => {
    const response = await fetch(item.src);
    if (!response.ok) {
      throw new Error("image fetch failed");
    }
    const blob = await response.blob();
    const mimeType = blob.type || item.mimeType || "image/png";
    const extension = getImageExtension(mimeType);
    const resolvedName = fileName || `image-${Date.now()}.${extension}`;
    return new File([blob], resolvedName, { type: mimeType });
  };

  const addViewerImageToInput = async (item: AiImageViewerItem) => {
    try {
      const file = await fetchViewerImageAsFile(item);
      if (!validatePendingImageFile(file)) return;
      if (
        pendingImageAttachmentsRef.current.length >=
        AI_ASSISTANT_ATTACHMENT_MAX_COUNT
      ) {
        message.warning(
          t("aiAssistant.chat.attachmentLimit", {
            count: AI_ASSISTANT_ATTACHMENT_MAX_COUNT,
          }),
        );
        return;
      }

      const attachment = buildPendingImageAttachment(file, "asset", item.key);
      setPendingImageAttachments((current) => [...current, attachment]);
      message.success(t("aiAssistant.chat.imageAddedToInput"));
      window.requestAnimationFrame(() => {
        composerInputRef.current?.focus();
      });
    } catch {
      message.error(t("aiAssistant.chat.addImageToInputFailed"));
    }
  };

  const replacePendingImageFromEditor = async (
    item: AiImageViewerItem,
    file: File,
  ) => {
    if (!validatePendingImageFile(file)) return false;

    const originKey = item.key;
    const currentAttachments = pendingImageAttachmentsRef.current;
    const replaceIndex = currentAttachments.findIndex(
      (attachment) =>
        (item.pendingAttachmentId &&
          attachment.id === item.pendingAttachmentId) ||
        attachment.originKey === originKey,
    );

    if (
      replaceIndex < 0 &&
      currentAttachments.length >= AI_ASSISTANT_ATTACHMENT_MAX_COUNT
    ) {
      message.warning(
        t("aiAssistant.chat.attachmentLimit", {
          count: AI_ASSISTANT_ATTACHMENT_MAX_COUNT,
        }),
      );
      return false;
    }

    const attachment = buildPendingImageAttachment(file, "editor", originKey);
    setPendingImageAttachments((current) => {
      const nextReplaceIndex = current.findIndex(
        (candidate) =>
          (item.pendingAttachmentId &&
            candidate.id === item.pendingAttachmentId) ||
          candidate.originKey === originKey,
      );
      if (nextReplaceIndex < 0) {
        return [...current, attachment];
      }
      const next = [...current];
      URL.revokeObjectURL(next[nextReplaceIndex].previewUrl);
      next[nextReplaceIndex] = attachment;
      return next;
    });
    message.success(t("aiAssistant.chat.editedImageReady"));
    window.requestAnimationFrame(() => {
      composerInputRef.current?.focus();
    });
    return true;
  };

  const deleteViewerImage = async (item: AiImageViewerItem) => {
    setImageViewer((current) =>
      current
        ? {
            ...current,
            fallbackIndex: Math.max(0, activeImageViewerIndex),
          }
        : current,
    );

    if (item.source === "pending" && item.pendingAttachmentId) {
      removePendingImageAttachment(item.pendingAttachmentId);
      return;
    }

    if (!item.assetId) return;

    Modal.confirm({
      title: t("aiAssistant.imageViewer.deleteConfirmTitle"),
      content: t("aiAssistant.imageViewer.deleteConfirmContent"),
      okText: t("common.actions.delete"),
      cancelText: t("common.actions.cancel"),
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await aiApi.deleteAsset(item.assetId as string);
          setImageAssets((current) =>
            current.filter((asset) => asset.id !== item.assetId),
          );
          setMessages((current) =>
            current.map((messageItem) => ({
              ...messageItem,
              assets: (messageItem.assets || []).filter(
                (asset) => asset.id !== item.assetId,
              ),
            })),
          );
          setCurrentConversation((conversation) =>
            conversation
              ? {
                  ...conversation,
                  assets: (conversation.assets || []).filter(
                    (asset) => asset.id !== item.assetId,
                  ),
                  messages: (conversation.messages || []).map(
                    (messageItem) => ({
                      ...messageItem,
                      assets: (messageItem.assets || []).filter(
                        (asset) => asset.id !== item.assetId,
                      ),
                    }),
                  ),
                }
              : conversation,
          );
          message.success(t("aiAssistant.chat.imageDeleted"));
          void loadConversations();
        } catch {
          message.error(t("aiAssistant.chat.deleteImageFailed"));
        }
      },
    });
  };

  const assetToInputAttachment = async (
    asset: AiAsset,
  ): Promise<AiInputAttachment> => {
    const response = await fetch(toAssetUrl(asset));
    if (!response.ok) {
      throw new Error("asset fetch failed");
    }
    const blob = await response.blob();
    return {
      mimeType: asset.mime_type || blob.type || "image/png",
      data: await blobToBase64Data(blob),
      fileName: asset.file_name,
    };
  };

  const startEditingMessage = (item: AiMessage) => {
    if (isCurrentConversationRunning) return;
    setEditingMessageId(item.id);
    setEditingContent(item.content);
  };

  const cancelEditingMessage = () => {
    setEditingMessageId(null);
    setEditingContent("");
  };

  const quoteAssistantMessage = (item: AiMessage, content: string) => {
    if (!content.trim()) return;

    setQuotedMessage(createMessageQuote(item, content));
    setSelectionToolbar(null);
    composerInputRef.current?.focus();
  };

  const quoteSelectedText = () => {
    if (!selectionToolbar?.content.trim()) return;

    setQuotedMessage({
      messageId: selectionToolbar.messageId,
      role: "assistant",
      content: selectionToolbar.content,
    });
    setSelectionToolbar(null);
    window.getSelection()?.removeAllRanges();
    composerInputRef.current?.focus();
  };

  const copySelectedText = async () => {
    if (!selectionToolbar?.content.trim()) return;

    await copyMessageContent(selectionToolbar.content);
    setSelectionToolbar(null);
    window.getSelection()?.removeAllRanges();
  };

  const scrollToMessage = (messageId: string) => {
    const element = document.getElementById(`ai-message-${messageId}`);
    if (!element) return;

    element.scrollIntoView({ block: "center", behavior: "smooth" });
    setHighlightedMessageId(messageId);
    window.setTimeout(() => {
      setHighlightedMessageId((current) =>
        current === messageId ? null : current,
      );
    }, 1200);
  };

  const regenerateAssistantMessage = async (item: AiMessage) => {
    if (
      item.role !== "assistant" ||
      isCurrentConversationRunning ||
      isRegeneratingMessage
    ) {
      return;
    }

    setIsRegeneratingMessage(true);
    let startedStreamId: string | null = null;
    try {
      const assistantIndex = messagesRef.current.findIndex(
        (messageItem) => messageItem.id === item.id,
      );
      if (assistantIndex <= 0) {
        message.warning(t("aiAssistant.chat.regenerateMissingPrompt"));
        return;
      }

      let userIndex = -1;
      for (let index = assistantIndex - 1; index >= 0; index -= 1) {
        if (messagesRef.current[index].role === "user") {
          userIndex = index;
          break;
        }
      }
      if (userIndex < 0) {
        message.warning(t("aiAssistant.chat.regenerateMissingPrompt"));
        return;
      }

      const userMessage = messagesRef.current[userIndex];
      const prompt = userMessage.content.trim();
      if (!prompt) {
        message.warning(t("aiAssistant.chat.regenerateMissingPrompt"));
        return;
      }

      const userAssets = userMessage.assets || [];
      const requestAttachments =
        userAssets.length > 0
          ? await Promise.all(
              userAssets.map((asset) => assetToInputAttachment(asset)),
            )
          : [];
      const target = await resolveRequestTarget(
        prompt,
        requestAttachments.length > 0,
      );
      if (!target) return;

      const { provider, model: requestModel, mode: requestMode } = target;
      const quotaKey = getAiCapabilityQuotaKey(
        requestMode === "image" ? "image" : "chat",
      );
      const secret = hasManagedGeneralAi
        ? { configured: true }
        : await rendererIpc.getProviderSecretStatus(provider.id);
      if (!secret?.configured) {
        message.warning(t("aiAssistant.chat.apiKeyRequired"));
        setSelectedProviderId(provider.id);
        setSelectedModel(requestModel);
        setMode(requestMode);
        navigate(config.routeKeys.settings.path, {
          state: {
            settingsCategory: "ai",
          },
        });
        return;
      }
      const nextStreamId = createAssistantStreamId();
      startedStreamId = nextStreamId;
      if (!beginManagedQuotaRun(quotaKey, nextStreamId)) {
        startedStreamId = null;
        return;
      }

      const retainedMessages = messagesRef.current.slice(0, userIndex);
      const quote = getMessageQuote(userMessage);
      const updatedUserMessage = await aiApi.updateMessage(userMessage.id, {
        content: prompt,
        provider_id: provider.id,
        model: requestModel,
        metadata: {
          ...(userMessage.metadata || {}),
          ...(quote ? { quote } : {}),
          ...(requestAttachments.length > 0
            ? { attachmentCount: requestAttachments.length }
            : {}),
          regeneratedAt: new Date().toISOString(),
        },
        truncate_after: true,
      });
      const updatedUserMessageWithAssets =
        userAssets.length > 0
          ? { ...updatedUserMessage, assets: userAssets }
          : updatedUserMessage;
      const assistantMessage = await aiApi.createMessage({
        conversation_id: userMessage.conversation_id,
        role: "assistant",
        content: "",
        status: requestMode === "image" ? "pending" : "streaming",
        provider_id: provider.id,
        model: requestModel,
      });
      const nextMessages = [
        ...retainedMessages,
        updatedUserMessageWithAssets,
        assistantMessage,
      ];

      pendingAssistantRef.current = assistantMessage;
      messagesRef.current = nextMessages;
      armThreadStickyFollow();
      setMessages(nextMessages);
      setSelectedProviderId(provider.id);
      setSelectedModel(requestModel);
      setMode(requestMode);
      setEditingMessageId(null);
      setEditingContent("");
      setStreamingStatus(requestMode === "image" ? "image" : "streaming");

      registerAssistantRun({
        streamId: nextStreamId,
        conversationId: userMessage.conversation_id,
        assistantMessageId: assistantMessage.id,
        kind: requestMode === "image" ? "image" : "chat",
        providerId: provider.id,
        model: requestModel,
        prompt,
      });
      setStreamId(nextStreamId);
      await startAssistantExecution({
        streamId: nextStreamId,
        conversationId: userMessage.conversation_id,
        provider,
        model: requestModel,
        requestMode,
        prompt,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          ...retainedMessages
            .filter(
              (messageItem) =>
                messageItem.role === "user" || messageItem.role === "assistant",
            )
            .map(toStreamMessage),
          {
            role: "user",
            content: buildPromptWithQuote(prompt, quote),
            attachments: requestAttachments,
          },
        ],
      });
      void refreshManagedQuota();
      void loadConversations();
    } catch (error: any) {
      message.error(error?.message || t("aiAssistant.chat.regenerateFailed"));
      void refreshManagedQuota();
      setStreamingStatus("error");
      if (startedStreamId) {
        releaseManagedQuotaRequest(startedStreamId);
        void failAssistantRun(
          startedStreamId,
          error?.message || t("aiAssistant.chat.regenerateFailed"),
        );
      } else {
        setStreamId(null);
      }
    } finally {
      setIsRegeneratingMessage(false);
    }
  };

  const submitEditedMessage = async (item: AiMessage) => {
    const prompt = editingContent.trim();
    if (!prompt || isSubmittingEdit) {
      if (!prompt) message.warning(t("aiAssistant.chat.editEmpty"));
      return;
    }

    if (isCurrentConversationRunning) {
      return;
    }

    setIsSubmittingEdit(true);
    let startedStreamId: string | null = null;
    try {
      const assets = item.assets || [];
      const requestAttachments =
        assets.length > 0
          ? await Promise.all(
              assets.map((asset) => assetToInputAttachment(asset)),
            )
          : [];
      const target = await resolveRequestTarget(
        prompt,
        requestAttachments.length > 0,
      );
      if (!target) return;

      const { provider, model: requestModel, mode: requestMode } = target;
      const quotaKey = getAiCapabilityQuotaKey(
        requestMode === "image" ? "image" : "chat",
      );
      const secret = hasManagedGeneralAi
        ? { configured: true }
        : await rendererIpc.getProviderSecretStatus(provider.id);
      if (!secret?.configured) {
        message.warning(t("aiAssistant.chat.apiKeyRequired"));
        setSelectedProviderId(provider.id);
        setSelectedModel(requestModel);
        setMode(requestMode);
        navigate(config.routeKeys.settings.path, {
          state: {
            settingsCategory: "ai",
          },
        });
        return;
      }
      const nextStreamId = createAssistantStreamId();
      startedStreamId = nextStreamId;
      if (!beginManagedQuotaRun(quotaKey, nextStreamId)) {
        startedStreamId = null;
        return;
      }

      const editIndex = messagesRef.current.findIndex(
        (messageItem) => messageItem.id === item.id,
      );
      const retainedMessages =
        editIndex >= 0 ? messagesRef.current.slice(0, editIndex) : [];
      const quote = getMessageQuote(item);
      const updated = await aiApi.updateMessage(item.id, {
        content: prompt,
        provider_id: provider.id,
        model: requestModel,
        metadata: {
          ...(item.metadata || {}),
          ...(quote ? { quote } : {}),
          ...(requestAttachments.length > 0
            ? { attachmentCount: requestAttachments.length }
            : {}),
          editedAt: new Date().toISOString(),
        },
        truncate_after: true,
      });
      const updatedWithAssets =
        assets.length > 0 ? { ...updated, assets } : updated;
      const assistantMessage = await aiApi.createMessage({
        conversation_id: item.conversation_id,
        role: "assistant",
        content: "",
        status: requestMode === "image" ? "pending" : "streaming",
        provider_id: provider.id,
        model: requestModel,
      });
      const nextMessages = [
        ...retainedMessages,
        updatedWithAssets,
        assistantMessage,
      ];
      pendingAssistantRef.current = assistantMessage;
      messagesRef.current = nextMessages;
      armThreadStickyFollow();
      setMessages(nextMessages);
      setSelectedProviderId(provider.id);
      setSelectedModel(requestModel);
      setMode(requestMode);
      setEditingMessageId(null);
      setEditingContent("");
      setStreamingStatus(requestMode === "image" ? "image" : "streaming");
      registerAssistantRun({
        streamId: nextStreamId,
        conversationId: item.conversation_id,
        assistantMessageId: assistantMessage.id,
        kind: requestMode === "image" ? "image" : "chat",
        providerId: provider.id,
        model: requestModel,
        prompt,
      });
      setStreamId(nextStreamId);
      await startAssistantExecution({
        streamId: nextStreamId,
        conversationId: item.conversation_id,
        provider,
        model: requestModel,
        requestMode,
        prompt,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          ...retainedMessages
            .filter(
              (messageItem) =>
                messageItem.role === "user" || messageItem.role === "assistant",
            )
            .map(toStreamMessage),
          {
            role: "user",
            content: buildPromptWithQuote(prompt, quote),
            attachments: requestAttachments,
          },
        ],
      });
      void refreshManagedQuota();
      void loadConversations();
    } catch (error: any) {
      message.error(error?.message || t("aiAssistant.chat.editFailed"));
      void refreshManagedQuota();
      setStreamingStatus("error");
      if (startedStreamId) {
        releaseManagedQuotaRequest(startedStreamId);
        void failAssistantRun(
          startedStreamId,
          error?.message || t("aiAssistant.chat.editFailed"),
        );
      } else {
        setStreamId(null);
      }
    } finally {
      setIsSubmittingEdit(false);
    }
  };

  const stageStyle = {
    gridTemplateColumns: `${isSidebarExpanded ? sidebarWidth : AI_ASSISTANT_SIDEBAR_COLLAPSED_WIDTH}px minmax(0, 1fr)`,
    "--ai-assistant-sidebar-width": `${isSidebarExpanded ? sidebarWidth : AI_ASSISTANT_SIDEBAR_COLLAPSED_WIDTH}px`,
  } as CSSProperties;

  const sidebarNewLabel = isTranslationMode
    ? t("translationAgent.chat.newTranslation")
    : t("aiAssistant.page.sidebar.actions.newChat");
  const sidebarSearchLabel = isTranslationMode
    ? t("translationAgent.chat.searchTranslation")
    : t("aiAssistant.page.sidebar.actions.search");
  const sidebarImageLabel = t("aiAssistant.page.sidebar.actions.image");
  const sidebarAgentRunsLabel = t("aiAssistant.page.sidebar.actions.agentRuns");
  const sidebarSwitchLabel = isTranslationMode
    ? t("aiAssistant.page.sidebar.modeSwitch.aiAssistant")
    : t("aiAssistant.page.sidebar.modeSwitch.translationAgent");
  const getSidebarActionLabel = (actionKey: SidebarActionKey) => {
    switch (actionKey) {
      case "newChat":
        return sidebarNewLabel;
      case "search":
        return sidebarSearchLabel;
      case "image":
        return sidebarImageLabel;
      case "agentRuns":
        return sidebarAgentRunsLabel;
      default:
        return sidebarSwitchLabel;
    }
  };
  const searchPlaceholder = isTranslationMode
    ? t("translationAgent.chat.searchTranslation")
    : t("aiAssistant.page.searchModal.placeholder");
  const emptyHistoryLabel = isTranslationMode
    ? t("translationAgent.chat.noHistory")
    : t("aiAssistant.chat.noHistory");

  return (
    <div
      className={`theme-page theme-page--overview ai-assistant-page${isFloatingVariant ? " ai-assistant-page--floating-clone" : ""}${isSidebarExpanded ? " is-expanded" : " is-collapsed"}`}
    >
      <div
        className={`ai-assistant-stage${isResizingSidebar ? " is-resizing" : ""}${isSidebarEdgeHovered ? " is-edge-hovered" : ""}`}
        style={stageStyle}
        onMouseMove={handleStageMouseMove}
        onMouseLeave={handleStageMouseLeave}
      >
        <div className="ai-assistant-stage__side" ref={sidebarSideRef}>
          {isSidebarExpanded ? (
            <aside
              className="ai-assistant-history-panel"
              aria-label={t("aiAssistant.page.sidebar.label")}
            >
              <div className="ai-assistant-history-panel__actions">
                <button
                  type="button"
                  className="ai-assistant-history-panel__action ai-assistant-history-panel__action--primary"
                  onClick={() => handleSidebarAction("newChat")}
                >
                  <span className="ai-assistant-history-panel__action-icon">
                    <PlusOutlined />
                  </span>
                  <span>{sidebarNewLabel}</span>
                </button>

                <button
                  type="button"
                  className="ai-assistant-history-panel__action ai-assistant-history-panel__action--search"
                  onClick={() => handleSidebarAction("search")}
                >
                  <span className="ai-assistant-history-panel__action-icon">
                    <SearchOutlined />
                  </span>
                  <span>{sidebarSearchLabel}</span>
                </button>

                <button
                  type="button"
                  className={`ai-assistant-history-panel__action ai-assistant-history-panel__action--image${isImageHomeMode ? " is-active" : ""}`}
                  onClick={() => handleSidebarAction("image")}
                >
                  <span className="ai-assistant-history-panel__action-icon">
                    <PictureOutlined />
                  </span>
                  <span>{sidebarImageLabel}</span>
                </button>

                {!isTranslationMode ? (
                  <button
                    type="button"
                    className="ai-assistant-history-panel__action"
                    onClick={() => handleSidebarAction("agentRuns")}
                  >
                    <span className="ai-assistant-history-panel__action-icon">
                      <MessageOutlined />
                    </span>
                    <span>{sidebarAgentRunsLabel}</span>
                  </button>
                ) : null}

                <div className="ai-assistant-history-panel__mode-divider" />

                <button
                  type="button"
                  className="ai-assistant-history-panel__action ai-assistant-history-panel__action--mode"
                  onClick={() => handleSidebarAction("switchMode")}
                >
                  <span className="ai-assistant-history-panel__action-icon">
                    {isTranslationMode ? (
                      <AiProviderIcon iconKey="openai" />
                    ) : (
                      <TranslationOutlined />
                    )}
                  </span>
                  <span>{sidebarSwitchLabel}</span>
                </button>
              </div>

              <div className="ai-assistant-history-panel__list">
                {loading ? (
                  <div className="ai-assistant-history-panel__empty">
                    {t("common.status.loading")}
                  </div>
                ) : conversationGroups.length > 0 ? (
                  conversationGroups.map((group) => (
                    <section
                      key={group.key}
                      className="ai-assistant-history-panel__group"
                    >
                      <p className="ai-assistant-history-panel__section-label">
                        {group.title}
                      </p>
                      <div className="ai-assistant-history-panel__group-list">
                        {group.items.map((conversation) => {
                          const isActive =
                            currentConversation?.id === conversation.id;
                          const isRenaming =
                            renamingConversation?.id === conversation.id;
                          const isRunning = runningConversationIds.has(
                            conversation.id,
                          );
                          const isPinned = isConversationPinned(conversation);

                          return (
                            <div
                              key={conversation.id}
                              role="button"
                              tabIndex={0}
                              className={`ai-assistant-history-item${isActive ? " is-active" : ""}${isRenaming ? " is-renaming" : ""}${isRunning ? " is-running" : ""}${isPinned ? " is-pinned" : ""}`}
                              onClick={() => {
                                if (!isRenaming) {
                                  void openConversation(conversation.id);
                                }
                              }}
                              onKeyDown={(event) =>
                                handleHistoryItemKeyDown(event, conversation.id)
                              }
                            >
                              <span className="ai-assistant-history-item__body">
                                {isRenaming ? (
                                  <Input
                                    ref={renameInputRef}
                                    className="ai-assistant-history-item__rename-input"
                                    value={renameTitleDraft}
                                    maxLength={80}
                                    disabled={isRenamingConversation}
                                    placeholder={t(
                                      "aiAssistant.chat.renamePlaceholder",
                                    )}
                                    onMouseDown={(event) =>
                                      event.stopPropagation()
                                    }
                                    onClick={(event) => event.stopPropagation()}
                                    onChange={(event) =>
                                      setRenameTitleDraft(event.target.value)
                                    }
                                    onBlur={() =>
                                      void submitRenameConversation({
                                        cancelOnEmpty: true,
                                      })
                                    }
                                    onPressEnter={() =>
                                      void submitRenameConversation()
                                    }
                                    onKeyDown={(event) => {
                                      if (event.key === "Escape") {
                                        event.stopPropagation();
                                        closeRenameConversation(true);
                                      }
                                    }}
                                  />
                                ) : (
                                  <strong>{conversation.title}</strong>
                                )}
                              </span>
                              {!isRenaming ? (
                                <>
                                  <span className="ai-assistant-history-item__meta">
                                    {isPinned ? (
                                      <span
                                        className="ai-assistant-history-item__pin"
                                        aria-label={t(
                                          "aiAssistant.chat.actions.unpin",
                                        )}
                                        title={t(
                                          "aiAssistant.chat.actions.unpin",
                                        )}
                                      >
                                        <PushpinOutlined />
                                      </span>
                                    ) : null}
                                    {isRunning ? (
                                      <span
                                        className="ai-assistant-history-item__running"
                                        aria-label={t(
                                          "aiAssistant.chat.running",
                                        )}
                                        title={t("aiAssistant.chat.running")}
                                      >
                                        <i />
                                        <i />
                                        <i />
                                      </span>
                                    ) : isPinned ? null : (
                                      <time
                                        className="ai-assistant-history-item__time"
                                        dateTime={conversation.updated_at}
                                      >
                                        {formatConversationTime(
                                          conversation.updated_at ||
                                            conversation.created_at,
                                        )}
                                      </time>
                                    )}
                                  </span>
                                  <Dropdown
                                    menu={{
                                      items: [
                                        {
                                          key: "pin",
                                          icon: (
                                            <PushpinOutlined className="ai-assistant-history-item__menu-pin" />
                                          ),
                                          label: isPinned
                                            ? t(
                                                "aiAssistant.chat.actions.unpin",
                                              )
                                            : t("aiAssistant.chat.actions.pin"),
                                          onClick: () =>
                                            void togglePinConversation(
                                              conversation,
                                            ),
                                        },
                                        {
                                          key: "rename",
                                          icon: <EditOutlined />,
                                          label: t("common.actions.rename"),
                                          onClick: () =>
                                            renameConversation(conversation),
                                        },
                                        {
                                          key: "delete",
                                          icon: <DeleteOutlined />,
                                          label: t("common.actions.delete"),
                                          danger: true,
                                          onClick: () =>
                                            void deleteConversation(
                                              conversation,
                                            ),
                                        },
                                      ],
                                    }}
                                    trigger={["click"]}
                                  >
                                    <MoreOutlined
                                      className="ai-assistant-history-item__more"
                                      onClick={(event) =>
                                        event.stopPropagation()
                                      }
                                    />
                                  </Dropdown>
                                </>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  ))
                ) : (
                  <div className="ai-assistant-history-panel__empty">
                    {emptyHistoryLabel}
                  </div>
                )}
              </div>

              {!isTranslationMode ? (
                <button
                  type="button"
                  className="ai-assistant-history-panel__explore"
                  onClick={() => handleSidebarAction("plugins")}
                >
                  <span className="ai-assistant-history-panel__explore-icon">
                    <AppstoreOutlined />
                  </span>
                  <span className="ai-assistant-history-panel__explore-copy">
                    <strong>
                      {t("aiAssistant.page.sidebar.explore.title")}
                    </strong>
                    <small>
                      {t("aiAssistant.page.sidebar.explore.description")}
                    </small>
                  </span>
                  <span className="ai-assistant-history-panel__explore-arrow">
                    <RightOutlined />
                  </span>
                </button>
              ) : null}
            </aside>
          ) : (
            <div className="ai-assistant-compact-side">
              <aside
                className="ai-assistant-compact-rail"
                aria-label={t("aiAssistant.page.sidebar.label")}
              >
                <Tooltip
                  title={t("aiAssistant.page.sidebar.expand")}
                  placement="right"
                  mouseEnterDelay={0.2}
                >
                  <button
                    type="button"
                    className="ai-assistant-compact-rail__button ai-assistant-compact-rail__button--expand"
                    onClick={() => openSidebar()}
                    aria-label={t("aiAssistant.page.sidebar.expand")}
                  >
                    <RightOutlined />
                  </button>
                </Tooltip>

                <div className="ai-assistant-compact-rail__body">
                  {sidebarActions
                    .filter(
                      (item) => !isTranslationMode || item.key !== "agentRuns",
                    )
                    .map((item) => {
                      const actionLabel = getSidebarActionLabel(item.key);

                      return (
                        <Tooltip
                          key={item.key}
                          title={actionLabel}
                          placement="right"
                          mouseEnterDelay={0.2}
                        >
                          <button
                            type="button"
                            className={`ai-assistant-compact-rail__button${
                              item.key === "image" && isImageHomeMode
                                ? " is-active"
                                : ""
                            }`}
                            aria-label={actionLabel}
                            onClick={() => handleSidebarAction(item.key)}
                          >
                            {item.key === "image" ? (
                              <PictureOutlined />
                            ) : item.key === "switchMode" ? (
                              isTranslationMode ? (
                                <AiProviderIcon iconKey="openai" />
                              ) : (
                                <TranslationOutlined />
                              )
                            ) : (
                              item.icon
                            )}
                          </button>
                        </Tooltip>
                      );
                    })}
                </div>
              </aside>
            </div>
          )}
        </div>

        {isSidebarExpanded ? (
          <>
            <div
              className={`ai-assistant-sidebar-resizer${isResizingSidebar ? " is-active" : ""}`}
              onMouseDown={startSidebarResize}
              aria-hidden="true"
            />
            <button
              type="button"
              className="ai-assistant-sidebar-edge-toggle"
              aria-label={t("aiAssistant.page.sidebar.collapse")}
              onClick={() => setIsSidebarExpanded(false)}
            >
              <LeftOutlined />
            </button>
          </>
        ) : null}

        {isImageHomeMode && imageViewer?.mode !== "edit" ? (
          <AiImageHomeView
            draft={draft}
            isComposerDisabled={hasNoEnabledModel}
            isCurrentConversationRunning={isCurrentConversationRunning}
            imageAssets={imageAssets}
            isImageAssetsLoading={isImageAssetsLoading}
            pendingImageAttachments={pendingImageAttachments}
            attachmentInputRef={attachmentInputRef}
            onAttachmentInputChange={handleAttachmentInputChange}
            onDraftChange={setDraft}
            onSubmit={submitImageHomePrompt}
            onApplyPreset={applyImagePreset}
            onRemovePendingImageAttachment={removePendingImageAttachment}
            onImagePreview={openImageViewer}
            onImageEdit={(item) => openImageViewer(item, "edit")}
          />
        ) : (
          <AiAssistantWorkspaceView
            messages={displayMessages}
            isTranslationMode={isTranslationMode}
            mode={mode}
            currentAssistantRun={currentAssistantRun}
            currentStreamingStatus={currentStreamingStatus}
            isCurrentConversationRunning={isCurrentConversationRunning}
            isRegeneratingMessage={isRegeneratingMessage}
            draft={draft}
            isComposerDisabled={hasNoEnabledModel}
            selectedModelValue={selectedModelValue}
            managedGeneralMode={hasManagedGeneralAi}
            quotaItems={managedQuotaItems}
            translationTargetLanguage={translationTargetLanguage}
            modelOptions={modelOptions}
            targetLanguageOptions={targetLanguageOptions}
            pendingImageAttachments={pendingImageAttachments}
            imageEditorItem={activeImageEditorItem}
            imageEditorCounter={activeImageEditorCounter}
            quotedMessage={quotedMessage}
            highlightedMessageId={highlightedMessageId}
            editingMessageId={editingMessageId}
            editingContent={editingContent}
            isSubmittingEdit={isSubmittingEdit}
            agentPermissionMode={agentPermissionMode}
            selectionToolbar={selectionToolbar}
            showScrollToBottom={showScrollToBottom}
            assistantCards={AI_ASSISTANT_CARDS}
            messageListRef={messageListRef}
            threadBottomSentinelRef={threadBottomSentinelRef}
            composerInputRef={composerInputRef}
            attachmentInputRef={attachmentInputRef}
            onThreadScroll={handleThreadScroll}
            onThreadWheelCapture={stopThreadStickyFollow}
            onThreadKeyDownCapture={handleThreadKeyDownCapture}
            onThreadSelectionMouseUp={handleThreadSelectionMouseUp}
            onThreadSelectionKeyUp={handleThreadSelectionKeyUp}
            onAttachmentInputChange={handleAttachmentInputChange}
            onComposerPaste={handleComposerPaste}
            onPasteFromClipboard={pasteFromClipboard}
            onDraftChange={setDraft}
            onSubmitPrompt={() =>
              void submitPrompt(undefined, {
                forceMode: activeImageEditorItem ? "image" : undefined,
                closeImageEditorOnSubmit: !!activeImageEditorItem,
                navigateToChat: !!activeImageEditorItem,
              })
            }
            onSubmitBackgroundRun={() =>
              void submitPrompt(undefined, {
                backgroundRun: true,
                navigateToChat: true,
              })
            }
            onStopStream={stopStream}
            onModelChange={(nextProviderId, nextModel) => {
              setSelectedProviderId(nextProviderId);
              setSelectedModel(nextModel);
            }}
            onTranslationTargetChange={(nextLanguage) => {
              setTranslationTargetTouched(true);
              void persistTranslationTargetLanguage(nextLanguage);
            }}
            onRemovePendingImageAttachment={removePendingImageAttachment}
            onClearQuote={() => setQuotedMessage(null)}
            onApplyCardPrompt={applyCardPrompt}
            onCopyViewerImage={copyViewerImage}
            onEditViewerImage={(item) => openImageViewer(item, "edit")}
            onDeleteViewerImage={deleteViewerImage}
            onAddViewerImageToInput={addViewerImageToInput}
            onCloseImageEditor={() => setImageViewer(null)}
            onSaveEditedImage={replacePendingImageFromEditor}
            onCopyMessageOrSelection={copyMessageOrSelection}
            onCopyMessageContent={copyMessageContent}
            onQuoteAssistantMessage={quoteAssistantMessage}
            onRegenerateAssistantMessage={regenerateAssistantMessage}
            onStartEditingMessage={startEditingMessage}
            onCancelEditingMessage={cancelEditingMessage}
            onSubmitEditedMessage={submitEditedMessage}
            onEditingContentChange={setEditingContent}
            onAgentPermissionModeChange={setAgentPermissionMode}
            onScrollToMessage={scrollToMessage}
            onCopySelectedText={copySelectedText}
            onQuoteSelectedText={quoteSelectedText}
            onScrollThreadToBottom={scrollThreadToBottom}
            onImagePreview={openImageViewer}
            onTriggerWorkflow={triggerAgentWorkflowExecution}
            onResumeRun={resumeAgentRunExecution}
            onOpenRunResult={openAgentRunResult}
            onOpenBusinessRecord={openBusinessEditRecord}
            agentWorkbenchTab={agentWorkbenchTab}
            memoryScope={aiMemoryScope}
          />
        )}
      </div>

      {hasNoEnabledModel && !isOfflineUser ? (
        <div className="ai-model-unavailable-blocker" role="status">
          <div className="ai-model-unavailable-blocker__panel">
            <span className="ai-model-unavailable-blocker__eyebrow">
              {t("aiAssistant.modelUnavailable.eyebrow")}
            </span>
            <strong>{t("aiAssistant.modelUnavailable.title")}</strong>
            <span>{t("aiAssistant.modelUnavailable.description")}</span>
            <div className="ai-model-unavailable-blocker__actions">
              <UiButton
                className="ai-model-unavailable-blocker__primary"
                onPress={() => setSubscriptionModalOpen(true)}
              >
                {t("aiAssistant.modelUnavailable.subscribe")}
              </UiButton>
              <UiButton
                className="ai-model-unavailable-blocker__secondary"
                variant="bordered"
                onPress={() =>
                  navigate(config.routeKeys.settings.path, {
                    state: {
                      settingsCategory: "ai",
                    },
                  })
                }
              >
                {t("aiAssistant.modelUnavailable.configure")}
              </UiButton>
            </div>
          </div>
        </div>
      ) : null}

      {isOfflineUser ? (
        <div className="ai-network-blocker" role="status">
          <div className="ai-network-blocker__panel">
            <strong>{t("aiAssistant.offline.title")}</strong>
            <span>{t("aiAssistant.offline.description")}</span>
            <button
              type="button"
              onClick={() => {
                void logout().finally(() => {
                  navigate(config.routeKeys.auth.path);
                });
              }}
            >
              {t("aiAssistant.offline.login")}
            </button>
          </div>
        </div>
      ) : null}

      {isSearchModalOpen ? (
        <div
          className="ai-assistant-search-modal__backdrop"
          onClick={() => setIsSearchModalOpen(false)}
        >
          <div
            className="ai-assistant-search-modal"
            role="dialog"
            aria-modal="true"
            aria-label={sidebarSearchLabel}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="ai-assistant-search-modal__header">
              <div className="ai-assistant-search-modal__field">
                <Input
                  ref={searchInputRef}
                  value={searchModalKeyword}
                  onChange={(event) =>
                    setSearchModalKeyword(event.target.value)
                  }
                  placeholder={searchPlaceholder}
                  bordered={false}
                />
              </div>
            </div>

            <p className="ai-assistant-search-modal__label">
              {isTranslationMode
                ? t("translationAgent.chat.recent")
                : t("aiAssistant.page.searchModal.recent")}
            </p>

            <div className="ai-assistant-search-modal__list">
              {filteredConversations.length > 0 ? (
                filteredConversations.map((item, index) => (
                  <button
                    key={`search-${item.id}`}
                    type="button"
                    className={`ai-assistant-search-modal__item${index === 0 ? " is-active" : ""}`}
                    onClick={() => void openConversation(item.id)}
                  >
                    <span className="ai-assistant-search-modal__item-icon">
                      <AiProviderIcon
                        provider={settings.providers.find(
                          (provider) => provider.id === item.provider_id,
                        )}
                        model={item.model}
                        fallback={<MessageOutlined />}
                      />
                    </span>
                    <span className="ai-assistant-search-modal__item-body">
                      <strong>
                        <HighlightText
                          text={item.title}
                          keyword={searchModalKeyword}
                        />
                      </strong>
                    </span>
                    <span className="ai-assistant-search-modal__item-meta">
                      {item.model || t("aiAssistant.chat.noModel")}
                    </span>
                    <span className="ai-assistant-search-modal__item-shortcut">
                      ⌘{index + 1}
                    </span>
                  </button>
                ))
              ) : (
                <div className="ai-assistant-history-panel__empty">
                  {isTranslationMode
                    ? t("translationAgent.chat.noHistory")
                    : t("aiAssistant.page.sidebar.empty")}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {imageViewer &&
      imageViewer.mode !== "edit" &&
      activeImageViewerIndex >= 0 ? (
        <AiImageViewerModal
          items={imageViewerItems}
          activeIndex={activeImageViewerIndex}
          onClose={() => setImageViewer(null)}
          onNavigate={(nextIndex) =>
            setImageViewer({
              activeKey: imageViewerItems[nextIndex].key,
              fallbackIndex: nextIndex,
              mode: "preview",
            })
          }
          onEdit={(item) => openImageViewer(item, "edit")}
        />
      ) : null}

      <UiModal
        isOpen={Boolean(pendingApprovalNotice)}
        onOpenChange={(open) => {
          if (!open) {
            clearApprovalNotice();
          }
        }}
        size="xl"
        shouldBlockScroll={false}
        title={t("aiAssistant.page.agentWorkbench.approvalModal.title")}
        description={t(
          "aiAssistant.page.agentWorkbench.approvalModal.description",
        )}
        footer={
          pendingApprovalNotice ? (
            <div className="flex w-full flex-wrap items-center justify-end gap-2">
              <UiButton
                variant="light"
                onPress={() => clearApprovalNotice(pendingApprovalNotice.id)}
              >
                {t("aiAssistant.page.agentWorkbench.approvalModal.dismiss")}
              </UiButton>
              <UiButton
                color="danger"
                variant="flat"
                isLoading={approvalNoticeAction === "reject"}
                onPress={() => void decideApprovalNotice("rejected", "once")}
              >
                {t("aiAssistant.page.agentWorkbench.actions.reject")}
              </UiButton>
              {pendingApprovalScopes.includes("once") ? (
                <UiButton
                  color="primary"
                  isLoading={approvalNoticeAction === "once"}
                  onPress={() => void decideApprovalNotice("approved", "once")}
                >
                  {t("aiAssistant.page.agentWorkbench.actions.allowOnce")}
                </UiButton>
              ) : null}
              {pendingApprovalScopes.includes("run") ? (
                <UiButton
                  color="primary"
                  variant="flat"
                  isLoading={approvalNoticeAction === "run"}
                  onPress={() => void decideApprovalNotice("approved", "run")}
                >
                  {t("aiAssistant.page.agentWorkbench.actions.allowRun")}
                </UiButton>
              ) : null}
              {pendingApprovalScopes.includes("workflow") ? (
                <UiButton
                  color="primary"
                  variant="flat"
                  isLoading={approvalNoticeAction === "workflow"}
                  onPress={() =>
                    void decideApprovalNotice("approved", "workflow")
                  }
                >
                  {t("aiAssistant.page.agentWorkbench.actions.allowWorkflow")}
                </UiButton>
              ) : null}
            </div>
          ) : null
        }
      >
        {pendingApprovalNotice ? (
          <div className="space-y-4 text-sm">
            <div className="rounded-lg border border-divider bg-content2/60 p-4">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <strong className="text-base text-foreground">
                  {String(
                    pendingApprovalNotice.tool_id ||
                      pendingApprovalNotice.metadata?.approvalKind ||
                      pendingApprovalNotice.risk_level,
                  )}
                </strong>
                <span className="ai-agent-status is-warning">
                  {pendingApprovalNotice.risk_level}
                </span>
              </div>
              <p className="m-0 text-[var(--text-secondary)]">
                {pendingApprovalNotice.impact_summary ||
                  pendingApprovalNotice.input_summary}
              </p>
            </div>
            {pendingApprovalNotice.input_summary ? (
              <div>
                <div className="mb-1 font-medium text-foreground">
                  {t(
                    "aiAssistant.page.agentWorkbench.approvalModal.inputLabel",
                  )}
                </div>
                <p className="m-0 rounded-lg border border-divider bg-content1 p-3 text-[var(--text-secondary)]">
                  {pendingApprovalNotice.input_summary}
                </p>
              </div>
            ) : null}
          </div>
        ) : null}
      </UiModal>

      <UiModal
        isOpen={subscriptionModalOpen}
        onOpenChange={setSubscriptionModalOpen}
        size="4xl"
      >
        <SubscriptionSettingsPanel
          onClose={() => setSubscriptionModalOpen(false)}
        />
      </UiModal>
    </div>
  );
};

export default AIAssistant;
