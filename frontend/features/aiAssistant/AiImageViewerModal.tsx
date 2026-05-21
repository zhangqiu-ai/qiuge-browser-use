import { EditOutlined } from "@ant-design/icons";
import { Image } from "antd";
import { useCallback, useMemo } from "react";
import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";

import type { AiImageViewerItem } from "./shared";

type AiImageViewerModalProps = {
  items: AiImageViewerItem[];
  activeIndex: number;
  onClose: () => void;
  onNavigate: (index: number) => void;
  onEdit?: (item: AiImageViewerItem) => void;
};

export const AiImageViewerModal = ({
  items,
  activeIndex,
  onClose,
  onNavigate,
  onEdit,
}: AiImageViewerModalProps) => {
  const { t } = useTranslation();
  const previewItems = useMemo(
    () =>
      items.map((item) => ({
        src: item.src,
        alt: item.alt || item.fileName,
      })),
    [items],
  );

  const renderToolbar = useCallback(
    (originNode: ReactElement, info: { current: number }) => {
      const currentItem = items[info.current] ?? items[activeIndex];

      return (
        <div className="ai-assistant-image-preview__toolbar">
          {originNode}
          {onEdit && currentItem ? (
            <button
              type="button"
              className="ai-assistant-image-preview__toolbar-action"
              onClick={(event) => {
                event.stopPropagation();
                onEdit(currentItem);
              }}
              aria-label={t("aiAssistant.chat.actions.editImage")}
              title={t("aiAssistant.chat.actions.editImage")}
            >
              <EditOutlined />
            </button>
          ) : null}
        </div>
      );
    },
    [activeIndex, items, onEdit, t],
  );

  if (previewItems.length === 0 || activeIndex < 0) return null;

  return (
    <Image.PreviewGroup
      items={previewItems}
      preview={{
        visible: true,
        current: activeIndex,
        movable: true,
        minScale: 0.25,
        maxScale: 6,
        rootClassName: "ai-assistant-image-preview",
        countRender: (current, total) =>
          t("aiAssistant.imageViewer.counter", { current, total }),
        toolbarRender: renderToolbar,
        onChange: onNavigate,
        onVisibleChange: (visible) => {
          if (!visible) onClose();
        },
      }}
    />
  );
};

export default AiImageViewerModal;
