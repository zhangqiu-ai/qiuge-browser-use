import { useState, useEffect, memo } from "react";
import { Layout } from "antd";
import { ChatList } from "../components/ChatList";
import { UnifiedChatWindow } from "../components/shared";
import { useChatStore } from "../../../stores";
import { useAuthStore } from "../../../stores";
import { useChatSocket } from "../../../hooks/slice/useChatSocket";

const { Sider, Content } = Layout;

export const Chat = memo(() => {
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [selectedChatType, setSelectedChatType] = useState<"private" | "group">(
    "private",
  );

  // 侧边栏宽度状态与持久化
  const [siderWidth, setSiderWidth] = useState<number>(() => {
    const saved = localStorage.getItem("chat_sider_width");
    return saved ? parseInt(saved, 10) : 320;
  });
  const [isResizing, setIsResizing] = useState(false);

  const startResizing = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;
      // 假设侧边栏是从屏幕左边缘开始，减去侧边菜单栏可能的宽度(假设布局左侧可能有其他菜单，具体视情况，如果是全屏布局则直接用 clientX)
      // 使用更稳健的方式：这里假设 Sider 左边缘就在屏幕最左侧（或包含某个固定偏移）
      // 由于 Layout 可能有嵌套，这里简单根据 e.clientX 调整。如果外层有左侧主导航，可能需要减去主导航宽度。
      // 可以通过 getBoundingClientRect() 计算，这里简单使用一个合理的最小/最大值限制
      let newWidth = e.clientX;
      // 限制宽度范围
      if (newWidth < 250) newWidth = 250;
      if (newWidth > 500) newWidth = 500;
      setSiderWidth(newWidth);
    };

    const handleMouseUp = () => {
      if (isResizing) {
        setIsResizing(false);
        localStorage.setItem("chat_sider_width", siderWidth.toString());
      }
    };

    if (isResizing) {
      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
      // 拖拽时禁止选中文本
      document.body.style.userSelect = "none";
    } else {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      document.body.style.userSelect = "";
    }

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      document.body.style.userSelect = "";
    };
  }, [isResizing, siderWidth]);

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
