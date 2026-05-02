import {
  type InputRef,
  Dropdown,
  Input,
  Select,
  Tag,
  Tooltip,
  message,
} from "antd";
import {
  AppstoreOutlined,
  ArrowDownOutlined,
  BarChartOutlined,
  BulbOutlined,
  CloseOutlined,
  CopyOutlined,
  DeleteOutlined,
  DislikeOutlined,
  EditOutlined,
  FileSearchOutlined,
  FolderOpenOutlined,
  LeftOutlined,
  LikeOutlined,
  MessageOutlined,
  MoreOutlined,
  PaperClipOutlined,
  PlusOutlined,
  ReloadOutlined,
  RightOutlined,
  RobotOutlined,
  RollbackOutlined,
  SearchOutlined,
  SendOutlined,
  StopOutlined,
  ThunderboltOutlined,
  ToolOutlined,
} from "@ant-design/icons";
import { BorderBeam } from "border-beam";
import MarkdownIt from "markdown-it";
import {
  useCallback,
  useEffect,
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
import { aiApi } from "../../api";
import { userSettingApi } from "../../api/slice/user-setting";
import { getEnvironment } from "../../common/utils";
import { HighlightText } from "../../components/HighlightText";
import {
  AI_MODEL_SETTINGS_KEY,
  DEFAULT_AI_MODEL_SETTINGS,
} from "../../config/aiProviders";
import { rendererIpc } from "../../ipc";
import { useSettingsStore } from "../../stores";
import type {
  AiAsset,
  AiConversation,
  AiConversationMode,
  AiInputAttachment,
  AiMessage,
  AiMessageRole,
  AiModelSettings,
  AiProviderConfig,
} from "../../types";

const { TextArea } = Input;

type AssistantCard = {
  key: string;
  icon: ReactNode;
  promptKey: string;
};

type SidebarActionKey = "newChat" | "search" | "plugins";

type SidebarAction = {
  key: SidebarActionKey;
  icon: ReactNode;
};

type PendingImageAttachment = {
  id: string;
  file: File;
  fileName: string;
  mimeType: string;
  size: number;
  previewUrl: string;
  source: "picker" | "clipboard";
};

type AiMessageQuote = {
  messageId: string;
  role: Extract<AiMessageRole, "user" | "assistant">;
  content: string;
};

type AiRequestTarget = {
  provider: AiProviderConfig;
  model: string;
  mode: AiConversationMode;
};

type AiSelectionToolbar = {
  messageId: string;
  content: string;
  x: number;
  y: number;
};

const assistantCards: AssistantCard[] = [
  { key: "qa", icon: <MessageOutlined />, promptKey: "qa" },
  {
    key: "taskAnalysis",
    icon: <FileSearchOutlined />,
    promptKey: "taskAnalysis",
  },
  {
    key: "dataInsights",
    icon: <BarChartOutlined />,
    promptKey: "dataInsights",
  },
  { key: "inspiration", icon: <BulbOutlined />, promptKey: "inspiration" },
];

const sidebarActions: SidebarAction[] = [
  { key: "newChat", icon: <EditOutlined /> },
  { key: "search", icon: <SearchOutlined /> },
];

const AI_ASSISTANT_SIDEBAR_WIDTH_STORAGE_KEY = "ai_assistant_sidebar_width";
const AI_ASSISTANT_SIDEBAR_MIN_WIDTH = 150;
const AI_ASSISTANT_SIDEBAR_MAX_WIDTH = 260;
const AI_ASSISTANT_SIDEBAR_DEFAULT_WIDTH = 200;
const AI_ASSISTANT_SIDEBAR_COLLAPSED_WIDTH = 40;
const AI_ASSISTANT_STAGE_SIDE_INSET = 0;
const AI_ASSISTANT_SIDEBAR_EDGE_HOVER_RANGE = 22;
const AI_ASSISTANT_ATTACHMENT_MAX_COUNT = 4;
const AI_ASSISTANT_ATTACHMENT_MAX_BYTES = 25 * 1024 * 1024;
const AI_MODEL_SETTINGS_UPDATED_EVENT = "ai-model-settings-updated";

const SYSTEM_PROMPT =
  "You are QiuGe Helper's AI assistant. Answer clearly and help the user finish work inside the desktop app.";

const aiMarkdownRenderer = new MarkdownIt({
  html: false,
  linkify: true,
  typographer: true,
  breaks: true,
});

aiMarkdownRenderer.renderer.rules.link_open = (
  tokens,
  index,
  options,
  _env,
  self,
) => {
  const token = tokens[index];
  token.attrSet("target", "_blank");
  token.attrJoin("rel", "noopener noreferrer");
  return self.renderToken(tokens, index, options);
};

const AiAssistantMarkdown = ({ content }: { content: string }) => {
  const renderedContent = useMemo(
    () => aiMarkdownRenderer.render(content),
    [content],
  );

  return (
    <div
      className="ai-assistant-message__markdown"
      dangerouslySetInnerHTML={{ __html: renderedContent }}
    />
  );
};

const clampSidebarWidth = (width: number) =>
  Math.min(
    AI_ASSISTANT_SIDEBAR_MAX_WIDTH,
    Math.max(AI_ASSISTANT_SIDEBAR_MIN_WIDTH, width),
  );

const mergeSettings = (value?: Partial<AiModelSettings>): AiModelSettings => {
  const customProviders = (value?.providers || []).filter(
    (provider) => provider.isCustom,
  );
  const overrides = new Map(
    (value?.providers || [])
      .filter((provider) => !provider.isCustom)
      .map((provider) => [provider.id, provider]),
  );

  return {
    ...DEFAULT_AI_MODEL_SETTINGS,
    ...value,
    providers: [
      ...DEFAULT_AI_MODEL_SETTINGS.providers.map((provider) => {
        const override = overrides.get(provider.id);
        return {
          ...provider,
          ...(override || {}),
          capabilities: {
            ...provider.capabilities,
          },
        };
      }),
      ...customProviders,
    ],
  };
};

const getStoredToken = (): string => {
  try {
    const raw = localStorage.getItem("auth-storage");
    return raw ? JSON.parse(raw)?.state?.token || "" : "";
  } catch {
    return "";
  }
};

const toAssetUrl = (asset: AiAsset): string => {
  const token = getStoredToken();
  const relativeUrl = aiApi.getAssetUrl(asset.id, token);
  const base = (getEnvironment.getUrl() || "").replace(/\/$/, "");
  return `${base}${relativeUrl}`;
};

const getQuoteSnippet = (content: string, maxLength = 48) => {
  const normalized = content.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLength) return normalized;
  return `${normalized.slice(0, maxLength)}...`;
};

