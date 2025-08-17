import { memo, useState, useRef } from "react";
import { Input, Button } from "antd";
import { SendOutlined, LinkOutlined } from "@ant-design/icons";
import { ReferenceSelectModal } from "../ReferenceSelectModal";
import type { Message } from "../../../../stores/slice/useChatStore";

const { TextArea } = Input;

interface MessageInputProps {
  messageText: string;
  setMessageText: (text: string) => void;
  handleKeyPress: (e: React.KeyboardEvent) => void;
  handlePaste: (e: React.ClipboardEvent) => Promise<void>;
  setIsComposing: (composing: boolean) => void;
  handleSend: () => Promise<void>;
  pendingFilesLength: number;
  pendingReferencesLength: number;
  onReferenceAdd?: (referenceMessage: Partial<Message>) => void;
}

export const MessageInput = memo<MessageInputProps>(
  ({
    messageText,
    setMessageText,
    handleKeyPress,
    handlePaste,
    setIsComposing,
    handleSend,
    pendingFilesLength,
    pendingReferencesLength,
    onReferenceAdd,
  }) => {
    const [showReferenceModal, setShowReferenceModal] = useState(false);
    const textAreaRef = useRef<any>(null);

    const hasContent =
      messageText.trim() ||
      pendingFilesLength > 0 ||
      pendingReferencesLength > 0;

    // 处理输入变化
    const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const value = e.target.value;
      setMessageText(value);
    };

    // 处理键盘事件
    const handleKeyDown = (e: React.KeyboardEvent) => {
      handleKeyPress(e);
    };

    // 处理引用选择
    const handleReferenceSelect = () => {
      setShowReferenceModal(true);
    };

    // 处理引用确认
    const handleReferenceConfirm = (referenceMessage: Partial<Message>) => {
      setShowReferenceModal(false);
      onReferenceAdd?.(referenceMessage);
    };

    return (
      <div style={{ padding: "12px 20px" }}>
        {/* 输入区域 */}
        <div style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
          <TextArea
            ref={textAreaRef}
            value={messageText}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            onCompositionStart={() => setIsComposing(true)}
            onCompositionEnd={() => setIsComposing(false)}
            placeholder="按 Enter 发送消息，Shift + Enter 换行"
            autoSize={{ minRows: 3, maxRows: 6 }}
            style={{
              flex: 1,
              resize: "none",
              border: "none",
              boxShadow: "none",
              fontSize: 14,
            }}
          />
          <Button
            icon={<LinkOutlined />}
            onClick={handleReferenceSelect}
            style={{
              marginBottom: 4,
            }}
            title="引用数据"
          >
            引用
          </Button>
          <Button
            type="primary"
            icon={<SendOutlined />}
            onClick={handleSend}
            disabled={!hasContent}
            style={{
              marginBottom: 4,
              backgroundColor: hasContent ? "#07c160" : undefined,
              borderColor: hasContent ? "#07c160" : undefined,
            }}
          >
            发送
          </Button>
        </div>

        {/* 引用选择模态框 */}
        <ReferenceSelectModal
          visible={showReferenceModal}
          onCancel={() => setShowReferenceModal(false)}
          onConfirm={handleReferenceConfirm}
        />
      </div>
    );
  },
);
