import { memo } from "react";
import { Avatar, Typography, Space, Button, Dropdown } from "antd";
import {
  PhoneOutlined,
  VideoCameraOutlined,
  UserOutlined,
  MoreOutlined,
  TeamOutlined,
} from "@ant-design/icons";
import type { Chat } from "../../../../stores/slice/useChatStore";

const { Text } = Typography;

interface UnifiedChatHeaderProps {
  currentChat: Chat;
  chatType: "private" | "group";
}

export const UnifiedChatHeader = memo<UnifiedChatHeaderProps>(
  ({ currentChat, chatType }) => {
    // 工具栏菜单 - 根据聊天类型显示不同选项
    const getToolbarMenu = () => {
      const baseItems = [
        {
          key: "clear",
          label: "清空聊天记录",
        },
        {
          key: "export",
          label: "导出聊天记录",
        },
      ];

      if (chatType === "group") {
        return {
          items: [
            ...baseItems,
            {
              key: "members",
              label: "群成员管理",
            },
            {
              key: "settings",
              label: "群设置",
            },
            {
              key: "mute",
              label: currentChat.muted ? "取消免打扰" : "消息免打扰",
            },
          ],
          onClick: (e: any) => {
            switch (e.key) {
              case "clear":
                console.log("清空群聊记录");
                break;
              case "export":
                console.log("导出群聊记录");
                break;
              case "members":
                console.log("群成员管理");
                break;
              case "settings":
                console.log("群设置");
                break;
              case "mute":
                console.log("切换群聊免打扰");
                break;
            }
          },
        };
      } else {
        return {
          items: [
            ...baseItems,
            {
              key: "mute",
              label: currentChat.muted ? "取消免打扰" : "消息免打扰",
            },
            {
              key: "block",
              label: "屏蔽此人",
            },
          ],
          onClick: (e: any) => {
            switch (e.key) {
              case "clear":
                console.log("清空聊天记录");
                break;
              case "export":
                console.log("导出聊天记录");
                break;
              case "mute":
                console.log("切换免打扰");
                break;
              case "block":
                console.log("屏蔽联系人");
                break;
            }
          },
        };
      }
    };

    const toolbarMenu = getToolbarMenu();

    // 获取头像显示
    const getAvatarDisplay = () => {
      if (chatType === "group") {
        return (
          <Avatar
            size={40}
            src={currentChat.avatar}
            style={{
              backgroundColor: currentChat.avatar ? "transparent" : "#ff7a45",
              fontSize: 16,
              color: "#ffffff",
            }}
            icon={!currentChat.avatar ? <TeamOutlined /> : undefined}
          >
            {!currentChat.avatar && currentChat.name.charAt(0)}
          </Avatar>
        );
      } else {
        return (
          <Avatar
            size={40}
            src={currentChat.avatar}
            style={{
              backgroundColor: currentChat.avatar ? "transparent" : "#1890ff",
              fontSize: 16,
              color: "#ffffff",
            }}
            icon={!currentChat.avatar ? <UserOutlined /> : undefined}
          >
            {!currentChat.avatar && currentChat.name.charAt(0)}
          </Avatar>
        );
      }
    };

    // 获取在线状态文本
    const getStatusText = () => {
      if (chatType === "group") {
        // 对于群聊，显示成员数量
        const memberCount = currentChat.members?.length || 0;
        return `${memberCount} 人`;
      } else {
        // 对于私聊，显示在线状态
        return "在线"; // 这里可以根据实际在线状态来显示
      }
    };

    // 获取操作按钮
    const getActionButtons = () => {
      if (chatType === "group") {
        // 群聊操作按钮
        return (
          <Space>
            <Button
              type="text"
              icon={<TeamOutlined />}
              style={{ color: "#999" }}
              onClick={() => console.log("群成员列表")}
            />
            <Dropdown
              menu={toolbarMenu}
              trigger={["click"]}
              placement="bottomRight"
            >
              <Button
                type="text"
                icon={<MoreOutlined />}
                style={{ color: "#999" }}
              />
            </Dropdown>
          </Space>
        );
      } else {
        // 私聊操作按钮
        return (
          <Space>
            <Button
              type="text"
              icon={<PhoneOutlined />}
              style={{ color: "#999" }}
              onClick={() => console.log("语音通话")}
            />
            <Button
              type="text"
              icon={<VideoCameraOutlined />}
              style={{ color: "#999" }}
              onClick={() => console.log("视频通话")}
            />
            <Dropdown
              menu={toolbarMenu}
              trigger={["click"]}
              placement="bottomRight"
            >
              <Button
                type="text"
                icon={<MoreOutlined />}
                style={{ color: "#999" }}
              />
            </Dropdown>
          </Space>
        );
      }
    };

    return (
      <div
        style={{
          padding: "12px 16px",
          borderBottom: "1px solid #e8e8e8",
          backgroundColor: "#ffffff",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        {/* 左侧：头像和信息 */}
        <Space align="center" size={12}>
          {getAvatarDisplay()}
          <div>
            <Text
              strong
              style={{
                fontSize: 16,
                color: "#262626",
                display: "block",
                lineHeight: "22px",
              }}
            >
              {currentChat.name}
            </Text>
            <Text
              type="secondary"
              style={{
                fontSize: 12,
                color: "#8c8c8c",
                lineHeight: "16px",
              }}
            >
              {getStatusText()}
            </Text>
          </div>
        </Space>

        {/* 右侧：操作按钮 */}
        {getActionButtons()}
      </div>
    );
  },
);