const getMessageQuote = (message: AiMessage): AiMessageQuote | null => {
  const rawQuote = message.metadata?.quote;
  if (!rawQuote || typeof rawQuote !== "object") return null;

  const quote = rawQuote as Partial<AiMessageQuote>;
  if (!quote.content || typeof quote.content !== "string") return null;

  return {
    messageId:
      typeof quote.messageId === "string" ? quote.messageId : message.id,
    role: quote.role === "user" ? "user" : "assistant",
    content: quote.content,
  };
};

const createMessageQuote = (
  message: AiMessage,
  content: string,
): AiMessageQuote => ({
  messageId: message.id,
  role: message.role === "user" ? "user" : "assistant",
  content,
});

const buildPromptWithQuote = (
  content: string,
  quote?: AiMessageQuote | null,
) =>
  quote ? `引用内容：\n${quote.content}\n\n用户消息：\n${content}` : content;

const toStreamMessage = (message: AiMessage) => ({
  role: message.role,
  content: buildPromptWithQuote(message.content, getMessageQuote(message)),
});

const base64ToBlob = (base64: string, mimeType: string): Blob => {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new Blob([bytes], { type: mimeType });
};

const fileToBase64Data = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const value = String(reader.result || "");
      const commaIndex = value.indexOf(",");
      resolve(commaIndex >= 0 ? value.slice(commaIndex + 1) : value);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

const blobToBase64Data = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const value = String(reader.result || "");
      const commaIndex = value.indexOf(",");
      resolve(commaIndex >= 0 ? value.slice(commaIndex + 1) : value);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

const getImageExtension = (mimeType: string) => {
  const extension = mimeType.split("/")[1]?.split("+")[0];
  return extension || "png";
};

const createAttachmentId = () =>
  typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `attachment-${Date.now()}-${Math.random().toString(16).slice(2)}`;

const formatAttachmentSize = (bytes: number) => {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }

  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

const usePrefersReducedMotion = () => {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) {
      return;
    }

    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setPrefersReducedMotion(query.matches);

    updatePreference();
    query.addEventListener("change", updatePreference);
    return () => query.removeEventListener("change", updatePreference);
  }, []);

  return prefersReducedMotion;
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

const formatMessageTime = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
};

const isImageGenerationPrompt = (prompt: string): boolean => {
  const normalized = prompt.trim().toLowerCase();
  if (!normalized) return false;

  const generationIntent =
    /(生成|创建|制作|绘制|画出|画一|做一张|出一张|来一张|设计一张|文生图|generate|create|draw|illustrate|render|make|design)/i.test(
      normalized,
    );
  const directVisualIntent =
    /(绘制|画出|画一|画个|帮我画|文生图|draw|illustrate|render)/i.test(
      normalized,
    );
  const visualQuantity = /(一张|一幅|张图|幅图|an image|a picture)/i.test(
    normalized,
  );
  const imageSubject =
    /(图片|图像|插画|海报|头像|壁纸|封面|照片|图标|logo|表情包|image|picture|illustration|poster|avatar|wallpaper|cover|photo|icon|meme)/i.test(
      normalized,
    );

  return (
    directVisualIntent || (generationIntent && (imageSubject || visualQuantity))
  );
};

const uniqueModels = (models: string[]) =>
  Array.from(new Set(models.map((model) => model.trim()).filter(Boolean)));

const isImageModelId = (model: string) =>
  /(image|dall[-_ ]?e|flux|stable|midjourney|ideogram|recraft|sd[-_]?|wan[-_]?)/i.test(
    model,
  );

const getModelsForMode = (
  provider: AiProviderConfig,
  targetMode: AiConversationMode,
) => {
  const fetchedModels = (provider.fetchedModels || [])
    .filter((model) => model.enabled !== false)
    .map((model) => model.id);

  if (targetMode === "image") {
    const fetchedImageModels = fetchedModels.filter(isImageModelId);
    return uniqueModels(
      fetchedImageModels.length > 0
        ? [...fetchedImageModels, ...provider.imageModels]
        : provider.imageModels,
    );
  }

  return uniqueModels(
    provider.fetchedModels?.length
      ? fetchedModels.filter((model) => !isImageModelId(model))
      : provider.textModels,
  );
};

const supportsMode = (
  provider: AiProviderConfig | undefined,
  targetMode: AiConversationMode,
) =>
  Boolean(
    provider?.enabled &&
      provider.capabilities[targetMode === "image" ? "image" : "text"] &&
      getModelsForMode(provider, targetMode).length > 0,
  );

const dedupeProviders = (providers: Array<AiProviderConfig | undefined>) => {
  const seen = new Set<string>();
  return providers.filter((provider): provider is AiProviderConfig => {
    if (!provider || seen.has(provider.id)) return false;
    seen.add(provider.id);
    return true;
  });
};

