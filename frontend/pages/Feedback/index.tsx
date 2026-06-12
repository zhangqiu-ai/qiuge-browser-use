import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
} from "react";
import { useTranslation } from "react-i18next";
import config from "../../../config";
import {
  publicFeedbackApi,
  type PublicFeedbackType,
} from "../../api/slice/feedback";
import { rendererIpc } from "../../ipc";
import { useAuthStore } from "../../stores";
import {
  Progress,
  UiButton,
  UiInput,
  UiModal,
  UiSelect,
  UiTextarea,
} from "../../components/ui";
import { uiToast } from "../../components/ui/toast";
import "./index.css";

const MAX_TITLE_LENGTH = 160;
const MAX_ATTACHMENT_COUNT = 3;
const MAX_ATTACHMENT_SIZE = 2 * 1024 * 1024;
const MAX_TOTAL_ATTACHMENT_SIZE = 6 * 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const IMAGE_EXTENSION_BY_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

interface SelectedFeedbackImage {
  id: string;
  file: File;
  previewUrl: string;
  width?: number;
  height?: number;
  error?: string;
  uploaded?: boolean;
}

interface SubmittedFeedback {
  id: number;
  uploadToken: string;
  uploadExpiresAt: string;
}

const createImageId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

const formatFileSize = (size: number) => {
  if (size <= 0) {
    return "0 KB";
  }
  if (size >= 1024 * 1024) {
    return `${(size / 1024 / 1024).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(size / 1024))} KB`;
};

const getImageDimensions = (file: File) =>
  new Promise<{ width: number; height: number }>((resolve) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      resolve({ width: image.naturalWidth, height: image.naturalHeight });
      URL.revokeObjectURL(url);
    };
    image.onerror = () => {
      resolve({ width: 0, height: 0 });
      URL.revokeObjectURL(url);
    };
    image.src = url;
  });

const readFeedbackErrorMessage = (error: unknown, fallback: string) => {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
};

