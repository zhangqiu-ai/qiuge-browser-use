import {
  CloseOutlined,
  CopyOutlined,
  DeleteOutlined,
  EditOutlined,
  FileImageOutlined,
  LeftOutlined,
  PaperClipOutlined,
  RightOutlined,
  ZoomInOutlined,
  ZoomOutOutlined,
} from "@ant-design/icons";
import { Dropdown, type MenuProps } from "antd";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useTranslation } from "react-i18next";

import type { AiImageViewerItem } from "./shared";

const AiImageMarkupEditor = lazy(() => import("./AiImageMarkupEditor"));

type AiImageViewerModalProps = {
  items: AiImageViewerItem[];
  activeIndex: number;
  initialMode?: "preview" | "edit";
  onClose: () => void;
  onNavigate: (index: number) => void;
  onCopy: (item: AiImageViewerItem) => void | Promise<void>;
  onDelete: (item: AiImageViewerItem) => void | Promise<void>;
  onEdit?: (item: AiImageViewerItem) => void;
  onAddToInput?: (item: AiImageViewerItem) => void | Promise<void>;
  onSaveEditedImage: (
    item: AiImageViewerItem,
    file: File,
  ) => boolean | void | Promise<boolean | void>;
};

type PreviewDragState = {
  pointerId: number;
  x: number;
  y: number;
  offsetX: number;
  offsetY: number;
};

const MIN_VIEWER_SCALE = 0.35;
const MAX_VIEWER_SCALE = 4;

const clampViewerScale = (value: number) =>
  Math.min(MAX_VIEWER_SCALE, Math.max(MIN_VIEWER_SCALE, value));

const isEditableTarget = (target: EventTarget | null) =>
  target instanceof HTMLInputElement ||
  target instanceof HTMLTextAreaElement ||
  target instanceof HTMLSelectElement ||
  (target instanceof HTMLElement && target.isContentEditable);

