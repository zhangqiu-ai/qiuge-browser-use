import { memo, useEffect, useMemo, useState } from "react";
import {
  Avatar,
  Typography,
  Space,
  Button,
  Dropdown,
  Modal,
  Input,
  List,
  Checkbox,
  message,
} from "antd";
import { UserOutlined, MoreOutlined, TeamOutlined } from "@ant-design/icons";
import { useChatStore, useContactStore } from "../../../../stores";
import type { Chat } from "../../../../stores/slice/useChatStore";

const { Text } = Typography;

interface UnifiedChatHeaderProps {
  currentChat: Chat;
  chatType: "private" | "group";
}

export const UnifiedChatHeader = memo<UnifiedChatHeaderProps>(
  ({ currentChat, chatType }) => {
    const [settingsOpen, setSettingsOpen] = useState(false);
    const [membersOpen, setMembersOpen] = useState(false);
    const [groupName, setGroupName] = useState(currentChat.name);
    const [groupDetail, setGroupDetail] = useState<any>(null);
    const [selectedAddMemberIds, setSelectedAddMemberIds] = useState<string[]>(
      [],
    );
    const [saving, setSaving] = useState(false);
    const {
      getGroupDetail,
      updateGroupChat,
      addGroupMembers,
      removeGroupMembers,
      fetchChatList,
    } = useChatStore();
    const { contacts, fetchContacts } = useContactStore();

    useEffect(() => {
      setGroupName(currentChat.name);
    }, [currentChat.name]);

    useEffect(() => {
      if (chatType !== "group") return;
      getGroupDetail(currentChat.id)
        .then((data) => setGroupDetail(data))
        .catch(() => undefined);
    }, [chatType, currentChat.id, getGroupDetail]);

    useEffect(() => {
      if (chatType !== "group") return;
      if (!settingsOpen && !membersOpen) return;
      fetchContacts().catch(() => undefined);
    }, [chatType, settingsOpen, membersOpen, fetchContacts]);

    const groupMemberIds = useMemo(
      () => new Set((groupDetail?.members || []).map((m: any) => m.id)),
      [groupDetail],
    );
    const addableContacts = useMemo(
      () =>
        contacts.filter(
          (c) => c.type === "person" && !groupMemberIds.has(c.id),
        ),
      [contacts, groupMemberIds],
    );

    const handleSaveGroupSettings = async () => {
      try {
        setSaving(true);
        await updateGroupChat(currentChat.id, {
          name: groupName.trim() || currentChat.name,
        });
        await fetchChatList();
        message.success("群设置已更新");
        setSettingsOpen(false);
      } catch {
        message.error("更新群设置失败");
      } finally {
        setSaving(false);
      }
    };

    const handleAddMembers = async () => {
      if (!selectedAddMemberIds.length) return;
      try {
        setSaving(true);
        await addGroupMembers(currentChat.id, selectedAddMemberIds);
        const detail = await getGroupDetail(currentChat.id);
        setGroupDetail(detail);
        setSelectedAddMemberIds([]);
        message.success("已添加群成员");
      } catch {
        message.error("添加成员失败");
      } finally {
        setSaving(false);
      }
    };

    const handleRemoveMember = async (memberId: string) => {
      try {
        await removeGroupMembers(currentChat.id, [memberId]);
        const detail = await getGroupDetail(currentChat.id);
        setGroupDetail(detail);
        message.success("已移除成员");
      } catch {
        message.error("移除成员失败");
      }
    };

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
                setMembersOpen(true);
                break;
              case "settings":
                setSettingsOpen(true);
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
        const memberCount =
          groupDetail?.member_count ||
          currentChat.memberCount ||
          currentChat.members?.length ||
          0;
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
              onClick={() => setMembersOpen(true)}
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
      <>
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

        <Modal
          title="群设置"
          open={settingsOpen}
          onCancel={() => setSettingsOpen(false)}
          onOk={handleSaveGroupSettings}
          confirmLoading={saving}
          okText="保存"
          cancelText="取消"
        >
          <div style={{ marginBottom: 8 }}>群名称</div>
          <Input
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
            placeholder="请输入群名称"
          />
        </Modal>

        <Modal
          title="群成员管理"
          open={membersOpen}
          onCancel={() => setMembersOpen(false)}
          footer={[
            <Button key="cancel" onClick={() => setMembersOpen(false)}>
              关闭
            </Button>,
            <Button
              key="add"
              type="primary"
              onClick={handleAddMembers}
              loading={saving}
              disabled={!selectedAddMemberIds.length}
            >
              添加成员
            </Button>,
          ]}
          width={700}
        >
          <div style={{ display: "flex", gap: 16 }}>
            <div style={{ flex: 1 }}>
              <Text strong>当前成员</Text>
              <List
                size="small"
                dataSource={groupDetail?.members || []}
                renderItem={(member: any) => (
                  <List.Item
                    actions={
                      member.role === "owner"
                        ? []
                        : [
                            <Button
                              key="remove"
                              type="link"
                              danger
                              onClick={() => handleRemoveMember(member.id)}
                            >
                              移除
                            </Button>,
                          ]
                    }
                  >
                    <List.Item.Meta
                      avatar={<Avatar size={24} src={member.avatar} />}
                      title={
                        member.nickname ||
                        member.username ||
                        member.email ||
                        member.id
                      }
                      description={member.email || member.id}
                    />
                  </List.Item>
                )}
              />
            </div>
            <div style={{ flex: 1 }}>
              <Text strong>可添加联系人</Text>
              <List
                size="small"
                dataSource={addableContacts}
                renderItem={(contact) => {
                  const checked = selectedAddMemberIds.includes(contact.id);
                  return (
                    <List.Item
                      onClick={() =>
                        setSelectedAddMemberIds((prev) =>
                          checked
                            ? prev.filter((id) => id !== contact.id)
                            : [...prev, contact.id],
                        )
                      }
                      style={{ cursor: "pointer" }}
                    >
                      <Checkbox checked={checked} style={{ marginRight: 8 }} />
                      <Avatar
                        size={24}
                        src={contact.avatar}
                        style={{ marginRight: 8 }}
                      />
                      {contact.remark || contact.name}
                    </List.Item>
                  );
                }}
              />
            </div>
          </div>
        </Modal>
      </>
    );
  },
);
