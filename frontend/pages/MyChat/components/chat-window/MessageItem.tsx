import { memo, useState } from "react";
import {
  Avatar,
  Typography,
  Dropdown,
  Image,
  Button,
  message,
  Modal,
  Checkbox,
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
import { useChatStore } from "../../../../stores";
import type { Message } from "../../../../stores/slice/useChatStore";

const { Text } = Typography;

interface MessageItemProps {
  messages: Message[];
  isMyMessage: boolean;
  currentUserAvatarUrl: string;
  userInfo: any;
  formatMessageTime: (timestamp: string) => string;
  chatType?: "private" | "group";
  onReply?: (msg: Message) => void;
  onJumpToMessage?: (messageId: string) => void;
  multiForwardMode?: boolean;
  selectedForwardMessageIds?: string[];
  onSingleForward?: (msg: Message) => void;
  onStartMultiForward?: (msgs: Message[]) => void;
  onToggleForwardMessage?: (msg: Message) => void;
  registerMessageNode?: (
    messageId: string,
    node: HTMLDivElement | null,
  ) => void;
}

export const MessageItem = memo<MessageItemProps>(
  ({
    messages: msgs,
    isMyMessage,
    currentUserAvatarUrl,
    userInfo,
    formatMessageTime,
    chatType = "private",
    onReply,
    onJumpToMessage,
    multiForwardMode = false,
    selectedForwardMessageIds = [],
    onSingleForward,
    onStartMultiForward,
    onToggleForwardMessage,
    registerMessageNode,
  }) => {
    const [showReferenceDetail, setShowReferenceDetail] = useState(false);
    const [selectedReferenceMsg, setSelectedReferenceMsg] =
      useState<Message | null>(null);

    if (!msgs || msgs.length === 0) return null;

    const firstMsg = msgs[0];
    const lastMsg = msgs[msgs.length - 1];
    const selectedCount = msgs.filter((m) =>
      selectedForwardMessageIds.includes(m.id),
    ).length;
    const isGroupChecked = selectedCount === msgs.length && msgs.length > 0;
    const isGroupIndeterminate =
      selectedCount > 0 && selectedCount < msgs.length;
    const toggleGroupSelection = () => {
      if (isGroupChecked) {
        msgs
          .filter((m) => selectedForwardMessageIds.includes(m.id))
          .forEach((m) => onToggleForwardMessage?.(m));
      } else {
        msgs
          .filter((m) => !selectedForwardMessageIds.includes(m.id))
          .forEach((m) => onToggleForwardMessage?.(m));
      }
    };
    const bindGroupNode = (node: HTMLDivElement | null) => {
      msgs.forEach((m) => registerMessageNode?.(m.id, node));
    };

    // 消息右键菜单
    const getMessageMenu = (messageId: string) => ({
      items: [
        {
          key: "reply",
          label: "回复",
        },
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
          children: [
            { key: "single-forward", label: "单条转发" },
            { key: "multi-forward", label: "多条转发" },
          ],
        },
        ...(isMyMessage
          ? [{ key: "delete", label: "删除", danger: true }]
          : []),
      ],
      onClick: (e: any) => {
        if (e.key === "reply") {
          onReply?.(lastMsg);
          return;
        }
        if (e.key === "copy") {
          navigator.clipboard?.writeText(lastMsg.content || "");
          message.success("已复制");
          return;
        }
        if (e.key === "single-forward") {
          onSingleForward?.(lastMsg);
          return;
        }
        if (e.key === "multi-forward") {
          onStartMultiForward?.(msgs);
          return;
        }
        if (e.key === "delete") {
          Modal.confirm({
            title: "删除消息",
            content: "确定要删除这条消息吗？删除后无法恢复。",
            okText: "删除",
            okType: "danger",
            cancelText: "取消",
            onOk: () => useChatStore.getState().deleteMessage(messageId),
          });
          return;
        }
      },
    });

    const getReplyPreviewText = (msg: Message) => {
      if (msg.referenceType !== "chat_message") return "";
      const raw =
        (msg.referenceSnapshot?.data?.content as string | undefined) ||
        msg.content ||
        "";
      return raw || "[历史消息]";
    };

    const renderReplyQuote = (msg: Message) => {
      if (msg.referenceType !== "chat_message") return null;
      const previewText = getReplyPreviewText(msg);
      const senderName =
        (msg.referenceSnapshot?.data?.senderName as string | undefined) ||
        "历史消息";
      const refId = msg.referenceId || "";

      return (
        <div
          style={{
            borderLeft: "3px solid rgba(0,0,0,0.25)",
            background: "rgba(255,255,255,0.55)",
            borderRadius: 6,
            padding: "6px 8px",
            marginBottom: 6,
            cursor: refId ? "pointer" : "default",
          }}
          onClick={() => {
            if (refId) onJumpToMessage?.(refId);
          }}
          title={refId ? "点击跳转到历史消息" : undefined}
        >
          <Text style={{ fontSize: 12, display: "block", opacity: 0.85 }}>
            回复 {senderName}
          </Text>
          <Text
            style={{
              fontSize: 12,
              display: "block",
              opacity: 0.75,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              maxWidth: 320,
            }}
          >
            {previewText}
          </Text>
        </div>
      );
    };

    // 渲染单条消息内容
    const renderMessageContent = (msg: Message) => {
      switch (msg.type) {
        case "text":
          return (
            <div>
              {renderReplyQuote(msg)}
              <Text style={{ fontSize: 14, whiteSpace: "pre-wrap" }}>
                {msg.content}
              </Text>
            </div>
          );
        case "image": {
          const imageUrl = msg.localFile
            ? URL.createObjectURL(msg.localFile)
            : msg.imageUrl;

          return (
            <div
              style={{
                maxWidth: 200,
                position: "relative",
                marginTop: 4,
                marginBottom: 4,
              }}
            >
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
                  <Spin size="small" />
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
                </div>
              )}
            </div>
          );
        }
        case "file": {
          const canPreview = isPreviewableFile(undefined, msg.fileName);

          return (
            <div
              style={{
                padding: "8px",
                borderRadius: 4,
                backgroundColor: "rgba(0,0,0,0.05)",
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
                    <Text
                      style={{
                        fontSize: 11,
                        color: "#1890ff",
                        display: "block",
                      }}
                    >
                      上传中 {msg.uploadProgress || 0}%
                    </Text>
                  )}
                  {msg.uploadStatus === "failed" && (
                    <Text
                      style={{
                        fontSize: 11,
                        color: "#ff4d4f",
                        display: "block",
                      }}
                    >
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
                padding: "8px",
                borderRadius: 4,
                backgroundColor: "rgba(0,0,0,0.05)",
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
                padding: "8px",
                borderRadius: 4,
                backgroundColor: "rgba(0,0,0,0.05)",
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
                onViewDetails={() => {
                  setSelectedReferenceMsg(msg);
                  setShowReferenceDetail(true);
                }}
                compact={false}
              />
            </div>
          );
        default:
          return (
            <div>
              {renderReplyQuote(msg)}
              <Text style={{ fontSize: 14, whiteSpace: "pre-wrap" }}>
                {msg.content || "未知消息类型"}
              </Text>
            </div>
          );
      }
    };

    return (
      <>
        <Dropdown trigger={["contextMenu"]} menu={getMessageMenu(lastMsg.id)}>
          <div
            ref={bindGroupNode}
            onClick={() => {
              if (multiForwardMode) {
                toggleGroupSelection();
              }
            }}
            style={{
              display: "flex",
              justifyContent: isMyMessage ? "flex-end" : "flex-start",
              alignItems: "flex-start",
              marginBottom: 16,
              cursor: multiForwardMode ? "pointer" : "default",
            }}
          >
            {multiForwardMode && (
              <Checkbox
                checked={isGroupChecked}
                indeterminate={isGroupIndeterminate}
                style={{ marginRight: 10, marginTop: 8 }}
                onClick={(e) => e.stopPropagation()}
                onChange={toggleGroupSelection}
              />
            )}
            {!isMyMessage && (
              <Avatar
                size={32}
                src={
                  firstMsg.sender.avatar ||
                  (firstMsg.sender.id
                    ? userService.getUserAvatarUrl(firstMsg.sender.id)
                    : undefined)
                }
                style={{
                  marginRight: 8,
                  backgroundColor: firstMsg.sender.avatar
                    ? "transparent"
                    : "#52c41a",
                  color: "#ffffff",
                }}
              >
                {!firstMsg.sender.avatar && firstMsg.sender.name.charAt(0)}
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
                  {firstMsg.sender.name} {formatMessageTime(firstMsg.timestamp)}
                </Text>
              )}

              <div style={{ position: "relative" }}>
                <div
                  style={{
                    padding: "8px 12px",
                    borderRadius: 8,
                    backgroundColor: isMyMessage ? "#95ec69" : "#ffffff",
                    border: isMyMessage ? "none" : "1px solid #e8e8e8",
                    maxWidth: 400,
                    wordBreak: "break-word",
                    lineHeight: "20px",
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                  }}
                >
                  {msgs.map((m) => (
                    <div key={m.id}>{renderMessageContent(m)}</div>
                  ))}
                </div>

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
                    {formatMessageTime(lastMsg.timestamp)}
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
          message={selectedReferenceMsg || lastMsg}
        />
      </>
    );
  },
);