export const AIAssistant = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const isDarkMode = useSettingsStore((state) => state.isDarkMode);
  const prefersReducedMotion = usePrefersReducedMotion();
  const initialPrompt = (location.state as { initialPrompt?: string } | null)
    ?.initialPrompt;

  const [settings, setSettings] = useState<AiModelSettings>(
    DEFAULT_AI_MODEL_SETTINGS,
  );
  const [conversations, setConversations] = useState<AiConversation[]>([]);
  const [currentConversation, setCurrentConversation] =
    useState<AiConversation | null>(null);
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [draft, setDraft] = useState(initialPrompt || "");
  const [mode, setMode] = useState<AiConversationMode>("chat");
  const [selectedProviderId, setSelectedProviderId] = useState(
    DEFAULT_AI_MODEL_SETTINGS.defaultTextProviderId,
  );
  const [selectedModel, setSelectedModel] = useState(
    DEFAULT_AI_MODEL_SETTINGS.defaultTextModel,
  );
  const [streamId, setStreamId] = useState<string | null>(null);
  const [streamingText, setStreamingText] = useState("");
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
    src: string;
    alt: string;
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

  const pendingAssistantRef = useRef<AiMessage | null>(null);
  const currentConversationRef = useRef<AiConversation | null>(null);
  const messagesRef = useRef<AiMessage[]>([]);
  const streamingTextRef = useRef("");
  const lastPromptRef = useRef("");
  const draftSubmittedRef = useRef(false);
  const sidebarSideRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<InputRef | null>(null);
  const composerInputRef = useRef<InputRef | null>(null);
  const attachmentInputRef = useRef<HTMLInputElement | null>(null);
  const messageListRef = useRef<HTMLDivElement | null>(null);
  const pendingImageAttachmentsRef = useRef<PendingImageAttachment[]>([]);
  const isThreadNearBottomRef = useRef(true);
  const shouldStickToBottomRef = useRef(true);
  const resizeStartXRef = useRef(0);
  const resizeStartWidthRef = useRef(sidebarWidth);
  const latestSidebarWidthRef = useRef(sidebarWidth);
  const sidebarResizeRafRef = useRef<number | null>(null);

  const isNearThreadBottom = useCallback((element: HTMLDivElement) => {
    const distance =
      element.scrollHeight - element.scrollTop - element.clientHeight;
    return distance < 96;
  }, []);

  const updateThreadScrollState = useCallback(() => {
    const element = messageListRef.current;
    if (!element) return;

    const isNearBottom = isNearThreadBottom(element);
    isThreadNearBottomRef.current = isNearBottom;
    setShowScrollToBottom(!isNearBottom);
    setSelectionToolbar(null);
  }, [isNearThreadBottom]);

  const scrollThreadToBottom = useCallback((behavior: ScrollBehavior) => {
    const element = messageListRef.current;
    if (!element) return;

    element.scrollTo({
      top: element.scrollHeight,
      behavior,
    });
    isThreadNearBottomRef.current = true;
    setShowScrollToBottom(false);
  }, []);

  useEffect(() => {
    currentConversationRef.current = currentConversation;
  }, [currentConversation]);

  useEffect(() => {
    messagesRef.current = messages;
    const frame = window.requestAnimationFrame(() => {
      if (shouldStickToBottomRef.current || isThreadNearBottomRef.current) {
        scrollThreadToBottom("smooth");
        shouldStickToBottomRef.current = false;
        return;
      }

      updateThreadScrollState();
    });

    return () => window.cancelAnimationFrame(frame);
  }, [messages, scrollThreadToBottom, streamingText, updateThreadScrollState]);

  useEffect(() => {
    streamingTextRef.current = streamingText;
  }, [streamingText]);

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

  useEffect(() => {
    if (!imageViewer) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setImageViewer(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [imageViewer]);

  const selectedProvider = useMemo(
    () =>
      settings.providers.find((provider) => provider.id === selectedProviderId),
    [selectedProviderId, settings.providers],
  );

  const modelOptions = useMemo(
    () =>
      settings.providers
        .filter((provider) =>
          mode === "image"
            ? supportsMode(provider, "image")
            : supportsMode(provider, "chat"),
        )
        .map((provider) => {
          const models = getModelsForMode(provider, mode);
          return {
            label: provider.name,
            options: models.map((model) => ({
              label: model,
              value: `${provider.id}::${model}`,
              providerId: provider.id,
              providerName: provider.name,
              model,
            })),
          };
        })
        .filter((group) => group.options.length > 0),
    [mode, settings.providers],
  );

  const selectedModelValue = `${selectedProviderId}::${selectedModel}`;

  const conversationGroups = useMemo(() => {
    const today = new Date();
    const yesterday = getYesterday();
    const groups = [
      {
        key: "today",
        title: t("aiAssistant.page.sidebar.groups.today"),
        items: [] as AiConversation[],
      },
      {
        key: "yesterday",
        title: t("aiAssistant.page.sidebar.groups.yesterday"),
        items: [] as AiConversation[],
      },
      {
        key: "earlier",
        title: t("aiAssistant.page.sidebar.groups.earlier"),
        items: [] as AiConversation[],
      },
    ];

    conversations.forEach((conversation) => {
      const date = new Date(conversation.updated_at || conversation.created_at);
      if (Number.isNaN(date.getTime())) {
        groups[2].items.push(conversation);
        return;
      }

      if (isSameCalendarDay(date, today)) {
        groups[0].items.push(conversation);
        return;
      }

      if (isSameCalendarDay(date, yesterday)) {
        groups[1].items.push(conversation);
        return;
      }

      groups[2].items.push(conversation);
    });

    return groups.filter((group) => group.items.length > 0);
  }, [conversations, t]);

  const filteredConversations = useMemo(() => {
    const keyword = searchModalKeyword.trim().toLowerCase();
    if (!keyword) {
      return conversations;
    }

    return conversations.filter((item) => {
      const title = item.title.toLowerCase();
      const model = (item.model || "").toLowerCase();
      return title.includes(keyword) || model.includes(keyword);
    });
  }, [conversations, searchModalKeyword]);

  const loadConversations = useCallback(async () => {
    const result = await aiApi.listConversations();
    setConversations(result.data);
    return result.data;
  }, []);

  const loadModelSettings = useCallback(async () => {
    try {
      const record = await userSettingApi.getUserSetting(AI_MODEL_SETTINGS_KEY);
      const merged = mergeSettings(record.setting_value as AiModelSettings);
      setSettings(merged);
      return merged;
    } catch {
      setSettings(DEFAULT_AI_MODEL_SETTINGS);
      return DEFAULT_AI_MODEL_SETTINGS;
    }
  }, []);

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
    async (conversationId: string) => {
      const conversation = await aiApi.getConversation(conversationId);
      clearPendingImageAttachments();
      setQuotedMessage(null);
      setEditingMessageId(null);
      setEditingContent("");
      setShowScrollToBottom(false);
      setHighlightedMessageId(null);
      setSelectionToolbar(null);
      shouldStickToBottomRef.current = true;
      setCurrentConversation(conversation);
      setMessages(conversation.messages || []);
      if (conversation.provider_id) {
        setSelectedProviderId(conversation.provider_id);
      }
      if (conversation.model) {
        setSelectedModel(conversation.model);
      }
      setMode(conversation.mode || "chat");
      setIsSearchModalOpen(false);
    },
    [clearPendingImageAttachments],
  );

  const startNewConversation = useCallback(() => {
    setCurrentConversation(null);
    setMessages([]);
    setDraft("");
    setStreamingText("");
    setQuotedMessage(null);
    setEditingMessageId(null);
    setEditingContent("");
    setShowScrollToBottom(false);
    setHighlightedMessageId(null);
    setSelectionToolbar(null);
    clearPendingImageAttachments();
    pendingAssistantRef.current = null;
    setStreamId(null);
    setStreamingStatus("idle");
    shouldStickToBottomRef.current = true;
    composerInputRef.current?.focus();
  }, [clearPendingImageAttachments]);

  useEffect(() => {
    const init = async () => {
      try {
        const merged = await loadModelSettings();
        setSelectedProviderId(merged.defaultTextProviderId);
        setSelectedModel(merged.defaultTextModel);
        const list = await loadConversations();
        if (list[0]) {
          await openConversation(list[0].id);
        }
      } finally {
        setLoading(false);
      }
    };
    void init();
  }, [loadConversations, loadModelSettings, openConversation]);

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

  const createConversationIfNeeded = useCallback(
    async (
      prompt: string,
      provider: AiProviderConfig,
      conversationMode: AiConversationMode,
      model: string,
    ) => {
      if (currentConversationRef.current) return currentConversationRef.current;
      const title = prompt.trim().slice(0, 32) || t("aiAssistant.chat.newChat");
      const created = await aiApi.createConversation({
        title,
        provider_id: provider.id,
        model,
        mode: conversationMode,
      });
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
    ): Promise<AiRequestTarget | null> => {
      const textProvider = supportsMode(selectedProvider, "chat")
        ? selectedProvider
        : settings.providers.find(
            (provider) => provider.id === settings.defaultTextProviderId,
          ) ||
          settings.providers.find((provider) => supportsMode(provider, "chat"));
      if (!textProvider) {
        message.warning(t("aiAssistant.chat.providerRequired"));
        return null;
      }

      const shouldGenerateImage =
        !hasAttachments && isImageGenerationPrompt(prompt);
      const requestMode: AiConversationMode = shouldGenerateImage
        ? "image"
        : "chat";
      let provider = textProvider;
      let requestModel = supportsMode(selectedProvider, "chat")
        ? selectedModel
        : settings.defaultTextModel;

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
        const textModels = getModelsForMode(textProvider, "chat");
        if (!textModels.includes(requestModel)) {
          requestModel = textModels[0];
        }
      }

      return {
        provider,
        model: requestModel,
        mode: requestMode,
      };
    },
    [
      selectedModel,
      selectedProvider,
      settings.defaultImageModel,
      settings.defaultImageProviderId,
      settings.defaultTextModel,
      settings.defaultTextProviderId,
      settings.providers,
      t,
    ],
  );

  const finishTextStream = useCallback(
    async (
      status: "completed" | "failed" | "cancelled",
      errorMessage?: string,
    ) => {
      const pending = pendingAssistantRef.current;
      if (!pending) {
        setStreamId(null);
        setStreamingStatus("idle");
        return;
      }
      const finalContent =
        streamingTextRef.current ||
        (status === "failed"
          ? errorMessage || t("aiAssistant.chat.streamFailed")
          : pending.content);
      const updated = await aiApi.updateMessage(pending.id, {
        content: finalContent,
        status,
        metadata: errorMessage ? { error: errorMessage } : {},
      });
      setMessages((current) =>
        current.map((messageItem) =>
          messageItem.id === updated.id ? updated : messageItem,
        ),
      );
      pendingAssistantRef.current = null;
      setStreamingText("");
      setStreamId(null);
      setStreamingStatus(status === "failed" ? "error" : "idle");
      void loadConversations();
    },
    [loadConversations, t],
  );

  const handleImageFinal = useCallback(
    async (event: Record<string, any>) => {
      const pending = pendingAssistantRef.current;
      const conversation = currentConversationRef.current;
      if (!pending || !conversation) return;
      let asset: AiAsset | null = null;
      if (event.imageBase64) {
        const mimeType = event.mimeType || "image/png";
        const blob = base64ToBlob(String(event.imageBase64), mimeType);
        asset = await aiApi.uploadAsset({
          conversation_id: conversation.id,
          message_id: pending.id,
          file: blob,
          file_name: "generated-image.png",
          mime_type: mimeType,
          prompt: lastPromptRef.current,
          provider_id: selectedProviderId,
          model: selectedModel,
          metadata: { revisedPrompt: event.revisedPrompt },
        });
      }
      const updated = await aiApi.updateMessage(pending.id, {
        content: event.revisedPrompt || t("aiAssistant.chat.imageGenerated"),
        status: "completed",
        metadata: asset
          ? { assetIds: [asset.id] }
          : { imageUrl: event.imageUrl },
      });
      const withAsset = asset ? { ...updated, assets: [asset] } : updated;
      setMessages((current) =>
        current.map((messageItem) =>
          messageItem.id === updated.id ? withAsset : messageItem,
        ),
      );
      pendingAssistantRef.current = null;
      setStreamingText("");
      setStreamId(null);
      setStreamingStatus("idle");
      void loadConversations();
    },
    [loadConversations, selectedModel, selectedProviderId, t],
  );

  useEffect(() => {
    return rendererIpc.onAiStreamEvent(
      async ({ streamId: incomingId, event }) => {
        if (incomingId !== streamId) return;
        if (event.type === "text_delta") {
          setStreamingText((current) => {
            const next = current + String(event.delta || "");
            streamingTextRef.current = next;
            return next;
          });
          return;
        }
        if (event.type === "image_final") {
          await handleImageFinal(event);
          return;
        }
        if (event.type === "done") {
          await finishTextStream("completed");
          return;
        }
        if (event.type === "cancelled") {
          await finishTextStream("cancelled");
          return;
        }
        if (event.type === "error") {
          await finishTextStream("failed", event.message);
        }
      },
    );
  }, [finishTextStream, handleImageFinal, streamId]);

  const submitPrompt = useCallback(
    async (overridePrompt?: string) => {
      const pendingAttachments = pendingImageAttachmentsRef.current;
      const promptText = (overridePrompt ?? draft).trim();
      const prompt =
        promptText ||
        (pendingAttachments.length > 0
          ? t("aiAssistant.chat.imageAttachmentPrompt")
          : "");
      if (
        (!prompt && pendingAttachments.length === 0) ||
        streamingStatus === "streaming" ||
        streamingStatus === "image"
      ) {
        return;
      }

      try {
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
        );
        if (!target) return;

        const { provider, model: requestModel, mode: requestMode } = target;
        const secret = await rendererIpc.getProviderSecretStatus(provider.id);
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
        const quote = quotedMessage;
        lastPromptRef.current = prompt;
        setSelectedProviderId(provider.id);
        setSelectedModel(requestModel);
        setMode(requestMode);
        const conversation = await createConversationIfNeeded(
          prompt,
          provider,
          requestMode,
          requestModel,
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
        shouldStickToBottomRef.current = true;
        setMessages((current) => [
          ...current,
          userMessageWithAssets,
          assistantMessage,
        ]);
        setDraft("");
        setQuotedMessage(null);
        clearPendingImageAttachments();
        setStreamingText("");
        setStreamingStatus(requestMode === "image" ? "image" : "streaming");
        const nextStreamId = crypto.randomUUID();
        setStreamId(nextStreamId);
        await rendererIpc.startAiStream({
          streamId: nextStreamId,
          provider,
          model: requestModel,
          imageModel: requestMode === "image" ? requestModel : undefined,
          mode: requestMode,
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
        });
      } catch (error: any) {
        message.error(error?.message || t("aiAssistant.chat.sendFailed"));
        setStreamingStatus("error");
        setStreamId(null);
      }
    },
    [
      createConversationIfNeeded,
      clearPendingImageAttachments,
      draft,
      navigate,
      quotedMessage,
      resolveRequestTarget,
      streamingStatus,
      t,
    ],
  );

  useEffect(() => {
    if (!initialPrompt || draftSubmittedRef.current || loading) return;
    draftSubmittedRef.current = true;
    void submitPrompt(initialPrompt);
  }, [initialPrompt, loading, submitPrompt]);

  const stopStream = async () => {
    if (!streamId) return;
    await rendererIpc.cancelAiStream(streamId);
  };

  const renameConversation = async (conversation: AiConversation) => {
    const nextTitle = window.prompt(
      t("aiAssistant.chat.renamePrompt"),
      conversation.title,
    );
    if (!nextTitle) return;
    const updated = await aiApi.updateConversation(conversation.id, {
      title: nextTitle,
    });
    setConversations((current) =>
      current.map((item) => (item.id === updated.id ? updated : item)),
    );
    if (currentConversation?.id === updated.id) {
      setCurrentConversation(updated);
    }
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
      if (!isSidebarExpanded) {
        openSidebar();
      }
      startNewConversation();
      return;
    }

    if (actionKey === "search") {
      openSearchModal();
      return;
    }

    if (!isSidebarExpanded) {
      openSidebar();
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

  const applyCardPrompt = (card: AssistantCard) => {
    const prompt = t(`aiAssistant.page.cards.${card.promptKey}.description`);
    setDraft(prompt);
    composerInputRef.current?.focus();
  };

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
    } catch {
      message.error(t("aiAssistant.chat.copyFailed"));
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

  const copyAssetImage = async (asset: AiAsset) => {
    await copyImageFromUrl(toAssetUrl(asset), asset.mime_type);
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
    if (streamingStatus === "streaming" || streamingStatus === "image") return;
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

  const submitEditedMessage = async (item: AiMessage) => {
    const prompt = editingContent.trim();
    if (!prompt || isSubmittingEdit) {
      if (!prompt) message.warning(t("aiAssistant.chat.editEmpty"));
      return;
    }

    if (streamingStatus === "streaming" || streamingStatus === "image") {
      return;
    }

    setIsSubmittingEdit(true);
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
      const secret = await rendererIpc.getProviderSecretStatus(provider.id);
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
      shouldStickToBottomRef.current = true;
      setMessages(nextMessages);
      setSelectedProviderId(provider.id);
      setSelectedModel(requestModel);
      setMode(requestMode);
      setEditingMessageId(null);
      setEditingContent("");
      lastPromptRef.current = prompt;
      setStreamingText("");
      setStreamingStatus(requestMode === "image" ? "image" : "streaming");
      const nextStreamId = crypto.randomUUID();
      setStreamId(nextStreamId);
      await rendererIpc.startAiStream({
        streamId: nextStreamId,
        provider,
        model: requestModel,
        imageModel: requestMode === "image" ? requestModel : undefined,
        mode: requestMode,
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
      void loadConversations();
    } catch (error: any) {
      message.error(error?.message || t("aiAssistant.chat.editFailed"));
      setStreamingStatus("error");
      setStreamId(null);
    } finally {
      setIsSubmittingEdit(false);
    }
  };

  const stageStyle = {
    gridTemplateColumns: `${isSidebarExpanded ? sidebarWidth : AI_ASSISTANT_SIDEBAR_COLLAPSED_WIDTH}px minmax(0, 1fr)`,
    "--ai-assistant-sidebar-width": `${isSidebarExpanded ? sidebarWidth : AI_ASSISTANT_SIDEBAR_COLLAPSED_WIDTH}px`,
  } as CSSProperties;

  const hasMessages = messages.length > 0;

  return (
    <div
      className={`theme-page theme-page--overview ai-assistant-page${isSidebarExpanded ? " is-expanded" : " is-collapsed"}`}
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
                  <span>{t("aiAssistant.page.sidebar.actions.newChat")}</span>
                  <kbd className="ai-assistant-history-panel__shortcut">
                    ⌘ N
                  </kbd>
                </button>

                <button
                  type="button"
                  className="ai-assistant-history-panel__action ai-assistant-history-panel__action--search"
                  onClick={() => handleSidebarAction("search")}
                >
                  <span className="ai-assistant-history-panel__action-icon">
                    <SearchOutlined />
                  </span>
                  <span>{t("aiAssistant.page.sidebar.actions.search")}</span>
                  <kbd className="ai-assistant-history-panel__shortcut">
                    ⌘ K
                  </kbd>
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

                          return (
                            <button
                              key={conversation.id}
                              type="button"
                              className={`ai-assistant-history-item${isActive ? " is-active" : ""}`}
                              onClick={() =>
                                void openConversation(conversation.id)
                              }
                            >
                              <span className="ai-assistant-history-item__body">
                                <strong>{conversation.title}</strong>
                              </span>
                              <time
                                className="ai-assistant-history-item__time"
                                dateTime={conversation.updated_at}
                              >
                                {formatConversationTime(
                                  conversation.updated_at ||
                                    conversation.created_at,
                                )}
                              </time>
                              <Dropdown
                                menu={{
                                  items: [
                                    {
                                      key: "rename",
                                      icon: <EditOutlined />,
                                      label: t("common.actions.edit"),
                                      onClick: () =>
                                        void renameConversation(conversation),
                                    },
                                    {
                                      key: "delete",
                                      icon: <DeleteOutlined />,
                                      label: t("common.actions.delete"),
                                      danger: true,
                                      onClick: () =>
                                        void deleteConversation(conversation),
                                    },
                                  ],
                                }}
                                trigger={["click"]}
                              >
                                <MoreOutlined
                                  className="ai-assistant-history-item__more"
                                  onClick={(event) => event.stopPropagation()}
                                />
                              </Dropdown>
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  ))
                ) : (
                  <div className="ai-assistant-history-panel__empty">
                    {t("aiAssistant.chat.noHistory")}
                  </div>
                )}
              </div>

              <button
                type="button"
                className="ai-assistant-history-panel__explore"
                onClick={() => handleSidebarAction("plugins")}
              >
                <span className="ai-assistant-history-panel__explore-icon">
                  <AppstoreOutlined />
                </span>
                <span className="ai-assistant-history-panel__explore-copy">
                  <strong>{t("aiAssistant.page.sidebar.explore.title")}</strong>
                  <small>
                    {t("aiAssistant.page.sidebar.explore.description")}
                  </small>
                </span>
                <span className="ai-assistant-history-panel__explore-arrow">
                  <RightOutlined />
                </span>
              </button>
            </aside>
          ) : (
            <div className="ai-assistant-compact-side">
              <aside
                className="ai-assistant-compact-rail"
                aria-label={t("aiAssistant.page.sidebar.label")}
              >
                <button
                  type="button"
                  className="ai-assistant-compact-rail__button ai-assistant-compact-rail__button--expand"
                  onClick={() => openSidebar()}
                  aria-label={t("aiAssistant.page.sidebar.expand")}
                >
                  <RightOutlined />
                </button>

                <div className="ai-assistant-compact-rail__body">
                  {sidebarActions.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      className="ai-assistant-compact-rail__button"
                      aria-label={t(
                        `aiAssistant.page.sidebar.actions.${item.key}`,
                      )}
                      onClick={() => handleSidebarAction(item.key)}
                    >
                      {item.icon}
                    </button>
                  ))}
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

        <section className="ai-assistant-workspace">
          <div className="ai-assistant-workspace__halo ai-assistant-workspace__halo--top" />
          <div className="ai-assistant-workspace__halo ai-assistant-workspace__halo--bottom" />

          <div className="ai-assistant-overview">
            {hasMessages ? (
              <>
                <section
                  ref={messageListRef}
                  className="ai-assistant-thread"
                  aria-label={t("aiAssistant.chat.title")}
                  onScroll={updateThreadScrollState}
                  onMouseUp={handleThreadSelectionMouseUp}
                  onKeyUp={handleThreadSelectionKeyUp}
                >
                  {messages.map((item) => {
                    const isPending =
                      pendingAssistantRef.current?.id === item.id;
                    const content =
                      isPending && streamingText ? streamingText : item.content;
                    const messageTime = formatMessageTime(item.created_at);
                    const assets = item.assets || [];
                    const quote = getMessageQuote(item);
                    const isEditing =
                      item.role === "user" && editingMessageId === item.id;
                    const isWaiting =
                      isPending &&
                      !content &&
                      (item.status === "pending" ||
                        item.status === "streaming");
                    const waitingMode =
                      item.status === "pending" ? "image" : "text";
                    const waitingLabel =
                      waitingMode === "image"
                        ? t("aiAssistant.chat.generatingImage")
                        : t("aiAssistant.chat.thinking");
                    const fallbackLabel =
                      item.status === "pending" || item.status === "streaming"
                        ? waitingLabel
                        : t(`aiAssistant.chat.status.${item.status}`);
                    const messageContent = (
                      <div className="ai-assistant-message__content">
                        {item.status !== "completed" && !isWaiting ? (
                          <Tag className="ai-assistant-message__status">
                            {t(`aiAssistant.chat.status.${item.status}`)}
                          </Tag>
                        ) : null}
                        {quote ? (
                          <button
                            type="button"
                            className="ai-assistant-message__quote"
                            onClick={() => scrollToMessage(quote.messageId)}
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
                                setEditingContent(event.target.value)
                              }
                              onPressEnter={(event) => {
                                if (!event.shiftKey) {
                                  event.preventDefault();
                                  void submitEditedMessage(item);
                                }
                              }}
                            />
                            <div className="ai-assistant-message__edit-actions">
                              <button
                                type="button"
                                className="ai-assistant-message__edit-cancel"
                                onClick={cancelEditingMessage}
                              >
                                {t("common.actions.cancel")}
                              </button>
                              <button
                                type="button"
                                className="ai-assistant-message__edit-submit"
                                disabled={isSubmittingEdit}
                                onClick={() => void submitEditedMessage(item)}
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
                        {assets.map((asset) => {
                          const imageUrl = toAssetUrl(asset);
                          const imageAlt = asset.prompt || asset.file_name;
                          return (
                            <Dropdown
                              key={asset.id}
                              trigger={["contextMenu"]}
                              menu={{
                                items: [
                                  {
                                    key: "copyImage",
                                    icon: <CopyOutlined />,
                                    label: t(
                                      "aiAssistant.chat.actions.copyImage",
                                    ),
                                    onClick: () => void copyAssetImage(asset),
                                  },
                                ],
                              }}
                            >
                              <button
                                type="button"
                                className="ai-assistant-generated-image-button"
                                onClick={() =>
                                  setImageViewer({
                                    src: imageUrl,
                                    alt: imageAlt,
                                  })
                                }
                                onContextMenu={(event) =>
                                  event.stopPropagation()
                                }
                                aria-label={imageAlt}
                              >
                                <img
                                  className="ai-assistant-generated-image"
                                  src={imageUrl}
                                  alt={imageAlt}
                                />
                              </button>
                            </Dropdown>
                          );
                        })}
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
                                    void copyMessageContent(content),
                                },
                              ],
                            }}
                          >
                            {isWaiting ? (
                              <BorderBeam
                                className={`ai-assistant-message__beam${waitingMode === "image" ? " ai-assistant-message__beam--image" : ""}`}
                                size="md"
                                colorVariant={
                                  waitingMode === "image" ? "colorful" : "ocean"
                                }
                                theme={isDarkMode ? "dark" : "light"}
                                duration={waitingMode === "image" ? 2.8 : 2.2}
                                strength={waitingMode === "image" ? 0.82 : 0.72}
                                brightness={1.15}
                                saturation={1.05}
                                borderRadius={12}
                                active={!prefersReducedMotion}
                              >
                                {messageContent}
                              </BorderBeam>
                            ) : (
                              messageContent
                            )}
                          </Dropdown>

                          <div className="ai-assistant-message__hover-row">
                            {item.role === "assistant" ? (
                              <div className="ai-assistant-message__actions">
                                <Tooltip
                                  title={t("aiAssistant.chat.actions.copy")}
                                >
                                  <button
                                    type="button"
                                    aria-label={t(
                                      "aiAssistant.chat.actions.copy",
                                    )}
                                    onClick={() =>
                                      void copyMessageContent(content)
                                    }
                                  >
                                    <CopyOutlined />
                                  </button>
                                </Tooltip>
                                <Tooltip
                                  title={t("aiAssistant.chat.actions.quote")}
                                >
                                  <button
                                    type="button"
                                    aria-label={t(
                                      "aiAssistant.chat.actions.quote",
                                    )}
                                    onClick={() =>
                                      quoteAssistantMessage(item, content)
                                    }
                                  >
                                    <RollbackOutlined />
                                  </button>
                                </Tooltip>
                                <Tooltip
                                  title={t("aiAssistant.chat.actions.like")}
                                >
                                  <button
                                    type="button"
                                    aria-label={t(
                                      "aiAssistant.chat.actions.like",
                                    )}
                                  >
                                    <LikeOutlined />
                                  </button>
                                </Tooltip>
                                <Tooltip
                                  title={t("aiAssistant.chat.actions.dislike")}
                                >
                                  <button
                                    type="button"
                                    aria-label={t(
                                      "aiAssistant.chat.actions.dislike",
                                    )}
                                  >
                                    <DislikeOutlined />
                                  </button>
                                </Tooltip>
                                <Tooltip
                                  title={t(
                                    "aiAssistant.chat.actions.regenerate",
                                  )}
                                >
                                  <button
                                    type="button"
                                    aria-label={t(
                                      "aiAssistant.chat.actions.regenerate",
                                    )}
                                  >
                                    <ReloadOutlined />
                                  </button>
                                </Tooltip>
                              </div>
                            ) : (
                              <div className="ai-assistant-message__actions">
                                <Tooltip
                                  title={t("aiAssistant.chat.actions.copy")}
                                >
                                  <button
                                    type="button"
                                    aria-label={t(
                                      "aiAssistant.chat.actions.copy",
                                    )}
                                    onClick={() =>
                                      void copyMessageContent(content)
                                    }
                                  >
                                    <CopyOutlined />
                                  </button>
                                </Tooltip>
                                <Tooltip title={t("common.actions.edit")}>
                                  <button
                                    type="button"
                                    aria-label={t("common.actions.edit")}
                                    onClick={() => startEditingMessage(item)}
                                  >
                                    <EditOutlined />
                                  </button>
                                </Tooltip>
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
                </section>
                {selectionToolbar ? (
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
                      onClick={() => void copySelectedText()}
                      aria-label={t("aiAssistant.chat.actions.copy")}
                    >
                      <CopyOutlined />
                      <span>{t("aiAssistant.chat.actions.copy")}</span>
                    </button>
                    <button
                      type="button"
                      onClick={quoteSelectedText}
                      aria-label={t("aiAssistant.chat.actions.quote")}
                    >
                      <RollbackOutlined />
                      <span>{t("aiAssistant.chat.actions.quote")}</span>
                    </button>
                  </div>
                ) : null}
                {showScrollToBottom ? (
                  <button
                    type="button"
                    className="ai-assistant-scroll-bottom"
                    onClick={() => scrollThreadToBottom("smooth")}
                    aria-label={t("aiAssistant.chat.actions.scrollBottom")}
                  >
                    <ArrowDownOutlined />
                  </button>
                ) : null}
              </>
            ) : (
              <>
                <section className="ai-assistant-hero">
                  <div className="ai-assistant-hero__badge">
                    <span className="ai-assistant-hero__badge-core">
                      <RobotOutlined />
                    </span>
                  </div>

                  <div className="ai-assistant-hero__copy">
                    <h1>{t("aiAssistant.page.hero.title")}</h1>
                    <p>{t("aiAssistant.page.hero.subtitle")}</p>
                  </div>
                </section>

                <section
                  className="ai-assistant-card-grid"
                  aria-label={t("aiAssistant.page.sections.capabilities")}
                >
                  {assistantCards.map((card) => (
                    <button
                      key={card.key}
                      type="button"
                      className={`ai-assistant-card ai-assistant-card--${card.key}`}
                      onClick={() => applyCardPrompt(card)}
                    >
                      <span className="ai-assistant-card__icon">
                        {card.icon}
                      </span>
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
              </>
            )}
          </div>

          <div className="ai-assistant-bottom">
            <section
              className="ai-assistant-composer"
              aria-label={t("aiAssistant.page.composer.label")}
            >
              <input
                ref={attachmentInputRef}
                className="ai-assistant-composer__file-input"
                type="file"
                accept="image/*"
                multiple
                onChange={handleAttachmentInputChange}
              />
              {quotedMessage ? (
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
                    onClick={() => setQuotedMessage(null)}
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
                  {pendingImageAttachments.map((attachment) => (
                    <div
                      key={attachment.id}
                      className="ai-assistant-composer__attachment"
                    >
                      <img
                        src={attachment.previewUrl}
                        alt={attachment.fileName}
                      />
                      <span className="ai-assistant-composer__attachment-copy">
                        <strong>{attachment.fileName}</strong>
                        <small>{formatAttachmentSize(attachment.size)}</small>
                      </span>
                      <button
                        type="button"
                        className="ai-assistant-composer__attachment-remove"
                        onClick={() =>
                          removePendingImageAttachment(attachment.id)
                        }
                        aria-label={t("aiAssistant.chat.removeAttachment")}
                      >
                        <CloseOutlined />
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
              <div className="ai-assistant-composer__field">
                <TextArea
                  ref={composerInputRef}
                  value={draft}
                  autoSize={{ minRows: 1, maxRows: 4 }}
                  placeholder={
                    mode === "image"
                      ? t("aiAssistant.chat.imagePlaceholder")
                      : t("aiAssistant.page.composer.placeholder")
                  }
                  onChange={(event) => setDraft(event.target.value)}
                  onPaste={handleComposerPaste}
                  onPressEnter={(event) => {
                    if (!event.shiftKey) {
                      event.preventDefault();
                      void submitPrompt();
                    }
                  }}
                />
              </div>

              <div className="ai-assistant-composer__footer">
                <div className="ai-assistant-composer__tools">
                  {[
                    {
                      key: "attach",
                      icon: <PaperClipOutlined />,
                    },
                    {
                      key: "folder",
                      icon: <FolderOpenOutlined />,
                    },
                    {
                      key: "tools",
                      icon: <ToolOutlined />,
                    },
                    {
                      key: "magic",
                      icon: <ThunderboltOutlined />,
                    },
                    {
                      key: "ideas",
                      icon: <BulbOutlined />,
                    },
                  ].map((item) => (
                    <Tooltip
                      key={item.key}
                      title={t(`aiAssistant.page.composer.tools.${item.key}`)}
                    >
                      <button
                        type="button"
                        className="ai-assistant-composer__tool"
                        onClick={
                          item.key === "attach"
                            ? () => attachmentInputRef.current?.click()
                            : undefined
                        }
                        aria-label={t(
                          `aiAssistant.page.composer.tools.${item.key}`,
                        )}
                      >
                        {item.icon}
                      </button>
                    </Tooltip>
                  ))}
                </div>

                <div className="ai-assistant-model-strip">
                  <Select
                    className="ai-assistant-model-strip__select ai-assistant-model-strip__select--model"
                    value={selectedModelValue}
                    showSearch
                    optionLabelProp="label"
                    popupMatchSelectWidth={false}
                    options={modelOptions}
                    popupClassName="ai-assistant-model-dropdown"
                    filterOption={(input, option) => {
                      const keyword = input.toLowerCase();
                      const label = String(option?.label || "").toLowerCase();
                      const providerName = String(
                        (option as { providerName?: string })?.providerName ||
                          "",
                      ).toLowerCase();
                      return (
                        label.includes(keyword) ||
                        providerName.includes(keyword)
                      );
                    }}
                    onChange={(_, option) => {
                      const selectedOption = Array.isArray(option)
                        ? option[0]
                        : option;
                      const nextProviderId = (
                        selectedOption as { providerId?: string }
                      )?.providerId;
                      const nextModel = (selectedOption as { model?: string })
                        ?.model;

                      if (!nextProviderId || !nextModel) return;
                      setSelectedProviderId(nextProviderId);
                      setSelectedModel(nextModel);
                    }}
                  />
                </div>

                <div className="ai-assistant-composer__actions">
                  {streamingStatus === "streaming" ||
                  streamingStatus === "image" ? (
                    <button
                      type="button"
                      className="ai-assistant-composer__send is-danger"
                      onClick={stopStream}
                      aria-label={t("common.actions.stop")}
                    >
                      <StopOutlined />
                      <span>{t("common.actions.stop")}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="ai-assistant-composer__send"
                      onClick={() => void submitPrompt()}
                      aria-label={t("common.actions.send")}
                    >
                      <SendOutlined />
                      <span>{t("common.actions.send")}</span>
                      <kbd>⌘ ↵</kbd>
                    </button>
                  )}
                </div>
              </div>
            </section>
          </div>
        </section>
      </div>

      {isSearchModalOpen ? (
        <div
          className="ai-assistant-search-modal__backdrop"
          onClick={() => setIsSearchModalOpen(false)}
        >
          <div
            className="ai-assistant-search-modal"
            role="dialog"
            aria-modal="true"
            aria-label={t("aiAssistant.page.sidebar.searchLabel")}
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
                  placeholder={t("aiAssistant.page.searchModal.placeholder")}
                  bordered={false}
                />
              </div>
            </div>

            <p className="ai-assistant-search-modal__label">
              {t("aiAssistant.page.searchModal.recent")}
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
                      <MessageOutlined />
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
                  {t("aiAssistant.page.sidebar.empty")}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {imageViewer ? (
        <div
          className="ai-assistant-image-viewer__backdrop"
          onClick={() => setImageViewer(null)}
        >
          <div
            className="ai-assistant-image-viewer"
            role="dialog"
            aria-modal="true"
            aria-label={imageViewer.alt}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="ai-assistant-image-viewer__close"
              onClick={() => setImageViewer(null)}
              aria-label={t("common.actions.close")}
            >
              <CloseOutlined />
            </button>
            <img src={imageViewer.src} alt={imageViewer.alt} />
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default AIAssistant;
