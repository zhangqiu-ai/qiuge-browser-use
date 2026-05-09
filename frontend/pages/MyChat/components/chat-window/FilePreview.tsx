import { memo } from "react";
import { Image } from "antd";
import {
  AudioOutlined,
  CloseOutlined,
  FileOutlined,
  VideoCameraOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";

interface PendingFile {
  file: File;
  preview: string;
  type: "image" | "file" | "audio" | "video";
  id: string;
}

interface FilePreviewProps {
  pendingFiles: PendingFile[];
  removePendingFile: (fileId: string) => void;
}

export const FilePreview = memo<FilePreviewProps>(
  ({ pendingFiles, removePendingFile }) => {
    const { t } = useTranslation();

    if (pendingFiles.length === 0) return null;

    const renderIcon = (type: PendingFile["type"]) => {
      if (type === "audio") return <AudioOutlined />;
      if (type === "video") return <VideoCameraOutlined />;
      return <FileOutlined />;
    };

    return (
      <div className="my-chat-preview-grid">
        {pendingFiles.map((file) => (
          <div key={file.id} className="my-chat-preview-card">
            {file.type === "image" && file.preview ? (
              <div className="my-chat-preview-card__thumb">
                <Image
                  src={file.preview}
                  alt={file.file.name}
                  width={44}
                  height={44}
                  style={{ objectFit: "cover" }}
                  preview={{ mask: t("myChat.previewImage") }}
                />
              </div>
            ) : (
              <div className="my-chat-preview-card__icon">
                {renderIcon(file.type)}
              </div>
            )}

            <div className="my-chat-preview-card__meta">
              <div className="my-chat-preview-card__name">{file.file.name}</div>
              <div className="my-chat-preview-card__size">
                {(file.file.size / 1024 / 1024).toFixed(2)} MB
              </div>
            </div>

            <button
              type="button"
              className="my-chat-preview-card__remove"
              title={t("common.actions.delete")}
              onClick={() => removePendingFile(file.id)}
            >
              <CloseOutlined />
            </button>
          </div>
        ))}
      </div>
    );
  },
);
