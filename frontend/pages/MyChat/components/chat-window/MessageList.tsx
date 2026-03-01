import { memo, useRef, useEffect, useCallback, useState, useMemo } from "react";
import { Typography, Button, Spin } from "antd";
import { DownOutlined } from "@ant-design/icons";
import { MessageItem } from "./MessageItem";
import { ForwardModal } from "./ForwardModal";
import type { Message } from "../../../../stores/slice/useChatStore";

const { Text } = Typography;
const VIRTUAL_OVERSCAN_PX = 720;
const VIRTUAL_GROUP_DEFAULT_HEIGHT = 116;

interface MessageListProps {
  messages: Message[];
  currentUserAvatarUrl: string;
  chatType?: "private" | "group";
  showGroupMemberNickname?: boolean;
  senderAvatarFallbackMap?: Record<string, string>;
  privatePeerAvatar?: string;
  messageMap?: Record<string, Message>;
  userInfo?: any;
  isCurrentUser?: (senderId: string) => boolean;
  onReplyMessage?: (msg: Message) => void;
  onLoadMoreHistory?: () => void;
  hasMoreHistory?: boolean;
  isLoadingMoreHistory?: boolean;
  onExposeJumpToMessage?: (jumpFn: (messageId: string) => void) => void;
}

interface VirtualLayout {
  offsets: number[];
  heights: number[];
  totalHeight: number;
  startIndex: number;
  endIndex: number;
  topSpacerHeight: number;
  bottomSpacerHeight: number;
}

