import { memo, useRef } from "react";
import { Input, Button } from "antd";
import { SendOutlined } from "@ant-design/icons";

const { TextArea } = Input;

// 原有的完整 props 接口（向后兼容）
interface LegacyMessageInputProps {
  messageText: string;
  setMessageText: (text: string) => void;
  handleKeyPress: (e: React.KeyboardEvent) => void;
  handlePaste: (e: React.ClipboardEvent) => Promise<void>;
  setIsComposing: (composing: boolean) => void;
  handleSend: () => Promise<void>;
  pendingFilesLength: number;
  pendingFoldersLength?: number;
  pendingReferencesLength: number;
}

// 新的简化 props 接口
interface SimpleMessageInputProps {
  value: string;
  onChange: (value: string) => void;
  onSend: (content: string) => void;
  placeholder?: string;
  isComposing?: boolean;
  onComposingChange?: (composing: boolean) => void;
  pendingFilesLength?: number;
  pendingFoldersLength?: number;
  pendingReferencesLength?: number;
}

type MessageInputProps = LegacyMessageInputProps | SimpleMessageInputProps;

// 类型保护函数
const isLegacyProps = (
  props: MessageInputProps,
): props is LegacyMessageInputProps => {
  return "messageText" in props;
};

export const MessageInput = memo<MessageInputProps>((props) => {
  const textAreaRef = useRef<any>(null);

  // 根据 props 类型决定如何获取值和方法
  const getText = () => {
    if (isLegacyProps(props)) {
      return props.messageText;
    } else {
      return props.value;
    }
  };

  const setText = (text: string) => {
    if (isLegacyProps(props)) {
      props.setMessageText(text);
    } else {
      props.onChange(text);
    }
  };

  const getPendingCounts = () => {
    if (isLegacyProps(props)) {
      return {
        files: props.pendingFilesLength,
        folders: props.pendingFoldersLength || 0,
        references: props.pendingReferencesLength,
      };
    } else {
      return {
        files: props.pendingFilesLength || 0,
        folders: props.pendingFoldersLength || 0,
        references: props.pendingReferencesLength || 0,
      };
    }
  };

  const getPlaceholder = () => {
    if (isLegacyProps(props)) {
      return "输入消息...";
    } else {
      return props.placeholder || "输入消息...";
    }
  };

  const messageText = getText();
  const {
    files: pendingFilesLength,
    folders: pendingFoldersLength,
    references: pendingReferencesLength,
  } = getPendingCounts();

  const hasContent =
    messageText.trim() ||
    pendingFilesLength > 0 ||
    pendingFoldersLength > 0 ||
    pendingReferencesLength > 0;

  // 处理输入变化
  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setText(value);
  };

  // 处理发送
  const handleSendClick = async () => {
    if (isLegacyProps(props)) {
      await props.handleSend();
    } else {
      props.onSend(messageText);
    }
  };

  // 处理按键
  const handleKeyPressEvent = (e: React.KeyboardEvent) => {
    if (isLegacyProps(props)) {
      props.handleKeyPress(e);
    } else {
      // 简化版本的按键处理
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSendClick();
      }
    }
  };

  // 处理粘贴
  const handlePasteEvent = async (e: React.ClipboardEvent) => {
    if (isLegacyProps(props)) {
      await props.handlePaste(e);
    }
    // 简化版本不需要特殊的粘贴处理
  };

  // 处理输入法状态
  const handleCompositionStart = () => {
    if (isLegacyProps(props)) {
      props.setIsComposing(true);
    } else if (props.onComposingChange) {
      props.onComposingChange(true);
    }
  };

  const handleCompositionEnd = () => {
    if (isLegacyProps(props)) {
      props.setIsComposing(false);
    } else if (props.onComposingChange) {
      props.onComposingChange(false);
    }
  };

  return (
    <div style={{ padding: "12px 20px" }}>
      {/* 输入区域 */}
      <div style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
        <TextArea
          ref={textAreaRef}
          value={messageText}
          onChange={handleInputChange}
          onKeyDown={handleKeyPressEvent}
          onPaste={handlePasteEvent}
          onCompositionStart={handleCompositionStart}
          onCompositionEnd={handleCompositionEnd}
          placeholder={getPlaceholder()}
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
          onClick={handleSendClick}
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
    </div>
  );
});
