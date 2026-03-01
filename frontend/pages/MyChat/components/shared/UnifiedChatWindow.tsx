import { useState, useEffect, memo, useRef, useCallback } from "react";
import { message } from "antd";
import { useChatStore, useAuthStore } from "../../../../stores";
import type { Message } from "../../../../stores/slice/useChatStore";
import { authApi } from "../../../../api";
import { chatApi } from "../../../../api/slice/chat";
import {
  MessageList,
  FilePreview,
  Toolbar,
  MessageInput,
} from "../chat-window";
import { UnifiedChatHeader } from "./UnifiedChatHeader";
import { ReferenceCard } from "../ReferenceCard";
import { ReferenceSelectModal } from "../ReferenceSelectModal";

interface UnifiedChatWindowProps {
  chatId: string;
  chatType: "private" | "group";
}

interface PendingFile {
  file: File;
  preview: string;
  type: "image" | "file" | "audio" | "video";
  id: string;
}

interface PendingFolder {
  id: string;
  folderName: string;
  files: File[];
  relativePaths: string[];
  totalSize: number;
}

interface GroupMemberAvatar {
  id: string;
  avatar?: string;
  avatar_url?: string;
}

interface DroppedDirectoryFile {
  file: File;
  relativePath: string;
}

const MESSAGE_INPUT_HEIGHT_STORAGE_KEY = "chat_message_input_height";
const MESSAGE_INPUT_DEFAULT_HEIGHT = 96;
const MESSAGE_INPUT_MIN_HEIGHT = 72;
const MESSAGE_INPUT_MAX_HEIGHT = 320;

const clampInputHeight = (height: number) =>
  Math.min(
    MESSAGE_INPUT_MAX_HEIGHT,
    Math.max(MESSAGE_INPUT_MIN_HEIGHT, height),
  );

