import {
  ArrowUpOutlined,
  CloseOutlined,
  EditOutlined,
  EyeOutlined,
  LeftOutlined,
  PictureOutlined,
  RightOutlined,
} from "@ant-design/icons";
import { useRef, type ChangeEvent, type RefObject } from "react";
import { useTranslation } from "react-i18next";

import { Tooltip } from "../../components/ui";
import type { AiAsset } from "../../types";
import {
  formatAttachmentSize,
  getAiAssetUrl,
  type AiImageViewerItem,
  type PendingImageAttachment,
} from "./shared";

export type AiImagePresetKey =
  | "cityMap"
  | "aiGlasses"
  | "rag"
  | "naturePoster"
  | "redPortrait"
  | "mathInfographic"
  | "seasonalPackaging"
  | "fashionCover"
  | "streetwearCampaign"
  | "paperPoster"
  | "embroideryBirds"
  | "actionSheet";

type AiImagePreset = {
  key: AiImagePresetKey;
  labelKey: string;
  promptKey: string;
  imageUrl: string;
};

const IMAGE_2_CASE_IMAGE_BASE =
  "https://raw.githubusercontent.com/freestylefly/awesome-gpt-image-2/main/data/images";

const AI_IMAGE_PRESETS: AiImagePreset[] = [
  {
    key: "cityMap",
    labelKey: "aiAssistant.imageHome.presets.cityMap.label",
    promptKey: "aiAssistant.imageHome.presets.cityMap.prompt",
    imageUrl: `${IMAGE_2_CASE_IMAGE_BASE}/case331.png`,
  },
  {
    key: "aiGlasses",
    labelKey: "aiAssistant.imageHome.presets.aiGlasses.label",
    promptKey: "aiAssistant.imageHome.presets.aiGlasses.prompt",
    imageUrl: `${IMAGE_2_CASE_IMAGE_BASE}/case333.png`,
  },
  {
    key: "rag",
    labelKey: "aiAssistant.imageHome.presets.rag.label",
    promptKey: "aiAssistant.imageHome.presets.rag.prompt",
    imageUrl: `${IMAGE_2_CASE_IMAGE_BASE}/case334.png`,
  },
  {
    key: "naturePoster",
    labelKey: "aiAssistant.imageHome.presets.naturePoster.label",
    promptKey: "aiAssistant.imageHome.presets.naturePoster.prompt",
    imageUrl: `${IMAGE_2_CASE_IMAGE_BASE}/case339.jpg`,
  },
  {
    key: "redPortrait",
    labelKey: "aiAssistant.imageHome.presets.redPortrait.label",
    promptKey: "aiAssistant.imageHome.presets.redPortrait.prompt",
    imageUrl: `${IMAGE_2_CASE_IMAGE_BASE}/case340.png`,
  },
  {
    key: "mathInfographic",
    labelKey: "aiAssistant.imageHome.presets.mathInfographic.label",
    promptKey: "aiAssistant.imageHome.presets.mathInfographic.prompt",
    imageUrl: `${IMAGE_2_CASE_IMAGE_BASE}/case341.jpg`,
  },
  {
    key: "seasonalPackaging",
    labelKey: "aiAssistant.imageHome.presets.seasonalPackaging.label",
    promptKey: "aiAssistant.imageHome.presets.seasonalPackaging.prompt",
    imageUrl: `${IMAGE_2_CASE_IMAGE_BASE}/case342.jpg`,
  },
  {
    key: "fashionCover",
    labelKey: "aiAssistant.imageHome.presets.fashionCover.label",
    promptKey: "aiAssistant.imageHome.presets.fashionCover.prompt",
    imageUrl: `${IMAGE_2_CASE_IMAGE_BASE}/case343.jpg`,
  },
  {
    key: "streetwearCampaign",
    labelKey: "aiAssistant.imageHome.presets.streetwearCampaign.label",
    promptKey: "aiAssistant.imageHome.presets.streetwearCampaign.prompt",
    imageUrl: `${IMAGE_2_CASE_IMAGE_BASE}/case344.jpg`,
  },
  {
    key: "paperPoster",
    labelKey: "aiAssistant.imageHome.presets.paperPoster.label",
    promptKey: "aiAssistant.imageHome.presets.paperPoster.prompt",
    imageUrl: `${IMAGE_2_CASE_IMAGE_BASE}/case345.jpg`,
  },
  {
    key: "embroideryBirds",
    labelKey: "aiAssistant.imageHome.presets.embroideryBirds.label",
    promptKey: "aiAssistant.imageHome.presets.embroideryBirds.prompt",
    imageUrl: `${IMAGE_2_CASE_IMAGE_BASE}/case346.jpg`,
  },
  {
    key: "actionSheet",
    labelKey: "aiAssistant.imageHome.presets.actionSheet.label",
    promptKey: "aiAssistant.imageHome.presets.actionSheet.prompt",
    imageUrl: `${IMAGE_2_CASE_IMAGE_BASE}/case347.jpg`,
  },
];

