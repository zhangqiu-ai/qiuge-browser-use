import { useState, useMemo } from "react";
import { Modal, Input, List, Avatar, Typography, Empty, message } from "antd";
import { SearchOutlined, TeamOutlined, UserOutlined } from "@ant-design/icons";
import { useChatStore } from "../../../../stores";
import type { Message, Chat } from "../../../../stores/slice/useChatStore";

const { Text } = Typography;

interface ForwardModalProps {
  open: boolean;
  forwardMessage: Message | null;
  onClose: () => void;
}

export const ForwardModal = ({
  open,
  forwardMessage,
  onClose,
}: ForwardModalProps) => {
  const [searchText, setSearchText] = useState("");
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [forwarding, setForwarding] = useState(false);

  const { chats } = useChatStore();

  const filteredChats = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();
    if (!keyword) return chats;
    return chats.filter((c) => c.name.toLowerCase().includes(keyword));
  }, [chats, searchText]);

  const handleConfirm = async () => {
    if (!selectedChatId || !forwardMessage) return;

    const targetChat = chats.find((c) => c.id === selectedChatId);
    if (!targetChat) return;

    setForwarding(true);
    try {
      const store = useChatStore.getState();
      const chatType = targetChat.type;

      if (forwardMessage.type === "text") {
        store.sendMessageViaWebSocket(selectedChatId, chatType, {
          content: forwardMessage.content,
          type: "text",
        });
      } else if (
        forwardMessage.type === "image" ||
        forwardMessage.type === "file" ||
        forwardMessage.type === "audio" ||
        forwardMessage.type === "video"
      ) {
        await store.sendMessage(selectedChatId, chatType, {
          content: forwardMessage.content || "",
          type: forwardMessage.type,
          imageUrl: forwardMessage.imageUrl,
          fileName: forwardMessage.fileName,
          fileSize: forwardMessage.fileSize,
        });
      } else if (forwardMessage.type === "reference") {
        await store.sendMessage(selectedChatId, chatType, {
          content: forwardMessage.content || "",
          type: "reference",
          referenceType: forwardMessage.referenceType,
          referenceId: forwardMessage.referenceId,
          referenceSnapshot: forwardMessage.referenceSnapshot,
        });
      } else {
        store.sendMessageViaWebSocket(selectedChatId, chatType, {
          content: forwardMessage.content || "",
          type: "text",
        });
      }

      message.success(`已转发给「${targetChat.name}」`);
      handleClose();
    } catch {
      message.error("转发失败，请重试");
    } finally {
      setForwarding(false);
    }
  };

  const handleClose = () => {
    setSearchText("");
    setSelectedChatId(null);
    onClose();
  };

  const renderChatItem = (chat: Chat) => {
    const isSelected = chat.id === selectedChatId;
    return (
      <List.Item
        key={chat.id}
        onClick={() => setSelectedChatId(isSelected ? null : chat.id)}
        style={{
          cursor: "pointer",
          padding: "10px 16px",
          borderRadius: 8,
          backgroundColor: isSelected ? "#e6f4ff" : "transparent",
          border: isSelected ? "1px solid #91caff" : "1px solid transparent",
          marginBottom: 4,
          transition: "all 0.15s",
        }}
      >
        <List.Item.Meta
          avatar={
            <Avatar
              src={chat.avatar}
              icon={chat.type === "group" ? <TeamOutlined /> : <UserOutlined />}
              style={{
                backgroundColor: chat.type === "group" ? "#722ed1" : "#1890ff",
              }}
            />
          }
          title={
            <Text strong={isSelected} style={{ fontSize: 14 }}>
              {chat.name}
            </Text>
          }
          description={
            <Text type="secondary" style={{ fontSize: 12 }} ellipsis>
              {chat.lastMessage || "暂无消息"}
            </Text>
          }
        />
      </List.Item>
    );
  };

  return (
    <Modal
      title="转发消息"
      open={open}
      onOk={handleConfirm}
      onCancel={handleClose}
      okText="转发"
      cancelText="取消"
      okButtonProps={{
        disabled: !selectedChatId,
        loading: forwarding,
      }}
      width={420}
      styles={{ body: { padding: "12px 0" } }}
    >
      {forwardMessage && (
        <div
          style={{
            margin: "0 0 12px 0",
            padding: "8px 12px",
            background: "#f5f7fa",
            borderRadius: 6,
            borderLeft: "3px solid #1890ff",
          }}
        >
          <Text type="secondary" style={{ fontSize: 12 }}>
            转发内容：
          </Text>
          <Text ellipsis style={{ fontSize: 13, display: "block" }}>
            {forwardMessage.type === "text"
              ? forwardMessage.content || "(空)"
              : forwardMessage.type === "image"
                ? "[图片]"
                : forwardMessage.type === "file"
                  ? `[文件] ${forwardMessage.fileName || ""}`
                  : forwardMessage.type === "reference"
                    ? `[引用] ${forwardMessage.referenceSnapshot?.title || ""}`
                    : `[${forwardMessage.type}]`}
          </Text>
        </div>
      )}

      <Input
        prefix={<SearchOutlined style={{ color: "#bbb" }} />}
        placeholder="搜索联系人或群聊"
        value={searchText}
        onChange={(e) => setSearchText(e.target.value)}
        allowClear
        style={{ marginBottom: 8 }}
      />

      <div style={{ maxHeight: 320, overflowY: "auto" }}>
        {filteredChats.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="没有找到联系人"
          />
        ) : (
          <List
            dataSource={filteredChats}
            renderItem={renderChatItem}
            size="small"
          />
        )}
      </div>
    </Modal>
  );
};
