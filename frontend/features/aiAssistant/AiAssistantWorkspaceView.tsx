import {
  ArrowDownOutlined,
  BulbOutlined,
  CloseOutlined,
  CopyOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  PaperClipOutlined,
  ReloadOutlined,
  RightOutlined,
  RobotOutlined,
  RollbackOutlined,
  StopOutlined,
  ThunderboltOutlined,
  ToolOutlined,
  TranslationOutlined,
  UpOutlined,
  FileImageOutlined,
} from "@ant-design/icons";
import { Dropdown, Input, Select, Tag, Tooltip } from "antd";
import type { TextAreaRef } from "antd/es/input/TextArea";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import type {
  ChangeEvent,
  ClipboardEvent as ReactClipboardEvent,
  KeyboardEvent as ReactKeyboardEvent,
  ReactNode,
  RefObject,
} from "react";
import { useTranslation } from "react-i18next";

import type {
  AiGenerationMode,
  AiMessage,
  TranslationLanguage,
} from "../../types";
import type { DailyQuotaSnapshot } from "../../../shared/ai/quota";
import { AI_ASSISTANT_CARDS, type AiAssistantCard } from "./constants";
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
  onThreadSelectionMouseUp?: () => void;
  onThreadSelectionKeyUp?: (event: ReactKeyboardEvent<HTMLElement>) => void;
  onAttachmentInputChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onComposerPaste: (event: ReactClipboardEvent<HTMLTextAreaElement>) => void;
  onPasteFromClipboard?: () => void | Promise<void>;
  onDraftChange: (value: string) => void;
  onSubmitPrompt: () => void | Promise<void>;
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
  onScrollToMessage?: (messageId: string) => void;
  onCopySelectedText?: () => void | Promise<void>;
  onQuoteSelectedText?: () => void;
  onScrollThreadToBottom?: () => void;
  onImagePreview: (image: AiImageViewerItem) => void;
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
  onThreadSelectionMouseUp,
  onThreadSelectionKeyUp,
  onAttachmentInputChange,
  onComposerPaste,
  onPasteFromClipboard,
  onDraftChange,
  onSubmitPrompt,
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
  onScrollToMessage,
  onCopySelectedText,
  onQuoteSelectedText,
  onScrollThreadToBottom,
  onImagePreview,
}: AiAssistantWorkspaceViewProps) => {
  const { t } = useTranslation();
  const hasMessages = messages.length > 0;
  const canUseQuote = enableQuote && !isTranslationMode;
  const canUseEdit = enableEdit && !isTranslationMode;
  const canUseRegenerate = enableRegenerate && !isTranslationMode;
  const canInteractWithComposer = !isComposerDisabled;
  const effectiveMode = imageEditorItem ? "image" : mode;
  const [isImageEditorDirty, setIsImageEditorDirty] = useState(false);
  const [openImageContextKey, setOpenImageContextKey] = useState<string | null>(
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

  return (
    <section className="ai-assistant-workspace">
      <div className="ai-assistant-workspace__halo ai-assistant-workspace__halo--top" />
      <div className="ai-assistant-workspace__halo ai-assistant-workspace__halo--bottom" />

      <div className="ai-assistant-overview">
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
        ) : hasMessages ? (
          <>
            <section
              ref={messageListRef as RefObject<HTMLElement>}
              className="ai-assistant-thread"
              aria-label={t("aiAssistant.chat.title")}
              onScroll={onThreadScroll}
              onMouseUp={onThreadSelectionMouseUp}
              onKeyUp={onThreadSelectionKeyUp}
            >
              {messages.map((item) => {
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
                              label: t(
                                "aiAssistant.chat.actions.addImageToInput",
                              ),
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
                              onClick: () =>
                                void onDeleteViewerImage(viewerItem),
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
                                void onCopyMessageOrSelection(
                                  item.id,
                                  content,
                                ),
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
          </>
        )}
      </div>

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
              {[
                {
                  key: "attach",
                  icon: <PaperClipOutlined />,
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
                        key: "ideas",
                        icon: <BulbOutlined />,
                      },
                    ]
                  : []),
              ].map((item) => (
                <Tooltip
                  key={item.key}
                  title={t(`aiAssistant.page.composer.tools.${item.key}`)}
                >
                  <button
                    type="button"
                    className="ai-assistant-composer__tool"
                    disabled={isComposerDisabled}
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
                      (option as { providerName?: string })?.providerName || "",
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
              <div
                className="ai-assistant-quota-strip"
                aria-label={t("aiAssistant.quota.label")}
              >
                {quotaItems.map((quota) => (
                  <span
                    key={quota.key}
                    className={`ai-assistant-quota-chip${
                      quota.remaining <= 0 ? " is-empty" : ""
                    }`}
                  >
                    <span>{quota.label}</span>
                    <strong>
                      {quota.remaining}/{quota.limit}
                    </strong>
                  </span>
                ))}
              </div>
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
                    <UpOutlined />
                  </span>
                </button>
              )}
            </div>
          </div>
        </section>
      </div>
    </section>
  );
};
