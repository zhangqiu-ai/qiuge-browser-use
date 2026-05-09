import { memo, useEffect, useMemo, useState } from "react";
import {
  Avatar,
  Button,
  Checkbox,
  Divider,
  Drawer,
  Input,
  List,
  Modal,
  Switch,
  Typography,
  message,
} from "antd";
import {
  DeleteOutlined,
  DownloadOutlined,
  PlusOutlined,
  MoreOutlined,
  SearchOutlined,
  TeamOutlined,
  UserOutlined,
  UserAddOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import {
  useAuthStore,
  useChatStore,
  useContactStore,
} from "../../../../stores";
import { userService } from "../../../../api/slice/user";
import type { Chat } from "../../../../stores/slice/useChatStore";
import { ConversationSearchDrawer } from "../ConversationSearchDrawer";

const { Text } = Typography;
const { TextArea } = Input;

interface UnifiedChatHeaderProps {
  currentChat: Chat;
  chatType: "private" | "group";
  onSelectSearchMessage?: (messageId: string) => void | Promise<void>;
}

interface GroupMemberVM {
  id: string;
  username?: string;
  nickname?: string;
  email?: string;
  avatar?: string;
  avatar_url?: string;
  role?: "owner" | "admin" | "member";
  group_nickname?: string;
}

export const UnifiedChatHeader = memo<UnifiedChatHeaderProps>(
  ({ currentChat, chatType, onSelectSearchMessage }) => {
    const { t } = useTranslation();
    const [searchOpen, setSearchOpen] = useState(false);
    const [settingsOpen, setSettingsOpen] = useState(false);
    const [membersOpen, setMembersOpen] = useState(false);
    const [groupDetail, setGroupDetail] = useState<any>(null);
    const [groupName, setGroupName] = useState(currentChat.name);
    const [announcement, setAnnouncement] = useState("");
    const [myGroupNickname, setMyGroupNickname] = useState("");
    const [showMemberNickname, setShowMemberNickname] = useState(true);
    const [isMuted, setIsMuted] = useState(false);
    const [isPinned, setIsPinned] = useState(currentChat.isPinned);
    const [selectedAddMemberIds, setSelectedAddMemberIds] = useState<string[]>(
      [],
    );
    const [saving, setSaving] = useState(false);
    const [updatingMySettings, setUpdatingMySettings] = useState(false);
    const [dissolving, setDissolving] = useState(false);

    const { userInfo } = useAuthStore();
    const {
      getGroupDetail,
      updateGroupChat,
      updateMyGroupSettings,
      dissolveGroupChat,
      addGroupMembers,
      removeGroupMembers,
      pinChat,
      fetchChatList,
    } = useChatStore();
    const { contacts, fetchContacts } = useContactStore();

    useEffect(() => {
      setGroupName(currentChat.name);
      setIsPinned(currentChat.isPinned);
    }, [currentChat.name, currentChat.isPinned]);

    const hydrateDetail = (detail: any) => {
      setGroupDetail(detail);
      setGroupName(detail?.name || currentChat.name);
      setAnnouncement(detail?.announcement || "");
      setMyGroupNickname(detail?.current_user_settings?.group_nickname || "");
      setShowMemberNickname(
        detail?.current_user_settings?.show_member_nickname !== undefined
          ? !!detail.current_user_settings.show_member_nickname
          : true,
      );
      setIsMuted(!!detail?.current_user_settings?.is_muted);
      setIsPinned(
        detail?.current_user_settings?.is_pinned !== undefined
          ? !!detail.current_user_settings.is_pinned
          : currentChat.isPinned,
      );
    };

    const refreshGroupDetail = async () => {
      if (chatType !== "group") return;
      const detail = await getGroupDetail(currentChat.id);
      hydrateDetail(detail);
    };

    useEffect(() => {
      if (chatType !== "group") return;
      refreshGroupDetail().catch(() => undefined);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [chatType, currentChat.id]);

    useEffect(() => {
      if (chatType !== "group") return;
      if (!settingsOpen && !membersOpen) return;
      refreshGroupDetail().catch(() => undefined);
      fetchContacts().catch(() => undefined);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [chatType, settingsOpen, membersOpen, fetchContacts]);

    const groupMemberIds = useMemo(
      () =>
        new Set((groupDetail?.members || []).map((m: GroupMemberVM) => m.id)),
      [groupDetail],
    );

    const addableContacts = useMemo(
      () =>
        contacts.filter(
          (contact) =>
            contact.type === "person" && !groupMemberIds.has(contact.id),
        ),
      [contacts, groupMemberIds],
    );

    const canManageGroup = useMemo(() => {
      if (chatType !== "group") return false;
      if (!userInfo?.id) return false;
      return (
        groupDetail?.owner_id === userInfo.id ||
        !!userInfo?.is_admin ||
        !!userInfo?.is_superuser
      );
    }, [
      chatType,
      groupDetail?.owner_id,
      userInfo?.id,
      userInfo?.is_admin,
      userInfo?.is_superuser,
    ]);

    const displayMemberName = (member: GroupMemberVM) =>
      member.group_nickname ||
      member.nickname ||
      member.username ||
      member.email ||
      member.id;
    const resolveMemberAvatar = (member: GroupMemberVM) =>
      member.avatar ||
      member.avatar_url ||
      userService.getUserAvatarUrl(member.id);

    const handleSaveGroupInfo = async () => {
      if (groupDetail?.is_dissolved) {
        message.warning("该群聊已解散，无法修改群信息");
        return;
      }
      if (!canManageGroup) {
        message.warning("仅群主或管理员可修改群信息");
        return;
      }

      try {
        setSaving(true);
        await updateGroupChat(currentChat.id, {
          name: groupName.trim() || currentChat.name,
          announcement: announcement.trim(),
        });
        await refreshGroupDetail();
        await fetchChatList();
        message.success("群信息已更新");
      } catch {
        message.error("群信息更新失败");
      } finally {
        setSaving(false);
      }
    };

    const handleSaveMyNickname = async () => {
      try {
        setUpdatingMySettings(true);
        await updateMyGroupSettings(currentChat.id, {
          group_nickname: myGroupNickname.trim(),
        });
        await refreshGroupDetail();
        message.success("本群昵称已更新");
      } catch {
        message.error("更新本群昵称失败");
      } finally {
        setUpdatingMySettings(false);
      }
    };

    const handleToggleMuted = async (checked: boolean) => {
      setIsMuted(checked);
      try {
        await updateMyGroupSettings(currentChat.id, {
          is_muted: checked,
        });
      } catch {
        setIsMuted(!checked);
      }
    };

    const handleToggleShowMemberNickname = async (checked: boolean) => {
      setShowMemberNickname(checked);
      try {
        await updateMyGroupSettings(currentChat.id, {
          show_member_nickname: checked,
        });
      } catch {
        setShowMemberNickname(!checked);
      }
    };

    const handleTogglePinned = async (checked: boolean) => {
      if (checked === currentChat.isPinned) {
        setIsPinned(checked);
        return;
      }
      try {
        setIsPinned(checked);
        await pinChat(currentChat.id);
      } catch {
        setIsPinned(!checked);
      }
    };

    const handleAddMembers = async () => {
      if (groupDetail?.is_dissolved) {
        message.warning("该群聊已解散，无法添加成员");
        return;
      }
      if (!selectedAddMemberIds.length) return;
      try {
        setSaving(true);
        await addGroupMembers(currentChat.id, selectedAddMemberIds);
        setSelectedAddMemberIds([]);
        await refreshGroupDetail();
        message.success("已添加群成员");
      } catch {
        message.error("添加成员失败");
      } finally {
        setSaving(false);
      }
    };

    const handleRemoveMember = async (memberId: string) => {
      if (groupDetail?.is_dissolved) {
        message.warning("该群聊已解散，无法移除成员");
        return;
      }
      try {
        await removeGroupMembers(currentChat.id, [memberId]);
        await refreshGroupDetail();
        message.success("已移除成员");
      } catch {
        message.error("移除成员失败");
      }
    };

    const handleDissolveGroup = async () => {
      if (!canManageGroup) {
        message.warning("仅群主或管理员可解散群聊");
        return;
      }
      if (groupDetail?.is_dissolved) {
        message.info("该群聊已解散");
        return;
      }
      Modal.confirm({
        title: "确认解散群聊？",
        content:
          "解散后将无法继续发送消息，但历史消息仍会保留，成员可自行删除聊天。",
        okText: "确认解散",
        cancelText: "取消",
        okButtonProps: { danger: true },
        onOk: async () => {
          try {
            setDissolving(true);
            await dissolveGroupChat(currentChat.id);
            await refreshGroupDetail();
            message.success("群聊已解散");
          } catch {
            message.error("解散群聊失败");
          } finally {
            setDissolving(false);
          }
        },
      });
    };

    const memberCount =
      groupDetail?.member_count ||
      currentChat.memberCount ||
      currentChat.members?.length ||
      0;

    return (
      <>
        <div className="my-chat-header">
          <div className="my-chat-header__main">
            <Avatar
              size={52}
              src={currentChat.avatar}
              icon={chatType === "group" ? <TeamOutlined /> : <UserOutlined />}
              className="my-chat-header__avatar"
            >
              {!currentChat.avatar && currentChat.name.charAt(0)}
            </Avatar>
            <div>
              <div className="my-chat-header__title">{currentChat.name}</div>
              <div className="my-chat-header__subline">
                <span className="my-chat-status">
                  <span className="my-chat-status__dot" />
                  <span>
                    {chatType === "group"
                      ? t("myChat.memberCount", { count: memberCount })
                      : t("myChat.online")}
                  </span>
                </span>
                <span className="my-chat-chip">
                  {chatType === "group"
                    ? t("myChat.chatType.group")
                    : t("myChat.chatType.private")}
                </span>
              </div>
            </div>
          </div>

          <div className="my-chat-header__actions">
            <Button
              type="text"
              icon={<SearchOutlined />}
              className="my-chat-header__action"
              title={t("myChat.header.search")}
              onClick={() => setSearchOpen(true)}
            />
            {chatType === "group" && (
              <Button
                type="text"
                icon={<UserAddOutlined />}
                className="my-chat-header__action"
                title={t("myChat.header.addMember")}
                onClick={() => setMembersOpen(true)}
              />
            )}
            <Button
              type="text"
              icon={<MoreOutlined />}
              className="my-chat-header__action"
              title={t("myChat.header.more")}
              onClick={() => {
                if (chatType === "group") {
                  setSettingsOpen(true);
                }
              }}
            />
          </div>
        </div>

        <ConversationSearchDrawer
          open={searchOpen}
          chatId={currentChat.id}
          chatType={chatType}
          onClose={() => setSearchOpen(false)}
          onSelectMessage={(messageId) => {
            void onSelectSearchMessage?.(messageId);
          }}
        />

        <Drawer
          title="群聊设置"
          placement="right"
          width={360}
          open={settingsOpen && chatType === "group"}
          onClose={() => setSettingsOpen(false)}
          getContainer={false}
          rootStyle={{ position: "absolute" }}
          zIndex={900}
        >
          <div style={{ marginBottom: 12 }}>
            <Text strong>群成员</Text>
            <div
              style={{
                marginTop: 10,
                display: "grid",
                gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
                gap: 10,
              }}
            >
              {(groupDetail?.members || [])
                .slice(0, 12)
                .map((member: GroupMemberVM) => (
                  <div
                    key={member.id}
                    style={{ textAlign: "center", minWidth: 0 }}
                    title={displayMemberName(member)}
                  >
                    <Avatar size={36} src={resolveMemberAvatar(member)}>
                      {displayMemberName(member).charAt(0)}
                    </Avatar>
                    <div
                      style={{
                        marginTop: 4,
                        fontSize: 12,
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {displayMemberName(member)}
                    </div>
                  </div>
                ))}
              {canManageGroup && (
                <div style={{ textAlign: "center" }}>
                  <Button
                    shape="circle"
                    icon={<PlusOutlined />}
                    onClick={() => setMembersOpen(true)}
                  />
                  <div style={{ marginTop: 4, fontSize: 12 }}>管理</div>
                </div>
              )}
            </div>
          </div>

          <Divider style={{ margin: "12px 0" }} />

          <div style={{ display: "grid", gap: 12 }}>
            <div>
              <Text strong>群名称</Text>
              <Input
                disabled={!canManageGroup}
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="请输入群名称"
                style={{ marginTop: 6 }}
              />
            </div>

            <div>
              <Text strong>群公告</Text>
              <TextArea
                disabled={!canManageGroup}
                value={announcement}
                onChange={(e) => setAnnouncement(e.target.value)}
                placeholder="请输入群公告"
                autoSize={{ minRows: 2, maxRows: 4 }}
                style={{ marginTop: 6 }}
              />
            </div>

            <Button
              type="primary"
              loading={saving}
              disabled={!canManageGroup || !!groupDetail?.is_dissolved}
              onClick={handleSaveGroupInfo}
            >
              保存群信息
            </Button>

            <Divider style={{ margin: "4px 0" }} />

            <div>
              <Text strong>我在本群的昵称</Text>
              <Input
                value={myGroupNickname}
                onChange={(e) => setMyGroupNickname(e.target.value)}
                placeholder="可选，留空则显示默认昵称"
                style={{ marginTop: 6 }}
                disabled={!!groupDetail?.is_dissolved}
              />
              <Button
                style={{ marginTop: 8 }}
                loading={updatingMySettings}
                onClick={handleSaveMyNickname}
                disabled={!!groupDetail?.is_dissolved}
              >
                保存本群昵称
              </Button>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <Text>消息免打扰</Text>
              <Switch
                checked={isMuted}
                onChange={handleToggleMuted}
                disabled={!!groupDetail?.is_dissolved}
              />
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <Text>清空聊天记录</Text>
              <Button
                type="text"
                icon={<DeleteOutlined />}
                onClick={() => message.info("清空聊天记录功能开发中")}
              >
                清空
              </Button>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <Text>导出聊天记录</Text>
              <Button
                type="text"
                icon={<DownloadOutlined />}
                onClick={() => message.info("导出聊天记录功能开发中")}
              >
                导出
              </Button>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <Text>置顶聊天</Text>
              <Switch checked={isPinned} onChange={handleTogglePinned} />
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <Text>显示群成员昵称</Text>
              <Switch
                checked={showMemberNickname}
                onChange={handleToggleShowMemberNickname}
                disabled={!!groupDetail?.is_dissolved}
              />
            </div>

            {groupDetail?.is_dissolved && (
              <div
                style={{
                  marginTop: 4,
                  padding: "10px 12px",
                  background: "#fff1f0",
                  border: "1px solid #ffa39e",
                  borderRadius: 6,
                }}
              >
                <Text style={{ color: "#cf1322" }}>
                  该群聊已解散，当前仅保留历史消息查看。
                </Text>
              </div>
            )}

            <Button
              danger
              loading={dissolving}
              onClick={handleDissolveGroup}
              disabled={!canManageGroup || !!groupDetail?.is_dissolved}
            >
              解散群聊
            </Button>
          </div>
        </Drawer>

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
              loading={saving}
              disabled={
                !selectedAddMemberIds.length || !!groupDetail?.is_dissolved
              }
              onClick={handleAddMembers}
            >
              添加成员
            </Button>,
          ]}
          width={760}
        >
          <div style={{ display: "flex", gap: 16 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <Text strong>当前成员</Text>
              <List
                size="small"
                style={{ marginTop: 8 }}
                dataSource={groupDetail?.members || []}
                renderItem={(member: GroupMemberVM) => (
                  <List.Item
                    actions={
                      !canManageGroup ||
                      member.role === "owner" ||
                      !!groupDetail?.is_dissolved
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
                      avatar={
                        <Avatar size={28} src={resolveMemberAvatar(member)} />
                      }
                      title={displayMemberName(member)}
                      description={member.email || member.id}
                    />
                  </List.Item>
                )}
              />
            </div>

            <div style={{ flex: 1, minWidth: 0 }}>
              <Text strong>可添加联系人</Text>
              <List
                size="small"
                style={{ marginTop: 8, maxHeight: 320, overflowY: "auto" }}
                dataSource={addableContacts}
                renderItem={(contact) => {
                  const checked = selectedAddMemberIds.includes(contact.id);
                  const disabled = !!groupDetail?.is_dissolved;
                  return (
                    <List.Item
                      onClick={() => {
                        if (disabled) return;
                        setSelectedAddMemberIds((prev) =>
                          checked
                            ? prev.filter((id) => id !== contact.id)
                            : [...prev, contact.id],
                        );
                      }}
                      style={{ cursor: disabled ? "not-allowed" : "pointer" }}
                    >
                      <List.Item.Meta
                        avatar={<Avatar size={28} src={contact.avatar} />}
                        title={contact.name}
                        description={contact.email}
                      />
                      <Checkbox checked={checked} disabled={disabled} />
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

UnifiedChatHeader.displayName = "UnifiedChatHeader";
