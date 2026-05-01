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
  BarChartOutlined,
  BulbOutlined,
  ClockCircleOutlined,
  DeleteOutlined,
  DownOutlined,
  EditOutlined,
  FileImageOutlined,
  FileSearchOutlined,
  LeftOutlined,
  MessageOutlined,
  MoreOutlined,
  PlusOutlined,
  ReloadOutlined,
  RightOutlined,
  RobotOutlined,
  SearchOutlined,
  SendOutlined,
  SettingOutlined,
  StopOutlined,
} from "@ant-design/icons";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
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
import type {
  AiAsset,
  AiConversation,
  AiConversationMode,
  AiMessage,
  AiModelSettings,
  AiProviderConfig,
} from "../../types";

const { TextArea } = Input;

type AssistantCard = {
  key: string;
  icon: ReactNode;
  promptKey: string;
};

type SidebarActionKey = "newChat" | "search" | "plugins" | "automations";

type SidebarAction = {
  key: SidebarActionKey;
  icon: ReactNode;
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
  { key: "plugins", icon: <AppstoreOutlined /> },
  { key: "automations", icon: <ClockCircleOutlined /> },
];

const AI_ASSISTANT_SIDEBAR_WIDTH_STORAGE_KEY = "ai_assistant_sidebar_width";
const AI_ASSISTANT_SIDEBAR_MIN_WIDTH = 138;
const AI_ASSISTANT_SIDEBAR_MAX_WIDTH = 420;
const AI_ASSISTANT_SIDEBAR_DEFAULT_WIDTH = 332;
const AI_ASSISTANT_SIDEBAR_COLLAPSED_WIDTH = 72;
const AI_ASSISTANT_STAGE_SIDE_INSET = 8;
const AI_ASSISTANT_SIDEBAR_EDGE_HOVER_RANGE = 22;

const SYSTEM_PROMPT =
  "You are QiuGe Helper's AI assistant. Answer clearly and help the user finish work inside the desktop app.";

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
            ...(override?.capabilities || {}),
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

const base64ToBlob = (base64: string, mimeType: string): Blob => {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new Blob([bytes], { type: mimeType });
};

