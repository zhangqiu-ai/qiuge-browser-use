import { memo, useEffect, useMemo, useState } from "react";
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
  ExclamationCircleOutlined,
} from "@ant-design/icons";
import { userService } from "../../../../api/slice/user";
import {
  previewFile,
  isPreviewableFile,
} from "../../../../common/utils/slice/fileDownload";
import { ReferenceCard } from "../ReferenceCard";
import { ReferenceDetailDrawer } from "../ReferenceDetailDrawer";
import { useChatStore } from "../../../../stores";
import { useFavoriteStore } from "../../../../stores/slice/useFavoriteStore";
import { rendererIpc } from "../../../../ipc";
import type { Message } from "../../../../stores/slice/useChatStore";

const { Text } = Typography;

interface MessageItemProps {
  messages: Message[];
  isMyMessage: boolean;
  currentUserAvatarUrl: string;
  userInfo: any;
  formatMessageTime: (timestamp: string) => string;
  chatType?: "private" | "group";
  showGroupMemberNickname?: boolean;
  senderAvatarFallbackMap?: Record<string, string>;
  privatePeerAvatar?: string;
  messageMap?: Record<string, Message>;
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
    showGroupMemberNickname = true,
    senderAvatarFallbackMap = {},
    privatePeerAvatar,
    messageMap = {},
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
    const [hoveredMessageId, setHoveredMessageId] = useState<string | null>(
      null,
    );
    const [isBubbleHovered, setIsBubbleHovered] = useState(false);
    const [senderAvatarLoadFailed, setSenderAvatarLoadFailed] = useState(false);

    const firstMessageSenderId = msgs?.[0]?.sender?.id;
    const firstMessageSenderAvatar = msgs?.[0]?.sender?.avatar;
    const firstMessageSenderName = msgs?.[0]?.sender?.name;
    const senderAvatarFallbackUrl =
      (firstMessageSenderId
        ? senderAvatarFallbackMap[firstMessageSenderId]
        : undefined) ||
      (!isMyMessage && chatType === "private"
        ? privatePeerAvatar
        : undefined) ||
      (firstMessageSenderId
        ? userService.getUserAvatarUrl(firstMessageSenderId)
        : undefined);
    // Prefer chat-context avatar sources (group member detail / private header avatar),
    // then fallback to sender-level avatar from message payload.
    const senderAvatarCandidates = useMemo(
      () =>
        Array.from(
          new Set(
            [senderAvatarFallbackUrl, firstMessageSenderAvatar].filter(
              Boolean,
            ) as string[],
          ),
        ),
      [senderAvatarFallbackUrl, firstMessageSenderAvatar],
    );
    const [senderAvatarCandidateIndex, setSenderAvatarCandidateIndex] =
      useState(0);
    const senderAvatarUrl = senderAvatarCandidates[senderAvatarCandidateIndex];

    useEffect(() => {
      setSenderAvatarLoadFailed(false);
      setSenderAvatarCandidateIndex(0);
    }, [
      firstMessageSenderId,
      senderAvatarFallbackUrl,
      firstMessageSenderAvatar,
    ]);

    if (!msgs || msgs.length === 0) return null;

    const firstMsg = msgs[0];
    const lastMsg = msgs[msgs.length - 1];
    const senderInitial = firstMessageSenderName?.charAt(0) || "?";
    const selectedCount = msgs.filter((m) =>
      selectedForwardMessageIds.includes(m.id),
    ).length;
    const isGroupChecked = selectedCount === msgs.length && msgs.length > 0;
    const isGroupIndeterminate =
      selectedCount > 0 && selectedCount < msgs.length;
    const shouldShowSenderMeta =
      !isMyMessage && (chatType !== "group" || showGroupMemberNickname);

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

