import { memo } from "react";
import { Avatar, Typography, Dropdown, Image, Button, message } from "antd";
import {
  StarOutlined,
  FileOutlined,
  AudioOutlined,
  VideoCameraOutlined,
  EyeOutlined,
  DownloadOutlined,
} from "@ant-design/icons";
import { userService } from "../../../../api/slice/user";
import {
  downloadFile,
  previewFile,
  isPreviewableFile,
} from "../../../../common/utils/slice/fileDownload";
import type { Message } from "../../../../stores/slice/useChatStore";

const { Text } = Typography;

interface MessageItemProps {
  message: Message;
  isMyMessage: boolean;
  currentUserAvatarUrl: string;
  userInfo: any;
  formatMessageTime: (timestamp: string) => string;
}

export const MessageItem = memo<MessageItemProps>(
  ({
    message: msg,
    isMyMessage,
    currentUserAvatarUrl,
    userInfo,
    formatMessageTime,
  }) => {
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
        case "image":
          console.log("🖼️ 渲染图片消息:");
          console.log("  - imageUrl:", msg.imageUrl);
          console.log("  - fileName:", msg.fileName);
          console.log("  - fileSize:", msg.fileSize);

          return (
            <div style={{ maxWidth: 200 }}>
              <Image
                src={msg.imageUrl}
                alt="图片"
                style={{ borderRadius: 8, maxWidth: 200, maxHeight: 200 }}
                preview={{
                  mask: false,
                }}
                fallback="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAMIAAADDCAYAAADQvc6UAAABRWlDQ1BJQ0MgUHJvZmlsZQAAKJFjYGASSSwoyGFhYGDIzSspCnJ3UoiIjFJgf8LAwSDCIMogwMCcmFxc4BgQ4ANUwgCjUcG3awyMIPqyLsis7PPOq3QdDFcvjV3jOD1boQVTPQrgSkktTgbSf4A4LbmgqISBgTEFyFYuLykAsTuAbJEioKOA7DkgdjqEvQHEToKwj4DVhAQ5A9k3gGyB5IxEoBmML4BsnSQk8XQkNtReEOBxcfXxUQg1Mjc0dyHgXNJBSWpFCYh2zi+oLMpMzyhRcASGUqqCZ16yno6CkYGRAQMDKMwhqj/fAIcloxgHQqxAjIHBEugw5sUIsSQpBobtQPdLciLEVJYzMPBHMDBsayhILEqEO4DxG0txmrERhM29nYGBddr//5/DGRjYNRkY/l7////39v///y4Dmn+LgeHANwDrkl1AuO+pmgAAADhlWElmTU0AKgAAAAgAAYdpAAQAAAABAAAAGgAAAAAAAqACAAQAAAABAAAAwqADAAQAAAABAAAAwwAAAAD9b/HnAAAHlklEQVR4Ae3dP3Ik1xkE8A9ZLohCBhKF..."
                onError={() => {
                  console.error("❌ 图片加载失败:", msg.imageUrl);
                }}
                onLoad={() => {
                  console.log("✅ 图片加载成功:", msg.imageUrl);
                }}
              />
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
                </div>
              </div>

              <div style={{ display: "flex", gap: 8 }}>
                {canPreview && (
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
                backgroundColor: msg.sender.avatar ? "transparent" : "#52c41a",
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
            {!isMyMessage && (
              <Text type="secondary" style={{ fontSize: 12, marginBottom: 4 }}>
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
    );
  },
);
