import { memo } from "react";
import { Avatar, Typography, Space, Button, Dropdown } from "antd";
import {
  PhoneOutlined,
  VideoCameraOutlined,
  UserOutlined,
  MoreOutlined,
} from "@ant-design/icons";
import type { Chat } from "../../../../stores/slice/useChatStore";

const { Text } = Typography;

interface ChatHeaderProps {
  currentChat: Chat;
}

export const ChatHeader = memo<ChatHeaderProps>(({ currentChat }) => {
  // 工具栏菜单
  const toolbarMenu = {
    items: [
      {
        key: "clear",
        label: "清空聊天记录",
      },
      {
        key: "export",
        label: "导出聊天记录",
      },
      {
        key: "mute",
        label: "消息免打扰",
      },
    ],
  };

  return (
    <div
      style={{
        padding: "12px 20px",
        backgroundColor: "#ffffff",
        borderBottom: "1px solid #e8e8e8",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      <div style={{ display: "flex", alignItems: "center" }}>
        <Avatar
          size={36}
          src={currentChat.avatar}
          style={{
            marginRight: 12,
            backgroundColor: currentChat.avatar ? "transparent" : "#1890ff",
            color: "#ffffff",
          }}
        >
          {!currentChat.avatar && currentChat.name.charAt(0)}
        </Avatar>
        <div>
          <Text strong style={{ fontSize: 16, display: "block" }}>
            {currentChat.name}
          </Text>
          <Text type="secondary" style={{ fontSize: 12 }}>
            在线
          </Text>
        </div>
      </div>

      <Space size={16}>
        <Button
          type="text"
          icon={<PhoneOutlined />}
          size="large"
          style={{ color: "#999" }}
        />
        <Button
          type="text"
          icon={<VideoCameraOutlined />}
          size="large"
          style={{ color: "#999" }}
        />
        <Button
          type="text"
          icon={<UserOutlined />}
          size="large"
          style={{ color: "#999" }}
        />
        <Dropdown menu={toolbarMenu} trigger={["click"]}>
          <Button
            type="text"
            icon={<MoreOutlined />}
            size="large"
            style={{ color: "#999" }}
          />
        </Dropdown>
      </Space>
    </div>
  );
});