export const UnifiedChatWindow = memo<UnifiedChatWindowProps>(
  ({ chatId, chatType }) => {
    const [messageText, setMessageText] = useState("");
    const [isComposing, setIsComposing] = useState(false);
    const [currentUserAvatarUrl, setCurrentUserAvatarUrl] =
      useState<string>("");
    const [isDragOver, setIsDragOver] = useState(false);
    const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([]);
    const [pendingFolders, setPendingFolders] = useState<PendingFolder[]>([]);
    const [pendingReferences, setPendingReferences] = useState<
      Partial<Message>[]
    >([]);
    const [pendingReplyMessage, setPendingReplyMessage] =
      useState<Message | null>(null);
    const [showReferenceModal, setShowReferenceModal] = useState(false);
    const [senderAvatarFallbackMap, setSenderAvatarFallbackMap] = useState<
      Record<string, string>
    >({});
    const [messageInputHeight, setMessageInputHeight] = useState<number>(() => {
      const savedHeight = localStorage.getItem(
        MESSAGE_INPUT_HEIGHT_STORAGE_KEY,
      );
      const parsedHeight = savedHeight ? Number.parseInt(savedHeight, 10) : NaN;
      return Number.isFinite(parsedHeight)
        ? clampInputHeight(parsedHeight)
        : MESSAGE_INPUT_DEFAULT_HEIGHT;
    });
    const [isInputResizing, setIsInputResizing] = useState(false);
    const pendingFilesRef = useRef<PendingFile[]>([]);
    const pendingFoldersRef = useRef<PendingFolder[]>([]);
    const jumpToMessageRef = useRef<((messageId: string) => void) | null>(null);
    const inputResizeStartYRef = useRef(0);
    const inputResizeStartHeightRef = useRef(messageInputHeight);
    const latestInputHeightRef = useRef(messageInputHeight);
    const inputRafIdRef = useRef<number | null>(null);
    const pendingInputHeightRef = useRef<number | null>(null);

    const {
      messages,
      fetchMessages,
      loadMoreMessages,
      hasMoreMessages,
      isLoadingMoreMessages,
      groupSettingsMap,
      getGroupDetail,
    } = useChatStore();
    const { userInfo, isLoggedIn } = useAuthStore();

    // 根据聊天类型获取当前聊天
    const getCurrentChat = () => {
      const { chats } = useChatStore.getState();
      return chats.find((chat) => chat.id === chatId && chat.type === chatType);
    };

    // 获取当前聊天的消息
    const getChatMessages = () => {
      return messages.filter((msg) => msg.chatId === chatId);
    };

    // 标记当前聊天的消息为已读的通用函数
    const markCurrentChatMessagesAsRead = useCallback(async () => {
      try {
        const { messages, markAsRead } = useChatStore.getState();

        console.log(
          `🔍 开始标记已读 - 聊天ID: ${chatId}, 聊天类型: ${chatType}`,
        );
        // console.log(`📝 总消息数: ${messages.length}`);
        // console.log(`📝 所有消息:`, messages);

        // 根据聊天类型过滤消息
        let chatMessages;
        if (chatType === "private") {
          // 私聊：过滤出与当前聊天ID相关的消息
          chatMessages = messages.filter((msg) => {
            const isCurrentChat = msg.chatId === chatId;
            return isCurrentChat;
          });
        } else {
          // 群聊：过滤出群组消息
          chatMessages = messages.filter((msg) => msg.chatId === chatId);
        }

        // 过滤出未读消息
        const unreadMessages = chatMessages.filter((msg) => {
          const isUnread = !msg.isRead;
          return isUnread;
        });

        if (unreadMessages.length > 0) {
          const messageIds = unreadMessages.map((msg) => msg.id);

          // 调用标记已读，让后端处理并发送未读计数更新通知
          await markAsRead(messageIds);
        }
      } catch (error) {
        console.error("标记消息已读失败:", error);
      }
    }, [chatId, chatType]);

    // 获取用户头像URL
    useEffect(() => {
      const fetchUserAvatar = async () => {
        if (userInfo?.id && isLoggedIn) {
          try {
            const avatarUrl = await authApi.getAvatarApi();
            setCurrentUserAvatarUrl(avatarUrl);
          } catch (error) {
            console.error("获取用户头像失败:", error);
          }
        }
      };

      fetchUserAvatar();
    }, [userInfo?.id, isLoggedIn]);

    // 初始化聊天消息
    useEffect(() => {
      if (chatId) {
        fetchMessages(chatId, chatType);
        markCurrentChatMessagesAsRead();
      }
    }, [chatId, chatType, fetchMessages, markCurrentChatMessagesAsRead]);

    useEffect(() => {
      if (chatType !== "group") {
        setSenderAvatarFallbackMap({});
        return;
      }

      let isCancelled = false;

      const loadGroupMemberAvatars = async () => {
        try {
          const detail = await getGroupDetail(chatId);
          if (isCancelled) return;

          const nextMap = (
            (detail?.members || []) as GroupMemberAvatar[]
          ).reduce(
            (acc, member) => {
              const avatar = member.avatar || member.avatar_url;
              if (!member.id || !avatar) return acc;
              acc[member.id] = avatar;
              return acc;
            },
            {} as Record<string, string>,
          );

          setSenderAvatarFallbackMap(nextMap);
        } catch {
          if (!isCancelled) setSenderAvatarFallbackMap({});
        }
      };

      loadGroupMemberAvatars();

      return () => {
        isCancelled = true;
      };
    }, [chatId, chatType, getGroupDetail]);

    // 当聊天ID改变时，标记消息为已读
    useEffect(() => {
      if (chatId) {
        const timer = setTimeout(() => {
          markCurrentChatMessagesAsRead();
        }, 500);

        return () => clearTimeout(timer);
      }
    }, [chatId, markCurrentChatMessagesAsRead]);

    // 当聊天消息变化时，标记消息为已读
    useEffect(() => {
      if (messages.length > 0) {
        markCurrentChatMessagesAsRead();
      }
    }, [messages, markCurrentChatMessagesAsRead]);

    useEffect(() => {
      latestInputHeightRef.current = messageInputHeight;
      localStorage.setItem(
        MESSAGE_INPUT_HEIGHT_STORAGE_KEY,
        messageInputHeight.toString(),
      );
    }, [messageInputHeight]);

    useEffect(() => {
      if (!isInputResizing) return;

      const scheduleInputHeightUpdate = (nextHeight: number) => {
        pendingInputHeightRef.current = nextHeight;
        if (inputRafIdRef.current !== null) return;

        inputRafIdRef.current = window.requestAnimationFrame(() => {
          inputRafIdRef.current = null;
          if (pendingInputHeightRef.current === null) return;
          latestInputHeightRef.current = pendingInputHeightRef.current;
          setMessageInputHeight(pendingInputHeightRef.current);
          pendingInputHeightRef.current = null;
        });
      };

      const handleMouseMove = (e: MouseEvent) => {
        const delta = inputResizeStartYRef.current - e.clientY;
        const nextHeight = clampInputHeight(
          inputResizeStartHeightRef.current + delta,
        );
        if (nextHeight === latestInputHeightRef.current) return;
        scheduleInputHeightUpdate(nextHeight);
      };

      const handleMouseUp = () => {
        if (inputRafIdRef.current !== null) {
          window.cancelAnimationFrame(inputRafIdRef.current);
          inputRafIdRef.current = null;
        }
        const finalHeight =
          pendingInputHeightRef.current ?? latestInputHeightRef.current;
        pendingInputHeightRef.current = null;
        latestInputHeightRef.current = finalHeight;
        setMessageInputHeight(finalHeight);
        setIsInputResizing(false);
        localStorage.setItem(
          MESSAGE_INPUT_HEIGHT_STORAGE_KEY,
          finalHeight.toString(),
        );
      };

      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
      document.body.style.userSelect = "none";
      document.body.style.cursor = "row-resize";

      return () => {
        document.removeEventListener("mousemove", handleMouseMove);
        document.removeEventListener("mouseup", handleMouseUp);
        if (inputRafIdRef.current !== null) {
          window.cancelAnimationFrame(inputRafIdRef.current);
          inputRafIdRef.current = null;
        }
        pendingInputHeightRef.current = null;
        document.body.style.userSelect = "";
        document.body.style.cursor = "";
      };
    }, [isInputResizing]);

    // 统一处理发送
    const handleSendAll = async (content: string) => {
      const trimmedContent = content.trim();
      const hasContent =
        trimmedContent ||
        pendingFilesRef.current.length > 0 ||
        pendingFoldersRef.current.length > 0 ||
        pendingReferences.length > 0;
      if (!hasContent) return;

      const localId = Date.now().toString();
      const filesToSend = [...pendingFilesRef.current];
      const foldersToSend = [...pendingFoldersRef.current];
      const referencesToSend = [...pendingReferences];

      // 立即清空状态，避免重复发送
      setPendingFiles([]);
      pendingFilesRef.current = [];
      setPendingFolders([]);
      pendingFoldersRef.current = [];
      setPendingReferences([]);
      setMessageText("");

      // 发送引用
      for (const ref of referencesToSend) {
        try {
          const messageData: any = {
            type: "reference",
            content:
              ref.content ||
              `引用了${ref.referenceSnapshot?.modelName}: ${ref.referenceSnapshot?.title}`,
            referenceType: ref.referenceType,
            referenceId: ref.referenceId,
            referenceSnapshot: ref.referenceSnapshot,
            localId,
          };
          await useChatStore
            .getState()
            .sendMessage(chatId, chatType, messageData);
        } catch (error) {
          console.error("发送引用失败:", error);
          message.error("发送引用失败");
        }
      }

      // 发送文件夹（单条消息）
      for (const folder of foldersToSend) {
        try {
          await chatApi.messages.sendFolderMessage(
            folder.files,
            folder.relativePaths,
            folder.folderName,
            chatType === "private" ? chatId : undefined,
            chatType === "group" ? chatId : undefined,
            localId,
          );
          await useChatStore.getState().fetchMessages(chatId, chatType);
          await useChatStore.getState().fetchChatList();
        } catch (error) {
          console.error("发送文件夹失败:", error);
          message.error(`发送文件夹 ${folder.folderName} 失败`);
        }
      }

      // 发送文件
      for (const pendingFile of filesToSend) {
        try {
          const { uploadFile, sendFileMessage } = useChatStore.getState();
          const fileUrl = await uploadFile(pendingFile.file);

          await sendFileMessage(
            {
              file_url: fileUrl,
              file_name: pendingFile.file.name,
              file_size: pendingFile.file.size,
              file_type: pendingFile.file.type,
              local_id: localId,
            },
            chatId,
            chatType,
          );
        } catch (error) {
          console.error("发送文件失败:", error);
          message.error(`发送文件 ${pendingFile.file.name} 失败`);
        }
      }

      // 发送文本
      if (trimmedContent) {
        try {
          const replyPayload =
            pendingReplyMessage && pendingReplyMessage.id
              ? {
                  referenceType: "chat_message",
                  referenceId: pendingReplyMessage.id,
                  referenceSnapshot: {
                    modelName: "历史消息",
                    title: pendingReplyMessage.sender.name || "消息",
                    data: {
                      content:
                        pendingReplyMessage.content ||
                        `[${pendingReplyMessage.type}]`,
                      senderName: pendingReplyMessage.sender.name || "用户",
                      messageType: pendingReplyMessage.type,
                      fileUrl: pendingReplyMessage.imageUrl || "",
                      fileName: pendingReplyMessage.fileName || "",
                      timestamp: pendingReplyMessage.timestamp,
                    },
                    displayFields: ["content"],
                    timestamp: pendingReplyMessage.timestamp,
                  },
                }
              : {};

          await useChatStore.getState().sendMessage(chatId, chatType, {
            type: "text",
            content: trimmedContent,
            localId,
            ...replyPayload,
          });
          setPendingReplyMessage(null);
        } catch (error) {
          console.error("发送文本消息失败:", error);
          message.error("发送文本失败");
        }
      }
    };

    // 处理文件拖拽
    const collectEntryFiles = async (
      entry: any,
      parentPath = "",
    ): Promise<DroppedDirectoryFile[]> => {
      if (!entry) return [];

      if (entry.isFile) {
        return new Promise((resolve) => {
          entry.file(
            (file: File) => {
              const relativePath = parentPath
                ? `${parentPath}/${entry.name}`
                : entry.name;
              resolve([{ file, relativePath }]);
            },
            () => resolve([]),
          );
        });
      }

      if (!entry.isDirectory) return [];

      const readAllChildren = async (): Promise<any[]> => {
        const reader = entry.createReader();
        const allChildren: any[] = [];
        let isDone = false;

        while (!isDone) {
          const batch = await new Promise<any[]>((resolve) => {
            reader.readEntries(
              (entries: any[]) => resolve(entries),
              () => resolve([]),
            );
          });
          if (batch.length === 0) {
            isDone = true;
            continue;
          }
          allChildren.push(...batch);
        }

        return allChildren;
      };

      const currentPath = parentPath
        ? `${parentPath}/${entry.name}`
        : entry.name;
      const children = await readAllChildren();
      const nestedResults = await Promise.all(
        children.map((child) => collectEntryFiles(child, currentPath)),
      );

      return nestedResults.flat();
    };

    const pushPendingFolder = (
      files: File[],
      folderName: string,
      relativePaths: string[],
    ) => {
      if (!files.length) return;
      const id = `folder-${Date.now().toString()}-${Math.random().toString(36).slice(2, 6)}`;
      const totalSize = files.reduce((sum, file) => sum + file.size, 0);
      const pendingFolder: PendingFolder = {
        id,
        folderName,
        files,
        relativePaths,
        totalSize,
      };
      setPendingFolders((prev) => [...prev, pendingFolder]);
      pendingFoldersRef.current = [...pendingFoldersRef.current, pendingFolder];
    };

    const handleDrop = async (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragOver(false);

      const itemList = Array.from(e.dataTransfer.items || []);
      const hasDirectoryItem = itemList.some((item) => {
        const entry = (item as any).webkitGetAsEntry?.();
        return !!entry?.isDirectory;
      });
      const droppedFilesFromItems = itemList
        .filter((item) => item.kind === "file")
        .map((item) => item.getAsFile())
        .filter((file): file is File => !!file);

      if (hasDirectoryItem) {
        const droppedEntries = itemList
          .map((item) => (item as any).webkitGetAsEntry?.())
          .filter(Boolean);
        const extracted = (
          await Promise.all(
            droppedEntries.map((entry) => collectEntryFiles(entry)),
          )
        ).flat();

        const groupedByFolder = extracted.reduce(
          (acc, item) => {
            const [folderName] = item.relativePath.split("/");
            if (!folderName) return acc;
            if (!acc[folderName]) {
              acc[folderName] = { files: [], relativePaths: [] };
            }
            acc[folderName].files.push(item.file);
            acc[folderName].relativePaths.push(item.relativePath);
            return acc;
          },
          {} as Record<string, { files: File[]; relativePaths: string[] }>,
        );

        const folderNames = Object.keys(groupedByFolder);
        if (folderNames.length > 0) {
          folderNames.forEach((folderName) => {
            const group = groupedByFolder[folderName];
            pushPendingFolder(group.files, folderName, group.relativePaths);
          });
          return;
        }
      }

      const files = droppedFilesFromItems.length
        ? droppedFilesFromItems
        : Array.from(e.dataTransfer.files || []);
      if (files.length === 0) return;

      const folderLikeFiles = files.filter((file) => {
        const relativePath = ((file as any).webkitRelativePath as string) || "";
        return relativePath.includes("/");
      });
      const normalFiles = files.filter(
        (file) => !folderLikeFiles.includes(file),
      );

      if (folderLikeFiles.length > 0) {
        const groupedByFolder = folderLikeFiles.reduce(
          (acc, file) => {
            const relativePath =
              ((file as any).webkitRelativePath as string) || file.name;
            const [folderName] = relativePath.split("/");
            if (!folderName) return acc;
            if (!acc[folderName]) {
              acc[folderName] = { files: [], relativePaths: [] };
            }
            acc[folderName].files.push(file);
            acc[folderName].relativePaths.push(relativePath);
            return acc;
          },
          {} as Record<string, { files: File[]; relativePaths: string[] }>,
        );

        Object.entries(groupedByFolder).forEach(([folderName, group]) => {
          pushPendingFolder(group.files, folderName, group.relativePaths);
        });
      }

      const validNormalFiles = normalFiles.filter(
        (file) => !(file.size === 0 && !file.type && !file.name.includes(".")),
      );
      if (validNormalFiles.length > 0) {
        handleFileSelect(validNormalFiles);
      }
    };

    const handleDragOver = (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragOver(true);
    };

    const handleDragLeave = (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragOver(false);
    };

    // 处理文件选择
    const handleFileSelect = (files: File[]) => {
      const newPendingFiles: PendingFile[] = files.map((file, index) => {
        const id = Date.now() + index;
        let type: "image" | "file" | "audio" | "video" = "file";

        if (file.type.startsWith("image/")) {
          type = "image";
        } else if (file.type.startsWith("audio/")) {
          type = "audio";
        } else if (file.type.startsWith("video/")) {
          type = "video";
        }

        return {
          file,
          preview: type === "image" ? URL.createObjectURL(file) : "",
          type,
          id: id.toString(),
        };
      });

      setPendingFiles((prev) => [...prev, ...newPendingFiles]);
      pendingFilesRef.current = [
        ...pendingFilesRef.current,
        ...newPendingFiles,
      ];
    };

    const handleFolderSelect = (
      files: File[],
      folderName: string,
      customRelativePaths?: string[],
    ) => {
      if (!files.length) return;
      const id = `folder-${Date.now().toString()}`;
      const relativePaths =
        customRelativePaths ||
        files.map(
          (file) => ((file as any).webkitRelativePath as string) || file.name,
        );
      const totalSize = files.reduce((sum, file) => sum + file.size, 0);
      const pendingFolder: PendingFolder = {
        id,
        folderName,
        files,
        relativePaths,
        totalSize,
      };
      setPendingFolders((prev) => [...prev, pendingFolder]);
      pendingFoldersRef.current = [...pendingFoldersRef.current, pendingFolder];
    };

    // 移除待发送文件
    const handleRemoveFile = (fileId: string) => {
      setPendingFiles((prev) => prev.filter((f) => f.id !== fileId));
      pendingFilesRef.current = pendingFilesRef.current.filter(
        (f) => f.id !== fileId,
      );
    };

    // 处理数据引用
    const handleAddReference = () => {
      setShowReferenceModal(true);
    };

    const handleReferenceSelect = (referenceData: any) => {
      setPendingReferences((prev) => [...prev, referenceData]);
      setShowReferenceModal(false);
    };

    const handleRemoveReference = (index: number) => {
      setPendingReferences((prev) => prev.filter((_, i) => i !== index));
    };

    const handleRemoveFolder = (folderId: string) => {
      setPendingFolders((prev) => prev.filter((f) => f.id !== folderId));
      pendingFoldersRef.current = pendingFoldersRef.current.filter(
        (f) => f.id !== folderId,
      );
    };

    const handleReplyMessage = (msg: Message) => {
      setPendingReplyMessage(msg);
    };

    const startInputResizing = (e: React.MouseEvent<HTMLDivElement>) => {
      e.preventDefault();
      inputResizeStartYRef.current = e.clientY;
      inputResizeStartHeightRef.current = latestInputHeightRef.current;
      setIsInputResizing(true);
    };

    const resetInputHeight = () => {
      if (inputRafIdRef.current !== null) {
        window.cancelAnimationFrame(inputRafIdRef.current);
        inputRafIdRef.current = null;
      }
      pendingInputHeightRef.current = null;
      latestInputHeightRef.current = MESSAGE_INPUT_DEFAULT_HEIGHT;
      setMessageInputHeight(MESSAGE_INPUT_DEFAULT_HEIGHT);
      setIsInputResizing(false);
      localStorage.setItem(
        MESSAGE_INPUT_HEIGHT_STORAGE_KEY,
        MESSAGE_INPUT_DEFAULT_HEIGHT.toString(),
      );
    };

    const currentChatInfo = getCurrentChat();
    const chatMessages = getChatMessages();
    const handleLoadMoreHistory = useCallback(() => {
      if (!chatId) return;
      void loadMoreMessages(chatId, chatType);
    }, [chatId, chatType, loadMoreMessages]);
    const isGroupDissolved =
      chatType === "group" ? !!currentChatInfo?.isDissolved : false;
    const showGroupMemberNickname =
      chatType !== "group"
        ? true
        : (groupSettingsMap[chatId]?.show_member_nickname ?? true);

    if (!currentChatInfo) {
      return (
        <div
          style={{
            flex: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#999",
          }}
        >
          {chatType === "group" ? "群聊不存在" : "聊天不存在"}
        </div>
      );
    }

    return (
      <div
        style={{
          height: "100%",
          display: "flex",
          flexDirection: "column",
          backgroundColor: "#f7f7f7",
        }}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
      >
        {/* 拖拽上传遮罩 */}
        {isDragOver && (
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: "rgba(24, 144, 255, 0.1)",
              border: "2px dashed #1890ff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 10,
              fontSize: 18,
              color: "#1890ff",
            }}
          >
            松开鼠标上传文件
          </div>
        )}

        {/* 聊天头部 */}
        <UnifiedChatHeader currentChat={currentChatInfo} chatType={chatType} />

        {/* 消息列表 */}
        <MessageList
          key={chatId}
          messages={chatMessages}
          currentUserAvatarUrl={currentUserAvatarUrl}
          chatType={chatType}
          showGroupMemberNickname={showGroupMemberNickname}
          senderAvatarFallbackMap={senderAvatarFallbackMap}
          privatePeerAvatar={
            chatType === "private" ? currentChatInfo.avatar : undefined
          }
          userInfo={userInfo}
          isCurrentUser={(senderId) => senderId === userInfo?.id}
          onReplyMessage={handleReplyMessage}
          onLoadMoreHistory={handleLoadMoreHistory}
          hasMoreHistory={hasMoreMessages}
          isLoadingMoreHistory={isLoadingMoreMessages}
          onExposeJumpToMessage={(jumpFn) => {
            jumpToMessageRef.current = jumpFn;
          }}
        />

        {/* 统一输入区域 */}
        <div
          style={{ backgroundColor: "#ffffff", borderTop: "1px solid #e8e8e8" }}
        >
          {!isGroupDissolved && (
            <div
              onMouseDown={startInputResizing}
              onDoubleClick={resetInputHeight}
              style={{
                height: 8,
                marginTop: -4,
                marginBottom: 4,
                cursor: "row-resize",
                borderRadius: 4,
                backgroundColor: isInputResizing
                  ? "rgba(24, 144, 255, 0.2)"
                  : "transparent",
                transition: "background-color 0.2s",
              }}
              title="拖拽调整高度，双击恢复默认"
              onMouseEnter={(e) => {
                if (!isInputResizing)
                  e.currentTarget.style.backgroundColor =
                    "rgba(24, 144, 255, 0.1)";
              }}
              onMouseLeave={(e) => {
                if (!isInputResizing)
                  e.currentTarget.style.backgroundColor = "transparent";
              }}
            />
          )}

          {isGroupDissolved && (
            <div
              style={{
                margin: "10px 16px",
                padding: "10px 12px",
                background: "#fff1f0",
                border: "1px solid #ffccc7",
                borderRadius: 6,
                color: "#cf1322",
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              该群聊已解散
            </div>
          )}

          {!isGroupDissolved && (
            <>
              {/* 工具栏 */}
              <Toolbar
                onFileSelect={handleFileSelect}
                onFolderSelect={handleFolderSelect}
                onAddReference={handleAddReference}
              />

              {/* 待发送引用预览 */}
              {pendingReferences.length > 0 && (
                <div style={{ padding: "8px 20px 0 20px" }}>
                  {pendingReferences.map((ref, index) => (
                    <div
                      key={index}
                      style={{
                        position: "relative",
                        display: "inline-block",
                        marginRight: 8,
                        marginBottom: 8,
                        verticalAlign: "top",
                      }}
                    >
                      <ReferenceCard message={ref as Message} compact />
                      <button
                        onClick={() => handleRemoveReference(index)}
                        style={{
                          position: "absolute",
                          top: -8,
                          right: -8,
                          background: "#ff4d4f",
                          color: "white",
                          border: "none",
                          borderRadius: "50%",
                          width: 20,
                          height: 20,
                          cursor: "pointer",
                          fontSize: 12,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          zIndex: 10,
                        }}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* 待发送文件预览 */}
              {pendingFiles.length > 0 && (
                <FilePreview
                  pendingFiles={pendingFiles}
                  removePendingFile={handleRemoveFile}
                />
              )}

              {pendingFolders.length > 0 && (
                <div style={{ padding: "8px 20px 0 20px" }}>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {pendingFolders.map((folder) => (
                      <div
                        key={folder.id}
                        style={{
                          border: "1px solid #d9d9d9",
                          borderRadius: 6,
                          background: "#fff",
                          padding: "8px 10px",
                          minWidth: 220,
                          position: "relative",
                        }}
                      >
                        <div style={{ fontSize: 13, fontWeight: 600 }}>
                          📁 {folder.folderName}
                        </div>
                        <div
                          style={{
                            fontSize: 12,
                            color: "#8c8c8c",
                            marginTop: 2,
                          }}
                        >
                          {folder.files.length} 个文件 ·{" "}
                          {(folder.totalSize / 1024 / 1024).toFixed(2)} MB
                        </div>
                        <button
                          onClick={() => handleRemoveFolder(folder.id)}
                          style={{
                            position: "absolute",
                            top: 4,
                            right: 4,
                            border: "none",
                            background: "transparent",
                            color: "#999",
                            cursor: "pointer",
                          }}
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 待回复历史消息预览 */}
              {pendingReplyMessage && (
                <div
                  style={{
                    padding: "8px 20px 0 20px",
                  }}
                >
                  <div
                    style={{
                      borderLeft: "3px solid #1890ff",
                      background: "#f5f7fa",
                      borderRadius: 6,
                      padding: "6px 8px",
                      position: "relative",
                      cursor: "pointer",
                    }}
                    onClick={() => {
                      if (pendingReplyMessage?.id) {
                        jumpToMessageRef.current?.(pendingReplyMessage.id);
                      }
                    }}
                    title="点击跳转到历史消息"
                  >
                    <div
                      style={{ fontSize: 12, color: "#666", marginBottom: 2 }}
                    >
                      回复 {pendingReplyMessage.sender.name || "历史消息"}
                    </div>
                    <div
                      style={{
                        fontSize: 12,
                        color: "#999",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        maxWidth: 360,
                      }}
                    >
                      {pendingReplyMessage.content ||
                        `[${pendingReplyMessage.type}]`}
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setPendingReplyMessage(null);
                      }}
                      style={{
                        position: "absolute",
                        right: 8,
                        top: 6,
                        border: "none",
                        background: "transparent",
                        color: "#999",
                        cursor: "pointer",
                      }}
                    >
                      ×
                    </button>
                  </div>
                </div>
              )}

              {/* 消息输入框 */}
              <MessageInput
                value={messageText}
                onChange={setMessageText}
                onSend={(content) => handleSendAll(content)}
                hideResizeHandle
                textAreaHeight={messageInputHeight}
                placeholder={
                  chatType === "group" ? "输入群聊消息..." : "输入消息..."
                }
                isComposing={isComposing}
                onComposingChange={setIsComposing}
                pendingFilesLength={pendingFiles.length}
                pendingFoldersLength={pendingFolders.length}
                pendingReferencesLength={pendingReferences.length}
              />
            </>
          )}
        </div>

        {/* 数据引用选择弹窗 */}
        <ReferenceSelectModal
          visible={showReferenceModal}
          onCancel={() => setShowReferenceModal(false)}
          onConfirm={handleReferenceSelect}
        />
      </div>
    );
  },
);
