import { memo, useState } from "react";
import {
  Avatar,
  Typography,
  Dropdown,
  Image,
  Button,
  message,
  Progress,
  Spin,
} from "antd";
import {
  StarOutlined,
  FileOutlined,
  AudioOutlined,
  VideoCameraOutlined,
  EyeOutlined,
  DownloadOutlined,
  ExclamationCircleOutlined,
} from "@ant-design/icons";
import { userService } from "../../../../api/slice/user";
import {
  downloadFile,
  previewFile,
  isPreviewableFile,
} from "../../../../common/utils/slice/fileDownload";
import { ReferenceCard } from "../ReferenceCard";
import { ReferenceDetailDrawer } from "../ReferenceDetailDrawer";
import type { Message } from "../../../../stores/slice/useChatStore";

const { Text } = Typography;

interface MessageItemProps {
  message: Message;
  isMyMessage: boolean;
  currentUserAvatarUrl: string;
  userInfo: any;
  formatMessageTime: (timestamp: string) => string;
  chatType?: "private" | "group";
}

export const MessageItem = memo<MessageItemProps>(
  ({
    message: msg,
    isMyMessage,
    currentUserAvatarUrl,
    userInfo,
    formatMessageTime,
    chatType = "private",
  }) => {
    const [showReferenceDetail, setShowReferenceDetail] = useState(false);
    // 消息右键菜单
    const getMessageMenu = (messageId: string) => ({
      items: [
        {
          key: "copy",
          label: "复制",
        },
        {
          key: "favorite",
          label: "收藏",
          icon: <StarOutlined />,
        },
        {
          key: "forward",
          label: "转发",
        },
        {
          key: "delete",
          label: "删除",
          danger: true,
        },
      ],
      onClick: (e: any) => {
        console.log("Message menu clicked:", e.key, messageId);
      },
    });

    // 渲染消息内容
    const renderMessageContent = () => {
      switch (msg.type) {
        case "text":
          return (
            <div
              style={{
                padding: "8px 12px",
                borderRadius: 8,
                backgroundColor: isMyMessage ? "#95ec69" : "#ffffff",
                border: isMyMessage ? "none" : "1px solid #e8e8e8",
                maxWidth: 400,
                wordBreak: "break-word",
                lineHeight: "20px",
              }}
            >
              <Text style={{ fontSize: 14 }}>{msg.content}</Text>
            </div>
          );
        case "image": {
          const imageUrl = msg.localFile
            ? URL.createObjectURL(msg.localFile)
            : msg.imageUrl;

          return (
            <div style={{ maxWidth: 200, position: "relative" }}>
              <Image
                src={imageUrl}
                alt="图片"
                style={{
                  borderRadius: 8,
                  maxWidth: 200,
                  maxHeight: 200,
                  filter:
                    msg.uploadStatus === "uploading"
                      ? "brightness(0.7)"
                      : "none",
                }}
                preview={{
                  mask: false,
                }}
                fallback="data:image/png;base64,"
                onError={() => {
                  console.error("❌ 图片加载失败:", imageUrl);
                }}
                onLoad={() => {
                  console.log("✅ 图片加载成功:", imageUrl);
                }}
              />

              {/* 上传状态覆盖层 */}
              {msg.uploadStatus === "uploading" && (
                <div
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    backgroundColor: "rgba(0, 0, 0, 0.5)",
                    borderRadius: 8,
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "center",
                    alignItems: "center",
                    color: "white",
                  }}
                >
                  <Spin size="large" />
                  <Text style={{ color: "white", marginTop: 8, fontSize: 12 }}>
                    上传中 {msg.uploadProgress || 0}%
                  </Text>
                  {msg.uploadProgress !== undefined && (
                    <Progress
                      percent={msg.uploadProgress}
                      size="small"
                      showInfo={false}
                      style={{ width: "80%", marginTop: 4 }}
                      strokeColor="white"
                    />
                  )}
                </div>
              )}

              {msg.uploadStatus === "failed" && (
                <div
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    backgroundColor: "rgba(255, 0, 0, 0.3)",
                    borderRadius: 8,
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "center",
                    alignItems: "center",
                    color: "white",
                  }}
                >
                  <ExclamationCircleOutlined
                    style={{ fontSize: 24, color: "#ff4d4f" }}
                  />
                  <Text
                    style={{ color: "#ff4d4f", marginTop: 4, fontSize: 12 }}
                  >
                    上传失败
                  </Text>
                </div>
              )}

              {msg.fileName && (
                <Text
                  type="secondary"
                  style={{ fontSize: 12, display: "block", marginTop: 4 }}
                >
                  {msg.fileName}
                </Text>
              )}
            </div>
          );
        }
        case "file": {
          const canPreview = isPreviewableFile(undefined, msg.fileName);

          return (
            <div
              style={{
                padding: "12px",
                borderRadius: 8,
                backgroundColor: isMyMessage ? "#95ec69" : "#ffffff",
                border: isMyMessage ? "none" : "1px solid #e8e8e8",
                maxWidth: 320,
                position: "relative",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  marginBottom: 8,
                }}
              >
                <FileOutlined
                  style={{ fontSize: 24, color: "#1890ff", marginRight: 12 }}
                />
                <div style={{ flex: 1 }}>
                  <Text strong style={{ fontSize: 14, display: "block" }}>
                    {msg.fileName || "未知文件"}
                  </Text>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {msg.fileSize
                      ? `${(parseInt(msg.fileSize) / 1024 / 1024).toFixed(2)} MB`
                      : ""}
                  </Text>
                  {/* 上传状态指示 */}
                  {msg.uploadStatus === "uploading" && (
                    <Text style={{ fontSize: 11, color: "#1890ff" }}>
                      上传中 {msg.uploadProgress || 0}%
                    </Text>
                  )}
                  {msg.uploadStatus === "failed" && (
                    <Text style={{ fontSize: 11, color: "#ff4d4f" }}>
                      上传失败
                    </Text>
                  )}
                </div>
              </div>

              {/* 上传进度条 */}
              {msg.uploadStatus === "uploading" &&
                msg.uploadProgress !== undefined && (
                  <Progress
                    percent={msg.uploadProgress}
                    size="small"
                    style={{ marginBottom: 8 }}
                  />
                )}

              <div style={{ display: "flex", gap: 8 }}>
                {canPreview && msg.uploadStatus === "success" && (
                  <Button
                    size="small"
                    icon={<EyeOutlined />}
                    onClick={async () => {
                      if (msg.imageUrl) {
                        try {
                          await previewFile(msg.imageUrl, msg.fileName);
                        } catch (error) {
                          message.error("文件预览失败");
                        }
                      }
                    }}
                  >
                    预览
                  </Button>
                )}
                <Button
                  size="small"
                  icon={<DownloadOutlined />}
                  disabled={msg.uploadStatus === "uploading"}
                  onClick={async () => {
                    if (msg.imageUrl) {
                      try {
                        await downloadFile(msg.imageUrl, {
                          filename: msg.fileName || "文件",
                        });
                      } catch (error) {
                        message.error("文件下载失败");
                      }
                    }
                  }}
                >
                  下载
                </Button>
              </div>
            </div>
          );
        }
        case "audio":
          return (
            <div
              style={{
                padding: "12px",
                borderRadius: 8,
                backgroundColor: isMyMessage ? "#95ec69" : "#ffffff",
                border: isMyMessage ? "none" : "1px solid #e8e8e8",
                maxWidth: 320,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  marginBottom: 8,
                }}
              >
                <AudioOutlined
                  style={{ fontSize: 24, color: "#52c41a", marginRight: 12 }}
                />
                <div style={{ flex: 1 }}>
                  <Text strong style={{ fontSize: 14, display: "block" }}>
                    {msg.fileName || "音频文件"}
                  </Text>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {msg.fileSize
                      ? `${(parseInt(msg.fileSize) / 1024 / 1024).toFixed(2)} MB`
                      : ""}
                  </Text>
                </div>
              </div>

              {msg.imageUrl && (
                <audio
                  controls
                  style={{ width: "100%", marginBottom: 8 }}
                  preload="metadata"
                >
                  <source src={msg.imageUrl} />
                  您的浏览器不支持音频播放
                </audio>
              )}

              <div style={{ display: "flex", gap: 8 }}>
                <Button
                  size="small"
                  icon={<DownloadOutlined />}
                  onClick={async () => {
                    if (msg.imageUrl) {
                      try {
                        await downloadFile(msg.imageUrl, {
                          filename: msg.fileName || "音频文件",
                        });
                      } catch (error) {
                        message.error("文件下载失败");
                      }
                    }
                  }}
                >
                  下载
                </Button>
              </div>
            </div>
          );
        case "video":
          return (
            <div
              style={{
                padding: "12px",
                borderRadius: 8,
                backgroundColor: isMyMessage ? "#95ec69" : "#ffffff",
                border: isMyMessage ? "none" : "1px solid #e8e8e8",
                maxWidth: 360,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  marginBottom: 8,
                }}
              >
                <VideoCameraOutlined
                  style={{ fontSize: 24, color: "#fa8c16", marginRight: 12 }}
                />
                <div style={{ flex: 1 }}>
                  <Text strong style={{ fontSize: 14, display: "block" }}>
                    {msg.fileName || "视频文件"}
                  </Text>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {msg.fileSize
                      ? `${(parseInt(msg.fileSize) / 1024 / 1024).toFixed(2)} MB`
                      : ""}
                  </Text>
                </div>
              </div>

              {msg.imageUrl && (
                <video
                  controls
                  style={{ width: "100%", maxHeight: 200, marginBottom: 8 }}
                  preload="metadata"
                >
                  <source src={msg.imageUrl} />
                  您的浏览器不支持视频播放
                </video>
              )}

              <div style={{ display: "flex", gap: 8 }}>
                <Button
                  size="small"
                  icon={<EyeOutlined />}
                  onClick={async () => {
                    if (msg.imageUrl) {
                      try {
                        await previewFile(msg.imageUrl, msg.fileName);
                      } catch (error) {
                        message.error("视频预览失败");
                      }
                    }
                  }}
                >
                  全屏
                </Button>
                <Button
                  size="small"
                  icon={<DownloadOutlined />}
                  onClick={async () => {
                    if (msg.imageUrl) {
                      try {
                        await downloadFile(msg.imageUrl, {
                          filename: msg.fileName || "视频文件",
                        });
                      } catch (error) {
                        message.error("文件下载失败");
                      }
                    }
                  }}
                >
                  下载
                </Button>
              </div>
            </div>
          );
        case "reference":
          return (
            <div style={{ maxWidth: 450 }}>
              <ReferenceCard
                message={msg}
                onViewDetails={() => setShowReferenceDetail(true)}
                compact={false}
              />
            </div>
          );
        default:
          return (
            <div
              style={{
                padding: "8px 12px",
                borderRadius: 8,
                backgroundColor: isMyMessage ? "#95ec69" : "#ffffff",
                border: isMyMessage ? "none" : "1px solid #e8e8e8",
                maxWidth: 400,
                wordBreak: "break-word",
                lineHeight: "20px",
              }}
            >
              <Text style={{ fontSize: 14 }}>
                {msg.content || "未知消息类型"}
              </Text>
            </div>
          );
      }
    };

    return (
      <>
        <Dropdown trigger={["contextMenu"]} menu={getMessageMenu(msg.id)}>
          <div
            style={{
              display: "flex",
              justifyContent: isMyMessage ? "flex-end" : "flex-start",
              alignItems: "flex-start",
              marginBottom: 16,
            }}
          >
            {!isMyMessage && (
              <Avatar
                size={32}
                src={
                  msg.sender.avatar ||
                  (msg.sender.id
                    ? userService.getUserAvatarUrl(msg.sender.id)
                    : undefined)
                }
                style={{
                  marginRight: 8,
                  backgroundColor: msg.sender.avatar
                    ? "transparent"
                    : "#52c41a",
                  color: "#ffffff",
                }}
              >
                {!msg.sender.avatar && msg.sender.name.charAt(0)}
              </Avatar>
            )}

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: isMyMessage ? "flex-end" : "flex-start",
              }}
            >
              {(!isMyMessage || chatType === "group") && !isMyMessage && (
                <Text
                  type="secondary"
                  style={{ fontSize: 12, marginBottom: 4 }}
                >
                  {msg.sender.name} {formatMessageTime(msg.timestamp)}
                </Text>
              )}

              <div style={{ position: "relative" }}>
                {renderMessageContent()}

                {isMyMessage && (
                  <Text
                    type="secondary"
                    style={{
                      fontSize: 11,
                      marginTop: 4,
                      display: "block",
                      textAlign: "right",
                    }}
                  >
                    {formatMessageTime(msg.timestamp)}
                  </Text>
                )}
              </div>
            </div>

            {isMyMessage && (
              <Avatar
                size={32}
                src={currentUserAvatarUrl}
                style={{
                  marginLeft: 8,
                  backgroundColor: currentUserAvatarUrl
                    ? "transparent"
                    : "#1890ff",
                  color: "#ffffff",
                }}
              >
                {!currentUserAvatarUrl &&
                  (userInfo?.nickname || userInfo?.username || "我").charAt(0)}
              </Avatar>
            )}
          </div>
        </Dropdown>

        {/* 引用详情抽屉 */}
        <ReferenceDetailDrawer
          visible={showReferenceDetail}
          onClose={() => setShowReferenceDetail(false)}
          message={msg}
        />
      </>
    );
  },
);
