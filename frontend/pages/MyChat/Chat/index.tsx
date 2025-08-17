import { useState, useEffect, memo } from "react";
import { Layout } from "antd";
import { ChatList } from "../components/ChatList";
import { ChatWindow } from "../components/ChatWindow";
import { GroupChatWindow } from "../components/GroupChatWindow";
import { useChatStore } from "../../../stores";
import { useAuthStore } from "../../../stores";
import { useChatSocket } from "../../../hooks/slice/useChatSocket";

const { Sider, Content } = Layout;

export const Chat = memo(() => {
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [selectedChatType, setSelectedChatType] = useState<"private" | "group">(
    "private",
  );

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

  const isGroupChat = selectedChatType === "group";

  return (
    <Layout style={{ height: "100vh", background: "#f5f5f5" }}>
      {/* 聊天列表 */}
      <Sider
        width={320}
        style={{
          background: "#ffffff",
          borderRight: "1px solid #e8e8e8",
        }}
      >
        <ChatList
          onSelectChat={handleSelectChat}
          selectedChatId={selectedChatId}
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
          isGroupChat ? (
            <GroupChatWindow chatId={selectedChatId} />
          ) : (
            <ChatWindow chatId={selectedChatId} />
          )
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
