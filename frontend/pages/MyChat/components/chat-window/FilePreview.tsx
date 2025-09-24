import { memo } from "react";
import { Button, Image } from "antd";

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
    if (pendingFiles.length === 0) return null;

    return (
      <div
        style={{
          padding: "12px 20px",
          borderBottom: "1px solid #f0f0f0",
          backgroundColor: "#fafafa",
        }}
      >
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {pendingFiles.map((file) => (
            <div
              key={file.id}
              style={{
                position: "relative",
                border: "1px solid #d9d9d9",
                borderRadius: 6,
                padding: 8,
                backgroundColor: "#ffffff",
                display: "flex",
                alignItems: "center",
                gap: 8,
                maxWidth: 200,
              }}
            >
              {file.type === "image" && file.preview ? (
                <div
                  style={{
                    width: 40,
                    height: 40,
                    cursor: "pointer",
                    borderRadius: 4,
                    overflow: "hidden",
                  }}
                >
                  <Image
                    src={file.preview}
                    alt={file.file.name}
                    width={40}
                    height={40}
                    style={{
                      objectFit: "cover",
                    }}
                    preview={{
                      mask: (
                        <div
                          style={{
                            fontSize: 12,
                            color: "white",
                            textAlign: "center",
                            background: "rgba(0,0,0,0.5)",
                            padding: "2px",
                            borderRadius: 2,
                          }}
                        >
                          预览
                        </div>
                      ),
                    }}
                  />
                </div>
              ) : (
                <div
                  style={{
                    width: 40,
                    height: 40,
                    backgroundColor: "#f0f0f0",
                    borderRadius: 4,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 20,
                  }}
                >
                  {file.type === "audio"
                    ? "🎵"
                    : file.type === "video"
                      ? "🎬"
                      : "📄"}
                </div>
              )}

              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: "500",
                    color: "#262626",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {file.file.name}
                </div>
                <div
                  style={{
                    fontSize: 11,
                    color: "#8c8c8c",
                  }}
                >
                  {(file.file.size / 1024 / 1024).toFixed(2)} MB
                </div>
              </div>

              <Button
                type="text"
                size="small"
                style={{ padding: 2, minWidth: "auto" }}
                onClick={() => removePendingFile(file.id)}
              >
                ✕
              </Button>
            </div>
          ))}
        </div>
      </div>
    );
  },
);
