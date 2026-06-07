import { useState, useEffect, memo } from "react";
import { Input, List, Avatar, Typography, Dropdown, Button, Spin } from "antd";
import { SearchOutlined, TeamOutlined, PlusOutlined } from "@ant-design/icons";
import { useContactStore } from "../../../stores";
import { HighlightText } from "../../../components/HighlightText";
import { CreateGroupChatModal } from "./CreateGroupChatModal";
import { ContactDetailSidebar } from "./ContactDetailSidebar";
import type { Contact } from "../../../stores/slice/useContactStore";

const { Text } = Typography;

interface ContactListProps {
  onStartChat?: (contactId: string) => void;
}

export const ContactList = memo<ContactListProps>(({ onStartChat }) => {
  const [searchText, setSearchText] = useState("");
  const [showCreateGroupModal, setShowCreateGroupModal] = useState(false);
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
  const [showContactDetail, setShowContactDetail] = useState(false);
  const [avatarLoadFailedMap, setAvatarLoadFailedMap] = useState<
    Record<string, boolean>
  >({});
  const { contacts, isLoading, fetchContacts } = useContactStore();

  // 获取联系人数据
  useEffect(() => {
    fetchContacts();
  }, [fetchContacts]);

  // 过滤系统用户（只显示person类型）
  const systemUsers = (contacts || []).filter(
    (contact) => contact?.type === "person",
  );

  const filteredContacts = systemUsers.filter(
    (contact) =>
      contact.name?.toLowerCase().includes(searchText.toLowerCase()) ||
      contact.remark?.toLowerCase()?.includes(searchText.toLowerCase()) ||
      contact.email?.toLowerCase()?.includes(searchText.toLowerCase()),
  );

  // 按首字母分组
  const groupedContacts = filteredContacts.reduce(
    (acc, contact) => {
      const firstLetter = (contact.name || "").charAt(0).toUpperCase() || "#";
      if (!acc[firstLetter]) {
        acc[firstLetter] = [];
      }
      acc[firstLetter].push(contact);
      return acc;
    },
    {} as Record<string, typeof contacts>,
  );

  // 排序首字母
  const sortedLetters = Object.keys(groupedContacts).sort();

  // 处理联系人点击
  const handleContactClick = (contact: Contact) => {
    setSelectedContact(contact);
    setShowContactDetail(true);
  };

  // 处理开始聊天
  const handleStartChat = (contactId: string) => {
    setShowContactDetail(false);
    onStartChat?.(contactId);
  };

  // 新建菜单
  const createMenu = {
    items: [
      {
        key: "group-chat",
        label: "发起群聊",
        icon: <TeamOutlined />,
      },
    ],
    onClick: (e: any) => {
      if (e.key === "group-chat") {
        setShowCreateGroupModal(true);
      }
    },
  };

  const renderContactAvatar = (contact: Contact) => {
    const avatarLoadFailed = avatarLoadFailedMap[contact.id];
    const avatarSrc = avatarLoadFailed ? undefined : contact.avatar;
    return (
      <Avatar
        size={40}
        src={avatarSrc}
        onError={() => {
          setAvatarLoadFailedMap((prev) => ({ ...prev, [contact.id]: true }));
          return false;
        }}
        style={{
          backgroundColor: avatarSrc ? "transparent" : "#87d068",
          fontSize: 14,
        }}
      >
        {(contact.name || "?").charAt(0)}
      </Avatar>
    );
  };

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column" }}>
      {/* 标题 */}
      <div
        style={{
          padding: "16px",
          borderBottom: "1px solid #f0f0f0",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Text strong style={{ fontSize: 18 }}>
          系统联系人
        </Text>
      </div>

      {/* 搜索栏 */}
      <div
        style={{
          padding: "12px 16px",
          borderBottom: "1px solid #f0f0f0",
          display: "flex",
          alignItems: "center",
          gap: "8px",
        }}
      >
        <Input
          placeholder="搜索"
          prefix={<SearchOutlined style={{ color: "#999" }} />}
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          style={{
            flex: 1,
            borderRadius: 4,
            backgroundColor: "#f7f7f7",
            border: "none",
          }}
        />
        <Dropdown menu={createMenu} trigger={["click"]} placement="bottomRight">
          <Button
            type="text"
            icon={<PlusOutlined />}
            style={{
              width: 32,
              height: 32,
              borderRadius: 4,
              backgroundColor: "#f7f7f7",
              border: "none",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#999",
            }}
          />
        </Dropdown>
      </div>

      {/* 内容区域 */}
      <div style={{ flex: 1, overflow: "auto" }}>
        <Spin spinning={isLoading}>
          {/* 联系人总数 */}
          <div
            style={{
              padding: "12px 16px",
              backgroundColor: "#f7f7f7",
              borderBottom: "1px solid #e8e8e8",
            }}
          >
            <Text type="secondary" style={{ fontSize: 13 }}>
              系统用户 {systemUsers.length} 人
            </Text>
          </div>

          {!searchText ? (
            /* 按字母分组显示 */
            <div>
              {sortedLetters.map((letter) => (
                <div key={letter}>
                  {/* 字母分组标题 */}
                  <div
                    style={{
                      padding: "8px 16px",
                      backgroundColor: "#f7f7f7",
                      borderBottom: "1px solid #e8e8e8",
                    }}
                  >
                    <Text
                      type="secondary"
                      style={{ fontSize: 13, fontWeight: "bold" }}
                    >
                      {letter}
                    </Text>
                  </div>

                  {/* 该字母下的联系人 */}
                  <List
                    dataSource={groupedContacts[letter]}
                    renderItem={(contact) => (
                      <List.Item
                        key={contact.id}
                        style={{
                          padding: "12px 16px",
                          cursor: "pointer",
                          borderBottom: "1px solid #f7f7f7",
                        }}
                        onClick={() => handleContactClick(contact)}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.backgroundColor = "#f7f7f7";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.backgroundColor = "transparent";
                        }}
                      >
                        <List.Item.Meta
                          avatar={renderContactAvatar(contact)}
                          title={
                            <Text style={{ fontSize: 16 }}>
                              <HighlightText
                                text={contact.name || "未知用户"}
                                keyword={searchText}
                              />
                            </Text>
                          }
                          description={
                            <div>
                              {contact.email && (
                                <Text
                                  type="secondary"
                                  style={{ fontSize: 13, display: "block" }}
                                >
                                  邮箱:{" "}
                                  <HighlightText
                                    text={contact.email}
                                    keyword={searchText}
                                  />
                                </Text>
                              )}
                              {contact.signature && (
                                <Text type="secondary" style={{ fontSize: 12 }}>
                                  <HighlightText
                                    text={contact.signature}
                                    keyword={searchText}
                                  />
                                </Text>
                              )}
                            </div>
                          }
                        />
                      </List.Item>
                    )}
                  />
                </div>
              ))}
            </div>
          ) : (
            /* 搜索结果 */
            <List
              dataSource={filteredContacts}
              renderItem={(contact) => (
                <List.Item
                  key={contact.id}
                  style={{
                    padding: "12px 16px",
                    cursor: "pointer",
                  }}
                  onClick={() => handleContactClick(contact)}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = "#f7f7f7";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = "transparent";
                  }}
                >
                  <List.Item.Meta
                    avatar={renderContactAvatar(contact)}
                    title={
                      <Text style={{ fontSize: 16 }}>
                        <HighlightText
                          text={contact.name || "未知用户"}
                          keyword={searchText}
                        />
                      </Text>
                    }
                    description={
                      <div>
                        {contact.email && (
                          <Text
                            type="secondary"
                            style={{ fontSize: 13, display: "block" }}
                          >
                            邮箱:{" "}
                            <HighlightText
                              text={contact.email}
                              keyword={searchText}
                            />
                          </Text>
                        )}
                        {contact.signature && (
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            <HighlightText
                              text={contact.signature}
                              keyword={searchText}
                            />
                          </Text>
                        )}
                      </div>
                    }
                  />
                </List.Item>
              )}
            />
          )}
        </Spin>
      </div>

      {/* 创建群聊弹窗 */}
      <CreateGroupChatModal
        open={showCreateGroupModal}
        onCancel={() => setShowCreateGroupModal(false)}
      />

      {/* 联系人详情侧边栏 */}
      <ContactDetailSidebar
        open={showContactDetail}
        contact={selectedContact}
        onClose={() => setShowContactDetail(false)}
        onStartChat={handleStartChat}
      />
    </div>
  );
});