export const MessageList = memo<MessageListProps>(
  ({
    messages,
    currentUserAvatarUrl,
    chatType = "private",
    showGroupMemberNickname = true,
    senderAvatarFallbackMap = {},
    privatePeerAvatar,
    messageMap,
    userInfo,
    isCurrentUser,
    onReplyMessage,
    onLoadMoreHistory,
    hasMoreHistory = false,
    isLoadingMoreHistory = false,
    onExposeJumpToMessage,
  }) => {
    const defaultIsCurrentUser = (senderId: string) =>
      userInfo?.id === senderId;
    const checkIsCurrentUser = isCurrentUser || defaultIsCurrentUser;

    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const hasScrolledToInitial = useRef(false);
    const previousMessagesTailRef = useRef<{
      length: number;
      lastId: string | null;
    }>({
      length: 0,
      lastId: null,
    });
    const messageNodeMapRef = useRef<Map<string, HTMLDivElement>>(new Map());
    const groupNodeMapRef = useRef<Map<string, HTMLDivElement>>(new Map());
    const prependScrollAdjustRef = useRef<{
      prevScrollHeight: number;
      prevScrollTop: number;
      prevFirstMessageId: string | null;
    } | null>(null);
    const pendingLoadMoreRef = useRef(false);

    const [showScrollToBottom, setShowScrollToBottom] = useState(false);
    const [scrollTop, setScrollTop] = useState(0);
    const [viewportHeight, setViewportHeight] = useState(0);
    const [groupHeightMap, setGroupHeightMap] = useState<
      Record<string, number>
    >({});
    const [multiForwardMode, setMultiForwardMode] = useState(false);
    const [selectedForwardMessageIds, setSelectedForwardMessageIds] = useState<
      string[]
    >([]);
    const [forwardModalOpen, setForwardModalOpen] = useState(false);
    const [forwardMode, setForwardMode] = useState<"single" | "multi">(
      "single",
    );
    const [forwardMessages, setForwardMessages] = useState<Message[]>([]);

    const formatMessageTime = (timestamp: string) => {
      const date = new Date(timestamp);
      return date.toLocaleTimeString("zh-CN", {
        hour: "2-digit",
        minute: "2-digit",
      });
    };

    const formatMessageDate = (timestamp: string) => {
      const date = new Date(timestamp);
      const today = new Date();
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);

      if (date.toDateString() === today.toDateString()) return "";
      if (date.toDateString() === yesterday.toDateString()) return "昨天";
      return date.toLocaleDateString("zh-CN", {
        month: "numeric",
        day: "numeric",
      });
    };

    const isNearBottom = (el?: HTMLDivElement | null) => {
      const target = el ?? scrollContainerRef.current;
      if (!target) return true;
      return target.scrollHeight - target.scrollTop - target.clientHeight < 150;
    };

    const syncBottomButtonVisibility = useCallback(() => {
      const el = scrollContainerRef.current;
      setShowScrollToBottom(!isNearBottom(el));
    }, []);

    const syncScrollMetrics = useCallback(() => {
      const el = scrollContainerRef.current;
      if (!el) return;
      setScrollTop(el.scrollTop);
      setViewportHeight(el.clientHeight);
    }, []);

    const scrollToBottom = useCallback(
      (behavior: ScrollBehavior = "smooth") => {
        const el = scrollContainerRef.current;
        if (!el) return;
        el.scrollTo({ top: el.scrollHeight, behavior });
        window.requestAnimationFrame(() => {
          syncScrollMetrics();
          syncBottomButtonVisibility();
        });
      },
      [syncBottomButtonVisibility, syncScrollMetrics],
    );

    const groupedMessages = useMemo(() => {
      const groups: Message[][] = [];
      let currentGroup: Message[] = [];

      messages.forEach((msg) => {
        if (currentGroup.length === 0) {
          currentGroup.push(msg);
          return;
        }

        const prevMsg = currentGroup[currentGroup.length - 1];
        const isSameSender = prevMsg.sender.id === msg.sender.id;
        let isSameBatch = false;

        if (msg.localId && prevMsg.localId && msg.localId === prevMsg.localId) {
          isSameBatch = true;
        } else if (!msg.localId && !prevMsg.localId) {
          // fallback heuristic: 时间差2秒内认为是同一批
          const timeDiff = Math.abs(
            new Date(msg.timestamp).getTime() -
              new Date(prevMsg.timestamp).getTime(),
          );
          isSameBatch = timeDiff < 2000;
        }

        if (isSameSender && isSameBatch) {
          currentGroup.push(msg);
        } else {
          groups.push(currentGroup);
          currentGroup = [msg];
        }
      });

      if (currentGroup.length > 0) groups.push(currentGroup);
      return groups;
    }, [messages]);

    const groupKeys = useMemo(
      () =>
        groupedMessages.map(
          (group) => `group-${group[0].localId || "nolocal"}-${group[0].id}`,
        ),
      [groupedMessages],
    );

    const messageToGroupIndexMap = useMemo(() => {
      const map = new Map<string, number>();
      groupedMessages.forEach((group, groupIndex) => {
        group.forEach((msg) => {
          map.set(msg.id, groupIndex);
        });
      });
      return map;
    }, [groupedMessages]);

    const virtualLayout = useMemo<VirtualLayout>(() => {
      const totalGroups = groupedMessages.length;
      const offsets = new Array<number>(totalGroups);
      const heights = new Array<number>(totalGroups);

      let totalHeight = 0;
      for (let i = 0; i < totalGroups; i += 1) {
        offsets[i] = totalHeight;
        const groupKey = groupKeys[i];
        const estimatedHeight =
          groupHeightMap[groupKey] ?? VIRTUAL_GROUP_DEFAULT_HEIGHT;
        heights[i] = estimatedHeight;
        totalHeight += estimatedHeight;
      }

      if (totalGroups === 0) {
        return {
          offsets,
          heights,
          totalHeight: 0,
          startIndex: 0,
          endIndex: -1,
          topSpacerHeight: 0,
          bottomSpacerHeight: 0,
        };
      }

      const viewTop = Math.max(0, scrollTop - VIRTUAL_OVERSCAN_PX);
      const viewBottom = scrollTop + viewportHeight + VIRTUAL_OVERSCAN_PX;

      let startIndex = 0;
      while (
        startIndex < totalGroups &&
        offsets[startIndex] + heights[startIndex] < viewTop
      ) {
        startIndex += 1;
      }

      let endIndex = startIndex;
      while (endIndex < totalGroups && offsets[endIndex] < viewBottom) {
        endIndex += 1;
      }
      endIndex = Math.max(startIndex, Math.min(totalGroups - 1, endIndex));

      const topSpacerHeight = offsets[startIndex] ?? 0;
      const lastVisibleBottom =
        (offsets[endIndex] ?? 0) + (heights[endIndex] ?? 0);
      const bottomSpacerHeight = Math.max(0, totalHeight - lastVisibleBottom);

      return {
        offsets,
        heights,
        totalHeight,
        startIndex,
        endIndex,
        topSpacerHeight,
        bottomSpacerHeight,
      };
    }, [
      groupedMessages.length,
      groupKeys,
      groupHeightMap,
      scrollTop,
      viewportHeight,
    ]);

    const visibleGroupIndexes = useMemo(() => {
      if (virtualLayout.endIndex < virtualLayout.startIndex) return [];
      const indexes: number[] = [];
      for (
        let i = virtualLayout.startIndex;
        i <= virtualLayout.endIndex;
        i += 1
      ) {
        indexes.push(i);
      }
      return indexes;
    }, [virtualLayout.startIndex, virtualLayout.endIndex]);

    const highlightMessageNode = useCallback((node: HTMLDivElement) => {
      node.classList.remove("chat-message-jump-highlight");
      // Force reflow so the animation can restart for repeated jumps.
      void node.offsetWidth;
      node.classList.add("chat-message-jump-highlight");
      setTimeout(() => {
        node.classList.remove("chat-message-jump-highlight");
      }, 2600);
    }, []);

    const handleJumpToMessage = useCallback(
      (messageId: string) => {
        const node = messageNodeMapRef.current.get(messageId);
        if (node) {
          node.scrollIntoView({ behavior: "smooth", block: "center" });
          highlightMessageNode(node);
          return;
        }

        const targetGroupIndex = messageToGroupIndexMap.get(messageId);
        if (targetGroupIndex === undefined) return;

        const container = scrollContainerRef.current;
        if (!container) return;

        const targetTop = Math.max(
          0,
          virtualLayout.offsets[targetGroupIndex] ?? 0,
        );
        container.scrollTo({ top: targetTop, behavior: "smooth" });

        window.setTimeout(() => {
          const targetNode = messageNodeMapRef.current.get(messageId);
          if (!targetNode) return;
          targetNode.scrollIntoView({ behavior: "smooth", block: "center" });
          highlightMessageNode(targetNode);
        }, 180);
      },
      [highlightMessageNode, messageToGroupIndexMap, virtualLayout.offsets],
    );

    const registerMessageNode = (
      messageId: string,
      node: HTMLDivElement | null,
    ) => {
      if (!node) {
        messageNodeMapRef.current.delete(messageId);
        return;
      }
      messageNodeMapRef.current.set(messageId, node);
    };

    const registerGroupNode = useCallback(
      (groupKey: string, node: HTMLDivElement | null) => {
        if (!node) {
          groupNodeMapRef.current.delete(groupKey);
          return;
        }
        groupNodeMapRef.current.set(groupKey, node);
      },
      [],
    );

    useEffect(() => {
      if (messages.length === 0) {
        previousMessagesTailRef.current = { length: 0, lastId: null };
        setGroupHeightMap({});
        prependScrollAdjustRef.current = null;
        pendingLoadMoreRef.current = false;
        return;
      }

      const lastMessage = messages[messages.length - 1];
      const previousTail = previousMessagesTailRef.current;
      const hasNewTailMessage =
        messages.length > previousTail.length ||
        lastMessage.id !== previousTail.lastId;
      const isLastMessageFromCurrentUser = isCurrentUser
        ? isCurrentUser(lastMessage.sender.id)
        : userInfo?.id === lastMessage.sender.id;

      if (!hasScrolledToInitial.current) {
        hasScrolledToInitial.current = true;
        const firstUnread = messages.find((m) => !m.isRead);

        if (firstUnread) {
          const node = messageNodeMapRef.current.get(firstUnread.id);
          if (node)
            node.scrollIntoView({ behavior: "instant", block: "start" });
          else scrollToBottom("instant");
        } else {
          scrollToBottom("instant");
        }

        syncBottomButtonVisibility();
        previousMessagesTailRef.current = {
          length: messages.length,
          lastId: lastMessage.id,
        };
        return;
      }

      if (
        (hasNewTailMessage && isLastMessageFromCurrentUser) ||
        isNearBottom()
      ) {
        scrollToBottom("smooth");
      }
      syncBottomButtonVisibility();
      previousMessagesTailRef.current = {
        length: messages.length,
        lastId: lastMessage.id,
      };
    }, [
      messages,
      scrollToBottom,
      syncBottomButtonVisibility,
      isCurrentUser,
      userInfo?.id,
    ]);

    useEffect(() => {
      if (!onExposeJumpToMessage) return;
      onExposeJumpToMessage(handleJumpToMessage);
    }, [onExposeJumpToMessage, handleJumpToMessage]);

    useEffect(() => {
      const container = scrollContainerRef.current;
      if (!container) return;

      syncScrollMetrics();
      syncBottomButtonVisibility();

      const observer = new ResizeObserver(() => {
        syncScrollMetrics();
        syncBottomButtonVisibility();
      });
      observer.observe(container);

      return () => observer.disconnect();
    }, [syncBottomButtonVisibility, syncScrollMetrics]);

    useEffect(() => {
      const validKeys = new Set(groupKeys);
      setGroupHeightMap((prev) => {
        let changed = false;
        const next: Record<string, number> = {};
        Object.entries(prev).forEach(([key, value]) => {
          if (!validKeys.has(key)) {
            changed = true;
            return;
          }
          next[key] = value;
        });
        return changed ? next : prev;
      });
    }, [groupKeys]);

    useEffect(() => {
      if (visibleGroupIndexes.length === 0) return;

      setGroupHeightMap((prev) => {
        let changed = false;
        const next = { ...prev };

        visibleGroupIndexes.forEach((groupIndex) => {
          const groupKey = groupKeys[groupIndex];
          const node = groupNodeMapRef.current.get(groupKey);
          if (!node) return;

          const measuredHeight = Math.max(
            48,
            Math.ceil(node.getBoundingClientRect().height),
          );
          const previousHeight = next[groupKey];
          // Ignore tiny 1px oscillations from layout measurement jitter.
          if (
            typeof previousHeight !== "number" ||
            Math.abs(previousHeight - measuredHeight) > 1
          ) {
            next[groupKey] = measuredHeight;
            changed = true;
          }
        });

        return changed ? next : prev;
      });
    }, [visibleGroupIndexes, groupKeys, messages]);

    useEffect(() => {
      const pendingAdjust = prependScrollAdjustRef.current;
      if (!pendingAdjust) return;

      if (messages[0]?.id === pendingAdjust.prevFirstMessageId) {
        if (!isLoadingMoreHistory) {
          prependScrollAdjustRef.current = null;
          pendingLoadMoreRef.current = false;
        }
        return;
      }

      const container = scrollContainerRef.current;
      if (!container) {
        prependScrollAdjustRef.current = null;
        pendingLoadMoreRef.current = false;
        return;
      }

      window.requestAnimationFrame(() => {
        const deltaHeight =
          container.scrollHeight - pendingAdjust.prevScrollHeight;
        container.scrollTop = Math.max(
          0,
          pendingAdjust.prevScrollTop + deltaHeight,
        );
        syncScrollMetrics();
        syncBottomButtonVisibility();
        prependScrollAdjustRef.current = null;
        pendingLoadMoreRef.current = false;
      });
    }, [
      messages,
      isLoadingMoreHistory,
      syncBottomButtonVisibility,
      syncScrollMetrics,
    ]);

    useEffect(() => {
      const styleId = "chat-message-jump-highlight-style";
      if (document.getElementById(styleId)) return;

      const style = document.createElement("style");
      style.id = styleId;
      style.textContent = `
        @keyframes chatMessageJumpFlash {
          0% { background-color: rgba(24, 144, 255, 0); box-shadow: 0 0 0 0 rgba(24, 144, 255, 0); }
          10% { background-color: rgba(24, 144, 255, 0.34); box-shadow: 0 0 0 2px rgba(24, 144, 255, 0.9); }
          20% { background-color: rgba(24, 144, 255, 0.08); box-shadow: 0 0 0 0 rgba(24, 144, 255, 0); }
          30% { background-color: rgba(24, 144, 255, 0.30); box-shadow: 0 0 0 2px rgba(24, 144, 255, 0.75); }
          40% { background-color: rgba(24, 144, 255, 0.08); box-shadow: 0 0 0 0 rgba(24, 144, 255, 0); }
          50% { background-color: rgba(24, 144, 255, 0.24); box-shadow: 0 0 0 2px rgba(24, 144, 255, 0.6); }
          65% { background-color: rgba(24, 144, 255, 0.12); box-shadow: 0 0 0 1px rgba(24, 144, 255, 0.45); }
          100% { background-color: rgba(24, 144, 255, 0); box-shadow: 0 0 0 0 rgba(24, 144, 255, 0); }
        }
        .chat-message-jump-highlight {
          border-radius: 10px;
          animation: chatMessageJumpFlash 2.4s ease-out;
        }
      `;
      document.head.appendChild(style);
    }, []);

    const handleScroll = useCallback(() => {
      const container = scrollContainerRef.current;
      if (
        container &&
        onLoadMoreHistory &&
        hasMoreHistory &&
        !isLoadingMoreHistory &&
        !pendingLoadMoreRef.current &&
        container.scrollTop <= 120
      ) {
        pendingLoadMoreRef.current = true;
        prependScrollAdjustRef.current = {
          prevScrollHeight: container.scrollHeight,
          prevScrollTop: container.scrollTop,
          prevFirstMessageId: messages[0]?.id || null,
        };
        onLoadMoreHistory();
      }

      syncScrollMetrics();
      syncBottomButtonVisibility();
    }, [
      onLoadMoreHistory,
      hasMoreHistory,
      isLoadingMoreHistory,
      messages,
      syncBottomButtonVisibility,
      syncScrollMetrics,
    ]);

    const selectedForwardMessages = useMemo(
      () => messages.filter((m) => selectedForwardMessageIds.includes(m.id)),
      [messages, selectedForwardMessageIds],
    );
    const resolvedMessageMap = useMemo(() => {
      if (messageMap) return messageMap;
      return messages.reduce(
        (acc, msg) => {
          acc[msg.id] = msg;
          return acc;
        },
        {} as Record<string, Message>,
      );
    }, [messageMap, messages]);

    const toggleForwardMessage = (msg: Message) => {
      setSelectedForwardMessageIds((prev) =>
        prev.includes(msg.id)
          ? prev.filter((id) => id !== msg.id)
          : [...prev, msg.id],
      );
    };

    const handleSingleForward = (msg: Message) => {
      setForwardMode("single");
      setForwardMessages([msg]);
      setForwardModalOpen(true);
    };

    const handleStartMultiForward = (seedMsgs: Message[]) => {
      setMultiForwardMode(true);
      setForwardMode("multi");
      setSelectedForwardMessageIds(seedMsgs.map((m) => m.id));
    };

    const handleOpenMultiForwardModal = () => {
      if (selectedForwardMessages.length === 0) return;
      setForwardMode("multi");
      setForwardMessages(selectedForwardMessages);
      setForwardModalOpen(true);
    };

    return (
      <>
        <div style={{ flex: 1, position: "relative", minHeight: 0 }}>
          <div
            ref={scrollContainerRef}
            onScroll={handleScroll}
            style={{
              height: "100%",
              overflow: "auto",
              padding: "16px 20px",
            }}
          >
            {virtualLayout.topSpacerHeight > 0 && (
              <div style={{ height: virtualLayout.topSpacerHeight }} />
            )}

            {(isLoadingMoreHistory || hasMoreHistory) && (
              <div
                style={{
                  display: "flex",
                  justifyContent: "center",
                  alignItems: "center",
                  marginBottom: 12,
                  color: "#8c8c8c",
                  fontSize: 12,
                  minHeight: 24,
                }}
              >
                {isLoadingMoreHistory ? (
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <Spin size="small" />
                    正在加载更早消息...
                  </span>
                ) : (
                  <span>上滑可加载更早消息</span>
                )}
              </div>
            )}

            {visibleGroupIndexes.map((groupIndex) => {
              const group = groupedMessages[groupIndex];
              const firstMsg = group[0];
              const previousFirstMsg =
                groupIndex > 0 ? groupedMessages[groupIndex - 1][0] : null;
              const showDate =
                groupIndex === 0 ||
                formatMessageDate(firstMsg.timestamp) !==
                  formatMessageDate(previousFirstMsg?.timestamp || "");
              const isMyMessage = checkIsCurrentUser(firstMsg.sender.id);
              const groupKey = groupKeys[groupIndex];

              return (
                <div
                  key={groupKey}
                  ref={(node) => {
                    registerGroupNode(groupKey, node);
                  }}
                >
                  {showDate && formatMessageDate(firstMsg.timestamp) && (
                    <div
                      style={{
                        textAlign: "center",
                        margin: "16px 0",
                      }}
                    >
                      <Text
                        type="secondary"
                        style={{
                          fontSize: 12,
                          backgroundColor: "#ffffff",
                          padding: "4px 12px",
                          borderRadius: 12,
                          border: "1px solid #e8e8e8",
                        }}
                      >
                        {formatMessageDate(firstMsg.timestamp)}
                      </Text>
                    </div>
                  )}

                  <MessageItem
                    messages={group}
                    isMyMessage={isMyMessage}
                    currentUserAvatarUrl={currentUserAvatarUrl}
                    userInfo={userInfo}
                    formatMessageTime={formatMessageTime}
                    chatType={chatType}
                    showGroupMemberNickname={showGroupMemberNickname}
                    senderAvatarFallbackMap={senderAvatarFallbackMap}
                    privatePeerAvatar={privatePeerAvatar}
                    messageMap={resolvedMessageMap}
                    onReply={onReplyMessage}
                    onJumpToMessage={handleJumpToMessage}
                    multiForwardMode={multiForwardMode}
                    selectedForwardMessageIds={selectedForwardMessageIds}
                    onSingleForward={handleSingleForward}
                    onStartMultiForward={handleStartMultiForward}
                    onToggleForwardMessage={toggleForwardMessage}
                    registerMessageNode={registerMessageNode}
                  />
                </div>
              );
            })}

            {virtualLayout.bottomSpacerHeight > 0 && (
              <div style={{ height: virtualLayout.bottomSpacerHeight }} />
            )}
          </div>

          {showScrollToBottom && (
            <Button
              type="primary"
              shape="circle"
              icon={<DownOutlined />}
              title="回到底部"
              onClick={() => {
                scrollToBottom("smooth");
                setShowScrollToBottom(false);
              }}
              style={{
                position: "absolute",
                right: 20,
                bottom: 20,
                zIndex: 20,
                boxShadow: "0 4px 12px rgba(0, 0, 0, 0.2)",
              }}
            />
          )}
        </div>

        {multiForwardMode && (
          <div
            style={{
              borderTop: "1px solid #f0f0f0",
              background: "#fff",
              padding: "10px 16px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <Text>已选 {selectedForwardMessageIds.length} 条消息</Text>
            <div style={{ display: "flex", gap: 8 }}>
              <Button
                onClick={() => {
                  setMultiForwardMode(false);
                  setSelectedForwardMessageIds([]);
                }}
              >
                取消多选
              </Button>
              <Button
                type="primary"
                disabled={selectedForwardMessageIds.length === 0}
                onClick={handleOpenMultiForwardModal}
              >
                转发
              </Button>
            </div>
          </div>
        )}

        <ForwardModal
          open={forwardModalOpen}
          mode={forwardMode}
          forwardMessages={forwardMessages}
          onClose={() => {
            setForwardModalOpen(false);
            if (forwardMode === "multi") {
              setMultiForwardMode(false);
              setSelectedForwardMessageIds([]);
            }
            setForwardMessages([]);
            setForwardMode("single");
          }}
        />
      </>
    );
  },
);
