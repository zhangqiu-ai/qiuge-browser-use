import { useState, memo, useCallback } from "react";
import { Layout, Tabs } from "antd";
import {
  MessageOutlined,
  ContactsOutlined,
  StarOutlined,
} from "@ant-design/icons";
import { WeChatChat } from "./Chat";
import { WeChatContacts } from "./Contacts";
import { FavoriteList } from "./components/FavoriteList";
import { useChatStore } from "../../stores";

const { Content } = Layout;

type TabKey = "chat" | "contacts" | "favorites";

export const WeChat = memo(() => {
  const [activeTab, setActiveTab] = useState<TabKey>("chat");
  const { setCurrentChat } = useChatStore();

  // 处理从联系人开始聊天
  const handleStartChatFromContact = useCallback(
    async (contactId: string) => {
      try {
        // 切换到聊天标签
        setActiveTab("chat");

        // 设置当前聊天（这会触发Chat组件更新）
        setCurrentChat(contactId);

        console.log("从联系人开始聊天:", contactId);
      } catch (error) {
        console.error("开始聊天失败:", error);
      }
    },
    [setCurrentChat],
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
      children: <WeChatChat />,
    },
    {
      key: "contacts",
      label: (
        <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <ContactsOutlined />
          <span>通讯录</span>
        </span>
      ),
      children: <WeChatContacts onStartChat={handleStartChatFromContact} />,
    },
    {
      key: "favorites",
      label: (
        <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <StarOutlined />
          <span>收藏</span>
        </span>
      ),
      children: <FavoriteList />,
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