type AiImageHomeViewProps = {
  draft: string;
  isComposerDisabled?: boolean;
  isCurrentConversationRunning?: boolean;
  imageAssets: AiAsset[];
  isImageAssetsLoading?: boolean;
  pendingImageAttachments: PendingImageAttachment[];
  attachmentInputRef: RefObject<HTMLInputElement | null>;
  onAttachmentInputChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onDraftChange: (value: string) => void;
  onSubmit: () => void | Promise<void>;
  onApplyPreset: (prompt: string) => void;
  onRemovePendingImageAttachment: (attachmentId: string) => void;
  onImagePreview: (image: AiImageViewerItem) => void;
  onImageEdit?: (image: AiImageViewerItem) => void;
};

export const AiImageHomeView = ({
  draft,
  isComposerDisabled = false,
  isCurrentConversationRunning = false,
  imageAssets,
  isImageAssetsLoading = false,
  pendingImageAttachments,
  attachmentInputRef,
  onAttachmentInputChange,
  onDraftChange,
  onSubmit,
  onApplyPreset,
  onRemovePendingImageAttachment,
  onImagePreview,
  onImageEdit,
}: AiImageHomeViewProps) => {
  const { t } = useTranslation();
  const presetRowRef = useRef<HTMLDivElement | null>(null);
  const canSubmit =
    !isComposerDisabled &&
    !isCurrentConversationRunning &&
    (draft.trim().length > 0 || pendingImageAttachments.length > 0);
  const scrollPresets = (direction: -1 | 1) => {
    presetRowRef.current?.scrollBy({
      left: direction * 520,
      behavior: "smooth",
    });
  };

  return (
    <main className="ai-image-home" aria-label={t("aiAssistant.imageHome.title")}>
      <div className="ai-image-home__inner">
        <h1>{t("aiAssistant.imageHome.title")}</h1>

        <section className="ai-image-home__prompt-shell">
          <input
            ref={attachmentInputRef as RefObject<HTMLInputElement>}
            type="file"
            accept="image/*"
            multiple
            className="ai-image-home__file-input"
            onChange={onAttachmentInputChange}
          />
          <div className="ai-image-home__prompt-bar">
            <Tooltip content={t("aiAssistant.imageHome.addPhoto")} placement="bottom">
              <button
                type="button"
                className="ai-image-home__photo-button"
                disabled={isComposerDisabled}
                aria-label={t("aiAssistant.imageHome.addPhoto")}
                onClick={() => attachmentInputRef.current?.click()}
              >
                <PictureOutlined />
              </button>
            </Tooltip>

            <textarea
              value={draft}
              rows={1}
              className="ai-image-home__prompt-input"
              placeholder={t("aiAssistant.imageHome.placeholder")}
              disabled={isComposerDisabled}
              onChange={(event) => onDraftChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  if (canSubmit) void onSubmit();
                }
              }}
            />

            <button
              type="button"
              className="ai-image-home__send"
              disabled={!canSubmit}
              aria-label={t("common.actions.send")}
              onClick={() => void onSubmit()}
            >
              <ArrowUpOutlined />
            </button>
          </div>

          {pendingImageAttachments.length > 0 ? (
            <div className="ai-image-home__attachments">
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
                return (
                  <div key={attachment.id} className="ai-image-home__attachment">
                    <button
                      type="button"
                      className="ai-image-home__attachment-preview"
                      onClick={() => onImagePreview(viewerItem)}
                      aria-label={attachment.fileName}
                    >
                      <img
                        src={attachment.previewUrl}
                        alt={attachment.fileName}
                      />
                    </button>
                    <span>
                      <strong>{attachment.fileName}</strong>
                      <small>{formatAttachmentSize(attachment.size)}</small>
                    </span>
                    <button
                      type="button"
                      className="ai-image-home__attachment-remove"
                      onClick={() =>
                        onRemovePendingImageAttachment(attachment.id)
                      }
                      aria-label={t("aiAssistant.chat.removeAttachment")}
                    >
                      <CloseOutlined />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : null}
        </section>

        <section className="ai-image-home__section">
          <div className="ai-image-home__section-head">
            <h2>{t("aiAssistant.imageHome.generatedTitle")}</h2>
            <div className="ai-image-home__carousel-controls">
              <button
                type="button"
                aria-label={t("aiAssistant.imageHome.previousExamples")}
                onClick={() => scrollPresets(-1)}
              >
                <LeftOutlined />
              </button>
              <button
                type="button"
                aria-label={t("aiAssistant.imageHome.nextExamples")}
                onClick={() => scrollPresets(1)}
              >
                <RightOutlined />
              </button>
            </div>
          </div>
          <div className="ai-image-home__preset-row" ref={presetRowRef}>
            {AI_IMAGE_PRESETS.map((preset) => (
              <button
                key={preset.key}
                type="button"
                className="ai-image-home__preset"
                onClick={() => onApplyPreset(t(preset.promptKey))}
              >
                <img
                  src={preset.imageUrl}
                  alt=""
                  loading="lazy"
                  draggable={false}
                />
                <span>{t(preset.labelKey)}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="ai-image-home__section ai-image-home__mine-section">
          <h2>{t("aiAssistant.imageHome.mineTitle")}</h2>
          {isImageAssetsLoading ? (
            <div className="ai-image-home__asset-state">
              {t("common.status.loading")}
            </div>
          ) : imageAssets.length > 0 ? (
            <div className="ai-image-home__asset-grid">
              {imageAssets.map((asset) => {
                const viewerItem: AiImageViewerItem = {
                  key: `image-home:${asset.id}`,
                  src: getAiAssetUrl(asset),
                  alt: asset.prompt || asset.file_name,
                  fileName: asset.file_name,
                  mimeType: asset.mime_type,
                  source: "asset",
                  assetId: asset.id,
                  messageId: asset.message_id || undefined,
                };
                return (
                  <div key={asset.id} className="ai-image-home__asset-shell">
                    <button
                      type="button"
                      className="ai-image-home__asset"
                      onClick={() => onImagePreview(viewerItem)}
                      aria-label={viewerItem.alt}
                    >
                      <img src={viewerItem.src} alt={viewerItem.alt} />
                    </button>
                    <div className="ai-image-home__asset-actions">
                      <Tooltip
                        content={t("aiAssistant.chat.actions.previewImage")}
                        placement="top"
                      >
                        <button
                          type="button"
                          className="ai-image-home__asset-action"
                          onClick={() => onImagePreview(viewerItem)}
                          aria-label={t(
                            "aiAssistant.chat.actions.previewImage",
                          )}
                        >
                          <EyeOutlined />
                        </button>
                      </Tooltip>
                      {onImageEdit ? (
                        <Tooltip
                          content={t("aiAssistant.chat.actions.editImage")}
                          placement="top"
                        >
                          <button
                            type="button"
                            className="ai-image-home__asset-action"
                            onClick={() => onImageEdit(viewerItem)}
                            aria-label={t(
                              "aiAssistant.chat.actions.editImage",
                            )}
                          >
                            <EditOutlined />
                          </button>
                        </Tooltip>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="ai-image-home__asset-state">
              {t("aiAssistant.imageHome.emptyMine")}
            </div>
          )}
        </section>
      </div>
    </main>
  );
};