export const Feedback = () => {
  const { t } = useTranslation();
  const userInfo = useAuthStore((state) => state.userInfo);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imagesRef = useRef<SelectedFeedbackImage[]>([]);
  const [projectAvailable, setProjectAvailable] = useState<boolean | null>(
    null,
  );
  const [feedbackType, setFeedbackType] = useState<PublicFeedbackType>("bug");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [contact, setContact] = useState("");
  const [images, setImages] = useState<SelectedFeedbackImage[]>([]);
  const [appVersion, setAppVersion] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [submittedFeedback, setSubmittedFeedback] =
    useState<SubmittedFeedback | null>(null);
  const [submitError, setSubmitError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [previewImageId, setPreviewImageId] = useState<string | null>(null);

  useEffect(() => {
    document.title = t("feedbackPage.windowTitle");
  }, [t]);

  useEffect(() => {
    if (!contact && userInfo?.email) {
      setContact(userInfo.email);
    }
  }, [contact, userInfo?.email]);

  useEffect(() => {
    let cancelled = false;

    publicFeedbackApi
      .checkProject(config.feedback.projectKey)
      .then(() => {
        if (!cancelled) setProjectAvailable(true);
      })
      .catch(() => {
        if (!cancelled) setProjectAvailable(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!window.ipcRenderer) {
      setAppVersion("");
      return;
    }

    let cancelled = false;
    rendererIpc
      .getAppVersion()
      .then((version) => {
        if (!cancelled) setAppVersion(String(version || ""));
      })
      .catch(() => {
        if (!cancelled) setAppVersion("");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    imagesRef.current = images;
  }, [images]);

  useEffect(
    () => () => {
      imagesRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    },
    [],
  );

  const feedbackTypeOptions = useMemo(
    () =>
      (["bug", "feature", "question", "other"] as PublicFeedbackType[]).map(
        (value) => ({
          value,
          label: t(`feedbackPage.types.${value}`),
        }),
      ),
    [t],
  );

  const selectedSize = useMemo(
    () => images.reduce((total, item) => total + item.file.size, 0),
    [images],
  );

  const pendingImages = useMemo(
    () => images.filter((item) => !item.uploaded),
    [images],
  );

  const attachmentUsagePercent = Math.min(
    100,
    (selectedSize / MAX_TOTAL_ATTACHMENT_SIZE) * 100,
  );

  const validateFeedback = () => {
    if (!title.trim()) {
      return t("feedbackPage.validation.titleRequired");
    }
    if (title.trim().length > MAX_TITLE_LENGTH) {
      return t("feedbackPage.validation.titleTooLong", {
        count: MAX_TITLE_LENGTH,
      });
    }
    if (!content.trim()) {
      return t("feedbackPage.validation.contentRequired");
    }
    if (projectAvailable === false) {
      return t("feedbackPage.validation.projectUnavailable");
    }
    return "";
  };

  const removeImage = (id: string) => {
    setImages((current) => {
      const removed = current.find((item) => item.id === id);
      if (removed) URL.revokeObjectURL(removed.previewUrl);
      return current.filter((item) => item.id !== id);
    });
  };

  const resetForNewFeedback = () => {
    images.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    setFeedbackType("bug");
    setTitle("");
    setContent("");
    setImages([]);
    setSubmittedFeedback(null);
    setSubmitError("");
    setStatusMessage("");
  };

  const addImageFiles = async (files: File[]) => {
    if (!files.length) return 0;
    const nextImages: SelectedFeedbackImage[] = [];
    let nextTotal = selectedSize;
    let rejectedMessage = "";

    for (const file of files) {
      if (images.length + nextImages.length >= MAX_ATTACHMENT_COUNT) {
        rejectedMessage = t("feedbackPage.validation.imageCount", {
          count: MAX_ATTACHMENT_COUNT,
        });
        break;
      }

      if (!ACCEPTED_IMAGE_TYPES.has(file.type)) {
        rejectedMessage = t("feedbackPage.validation.imageType");
        continue;
      }

      if (file.size > MAX_ATTACHMENT_SIZE) {
        rejectedMessage = t("feedbackPage.validation.imageSize", {
          size: formatFileSize(MAX_ATTACHMENT_SIZE),
        });
        continue;
      }

      if (nextTotal + file.size > MAX_TOTAL_ATTACHMENT_SIZE) {
        rejectedMessage = t("feedbackPage.validation.totalImageSize", {
          size: formatFileSize(MAX_TOTAL_ATTACHMENT_SIZE),
        });
        continue;
      }

      const dimensions = await getImageDimensions(file);
      nextImages.push({
        id: createImageId(),
        file,
        previewUrl: URL.createObjectURL(file),
        width: dimensions.width || undefined,
        height: dimensions.height || undefined,
      });
      nextTotal += file.size;
    }

    if (nextImages.length) {
      setImages((current) => [...current, ...nextImages]);
    }
    if (rejectedMessage) {
      uiToast.warning(rejectedMessage);
    }
    return nextImages.length;
  };

  const handleFileSelect = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    await addImageFiles(files);
  };

  const handlePaste = async (event: ClipboardEvent<HTMLDivElement>) => {
    if (submittedFeedback) return;

    const imageFiles = Array.from(event.clipboardData?.items || [])
      .filter((item) => item.kind === "file" && item.type.startsWith("image/"))
      .map((item, index) => {
        const file = item.getAsFile();
        if (!file) return null;
        if (file.name) return file;

        const extension = IMAGE_EXTENSION_BY_TYPE[file.type] || "png";
        return new File(
          [file],
          `pasted-screenshot-${Date.now()}-${index + 1}.${extension}`,
          {
            type: file.type,
            lastModified: file.lastModified,
          },
        );
      })
      .filter((file): file is File => Boolean(file));

    if (!imageFiles.length) return;

    event.preventDefault();
    const addedCount = await addImageFiles(imageFiles);
    if (addedCount > 0) {
      uiToast.success(
        t("feedbackPage.messages.imagesAdded", { count: addedCount }),
      );
    }
  };

  const uploadImages = async (
    feedbackId: number,
    uploadToken: string,
    targets: SelectedFeedbackImage[],
  ) => {
    if (!targets.length) return 0;

    setUploading(true);
    let failedCount = 0;

    for (const image of targets) {
      try {
        await publicFeedbackApi.uploadAttachment({
          feedbackId,
          uploadToken,
          file: image.file,
          width: image.width,
          height: image.height,
        });
        setImages((current) =>
          current.map((item) =>
            item.id === image.id
              ? { ...item, uploaded: true, error: undefined }
              : item,
          ),
        );
      } catch (error) {
        failedCount += 1;
        const message = readFeedbackErrorMessage(
          error,
          t("feedbackPage.messages.imageUploadFailed"),
        );
        setImages((current) =>
          current.map((item) =>
            item.id === image.id ? { ...item, error: message } : item,
          ),
        );
      }
    }

    setUploading(false);
    return failedCount;
  };

  const handleRetryImages = async () => {
    if (!submittedFeedback) return;

    const failedImages = images.filter((item) => item.error && !item.uploaded);
    const failedCount = await uploadImages(
      submittedFeedback.id,
      submittedFeedback.uploadToken,
      failedImages,
    );

    if (failedCount === 0) {
      uiToast.success(t("feedbackPage.messages.retrySuccess"));
      setStatusMessage(
        t("feedbackPage.messages.successWithId", {
          id: submittedFeedback.id,
        }),
      );
    } else {
      uiToast.warning(
        t("feedbackPage.messages.partialUploadFailed", {
          count: failedCount,
        }),
      );
    }
  };

  const handleSubmit = async () => {
    const validationError = validateFeedback();
    if (validationError) {
      setSubmitError(validationError);
      uiToast.warning(validationError);
      return;
    }

    setSubmitting(true);
    setSubmitError("");
    setStatusMessage("");

    try {
      const result = await publicFeedbackApi.submit({
        project_key: config.feedback.projectKey,
        type: feedbackType,
        title: title.trim(),
        content: content.trim(),
        contact: contact.trim() || undefined,
        app_version: appVersion || undefined,
        os: navigator.platform || undefined,
        device_info: navigator.userAgent || undefined,
      });

      const submitted = {
        id: result.id,
        uploadToken: result.attachmentUploadToken,
        uploadExpiresAt: result.attachmentUploadExpiresAt,
      };
      setSubmittedFeedback(submitted);

      const failedCount = await uploadImages(
        result.id,
        result.attachmentUploadToken,
        pendingImages,
      );

      if (failedCount > 0) {
        const message = t("feedbackPage.messages.partialUploadFailed", {
          count: failedCount,
        });
        setStatusMessage(
          t("feedbackPage.messages.submittedWithUploadWarning", {
            id: result.id,
          }),
        );
        uiToast.warning(message);
        return;
      }

      setStatusMessage(
        t("feedbackPage.messages.successWithId", { id: result.id }),
      );
      uiToast.success(t("feedbackPage.messages.success"));
    } catch (error) {
      const message = readFeedbackErrorMessage(
        error,
        t("feedbackPage.messages.submitFailed"),
      );
      setSubmitError(message);
      uiToast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const canSubmit = !submitting && !uploading && !submittedFeedback;
  const hasFailedImages = images.some((item) => item.error && !item.uploaded);
  const previewImage =
    images.find((image) => image.id === previewImageId) || null;

  return (
    <div
      className="feedback-window theme-page theme-page--management"
      onPaste={(event) => void handlePaste(event)}
    >
      <main className="feedback-window__shell">
        <header className="feedback-window__header">
          <div>
            <div className="feedback-window__eyebrow">
              {t("feedbackPage.eyebrow")}
            </div>
            <h1>{t("feedbackPage.title")}</h1>
          </div>
          <span
            className={`feedback-window__status ${
              projectAvailable === false ? "is-error" : ""
            }`}
          >
            {projectAvailable === null
              ? t("feedbackPage.status.checking")
              : projectAvailable
                ? t("feedbackPage.status.ready")
                : t("feedbackPage.status.unavailable")}
          </span>
        </header>

        <section className="feedback-window__form theme-page-panel">
          <div className="feedback-window__body">
            <div className="feedback-window__grid">
              <label className="feedback-field">
                <span>{t("feedbackPage.fields.type")}</span>
                <UiSelect
                  value={feedbackType}
                  options={feedbackTypeOptions}
                  onChange={(value) =>
                    setFeedbackType(value as PublicFeedbackType)
                  }
                  ariaLabel={t("feedbackPage.fields.type")}
                  isDisabled={Boolean(submittedFeedback)}
                />
              </label>

              <label className="feedback-field">
                <span>{t("feedbackPage.fields.contact")}</span>
                <UiInput
                  value={contact}
                  onValueChange={setContact}
                  placeholder={t("feedbackPage.placeholders.contact")}
                  isDisabled={Boolean(submittedFeedback)}
                />
              </label>
            </div>

            <label className="feedback-field">
              <span>{t("feedbackPage.fields.title")}</span>
              <UiInput
                value={title}
                maxLength={MAX_TITLE_LENGTH}
                onValueChange={setTitle}
                placeholder={t("feedbackPage.placeholders.title")}
                isDisabled={Boolean(submittedFeedback)}
                endContent={
                  <span className="feedback-window__counter">
                    {title.length}/{MAX_TITLE_LENGTH}
                  </span>
                }
              />
            </label>

            <label className="feedback-field">
              <span>{t("feedbackPage.fields.content")}</span>
              <UiTextarea
                minRows={5}
                value={content}
                onValueChange={setContent}
                placeholder={t("feedbackPage.placeholders.content")}
                isDisabled={Boolean(submittedFeedback)}
              />
            </label>

            <div className="feedback-attachments">
              <div className="feedback-attachments__header">
                <span>{t("feedbackPage.fields.attachments")}</span>
                <span>
                  {images.length}/{MAX_ATTACHMENT_COUNT} ·{" "}
                  {formatFileSize(selectedSize)}
                </span>
              </div>

              <Progress
                aria-label={t("feedbackPage.fields.attachments")}
                value={attachmentUsagePercent}
                size="sm"
                className="feedback-attachments__progress"
              />

              <div className="feedback-attachments__actions">
                <UiButton
                  variant="bordered"
                  onPress={() => fileInputRef.current?.click()}
                  isDisabled={
                    Boolean(submittedFeedback) ||
                    images.length >= MAX_ATTACHMENT_COUNT
                  }
                >
                  {t("feedbackPage.actions.addImage")}
                </UiButton>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  multiple
                  hidden
                  onChange={(event) => void handleFileSelect(event)}
                />
              </div>

              {images.length > 0 ? (
                <div className="feedback-attachments__list">
                  {images.map((image) => (
                    <article key={image.id} className="feedback-image">
                      <button
                        type="button"
                        className="feedback-image__preview"
                        onClick={() => setPreviewImageId(image.id)}
                        aria-label={t("feedbackPage.actions.previewImage", {
                          name: image.file.name,
                        })}
                      >
                        <img src={image.previewUrl} alt={image.file.name} />
                      </button>
                      <div className="feedback-image__meta">
                        <strong>{image.file.name}</strong>
                        <span>
                          {formatFileSize(image.file.size)}
                          {image.width && image.height
                            ? ` · ${image.width}×${image.height}`
                            : ""}
                        </span>
                        {image.uploaded ? (
                          <span className="feedback-image__success">
                            {t("feedbackPage.status.uploaded")}
                          </span>
                        ) : null}
                        {image.error ? (
                          <span className="feedback-image__error">
                            {image.error}
                          </span>
                        ) : null}
                      </div>
                      {!submittedFeedback ? (
                        <button
                          type="button"
                          className="feedback-image__remove"
                          onClick={() => removeImage(image.id)}
                        >
                          {t("feedbackPage.actions.removeImage")}
                        </button>
                      ) : null}
                    </article>
                  ))}
                </div>
              ) : null}
            </div>

            {submitError ? (
              <div className="feedback-window__alert is-error">
                {submitError}
              </div>
            ) : null}

            {statusMessage ? (
              <div className="feedback-window__alert is-success">
                {statusMessage}
              </div>
            ) : null}
          </div>

          <footer className="feedback-window__footer">
            {hasFailedImages && submittedFeedback ? (
              <UiButton
                variant="bordered"
                isLoading={uploading}
                onPress={() => void handleRetryImages()}
              >
                {t("feedbackPage.actions.retryImages")}
              </UiButton>
            ) : null}
            {submittedFeedback ? (
              <UiButton variant="bordered" onPress={resetForNewFeedback}>
                {t("feedbackPage.actions.newFeedback")}
              </UiButton>
            ) : null}
            <UiButton
              color="primary"
              variant="solid"
              className="feedback-window__submit-button"
              isLoading={submitting || uploading}
              isDisabled={!canSubmit}
              onPress={() => void handleSubmit()}
            >
              {uploading
                ? t("feedbackPage.actions.uploading")
                : t("feedbackPage.actions.submit")}
            </UiButton>
          </footer>
        </section>
      </main>
      <UiModal
        isOpen={Boolean(previewImage)}
        onOpenChange={(open) => {
          if (!open) setPreviewImageId(null);
        }}
        title={previewImage?.file.name || t("feedbackPage.fields.attachments")}
        size="3xl"
        footer={
          <UiButton variant="bordered" onPress={() => setPreviewImageId(null)}>
            {t("common.actions.close")}
          </UiButton>
        }
      >
        {previewImage ? (
          <div className="feedback-image-preview">
            <img src={previewImage.previewUrl} alt={previewImage.file.name} />
          </div>
        ) : null}
      </UiModal>
    </div>
  );
};
