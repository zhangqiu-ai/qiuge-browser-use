import { useState, useMemo, useEffect } from "react";
import {
  Modal,
  Input,
  List,
  Avatar,
  Typography,
  Empty,
  message,
  Checkbox,
} from "antd";
import { SearchOutlined, UserOutlined } from "@ant-design/icons";
import { useChatStore, useContactStore } from "../../../../stores";
import { HighlightText } from "../../../../components/HighlightText";
import type { Message } from "../../../../stores/slice/useChatStore";
import type { Contact } from "../../../../stores/slice/useContactStore";

const { Text } = Typography;

interface ForwardModalProps {
  open: boolean;
  mode: "single" | "multi";
  forwardMessages: Message[];
  onClose: () => void;
}

export const ForwardModal = ({
  open,
  mode,
  forwardMessages,
  onClose,
}: ForwardModalProps) => {
  const [searchText, setSearchText] = useState("");
  const [selectedContactIds, setSelectedContactIds] = useState<string[]>([]);
  const [forwarding, setForwarding] = useState(false);

  const { contacts, fetchContacts } = useContactStore();

  useEffect(() => {
    if (!open) return;
    setSearchText("");
    setSelectedContactIds([]);
    fetchContacts();
  }, [open, fetchContacts]);

  const allContacts = useMemo(
    () => (contacts || []).filter((contact) => contact?.type === "person"),
    [contacts],
  );

  const filteredContacts = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();
    if (!keyword) return allContacts;
    return allContacts.filter((contact) => {
      const name = (contact.name || "").toLowerCase();
      const remark = (contact.remark || "").toLowerCase();
      const email = (contact.email || "").toLowerCase();
      return (
        name.includes(keyword) ||
        remark.includes(keyword) ||
        email.includes(keyword)
      );
    });
  }, [allContacts, searchText]);

  const selectedContacts = useMemo(
    () =>
      allContacts.filter((contact) => selectedContactIds.includes(contact.id)),
    [allContacts, selectedContactIds],
  );

  const selectedMessages = useMemo(
    () =>
      forwardMessages
        .slice()
        .sort(
          (a, b) =>
            new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
        ),
    [forwardMessages],
  );

  const summarizeMessage = (msg: Message) => {
    if (msg.type === "text") return msg.content || "(空文本)";
    if (msg.type === "image") return "[图片]";
    if (msg.type === "file") return `[文件] ${msg.fileName || ""}`;
    if (msg.type === "reference")
      return `[引用] ${msg.referenceSnapshot?.title || msg.content || ""}`;
    return `[${msg.type}] ${msg.content || ""}`;
  };

  const forwardSingleMessage = async (
    store: ReturnType<typeof useChatStore.getState>,
    chatId: string,
    chatType: "private" | "group",
    msg: Message,
  ) => {
    if (msg.type === "text") {
      store.sendMessageViaWebSocket(chatId, chatType, {
        content: msg.content || "",
        type: "text",
      });
      return;
    }
    if (
      msg.type === "image" ||
      msg.type === "file" ||
      msg.type === "audio" ||
      msg.type === "video"
    ) {
      await store.sendMessage(chatId, chatType, {
        content: msg.content || "",
        type: msg.type,
        imageUrl: msg.imageUrl,
        fileName: msg.fileName,
        fileSize: msg.fileSize,
      });
      return;
    }
    if (msg.type === "reference") {
      await store.sendMessage(chatId, chatType, {
        content: msg.content || "",
        type: "reference",
        referenceType: msg.referenceType,
        referenceId: msg.referenceId,
        referenceSnapshot: msg.referenceSnapshot,
      });
      return;
    }
    store.sendMessageViaWebSocket(chatId, chatType, {
      content: msg.content || "",
      type: "text",
    });
  };

  const handleConfirm = async () => {
    if (selectedContacts.length === 0 || selectedMessages.length === 0) return;

    setForwarding(true);
    try {
      const store = useChatStore.getState();
      for (const target of selectedContacts) {
        const chatId = await store.createPrivateChat(target.id);
        for (const msg of selectedMessages) {
          await forwardSingleMessage(store, chatId, "private", msg);
        }
      }
      message.success(
        `已转发 ${selectedMessages.length} 条消息到 ${selectedContacts.length} 位联系人`,
      );
      onClose();
    } catch {
      message.error("转发失败，请重试");
    } finally {
      setForwarding(false);
    }
  };

  const renderContactItem = (contact: Contact) => {
    const isSelected = selectedContactIds.includes(contact.id);
    return (
      <List.Item
        key={contact.id}
        onClick={() =>
          setSelectedContactIds((prev) =>
            isSelected
              ? prev.filter((id) => id !== contact.id)
              : [...prev, contact.id],
          )
        }
        style={{
          cursor: "pointer",
          padding: "8px 8px",
          borderRadius: 6,
          backgroundColor: isSelected ? "#e6f4ff" : "transparent",
          border: isSelected ? "1px solid #91caff" : "1px solid transparent",
          marginBottom: 2,
        }}
      >
        <Checkbox
          checked={isSelected}
          style={{ marginRight: 8 }}
          onClick={(e) => e.stopPropagation()}
          onChange={() =>
            setSelectedContactIds((prev) =>
              isSelected
                ? prev.filter((id) => id !== contact.id)
                : [...prev, contact.id],
            )
          }
        />
        <Avatar
          src={contact.avatar}
          icon={<UserOutlined />}
          size={36}
          style={{
            backgroundColor: "#1890ff",
            marginRight: 10,
            flex: "0 0 auto",
          }}
        />
        <div style={{ minWidth: 0, width: "100%" }}>
          <Text
            strong={isSelected}
            style={{
              fontSize: 14,
              display: "block",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            <HighlightText text={contact.name || ""} keyword={searchText} />
          </Text>
          <Text
            type="secondary"
            style={{
              fontSize: 12,
              display: "block",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            <HighlightText
              text={contact.remark || contact.email || "系统联系人"}
              keyword={searchText}
            />
          </Text>
        </div>
      </List.Item>
    );
  };

  return (
    <Modal
      title={mode === "single" ? "单条转发" : "多条转发"}
      open={open}
      onCancel={onClose}
      onOk={handleConfirm}
      okText="发送"
      cancelText="取消"
      confirmLoading={forwarding}
      okButtonProps={{
        disabled:
          selectedContacts.length === 0 || selectedMessages.length === 0,
      }}
      width={880}
      styles={{ body: { padding: 0 } }}
    >
      <div style={{ display: "flex", height: 620 }}>
        <div
          style={{ width: 300, borderRight: "1px solid #f0f0f0", padding: 14 }}
        >
          <Input
            prefix={<SearchOutlined style={{ color: "#bbb" }} />}
            placeholder="搜索"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            allowClear
            style={{ marginBottom: 10 }}
          />
          <Text
            style={{
              fontSize: 16,
              fontWeight: 600,
              display: "block",
              marginBottom: 10,
            }}
          >
            全部联系人
          </Text>
          <div
            style={{ maxHeight: 544, overflowY: "auto", overflowX: "hidden" }}
          >
            {filteredContacts.length === 0 ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="没有找到联系人"
              />
            ) : (
              <List
                dataSource={filteredContacts}
                renderItem={renderContactItem}
                size="small"
              />
            )}
          </div>
        </div>

        <div
          style={{
            flex: 1,
            padding: 14,
            display: "flex",
            flexDirection: "column",
            minWidth: 0,
          }}
        >
          <Text style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>
            发送给
          </Text>
          <div
            style={{
              minHeight: 64,
              maxHeight: 96,
              overflowY: "auto",
              borderBottom: "1px solid #f0f0f0",
              marginBottom: 10,
              paddingBottom: 6,
              overflowX: "hidden",
            }}
          >
            {selectedContacts.length === 0 ? (
              <Text type="secondary">未选择联系人</Text>
            ) : (
              selectedContacts.map((contact) => (
                <div key={contact.id} style={{ marginBottom: 6, minWidth: 0 }}>
                  <Text
                    style={{
                      display: "block",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {contact.name}
                  </Text>
                </div>
              ))
            )}
          </div>

          <div
            style={{
              flex: 1,
              overflowY: "auto",
              borderBottom: "1px solid #f0f0f0",
              overflowX: "hidden",
              minWidth: 0,
            }}
          >
            <Text
              type="secondary"
              style={{ display: "block", marginBottom: 6 }}
            >
              {mode === "single"
                ? "将发送 1 条消息"
                : `将逐条发送 ${selectedMessages.length} 条消息`}
            </Text>
            {selectedMessages.length > 0 ? (
              <List
                dataSource={selectedMessages}
                renderItem={(msg) => (
                  <List.Item style={{ padding: "6px 0" }}>
                    <div style={{ width: "100%", minWidth: 0 }}>
                      <Text
                        style={{
                          fontSize: 12,
                          display: "block",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {summarizeMessage(msg)}
                      </Text>
                      <Text type="secondary" style={{ fontSize: 11 }}>
                        {msg.sender.name}
                      </Text>
                    </div>
                  </List.Item>
                )}
              />
            ) : (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="没有可转发的消息"
              />
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
};
