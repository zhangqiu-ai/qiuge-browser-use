import { useEffect, useRef, useState } from "react";
import OpenSeadragon from "openseadragon";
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
  const viewerRef = useRef<HTMLDivElement | null>(null);
  const getCurrentImgDataFnRef = useRef<getCurrentImgDataFunction | undefined>(
    undefined,
  );
  const [mode, setMode] = useState<"view" | "edit">("view");
  const [error, setError] = useState("");
  const extension = displayName.split(".").pop()?.toLowerCase() || "png";
  const useNativeImage = /\.(gif|svg)($|\?)/i.test(displayName);
  const canOverwriteEditedImage = ["png", "jpg", "jpeg", "webp"].includes(
    extension,
  );

  useEffect(() => {
    if (mode !== "view" || !viewerRef.current || useNativeImage) return;
    const viewer = OpenSeadragon({
      element: viewerRef.current,
      prefixUrl: "",
      showNavigationControl: true,
      gestureSettingsMouse: {
        clickToZoom: true,
        dblClickToZoom: true,
        scrollToZoom: true,
      },
      tileSources: {
        type: "image",
        url: previewUrl,
      },
    });

    return () => {
      viewer.destroy();
    };
  }, [mode, previewUrl, useNativeImage]);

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
      ) : useNativeImage ? (
        <img
          className="tools-proto-preview__image"
          src={previewUrl}
          alt={displayName}
        />
      ) : (
        <div ref={viewerRef} className="tools-workbench-editor__image-viewer" />
      )}
    </div>
  );
};
