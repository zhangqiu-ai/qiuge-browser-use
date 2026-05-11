import {
  ArrowDownOutlined,
  BulbOutlined,
  CloseOutlined,
  CopyOutlined,
  DeleteOutlined,
  EditOutlined,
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
} from "@ant-design/icons";
import { Dropdown, Input, Select, Tag, Tooltip } from "antd";
import type { TextAreaRef } from "antd/es/input/TextArea";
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
            : mode === "image"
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
        {hasMessages ? (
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
                const messageContent = (
                  <div className="ai-assistant-message__content">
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
                    {assets.map((asset) => {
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
                      const imageButton = (
                        <button
                          type="button"
                          className="ai-assistant-generated-image-button"
                          onClick={() => onImagePreview(viewerItem)}
                          aria-label={imageAlt}
                        >
                          <img
                            className="ai-assistant-generated-image"
                            src={imageUrl}
                            alt={imageAlt}
                          />
                        </button>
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
                          menu={{ items: imageMenuItems }}
                        >
                          {imageButton}
                        </Dropdown>
                      ) : (
                        <span key={asset.id}>{imageButton}</span>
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
                          {messageContent}
                        </Dropdown>
                      ) : (
                        messageContent
                      )}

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

            {!isTranslationMode ? (
              <div className="ai-assistant-model-strip">
                {managedGeneralMode ? (
                  <div className="ai-assistant-model-strip__managed">
                    <RobotOutlined />
                    <span>{t("aiAssistant.chat.generalAi")}</span>
                  </div>
                ) : (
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
                )}
              </div>
            ) : (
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
            )}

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
