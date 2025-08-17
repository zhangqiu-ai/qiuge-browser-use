import { useState, memo, useCallback } from "react";
import { Layout, Tabs } from "antd";
import {
  MessageOutlined,
  ContactsOutlined,
  StarOutlined,
} from "@ant-design/icons";
import { Chat } from "./Chat";
import { Contacts } from "./Contacts";
import { Favorites } from "./Favorites";
import { useChatStore } from "../../stores";

const { Content } = Layout;

type TabKey = "chat" | "contacts" | "favorites";

export const MyChat = memo(() => {
  const [activeTab, setActiveTab] = useState<TabKey>("chat");
  const { setCurrentChat, createPrivateChat } = useChatStore();

  // 处理从联系人开始聊天
  const handleStartChatFromContact = useCallback(
    async (contactId: string) => {
      try {
        console.log("从联系人开始聊天:", contactId);

        // 先创建或获取私聊会话，返回聊天ID
        const chatId = await createPrivateChat(contactId);
        console.log("私聊会话创建完成，chatId:", chatId);

        // 使用setTimeout确保状态更新在下一个事件循环中执行
        setTimeout(() => {
          console.log("开始切换标签页到聊天");
          // 切换到聊天标签
          setActiveTab("chat");

          // 设置当前聊天（使用返回的chatId）
          setCurrentChat(chatId);

          console.log("聊天会话创建成功，已切换到聊天页面, chatId:", chatId);
        }, 100);
      } catch (error) {
        console.error("开始聊天失败:", error);
      }
    },
    [setCurrentChat, createPrivateChat],
  );

  const tabItems = [
    {
      key: "chat",
      label: (
        <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <MessageOutlined />
          <span>聊天</span>
        </span>
      ),
      children: <Chat />,
    },
    {
      key: "contacts",
      label: (
        <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <ContactsOutlined />
          <span>通讯录</span>
        </span>
      ),
      children: <Contacts onStartChat={handleStartChatFromContact} />,
    },
    {
      key: "favorites",
      label: (
        <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <StarOutlined />
          <span>收藏</span>
        </span>
      ),
      children: <Favorites />,
    },
  ];

  return (
    <Layout style={{ height: "100vh", background: "#f5f5f5" }}>
      <Content style={{ padding: 0, background: "#ffffff" }}>
        <Tabs
          activeKey={activeTab}
          onChange={(key) => setActiveTab(key as TabKey)}
          items={tabItems}
          size="large"
          style={{
            height: "100%",
            background: "#ffffff",
          }}
          tabBarStyle={{
            margin: 0,
            padding: "0 16px",
            background: "#ffffff",
            borderBottom: "1px solid #f0f0f0",
          }}
        />
      </Content>
    </Layout>
  );
});