    const resolveChatFileRelativePath = (fileUrl?: string) => {
      if (!fileUrl) return "";
      const apiSegment = "/api/v1/chat/files/messages/";
      const normalizedUrl = fileUrl.split("?")[0];
      const idx = normalizedUrl.indexOf(apiSegment);
      if (idx === -1) return "";
      const relative = normalizedUrl.slice(idx + apiSegment.length);
      return decodeURIComponent(relative).replace(/^\/+/, "");
    };
    const toLocalFileUrl = (localPath?: string) => {
      if (!localPath) return undefined;
      if (
        localPath.startsWith("local-media://") ||
        localPath.startsWith("http://") ||
        localPath.startsWith("https://") ||
        localPath.startsWith("data:") ||
        localPath.startsWith("blob:")
      ) {
        return localPath;
      }
      return `local-media://file/${encodeURIComponent(localPath.replace(/\\/g, "/"))}`;
    };
    const resolveInlineMediaUrl = (msg: Message) => {
      if (msg.localPath) return toLocalFileUrl(msg.localPath);
      if (msg.imageUrl && msg.uploadStatus !== "uploading") return msg.imageUrl;
      if (msg.localFile) return URL.createObjectURL(msg.localFile);
      return msg.imageUrl;
    };
    const isOpenableFileMessage = (msg: Message) =>
      (["file", "image", "audio", "video"].includes(msg.type) &&
        (!!msg.localPath ||
          !!msg.attachmentHash ||
          !!resolveChatFileRelativePath(msg.imageUrl))) ||
      (msg.type === "folder" &&
        !!(msg.referenceSnapshot?.data?.root_path as string | undefined));
    const resolveOpenRelativePath = (msg: Message) => {
      if (msg.localPath) {
        return msg.localPath;
      }
      if (["file", "image", "audio", "video"].includes(msg.type)) {
        return resolveChatFileRelativePath(msg.imageUrl);
      }
      if (msg.type === "folder") {
        return (
          (msg.referenceSnapshot?.data?.root_path as string | undefined) || ""
        );
      }
      return "";
    };
    const openMessageBySystem = (targetMsg: Message) => {
      const relativePath = resolveOpenRelativePath(targetMsg);
      if (!relativePath && targetMsg.attachmentHash) {
        useChatStore
          .getState()
          .receiveAttachment(targetMsg, { openAfterSave: true })
          .catch(() => {
            message.error("文件下载失败");
          });
        return;
      }
      if (!relativePath) {
        message.warning("无法定位该文件");
        return;
      }
      if (targetMsg.localPath) {
        rendererIpc.openFile(targetMsg.localPath).then((ok) => {
          if (!ok) {
            message.warning("打开文件失败");
          }
        });
        return;
      }
      if (targetMsg.type === "folder") {
        rendererIpc.openChatFileDirectory(relativePath).then((ok) => {
          if (!ok) {
            message.warning("打开文件夹失败");
          }
        });
        return;
      }
      rendererIpc.openChatFile(relativePath).then((ok) => {
        if (!ok) {
          message.warning("打开文件失败");
        }
      });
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
        ...(isOpenableFileMessage(
          msgs.find((m) => m.id === messageId) || lastMsg,
        )
          ? [{ key: "open-file-folder", label: "打开所在文件夹" }]
          : []),
        ...(isMyMessage
          ? [{ key: "delete", label: "删除", danger: true }]
          : []),
      ],
      onClick: (e: any) => {
        const targetMsg = msgs.find((m) => m.id === messageId) || lastMsg;
        if (e.key === "reply") {
          onReply?.(targetMsg);
          return;
        }
        if (e.key === "copy") {
          navigator.clipboard?.writeText(targetMsg.content || "");
          message.success("已复制");
          return;
        }
        if (e.key === "single-forward") {
          onSingleForward?.(targetMsg);
          return;
        }
        if (e.key === "favorite") {
          useFavoriteStore
            .getState()
            .addFavoriteFromMessage(targetMsg.id)
            .catch(() => undefined);
          return;
        }
        if (e.key === "multi-forward") {
          onStartMultiForward?.(msgs);
          return;
        }
        if (e.key === "open-file-folder") {
          const relativePath = resolveOpenRelativePath(targetMsg);
          if (!relativePath && targetMsg.attachmentHash) {
            useChatStore
              .getState()
              .receiveAttachment(targetMsg)
              .then((localPath) => {
                if (!localPath) {
                  message.warning("无法定位该文件");
                  return;
                }
                rendererIpc.openFileDirectory(localPath).then((ok) => {
                  if (!ok) {
                    message.warning("打开文件夹失败");
                  }
                });
              })
              .catch(() => {
                message.warning("打开文件夹失败");
              });
            return;
          }
          if (!relativePath) {
            message.warning("无法定位该文件");
            return;
          }
          if (targetMsg.localPath) {
            rendererIpc.openFileDirectory(targetMsg.localPath).then((ok) => {
              if (!ok) {
                message.warning("打开文件夹失败");
              }
            });
            return;
          }
          rendererIpc.openChatFileDirectory(relativePath).then((ok) => {
            if (!ok) {
              message.warning("打开文件夹失败");
            }
          });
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

    const getReplyPreviewMeta = (msg: Message) => {
      if (msg.referenceType !== "chat_message") {
        return { text: "", messageType: "", fileUrl: "", fileName: "" };
      }

      const raw =
        (msg.referenceSnapshot?.data?.content as string | undefined) ||
        msg.content ||
        "";
      const messageType = String(
        (msg.referenceSnapshot?.data?.messageType as string | undefined) || "",
      );
      const fileUrl = String(
        (msg.referenceSnapshot?.data?.fileUrl as string | undefined) || "",
      );
      const fileName = String(
        (msg.referenceSnapshot?.data?.fileName as string | undefined) || "",
      );

      if (messageType === "image") {
        return { text: raw || "图片", messageType, fileUrl, fileName };
      }
      if (messageType === "video") {
        return {
          text: fileName || raw || "视频",
          messageType,
          fileUrl,
          fileName,
        };
      }
      if (messageType === "audio") {
        return {
          text: fileName || raw || "音频",
          messageType,
          fileUrl,
          fileName,
        };
      }
      if (messageType === "file") {
        return {
          text: fileName || raw || "文件",
          messageType,
          fileUrl,
          fileName,
        };
      }
      if (messageType === "folder") {
        return {
          text: fileName || raw || "文件夹",
          messageType,
          fileUrl,
          fileName,
        };
      }

      return { text: raw || "[历史消息]", messageType, fileUrl, fileName };
    };

    const normalizeFileNameFromLegacyContent = (text: string) => {
      if (!text) return "";
      const match = text.match(/^发送了(?:图片|文件|音频|视频):\s*(.+)$/);
      if (match?.[1]) return match[1].trim();
      return text.trim();
    };

    const formatFileSize = (size?: string) => {
      if (!size) return "";
      const bytes = Number(size);
      if (!Number.isFinite(bytes) || bytes <= 0) return "";
      if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
      return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
    };

    const renderReplyQuote = (msg: Message) => {
      if (msg.referenceType !== "chat_message") return null;
      const previewMeta = getReplyPreviewMeta(msg);
      const refId = msg.referenceId || "";
      const sourceMessage = refId ? messageMap[refId] : undefined;
      const sourceType = sourceMessage?.type || previewMeta.messageType;
      const sourceImageUrl = sourceMessage?.imageUrl || previewMeta.fileUrl;
      const sourceFileName = sourceMessage?.fileName || previewMeta.fileName;
      const sourceFileSize = sourceMessage?.fileSize;
      const sourceFolderName =
        (sourceMessage?.referenceSnapshot?.data?.folder_name as
          | string
          | undefined) || sourceMessage?.content;
      const textPreview =
        sourceMessage?.content ||
        normalizeFileNameFromLegacyContent(
          sourceFileName || previewMeta.text,
        ) ||
        "[历史消息]";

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
          {sourceType === "image" && sourceImageUrl ? (
            <Image
              src={sourceImageUrl}
              alt="引用图片"
              preview={false}
              style={{
                width: 72,
                height: 72,
                objectFit: "cover",
                borderRadius: 6,
                border: "1px solid rgba(0,0,0,0.08)",
              }}
              fallback="data:image/png;base64,"
            />
          ) : sourceType === "file" ? (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "6px 8px",
                borderRadius: 6,
                background: "rgba(0,0,0,0.06)",
                minWidth: 180,
                maxWidth: 320,
              }}
            >
              <FileOutlined style={{ fontSize: 18, color: "#1890ff" }} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <Text
                  strong
                  style={{
                    fontSize: 12,
                    display: "block",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {normalizeFileNameFromLegacyContent(
                    sourceFileName || previewMeta.text,
                  )}
                </Text>
                {formatFileSize(sourceFileSize) && (
                  <Text type="secondary" style={{ fontSize: 11 }}>
                    {formatFileSize(sourceFileSize)}
                  </Text>
                )}
              </div>
            </div>
          ) : sourceType === "audio" ? (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                minWidth: 180,
                maxWidth: 320,
              }}
            >
              <AudioOutlined style={{ fontSize: 16, color: "#52c41a" }} />
              <Text
                style={{
                  fontSize: 12,
                  display: "block",
                  opacity: 0.75,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  maxWidth: 280,
                }}
              >
                {normalizeFileNameFromLegacyContent(sourceFileName || "音频")}
              </Text>
            </div>
          ) : sourceType === "video" ? (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                minWidth: 180,
                maxWidth: 320,
              }}
            >
              <VideoCameraOutlined style={{ fontSize: 16, color: "#fa8c16" }} />
              <Image
                src={sourceImageUrl}
                alt="引用视频"
                preview={false}
                style={{
                  width: 40,
                  height: 40,
                  objectFit: "cover",
                  borderRadius: 6,
                  border: "1px solid rgba(0,0,0,0.08)",
                }}
                fallback="data:image/png;base64,"
              />
              <Text
                style={{
                  fontSize: 12,
                  display: "block",
                  opacity: 0.75,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  maxWidth: 220,
                }}
              >
                {normalizeFileNameFromLegacyContent(sourceFileName || "视频")}
              </Text>
            </div>
          ) : sourceType === "folder" ? (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                minWidth: 180,
                maxWidth: 320,
              }}
            >
              <FileOutlined style={{ fontSize: 16, color: "#1890ff" }} />
              <Text
                style={{
                  fontSize: 12,
                  display: "block",
                  opacity: 0.75,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  maxWidth: 280,
                }}
              >
                {sourceFolderName || "文件夹"}
              </Text>
            </div>
          ) : (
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
              {textPreview}
            </Text>
          )}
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
          const imageUrl = resolveInlineMediaUrl(msg);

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
              onClick={() => {
                if (!multiForwardMode) {
                  if (msg.localPath) {
                    openMessageBySystem(msg);
                  } else {
                    useChatStore
                      .getState()
                      .receiveAttachment(msg, { openAfterSave: true })
                      .catch(() => {
                        message.error("文件下载失败");
                      });
                  }
                }
              }}
              style={{
                padding: "8px",
                borderRadius: 4,
                backgroundColor: "rgba(0,0,0,0.05)",
                maxWidth: 320,
                position: "relative",
                cursor: msg.imageUrl ? "pointer" : "default",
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
                    onClickCapture={(e) => e.stopPropagation()}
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
              </div>
            </div>
          );
        }
        case "audio": {
          const audioUrl = resolveInlineMediaUrl(msg);
          return (
            <div
              onClick={() => {
                if (!multiForwardMode) {
                  openMessageBySystem(msg);
                }
              }}
              style={{
                padding: "8px",
                borderRadius: 4,
                backgroundColor: "rgba(0,0,0,0.05)",
                maxWidth: 320,
                cursor: audioUrl ? "pointer" : "default",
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

              {audioUrl && (
                <audio
                  onClick={(e) => e.stopPropagation()}
                  controls
                  style={{ width: "100%", marginBottom: 8 }}
                  preload="metadata"
                >
                  <source src={audioUrl} />
                  您的浏览器不支持音频播放
                </audio>
              )}
            </div>
          );
        }
        case "video": {
          const videoUrl = resolveInlineMediaUrl(msg);
          return (
            <div
              onClick={() => {
                if (!multiForwardMode) {
                  openMessageBySystem(msg);
                }
              }}
              style={{
                padding: "8px",
                borderRadius: 4,
                backgroundColor: "rgba(0,0,0,0.05)",
                maxWidth: 360,
                cursor: videoUrl ? "pointer" : "default",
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

              {videoUrl && (
                <video
                  onClick={(e) => e.stopPropagation()}
                  controls
                  style={{ width: "100%", maxHeight: 200, marginBottom: 8 }}
                  preload="metadata"
                >
                  <source src={videoUrl} />
                  您的浏览器不支持视频播放
                </video>
              )}

              <div style={{ display: "flex", gap: 8 }}>
                <Button
                  size="small"
                  icon={<EyeOutlined />}
                  onClickCapture={(e) => e.stopPropagation()}
                  onClick={async () => {
                    if (videoUrl) {
                      try {
                        await previewFile(videoUrl, msg.fileName);
                      } catch (error) {
                        message.error("视频预览失败");
                      }
                    }
                  }}
                >
                  全屏
                </Button>
              </div>
            </div>
          );
        }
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
        case "folder": {
          const folderData =
            (msg.referenceSnapshot?.data as
              | {
                  folder_name?: string;
                  total_files?: number;
                  total_size?: number;
                  files?: Array<{ relative_path?: string; file_size?: number }>;
                }
              | undefined) || {};
          const folderName = folderData.folder_name || msg.content || "文件夹";
          const totalFiles =
            folderData.total_files || folderData.files?.length || 0;
          const totalSizeMb = (
            (folderData.total_size || 0) /
            1024 /
            1024
          ).toFixed(2);
          const filePreview = (folderData.files || []).slice(0, 3);

          return (
            <div
              onClick={() => {
                if (!multiForwardMode) {
                  openMessageBySystem(msg);
                }
              }}
              style={{
                padding: "8px",
                borderRadius: 4,
                backgroundColor: "rgba(0,0,0,0.05)",
                maxWidth: 360,
                cursor: "pointer",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  marginBottom: 6,
                }}
              >
                <FileOutlined
                  style={{ fontSize: 24, color: "#1890ff", marginRight: 12 }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <Text strong style={{ fontSize: 14, display: "block" }}>
                    📁 {folderName}
                  </Text>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {totalFiles} 个文件 · {totalSizeMb} MB
                  </Text>
                </div>
              </div>
              {filePreview.length > 0 && (
                <div style={{ marginTop: 6 }}>
                  {filePreview.map((f, idx) => (
                    <Text
                      key={`${f.relative_path || "file"}-${idx}`}
                      type="secondary"
                      style={{
                        display: "block",
                        fontSize: 12,
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {f.relative_path || "未命名文件"}
                    </Text>
                  ))}
                  {(folderData.files?.length || 0) > 3 && (
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      ... 以及其他 {(folderData.files?.length || 0) - 3} 个文件
                    </Text>
                  )}
                </div>
              )}
            </div>
          );
        }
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
        <div
          className={`my-chat-message-row${isMyMessage ? " is-self" : ""}`}
          ref={bindGroupNode}
          onClick={() => {
            if (multiForwardMode) {
              toggleGroupSelection();
            }
          }}
          style={{ cursor: multiForwardMode ? "pointer" : "default" }}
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
              src={senderAvatarLoadFailed ? undefined : senderAvatarUrl}
              onError={() => {
                if (
                  senderAvatarCandidateIndex <
                  senderAvatarCandidates.length - 1
                ) {
                  setSenderAvatarCandidateIndex((prev) => prev + 1);
                  return false;
                }
                setSenderAvatarLoadFailed(true);
                return false;
              }}
              className="my-chat-message-avatar"
              style={{
                backgroundColor:
                  senderAvatarLoadFailed || !senderAvatarUrl
                    ? "var(--success)"
                    : "transparent",
                color: "#ffffff",
              }}
            >
              {senderInitial}
            </Avatar>
          )}

          <div
            className={`my-chat-message-column${isMyMessage ? " is-self" : ""}`}
          >
            {shouldShowSenderMeta && (
              <Text type="secondary" className="my-chat-sender-meta">
                {firstMsg.sender.name} {formatMessageTime(firstMsg.timestamp)}
              </Text>
            )}

            <div style={{ position: "relative" }}>
              <Dropdown
                trigger={["contextMenu"]}
                menu={getMessageMenu(lastMsg.id)}
              >
                <div
                  onMouseEnter={() => setIsBubbleHovered(true)}
                  onMouseLeave={() => setIsBubbleHovered(false)}
                  className={`my-chat-bubble${isMyMessage ? " is-self" : ""}${isBubbleHovered ? " is-hovered" : ""}`}
                  style={{
                    maxWidth: 400,
                    wordBreak: "break-word",
                    lineHeight: "20px",
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                  }}
                >
                  {msgs.map((m) => (
                    <Dropdown
                      key={m.id}
                      trigger={["contextMenu"]}
                      menu={getMessageMenu(m.id)}
                    >
                      <div
                        onMouseEnter={() => setHoveredMessageId(m.id)}
                        onMouseLeave={() =>
                          setHoveredMessageId((prev) =>
                            prev === m.id ? null : prev,
                          )
                        }
                        className={`my-chat-message-segment${m.type === "text" ? " is-text" : ""}${hoveredMessageId === m.id ? " is-hovered" : ""}`}
                      >
                        {renderMessageContent(m)}
                      </div>
                    </Dropdown>
                  ))}
                </div>
              </Dropdown>

              {isMyMessage && (
                <Text
                  type="secondary"
                  className="my-chat-bubble-time"
                  style={{ display: "block", textAlign: "right" }}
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
              className="my-chat-message-avatar"
              style={{
                backgroundColor: currentUserAvatarUrl
                  ? "transparent"
                  : "var(--accent)",
                color: "#ffffff",
              }}
            >
              {!currentUserAvatarUrl &&
                (userInfo?.nickname || userInfo?.username || "我").charAt(0)}
            </Avatar>
          )}
        </div>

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
