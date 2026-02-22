import { useState, useEffect, memo, useRef } from "react";
import { Layout } from "antd";
import { ChatList } from "../components/ChatList";
import { UnifiedChatWindow } from "../components/shared";
import { useChatStore } from "../../../stores";
import { useAuthStore } from "../../../stores";
import { useChatSocket } from "../../../hooks/slice/useChatSocket";

const { Sider, Content } = Layout;
const CHAT_SIDER_WIDTH_STORAGE_KEY = "chat_sider_width";
const CHAT_SIDER_MIN_WIDTH = 200;
const CHAT_SIDER_MAX_WIDTH = 500;
const CHAT_SIDER_DEFAULT_WIDTH = 250;

const clampSiderWidth = (width: number) =>
  Math.min(CHAT_SIDER_MAX_WIDTH, Math.max(CHAT_SIDER_MIN_WIDTH, width));

const applySiderWidthStyle = (element: HTMLElement | null, width: number) => {
  if (!element) return;
  const widthPx = `${width}px`;
  element.style.width = widthPx;
  element.style.minWidth = widthPx;
  element.style.maxWidth = widthPx;
  element.style.flex = `0 0 ${widthPx}`;
};

export const Chat = memo(() => {
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [selectedChatType, setSelectedChatType] = useState<"private" | "group">(
    "private",
  );

  // 侧边栏宽度状态与持久化
  const [siderWidth, setSiderWidth] = useState<number>(() => {
    const saved = localStorage.getItem(CHAT_SIDER_WIDTH_STORAGE_KEY);
    const parsedWidth = saved ? Number.parseInt(saved, 10) : NaN;
    return Number.isFinite(parsedWidth)
      ? clampSiderWidth(parsedWidth)
      : CHAT_SIDER_DEFAULT_WIDTH;
  });
  const [isResizing, setIsResizing] = useState(false);
  const resizeStartXRef = useRef(0);
  const resizeStartWidthRef = useRef(siderWidth);
  const latestWidthRef = useRef(siderWidth);
  const siderElementRef = useRef<HTMLElement | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const pendingWidthRef = useRef<number | null>(null);

  const startResizing = (e: React.MouseEvent) => {
    e.preventDefault();
    siderElementRef.current = e.currentTarget.closest(
      ".ant-layout-sider",
    ) as HTMLElement | null;
    resizeStartXRef.current = e.clientX;
    resizeStartWidthRef.current = latestWidthRef.current;
    setIsResizing(true);
  };

  const resetSiderWidth = (e: React.MouseEvent<HTMLDivElement>) => {
    siderElementRef.current = e.currentTarget.closest(
      ".ant-layout-sider",
    ) as HTMLElement | null;
    if (rafIdRef.current !== null) {
      window.cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    pendingWidthRef.current = null;
    latestWidthRef.current = CHAT_SIDER_DEFAULT_WIDTH;
    applySiderWidthStyle(siderElementRef.current, CHAT_SIDER_DEFAULT_WIDTH);
    setSiderWidth(CHAT_SIDER_DEFAULT_WIDTH);
    setIsResizing(false);
    localStorage.setItem(
      CHAT_SIDER_WIDTH_STORAGE_KEY,
      CHAT_SIDER_DEFAULT_WIDTH.toString(),
    );
  };

  useEffect(() => {
    latestWidthRef.current = siderWidth;
  }, [siderWidth]);

  useEffect(() => {
    localStorage.setItem(CHAT_SIDER_WIDTH_STORAGE_KEY, siderWidth.toString());
  }, [siderWidth]);

  useEffect(() => {
    if (!isResizing) return;

    const scheduleWidthUpdate = (nextWidth: number) => {
      pendingWidthRef.current = nextWidth;
      if (rafIdRef.current !== null) return;

      rafIdRef.current = window.requestAnimationFrame(() => {
        rafIdRef.current = null;
        if (pendingWidthRef.current === null) return;
        const widthToApply = pendingWidthRef.current;
        pendingWidthRef.current = null;
        latestWidthRef.current = widthToApply;
        applySiderWidthStyle(siderElementRef.current, widthToApply);
      });
    };

    const handleMouseMove = (e: MouseEvent) => {
      const delta = e.clientX - resizeStartXRef.current;
      const nextWidth = clampSiderWidth(resizeStartWidthRef.current + delta);
      if (nextWidth === latestWidthRef.current) return;
      scheduleWidthUpdate(nextWidth);
    };

    const handleMouseUp = () => {
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }

      const finalWidth = pendingWidthRef.current ?? latestWidthRef.current;
      pendingWidthRef.current = null;
      latestWidthRef.current = finalWidth;
      applySiderWidthStyle(siderElementRef.current, finalWidth);
      setSiderWidth(finalWidth);
      setIsResizing(false);
      localStorage.setItem(CHAT_SIDER_WIDTH_STORAGE_KEY, finalWidth.toString());
    };

    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
    // 拖拽时禁止选中文本，并统一鼠标样式避免闪动
    document.body.style.userSelect = "none";
    document.body.style.cursor = "col-resize";

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      pendingWidthRef.current = null;
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
    };
  }, [isResizing]);

  const { fetchChatList, chats, currentChat, fetchMessages, setCurrentChat } =
    useChatStore();

  const { token } = useAuthStore();

  // 使用新的聊天WebSocket Hook
  useChatSocket();

  // 初始化聊天列表
  useEffect(() => {
    const init = async () => {
      console.log("🔍 MyChat 初始化 - token:", token ? "存在" : "不存在");
      await fetchChatList();
    };

    init();
  }, [fetchChatList, token]);

  // 如果没有选中的聊天，默认选择第一个
  useEffect(() => {
    if (selectedChatId === null && chats.length > 0) {
      const firstChat = chats[0];
      setSelectedChatId(firstChat.id);
      setSelectedChatType(firstChat.type);
    }
  }, [selectedChatId, chats]);

  // 响应当前聊天的变化（从其他组件设置的currentChat）
  useEffect(() => {
    if (currentChat && currentChat.id !== selectedChatId) {
      console.log("检测到currentChat变化，更新选中的聊天:", currentChat.id);
      setSelectedChatId(currentChat.id);
      setSelectedChatType(currentChat.type);
      // 获取消息
      fetchMessages(currentChat.id, currentChat.type);
    }
  }, [currentChat, selectedChatId, fetchMessages]);

  // 处理聊天选择
  const handleSelectChat = (chatId: string, chatType: "private" | "group") => {
    setSelectedChatId(chatId);
    setSelectedChatType(chatType);

    // 设置当前聊天到store中，这样ChatWindow组件就可以获取到currentChat
    const selectedChat = chats.find((chat) => chat.id === chatId);
    if (selectedChat) {
      setCurrentChat(chatId);
    }

    // 获取消息
    fetchMessages(chatId, chatType);
  };

  // const isGroupChat = selectedChatType === "group"; // 统一组件后不再需要

  return (
    <Layout style={{ height: "100%", background: "#f5f5f5" }}>
      {/* 聊天列表 */}
      <Sider
        width={siderWidth}
        style={{
          background: "#ffffff",
          borderRight: "1px solid #e8e8e8",
          position: "relative",
        }}
      >
        <ChatList
          onSelectChat={handleSelectChat}
          selectedChatId={selectedChatId}
        />
        {/* 拖拽手柄 */}
        <div
          onMouseDown={startResizing}
          onDoubleClick={resetSiderWidth}
          style={{
            position: "absolute",
            top: 0,
            right: -3,
            width: 6,
            height: "100%",
            cursor: "col-resize",
            zIndex: 10,
            backgroundColor: isResizing ? "#1890ff" : "transparent",
            transition: "background-color 0.2s",
          }}
          title="拖拽调整宽度，双击恢复默认"
          onMouseEnter={(e) => {
            if (!isResizing)
              e.currentTarget.style.backgroundColor = "rgba(24, 144, 255, 0.2)";
          }}
          onMouseLeave={(e) => {
            if (!isResizing)
              e.currentTarget.style.backgroundColor = "transparent";
          }}
        />
      </Sider>

      {/* 聊天窗口 */}
      <Content
        style={{
          background: "#ffffff",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {selectedChatId ? (
          <UnifiedChatWindow
            chatId={selectedChatId}
            chatType={selectedChatType}
          />
        ) : (
          <div
            style={{
              flex: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#999",
              fontSize: 16,
            }}
          >
            请选择一个聊天
          </div>
        )}
      </Content>
    </Layout>
  );
});
