import { useState, useEffect, memo } from "react";
import { Layout } from "antd";
import { ChatList } from "../components/ChatList";
import { ChatWindow } from "../components/ChatWindow";
import { useChatStore } from "../../../stores";

const { Sider, Content } = Layout;

export const WeChatChat = memo(() => {
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const { fetchChats } = useChatStore();

  useEffect(() => {
    fetchChats();
  }, [fetchChats]);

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
          onSelectChat={setSelectedChatId}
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
          <ChatWindow chatId={selectedChatId} />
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
