import { memo } from "react";
import { Typography, Avatar, Dropdown, Button } from "antd";
import { MoreOutlined, TeamOutlined, SettingOutlined } from "@ant-design/icons";
import type { Chat } from "../../../../stores/slice/useChatStore";

const { Text } = Typography;

interface GroupChatHeaderProps {
  currentChat: Chat | null;
}

export const GroupChatHeader = memo<GroupChatHeaderProps>(({ currentChat }) => {
  // 群聊操作菜单
  const groupMenu = {
    items: [
      {
        key: "group-info",
        label: "群聊信息",
        icon: <TeamOutlined />,
      },
      {
        key: "group-settings",
        label: "群聊设置",
        icon: <SettingOutlined />,
      },
    ],
    onClick: (e: any) => {
      console.log("Group menu clicked:", e.key);
      // TODO: 实现群聊信息和设置功能
    },
  };

  if (!currentChat) {
    return null;
  }

  return (
    <div
      style={{
        padding: "12px 16px",
        borderBottom: "1px solid #f0f0f0",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        backgroundColor: "#fff",
        minHeight: 64,
      }}
    >
      <div style={{ display: "flex", alignItems: "center" }}>
        <Avatar
          size={40}
          src={currentChat.avatar}
          style={{
            backgroundColor: currentChat.avatar ? "transparent" : "#ff7a45",
            fontSize: 16,
            marginRight: 12,
          }}
        >
          {!currentChat.avatar && currentChat.name.charAt(0)}
        </Avatar>
        <div>
          <Text strong style={{ fontSize: 16, display: "block" }}>
            {currentChat.name}
          </Text>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {currentChat.members?.length || 0}人
          </Text>
        </div>
      </div>

      <Dropdown menu={groupMenu} trigger={["click"]} placement="bottomRight">
        <Button
          type="text"
          icon={<MoreOutlined />}
          style={{
            width: 32,
            height: 32,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        />
      </Dropdown>
    </div>
  );
});