export const AIAssistant = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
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
  const messageListRef = useRef<HTMLDivElement | null>(null);
  const resizeStartXRef = useRef(0);
  const resizeStartWidthRef = useRef(sidebarWidth);
  const latestSidebarWidthRef = useRef(sidebarWidth);
  const sidebarResizeRafRef = useRef<number | null>(null);

  useEffect(() => {
    currentConversationRef.current = currentConversation;
  }, [currentConversation]);

  useEffect(() => {
    messagesRef.current = messages;
    window.requestAnimationFrame(() => {
      messageListRef.current?.scrollTo({
        top: messageListRef.current.scrollHeight,
        behavior: "smooth",
      });
    });
  }, [messages, streamingText]);

  useEffect(() => {
    streamingTextRef.current = streamingText;
  }, [streamingText]);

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
      settings.providers.find((provider) => provider.id === selectedProviderId),
    [selectedProviderId, settings.providers],
  );

  const providerOptions = useMemo(
    () =>
      settings.providers
        .filter((provider) =>
          mode === "image"
            ? provider.enabled && provider.capabilities.image
            : provider.enabled && provider.capabilities.text,
        )
        .map((provider) => ({ label: provider.name, value: provider.id })),
    [mode, settings.providers],
  );

  const modelOptions = useMemo(() => {
    if (!selectedProvider) return [];
    return (
      mode === "image"
        ? selectedProvider.imageModels
        : selectedProvider.textModels
    ).map((model) => ({ label: model, value: model }));
  }, [mode, selectedProvider]);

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

  const openConversation = useCallback(async (conversationId: string) => {
    const conversation = await aiApi.getConversation(conversationId);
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
  }, []);

  const startNewConversation = useCallback(() => {
    setCurrentConversation(null);
    setMessages([]);
    setDraft("");
    setStreamingText("");
    pendingAssistantRef.current = null;
    setStreamId(null);
    setStreamingStatus("idle");
    composerInputRef.current?.focus();
  }, []);

  useEffect(() => {
    const init = async () => {
      try {
        let merged = DEFAULT_AI_MODEL_SETTINGS;
        try {
          const record = await userSettingApi.getUserSetting(
            AI_MODEL_SETTINGS_KEY,
          );
          merged = mergeSettings(record.setting_value as AiModelSettings);
        } catch {
          merged = DEFAULT_AI_MODEL_SETTINGS;
        }
        setSettings(merged);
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
  }, [loadConversations, openConversation]);

  const createConversationIfNeeded = useCallback(
    async (prompt: string, provider: AiProviderConfig) => {
      if (currentConversationRef.current) return currentConversationRef.current;
      const title = prompt.trim().slice(0, 32) || t("aiAssistant.chat.newChat");
      const created = await aiApi.createConversation({
        title,
        provider_id: provider.id,
        model: selectedModel,
        mode,
      });
      setCurrentConversation(created);
      setConversations((current) => [created, ...current]);
      return created;
    },
    [mode, selectedModel, t],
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
      const prompt = (overridePrompt ?? draft).trim();
      if (
        !prompt ||
        streamingStatus === "streaming" ||
        streamingStatus === "image"
      ) {
        return;
      }
      const provider = selectedProvider;
      if (!provider) {
        message.warning(t("aiAssistant.chat.providerRequired"));
        return;
      }
      if (mode === "image" && !provider.capabilities.image) {
        message.warning(t("aiAssistant.chat.imageProviderRequired"));
        return;
      }

      try {
        const secret = await rendererIpc.getProviderSecretStatus(provider.id);
        if (!secret?.configured) {
          message.warning(t("aiAssistant.chat.apiKeyRequired"));
          navigate(config.routeKeys.settings.path, {
            state: {
              settingsCategory: "ai",
            },
          });
          return;
        }
        lastPromptRef.current = prompt;
        const conversation = await createConversationIfNeeded(prompt, provider);
        const userMessage = await aiApi.createMessage({
          conversation_id: conversation.id,
          role: "user",
          content: prompt,
          status: "completed",
          provider_id: provider.id,
          model: selectedModel,
        });
        const assistantMessage = await aiApi.createMessage({
          conversation_id: conversation.id,
          role: "assistant",
          content: "",
          status: mode === "image" ? "pending" : "streaming",
          provider_id: provider.id,
          model: selectedModel,
        });
        pendingAssistantRef.current = assistantMessage;
        setMessages((current) => [...current, userMessage, assistantMessage]);
        setDraft("");
        setStreamingText("");
        setStreamingStatus(mode === "image" ? "image" : "streaming");
        const nextStreamId = crypto.randomUUID();
        setStreamId(nextStreamId);
        await rendererIpc.startAiStream({
          streamId: nextStreamId,
          provider,
          model: selectedModel,
          imageModel: mode === "image" ? selectedModel : undefined,
          mode,
          prompt,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            ...messagesRef.current
              .filter(
                (item) => item.role === "user" || item.role === "assistant",
              )
              .map((item) => ({ role: item.role, content: item.content })),
            { role: "user", content: prompt },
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
      draft,
      mode,
      navigate,
      selectedModel,
      selectedProvider,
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

  const changeMode = (nextMode: AiConversationMode) => {
    setMode(nextMode);
    const providerId =
      nextMode === "image"
        ? settings.defaultImageProviderId
        : settings.defaultTextProviderId;
    const model =
      nextMode === "image"
        ? settings.defaultImageModel
        : settings.defaultTextModel;
    setSelectedProviderId(providerId);
    setSelectedModel(model);
  };

  const openSidebar = () => {
    setIsSidebarExpanded(true);
  };

  const openSearchModal = () => {
    setIsSearchModalOpen(true);
    setShouldFocusSearch(true);
  };

  const openSettings = () => {
    navigate(config.routeKeys.settings.path, {
      state: {
        settingsCategory: "ai",
      },
    });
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
    event: React.MouseEvent<HTMLDivElement, MouseEvent>,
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

  const activeModeLabel =
    mode === "image"
      ? t("aiAssistant.chat.modes.image")
      : t("aiAssistant.page.composer.mode");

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
                {sidebarActions.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    className="ai-assistant-history-panel__action"
                    onClick={() => handleSidebarAction(item.key)}
                  >
                    <span className="ai-assistant-history-panel__action-icon">
                      {item.icon}
                    </span>
                    <span>
                      {t(`aiAssistant.page.sidebar.actions.${item.key}`)}
                    </span>
                  </button>
                ))}
              </div>

              <p className="ai-assistant-history-panel__section-label">
                {t("aiAssistant.page.searchModal.recent")}
              </p>
              <div className="ai-assistant-history-panel__list">
                {loading ? (
                  <div className="ai-assistant-history-panel__empty">
                    {t("common.status.loading")}
                  </div>
                ) : conversations.length > 0 ? (
                  conversations.map((conversation) => {
                    const isActive =
                      currentConversation?.id === conversation.id;

                    return (
                      <button
                        key={conversation.id}
                        type="button"
                        className={`ai-assistant-history-item${isActive ? " is-active" : ""}`}
                        onClick={() => void openConversation(conversation.id)}
                      >
                        <span className="ai-assistant-history-item__icon">
                          <MessageOutlined />
                        </span>
                        <span className="ai-assistant-history-item__body">
                          <strong>{conversation.title}</strong>
                          <small>
                            {conversation.model ||
                              t("aiAssistant.chat.noModel")}
                          </small>
                        </span>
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
                  })
                ) : (
                  <div className="ai-assistant-history-panel__empty">
                    {t("aiAssistant.chat.noHistory")}
                  </div>
                )}
              </div>

              <button
                type="button"
                className="ai-assistant-history-panel__settings"
                onClick={openSettings}
              >
                <SettingOutlined />
                <span>{t("aiAssistant.page.sidebar.settings")}</span>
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

          <div className="ai-assistant-model-strip">
            <Select
              value={mode}
              popupMatchSelectWidth={false}
              options={[
                { value: "chat", label: t("aiAssistant.chat.modes.chat") },
                { value: "image", label: t("aiAssistant.chat.modes.image") },
              ]}
              onChange={changeMode}
            />
            <Select
              value={selectedProviderId}
              popupMatchSelectWidth={false}
              options={providerOptions}
              onChange={(providerId) => {
                const provider = settings.providers.find(
                  (item) => item.id === providerId,
                );
                setSelectedProviderId(providerId);
                setSelectedModel(
                  (mode === "image"
                    ? provider?.imageModels[0]
                    : provider?.textModels[0]) || selectedModel,
                );
              }}
            />
            <Select
              value={selectedModel}
              popupMatchSelectWidth={false}
              options={modelOptions}
              onChange={setSelectedModel}
            />
          </div>

          <div className="ai-assistant-overview">
            {hasMessages ? (
              <section
                ref={messageListRef}
                className="ai-assistant-thread"
                aria-label={t("aiAssistant.chat.title")}
              >
                {messages.map((item) => {
                  const isPending = pendingAssistantRef.current?.id === item.id;
                  const content =
                    isPending && streamingText ? streamingText : item.content;

                  return (
                    <article
                      key={item.id}
                      className={`ai-assistant-message ai-assistant-message--${item.role}`}
                    >
                      <div className="ai-assistant-message__avatar">
                        {item.role === "assistant" ? <RobotOutlined /> : "U"}
                      </div>
                      <div className="ai-assistant-message__body">
                        <div className="ai-assistant-message__meta">
                          <strong>
                            {item.role === "assistant"
                              ? t("aiAssistant.chat.assistant")
                              : t("aiAssistant.chat.you")}
                          </strong>
                          {item.status !== "completed" ? (
                            <Tag>
                              {t(`aiAssistant.chat.status.${item.status}`)}
                            </Tag>
                          ) : null}
                        </div>
                        {content ? (
                          <p>{content}</p>
                        ) : (
                          <p className="ai-assistant-message__muted">
                            {mode === "image"
                              ? t("aiAssistant.chat.generatingImage")
                              : t("aiAssistant.chat.thinking")}
                          </p>
                        )}
                        {(item.assets || []).map((asset) => (
                          <img
                            key={asset.id}
                            className="ai-assistant-generated-image"
                            src={toAssetUrl(asset)}
                            alt={asset.prompt || asset.file_name}
                          />
                        ))}
                      </div>
                    </article>
                  );
                })}
              </section>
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
              <Tooltip title={t("aiAssistant.page.composer.add")}>
                <button
                  type="button"
                  className="ai-assistant-composer__add"
                  aria-label={t("aiAssistant.page.composer.add")}
                >
                  <PlusOutlined />
                </button>
              </Tooltip>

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
                  onPressEnter={(event) => {
                    if (!event.shiftKey) {
                      event.preventDefault();
                      void submitPrompt();
                    }
                  }}
                />
              </div>

              <div className="ai-assistant-composer__actions">
                <Dropdown
                  menu={{
                    selectedKeys: [mode],
                    items: [
                      {
                        key: "chat",
                        icon: <MessageOutlined />,
                        label: t("aiAssistant.chat.modes.chat"),
                        onClick: () => changeMode("chat"),
                      },
                      {
                        key: "image",
                        icon: <FileImageOutlined />,
                        label: t("aiAssistant.chat.modes.image"),
                        onClick: () => changeMode("image"),
                      },
                    ],
                  }}
                  trigger={["click"]}
                >
                  <button
                    type="button"
                    className="ai-assistant-composer__mode"
                    aria-label={activeModeLabel}
                  >
                    <span>{activeModeLabel}</span>
                    <DownOutlined />
                  </button>
                </Dropdown>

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
                    <span>{t("common.actions.send")}</span>
                    <SendOutlined />
                  </button>
                )}
              </div>
            </section>

            <p className="ai-assistant-disclaimer">
              {streamingStatus !== "idle" && streamingStatus !== "error" ? (
                <>
                  <ReloadOutlined />{" "}
                  {t(`aiAssistant.chat.streamingStatus.${streamingStatus}`)}
                </>
              ) : (
                t("aiAssistant.page.disclaimer")
              )}
            </p>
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

            <div className="ai-assistant-search-modal__shortcut">
              <span>{t("aiAssistant.page.searchModal.commandMenu")}</span>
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
    </div>
  );
};

export default AIAssistant;
