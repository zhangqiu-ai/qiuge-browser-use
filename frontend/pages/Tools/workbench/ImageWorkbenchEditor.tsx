import {
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type WheelEvent,
} from "react";
import FilerobotImageEditor, {
  TABS,
  TOOLS,
  type getCurrentImgDataFunction,
} from "react-filerobot-image-editor";

type ImageWorkbenchEditorProps = {
  previewUrl: string;
  displayName: string;
  canEdit: boolean;
  onDirtyChange: (dirty: boolean) => void;
  onSaveDataUrl: (dataUrl: string, saveAs?: boolean) => Promise<void>;
  labels: {
    view: string;
    edit: string;
    save: string;
    saveAs: string;
    loadFailed: string;
  };
};

export const ImageWorkbenchEditor = ({
  previewUrl,
  displayName,
  canEdit,
  onDirtyChange,
  onSaveDataUrl,
  labels,
}: ImageWorkbenchEditorProps) => {
  const getCurrentImgDataFnRef = useRef<getCurrentImgDataFunction | undefined>(
    undefined,
  );
  const imageDragStartRef = useRef<{
    pointerId: number;
    clientX: number;
    clientY: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);
  const [mode, setMode] = useState<"view" | "edit">("view");
  const [error, setError] = useState("");
  const [viewScale, setViewScale] = useState(1);
  const [viewOffset, setViewOffset] = useState({ x: 0, y: 0 });
  const [isImageDragging, setIsImageDragging] = useState(false);
  const extension = displayName.split(".").pop()?.toLowerCase() || "png";
  const canOverwriteEditedImage = ["png", "jpg", "jpeg", "webp"].includes(
    extension,
  );

  useEffect(() => {
    setViewScale(1);
    setViewOffset({ x: 0, y: 0 });
    setIsImageDragging(false);
    imageDragStartRef.current = null;
  }, [previewUrl]);

  const saveImage = async (saveAs = false) => {
    const getCurrentImgData = getCurrentImgDataFnRef.current;
    if (!getCurrentImgData) {
      setError(labels.loadFailed);
      return;
    }
    const outputType = ["jpg", "jpeg", "webp"].includes(extension)
      ? extension
      : "png";
    const result = getCurrentImgData(
      {
        name: displayName,
        extension: outputType,
        quality: 0.92,
      },
      true,
      true,
    );
    const dataUrl =
      result.imageData.imageBase64 ||
      result.imageData.imageCanvas?.toDataURL(result.imageData.mimeType);
    result.hideLoadingSpinner();
    if (!dataUrl) {
      setError(labels.loadFailed);
      return;
    }
    await onSaveDataUrl(dataUrl, saveAs || !canOverwriteEditedImage);
  };

  const handleViewerWheel = (event: WheelEvent<HTMLDivElement>) => {
    event.preventDefault();
    const nextScaleDelta = event.deltaY < 0 ? 0.16 : -0.16;
    setViewScale((currentScale) =>
      Math.min(8, Math.max(0.2, currentScale + nextScaleDelta)),
    );
  };

  const handleViewerPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    imageDragStartRef.current = {
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
      offsetX: viewOffset.x,
      offsetY: viewOffset.y,
    };
    setIsImageDragging(true);
  };

  const handleViewerPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const dragStart = imageDragStartRef.current;
    if (!dragStart || dragStart.pointerId !== event.pointerId) {
      return;
    }

    setViewOffset({
      x: dragStart.offsetX + event.clientX - dragStart.clientX,
      y: dragStart.offsetY + event.clientY - dragStart.clientY,
    });
  };

  const handleViewerPointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    const dragStart = imageDragStartRef.current;
    if (dragStart?.pointerId === event.pointerId) {
      imageDragStartRef.current = null;
      setIsImageDragging(false);
    }
  };

  return (
    <div className="tools-workbench-editor tools-workbench-editor--image">
      <div className="tools-workbench-editor__toolbar">
        <div className="tools-workbench-editor__segmented">
          <button
            type="button"
            className={mode === "view" ? "is-active" : ""}
            onClick={() => setMode("view")}
          >
            {labels.view}
          </button>
          {canEdit ? (
            <button
              type="button"
              className={mode === "edit" ? "is-active" : ""}
              onClick={() => setMode("edit")}
            >
              {labels.edit}
            </button>
          ) : null}
        </div>
        {mode === "edit" ? (
          <div className="tools-workbench-editor__toolbar-actions">
            {canOverwriteEditedImage ? (
              <button type="button" onClick={() => void saveImage(false)}>
                {labels.save}
              </button>
            ) : null}
            <button type="button" onClick={() => void saveImage(true)}>
              {labels.saveAs}
            </button>
          </div>
        ) : null}
      </div>

      {error ? (
        <div className="tools-proto-preview__placeholder">
          <p>{error}</p>
        </div>
      ) : mode === "edit" ? (
        <div className="tools-workbench-editor__image-editor">
          <FilerobotImageEditor
            source={previewUrl}
            defaultSavedImageName={displayName}
            defaultSavedImageType={
              extension === "jpg" ||
              extension === "jpeg" ||
              extension === "webp"
                ? extension
                : "png"
            }
            defaultTabId={TABS.ADJUST}
            defaultToolId={TOOLS.CROP}
            tabsIds={[
              TABS.ADJUST,
              TABS.FINETUNE,
              TABS.FILTERS,
              TABS.ANNOTATE,
              TABS.RESIZE,
            ]}
            getCurrentImgDataFnRef={getCurrentImgDataFnRef}
            onModify={() => onDirtyChange(true)}
            onSave={(imageData) => {
              if (imageData.imageBase64) {
                void onSaveDataUrl(imageData.imageBase64, false);
              }
            }}
            closeAfterSave={false}
            removeSaveButton
            avoidChangesNotSavedAlertOnLeave
            savingPixelRatio={1}
            previewPixelRatio={window.devicePixelRatio || 1}
          />
        </div>
      ) : (
        <div
          className={`tools-workbench-editor__image-viewer ${
            isImageDragging ? "is-dragging" : ""
          }`}
          onWheel={handleViewerWheel}
          onPointerDown={handleViewerPointerDown}
          onPointerMove={handleViewerPointerMove}
          onPointerUp={handleViewerPointerEnd}
          onPointerCancel={handleViewerPointerEnd}
        >
          <img
            className="tools-workbench-editor__image-viewer-image"
            src={previewUrl}
            alt={displayName}
            draggable={false}
            style={{
              transform: `translate(${viewOffset.x}px, ${viewOffset.y}px) scale(${viewScale})`,
            }}
          />
        </div>
      )}
    </div>
  );
};