export const AiImageViewerModal = ({
  items,
  activeIndex,
  initialMode = "preview",
  onClose,
  onNavigate,
  onCopy,
  onDelete,
  onEdit,
  onAddToInput,
  onSaveEditedImage,
}: AiImageViewerModalProps) => {
  const { t } = useTranslation();
  const activeItem = items[activeIndex];
  const [isEditing, setIsEditing] = useState(false);
  const [editorDirty, setEditorDirty] = useState(false);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const previewDragRef = useRef<PreviewDragState | null>(null);
  const previewStageRef = useRef<HTMLDivElement | null>(null);

  const canGoPrevious = activeIndex > 0;
  const canGoNext = activeIndex < items.length - 1;

  useEffect(() => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
    setIsEditing(initialMode === "edit");
    setEditorDirty(false);
  }, [activeItem?.key, initialMode]);

  const confirmDiscard = useCallback(() => {
    if (!isEditing || !editorDirty) return true;
    return window.confirm(t("aiAssistant.imageEditor.unsavedChanges"));
  }, [editorDirty, isEditing, t]);

  const closeViewer = useCallback(() => {
    if (!confirmDiscard()) return;
    onClose();
  }, [confirmDiscard, onClose]);

  const navigateTo = useCallback(
    (nextIndex: number) => {
      if (
        nextIndex < 0 ||
        nextIndex >= items.length ||
        nextIndex === activeIndex
      ) {
        return;
      }
      if (!confirmDiscard()) return;
      onNavigate(nextIndex);
    },
    [activeIndex, confirmDiscard, items.length, onNavigate],
  );

  useEffect(() => {
    if (!activeItem) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (isEditableTarget(event.target)) return;

      if (event.key === "Escape") {
        event.preventDefault();
        if (isEditing) {
          if (confirmDiscard()) {
            setIsEditing(false);
            setEditorDirty(false);
          }
          return;
        }
        closeViewer();
        return;
      }

      if (isEditing) return;

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        navigateTo(activeIndex - 1);
        return;
      }

      if (event.key === "ArrowRight") {
        event.preventDefault();
        navigateTo(activeIndex + 1);
        return;
      }

      if (event.key === "+" || event.key === "=") {
        event.preventDefault();
        setScale((current) => clampViewerScale(current + 0.15));
        return;
      }

      if (event.key === "-" || event.key === "_") {
        event.preventDefault();
        setScale((current) => clampViewerScale(current - 0.15));
        return;
      }

      if (event.key === "0") {
        event.preventDefault();
        setScale(1);
        setOffset({ x: 0, y: 0 });
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    activeIndex,
    activeItem,
    closeViewer,
    confirmDiscard,
    isEditing,
    navigateTo,
  ]);

  useEffect(() => {
    const stage = previewStageRef.current;
    if (!stage || isEditing) return undefined;

    const handleNativeWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const delta = event.deltaY > 0 ? -0.12 : 0.12;
      setScale((current) => clampViewerScale(current + delta));
    };

    stage.addEventListener("wheel", handleNativeWheel, { passive: false });
    return () => {
      stage.removeEventListener("wheel", handleNativeWheel);
    };
  }, [activeItem?.key, isEditing]);

  const menuItems = useMemo<MenuProps["items"]>(() => {
    if (!activeItem) return [];

    return [
      {
        key: "copy",
        icon: <CopyOutlined />,
        label: t("aiAssistant.chat.actions.copyImage"),
        onClick: () => void onCopy(activeItem),
      },
      {
        key: "edit",
        icon: <EditOutlined />,
        label: t("aiAssistant.chat.actions.editImage"),
        onClick: () => (onEdit ? onEdit(activeItem) : setIsEditing(true)),
      },
      activeItem.source === "asset" && onAddToInput
        ? {
            key: "addToInput",
            icon: <PaperClipOutlined />,
            label: t("aiAssistant.chat.actions.addImageToInput"),
            onClick: () => void onAddToInput(activeItem),
          }
        : null,
      {
        type: "divider",
      },
      {
        key: "delete",
        danger: true,
        icon: <DeleteOutlined />,
        label: t("aiAssistant.chat.actions.deleteImage"),
        onClick: () => {
          if (!confirmDiscard()) return;
          void onDelete(activeItem);
        },
      },
    ].filter(Boolean) as MenuProps["items"];
  }, [activeItem, confirmDiscard, onAddToInput, onCopy, onDelete, onEdit, t]);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (isEditing || scale <= 1) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    previewDragRef.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      offsetX: offset.x,
      offsetY: offset.y,
    };
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = previewDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    setOffset({
      x: drag.offsetX + event.clientX - drag.x,
      y: drag.offsetY + event.clientY - drag.y,
    });
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = previewDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    previewDragRef.current = null;
    event.currentTarget.releasePointerCapture(event.pointerId);
  };

  const saveEditedImage = async (file: File) => {
    if (!activeItem) return;
    const saved = await onSaveEditedImage(activeItem, file);
    if (saved === false) return false;
    setEditorDirty(false);
    setIsEditing(false);
    onClose();
    return true;
  };

  if (!activeItem) return null;

  const imageCounter = t("aiAssistant.imageViewer.counter", {
    current: activeIndex + 1,
    total: items.length,
  });

  return (
    <div className="ai-assistant-image-viewer__backdrop" onClick={closeViewer}>
      <div
        className={`ai-assistant-image-viewer${isEditing ? " is-editing" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={activeItem.alt}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="ai-assistant-image-viewer__topbar">
          <div className="ai-assistant-image-viewer__meta">
            <span className="ai-assistant-image-viewer__file-icon">
              <FileImageOutlined />
            </span>
            <strong>{activeItem.fileName}</strong>
            <span>{imageCounter}</span>
          </div>

          <div className="ai-assistant-image-viewer__actions">
            {!isEditing ? (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setScale((current) => clampViewerScale(current - 0.15))
                  }
                  aria-label={t("aiAssistant.imageViewer.zoomOut")}
                  title={t("aiAssistant.imageViewer.zoomOut")}
                >
                  <ZoomOutOutlined />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setScale(1);
                    setOffset({ x: 0, y: 0 });
                  }}
                  aria-label={t("aiAssistant.imageViewer.fit")}
                  title={t("aiAssistant.imageViewer.fit")}
                >
                  {Math.round(scale * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setScale((current) => clampViewerScale(current + 0.15))
                  }
                  aria-label={t("aiAssistant.imageViewer.zoomIn")}
                  title={t("aiAssistant.imageViewer.zoomIn")}
                >
                  <ZoomInOutlined />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onEdit ? onEdit(activeItem) : setIsEditing(true)
                  }
                  aria-label={t("aiAssistant.chat.actions.editImage")}
                  title={t("aiAssistant.chat.actions.editImage")}
                >
                  <EditOutlined />
                </button>
              </>
            ) : null}
            <button
              type="button"
              className="ai-assistant-image-viewer__close"
              onClick={closeViewer}
              aria-label={t("common.actions.close")}
              title={t("common.actions.close")}
            >
              <CloseOutlined />
            </button>
          </div>
        </div>

        {!isEditing ? (
          <>
            <button
              type="button"
              className="ai-assistant-image-viewer__nav ai-assistant-image-viewer__nav--prev"
              onClick={() => navigateTo(activeIndex - 1)}
              disabled={!canGoPrevious}
              aria-label={t("aiAssistant.imageViewer.previous")}
            >
              <LeftOutlined />
            </button>
            <button
              type="button"
              className="ai-assistant-image-viewer__nav ai-assistant-image-viewer__nav--next"
              onClick={() => navigateTo(activeIndex + 1)}
              disabled={!canGoNext}
              aria-label={t("aiAssistant.imageViewer.next")}
            >
              <RightOutlined />
            </button>

            <Dropdown trigger={["contextMenu"]} menu={{ items: menuItems }}>
              <div
                ref={previewStageRef}
                className="ai-assistant-image-viewer__stage"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
              >
                <img
                  src={activeItem.src}
                  alt={activeItem.alt}
                  draggable={false}
                  style={{
                    transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})`,
                  }}
                />
              </div>
            </Dropdown>
          </>
        ) : (
          <Suspense
            fallback={
              <div className="ai-assistant-image-viewer__editor-loading">
                {t("aiAssistant.imageEditor.loading")}
              </div>
            }
          >
            <AiImageMarkupEditor
              src={activeItem.src}
              fileName={activeItem.fileName}
              onCancel={() => {
                if (!confirmDiscard()) return;
                setIsEditing(false);
                setEditorDirty(false);
              }}
              onDirtyChange={setEditorDirty}
              onSave={saveEditedImage}
            />
          </Suspense>
        )}
      </div>
    </div>
  );
};

export default AiImageViewerModal;
