import { useState, memo, useEffect, useMemo } from "react";
import {
  Modal,
  Input,
  List,
  Avatar,
  Checkbox,
  Button,
  Typography,
  Space,
  message,
} from "antd";
import { SearchOutlined, CloseOutlined } from "@ant-design/icons";
import { useContactStore, useChatStore } from "../../../stores";
import { HighlightText } from "../../../components/HighlightText";
import type { Contact } from "../../../stores/slice/useContactStore";

const { Text } = Typography;

interface CreateGroupChatModalProps {
  open: boolean;
  onCancel: () => void;
  onSuccess?: (groupId: string) => void;
}

export const CreateGroupChatModal = memo<CreateGroupChatModalProps>(
  ({ open, onCancel, onSuccess }) => {
    const [searchText, setSearchText] = useState("");
    const [selectedContacts, setSelectedContacts] = useState<Contact[]>([]);
    const [isLoading, setIsLoading] = useState(false);

    const {
      contacts,
      fetchContacts,
      isLoading: contactsLoading,
    } = useContactStore();
    const { createGroupChat } = useChatStore();

    // 重置状态并获取联系人
    useEffect(() => {
      if (!open) {
        setSearchText("");
        setSelectedContacts([]);
        return;
      }
      fetchContacts().catch((error) => {
        console.error("❌ [CreateGroupChatModal] 获取联系人失败:", error);
      });
    }, [open, fetchContacts]);

    // 过滤联系人（只显示个人联系人，排除群聊、公众号等）
    const filteredContacts = useMemo(() => {
      const personContacts = contacts.filter(
        (contact) => contact.type === "person",
      );
      const deduped = personContacts.filter(
        (contact, index, arr) =>
          arr.findIndex((item) => item.id === contact.id) === index,
      );
      return deduped.filter((contact) => {
        const keyword = searchText.toLowerCase();
        return (
          contact.name.toLowerCase().includes(keyword) ||
          contact.remark?.toLowerCase().includes(keyword)
        );
      });
    }, [contacts, searchText]);

    // 处理联系人选择
    const handleContactToggle = (contact: Contact, checked: boolean) => {
      if (checked) {
        setSelectedContacts((prev) =>
          prev.some((c) => c.id === contact.id) ? prev : [...prev, contact],
        );
      } else {
        setSelectedContacts((prev) => prev.filter((c) => c.id !== contact.id));
      }
    };

    // 移除已选联系人
    const handleRemoveContact = (contactId: string) => {
      setSelectedContacts((prev) => prev.filter((c) => c.id !== contactId));
    };

    // 创建群聊
    const handleCreateGroup = async () => {
      if (selectedContacts.length === 0) {
        message.warning("请选择至少一个联系人");
        return;
      }

      try {
        setIsLoading(true);

        // 调用创建群聊API
        const groupId = await createGroupChat({
          members: [...new Set(selectedContacts.map((c) => c.id))],
          name: `群聊(${selectedContacts.length + 1})`, // 包含自己
        });

        message.success("群聊创建成功");
        onSuccess?.(groupId);
        onCancel();
      } catch (error) {
        console.error("创建群聊失败:", error);
        message.error("创建群聊失败");
      } finally {
        setIsLoading(false);
      }
    };

    return (
      <Modal
        title="发起群聊"
        open={open}
        onCancel={onCancel}
        width={500}
        footer={[
          <Button key="cancel" onClick={onCancel}>
            取消
          </Button>,
          <Button
            key="create"
            type="primary"
            loading={isLoading}
            disabled={selectedContacts.length === 0}
            onClick={handleCreateGroup}
            style={{ backgroundColor: "#07c160", borderColor: "#07c160" }}
          >
            完成
          </Button>,
        ]}
        styles={{
          body: { padding: 0 },
        }}
      >
        <div style={{ height: 600, display: "flex", flexDirection: "column" }}>
          {/* 搜索框 */}
          <div
            style={{ padding: "16px 24px", borderBottom: "1px solid #f0f0f0" }}
          >
            <Input
              placeholder="搜索"
              prefix={<SearchOutlined style={{ color: "#999" }} />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              style={{
                borderRadius: 20,
                backgroundColor: "#f7f7f7",
                border: "1px solid #e8e8e8",
              }}
            />
          </div>

          {/* 已选联系人 */}
          {selectedContacts.length > 0 && (
            <div
              style={{
                padding: "16px 24px",
                borderBottom: "1px solid #f0f0f0",
              }}
            >
              <Text
                type="secondary"
                style={{ fontSize: 14, marginBottom: 8, display: "block" }}
              >
                已选择{selectedContacts.length}个联系人
              </Text>
              <Space wrap size={8}>
                {selectedContacts.map((contact) => (
                  <div
                    key={contact.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      padding: "4px 8px",
                      backgroundColor: "#f0f0f0",
                      borderRadius: 16,
                      fontSize: 13,
                    }}
                  >
                    <Avatar
                      size={20}
                      src={contact.avatar}
                      style={{
                        backgroundColor: contact.avatar
                          ? "transparent"
                          : "#87d068",
                        fontSize: 10,
                        marginRight: 6,
                      }}
                    >
                      {!contact.avatar && contact.name.charAt(0)}
                    </Avatar>
                    <Text style={{ fontSize: 13, marginRight: 4 }}>
                      <HighlightText
                        text={contact.remark || contact.name}
                        keyword={searchText}
                      />
                    </Text>
                    <CloseOutlined
                      style={{
                        fontSize: 10,
                        color: "#999",
                        cursor: "pointer",
                        padding: 2,
                      }}
                      onClick={() => handleRemoveContact(contact.id)}
                    />
                  </div>
                ))}
              </Space>
            </div>
          )}

          {/* 联系人列表 */}
          <div style={{ flex: 1, overflow: "auto" }}>
            {/* 联系人分组 */}
            <div style={{ padding: "12px 24px", backgroundColor: "#f7f7f7" }}>
              <Text type="secondary" style={{ fontSize: 13 }}>
                联系人
              </Text>
            </div>

            {/* 联系人列表 */}
            {contactsLoading ? (
              <div
                style={{
                  padding: "40px 24px",
                  textAlign: "center",
                  color: "#999",
                }}
              >
                <Text type="secondary">加载联系人中...</Text>
              </div>
            ) : filteredContacts.length > 0 ? (
              <List
                rowKey={(contact) =>
                  `${contact.id}-${contact.email || contact.name}`
                }
                dataSource={filteredContacts}
                renderItem={(contact) => {
                  const isSelected = selectedContacts.some(
                    (c) => c.id === contact.id,
                  );
                  return (
                    <List.Item
                      style={{
                        padding: "12px 24px",
                        borderBottom: "1px solid #f7f7f7",
                        cursor: "pointer",
                      }}
                      onClick={() => handleContactToggle(contact, !isSelected)}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          width: "100%",
                        }}
                      >
                        <Checkbox
                          checked={isSelected}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => {
                            e.stopPropagation();
                            handleContactToggle(contact, e.target.checked);
                          }}
                          style={{ marginRight: 12 }}
                        />
                        <Avatar
                          size={40}
                          src={contact.avatar}
                          style={{
                            backgroundColor: contact.avatar
                              ? "transparent"
                              : "#87d068",
                            fontSize: 14,
                            marginRight: 12,
                          }}
                        >
                          {!contact.avatar && contact.name.charAt(0)}
                        </Avatar>
                        <Text style={{ fontSize: 16, flex: 1 }}>
                          <HighlightText
                            text={contact.remark || contact.name}
                            keyword={searchText}
                          />
                        </Text>
                      </div>
                    </List.Item>
                  );
                }}
              />
            ) : (
              <div
                style={{
                  padding: "40px 24px",
                  textAlign: "center",
                  color: "#999",
                }}
              >
                <Text type="secondary">
                  {searchText
                    ? "未找到相关联系人"
                    : `暂无联系人数据 (总数: ${contacts.length})`}
                </Text>
              </div>
            )}
          </div>
        </div>
      </Modal>
    );
  },
);
