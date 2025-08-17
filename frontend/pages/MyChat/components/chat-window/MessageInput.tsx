import { memo } from "react";
import { Input, Button } from "antd";
import { SendOutlined } from "@ant-design/icons";

const { TextArea } = Input;

interface MessageInputProps {
  messageText: string;
  setMessageText: (text: string) => void;
  handleKeyPress: (e: React.KeyboardEvent) => void;
  handlePaste: (e: React.ClipboardEvent) => Promise<void>;
  setIsComposing: (composing: boolean) => void;
  handleSend: () => Promise<void>;
  pendingFilesLength: number;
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
  }) => {
    const hasContent = messageText.trim() || pendingFilesLength > 0;

    return (
      <div style={{ padding: "12px 20px" }}>
        <div style={{ display: "flex", alignItems: "flex-end" }}>
          <TextArea
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            onKeyPress={handleKeyPress}
            onPaste={handlePaste}
            onCompositionStart={() => setIsComposing(true)}
            onCompositionEnd={() => setIsComposing(false)}
            placeholder="按 Enter 发送消息，Shift + Enter 换行，Ctrl + V 粘贴图片"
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
            type="primary"
            icon={<SendOutlined />}
            onClick={handleSend}
            disabled={!hasContent}
            style={{
              marginLeft: 12,
              marginBottom: 4,
              backgroundColor: hasContent ? "#07c160" : undefined,
              borderColor: hasContent ? "#07c160" : undefined,
            }}
          >
            发送
          </Button>
        </div>
      </div>
    );
  },
);
