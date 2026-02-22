import { memo, useEffect, useRef, useState } from "react";
import { Input, Button } from "antd";
import { SendOutlined } from "@ant-design/icons";

const { TextArea } = Input;
const MESSAGE_INPUT_HEIGHT_STORAGE_KEY = "chat_message_input_height";
const MESSAGE_INPUT_DEFAULT_HEIGHT = 96;
const MESSAGE_INPUT_MIN_HEIGHT = 72;
const MESSAGE_INPUT_MAX_HEIGHT = 320;

const clampInputHeight = (height: number) =>
  Math.min(
    MESSAGE_INPUT_MAX_HEIGHT,
    Math.max(MESSAGE_INPUT_MIN_HEIGHT, height),
  );

const applyInputHeightStyle = (element: HTMLElement | null, height: number) => {
  if (!element) return;
  const heightPx = `${height}px`;
  element.style.height = heightPx;
  element.style.minHeight = heightPx;
};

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

interface MessageInputUiProps {
  textAreaHeight?: number;
  hideResizeHandle?: boolean;
  onResizeHandleMouseDown?: (e: React.MouseEvent<HTMLDivElement>) => void;
  onResizeHandleDoubleClick?: () => void;
  resizeHandleTitle?: string;
}

type MessageInputProps = (LegacyMessageInputProps | SimpleMessageInputProps) &
  MessageInputUiProps;

// 类型保护函数
const isLegacyProps = (
  props: MessageInputProps,
): props is LegacyMessageInputProps => {
  return "messageText" in props;
};

export const MessageInput = memo<MessageInputProps>((props) => {
  const textAreaRef = useRef<any>(null);
  const inputContainerRef = useRef<HTMLDivElement | null>(null);
  const [isResizing, setIsResizing] = useState(false);
  const [inputHeight, setInputHeight] = useState<number>(() => {
    const savedHeight = localStorage.getItem(MESSAGE_INPUT_HEIGHT_STORAGE_KEY);
    const parsedHeight = savedHeight ? Number.parseInt(savedHeight, 10) : NaN;
    return Number.isFinite(parsedHeight)
      ? clampInputHeight(parsedHeight)
      : MESSAGE_INPUT_DEFAULT_HEIGHT;
  });
  const resizeStartYRef = useRef(0);
  const resizeStartHeightRef = useRef(inputHeight);
  const latestHeightRef = useRef(inputHeight);
  const rafIdRef = useRef<number | null>(null);
  const pendingHeightRef = useRef<number | null>(null);
  const isHeightControlled = typeof props.textAreaHeight === "number";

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

  const startResizing = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isHeightControlled) return;
    e.preventDefault();
    resizeStartYRef.current = e.clientY;
    resizeStartHeightRef.current = latestHeightRef.current;
    setIsResizing(true);
  };

  const resetInputHeight = () => {
    if (isHeightControlled) return;
    if (rafIdRef.current !== null) {
      window.cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    pendingHeightRef.current = null;
    latestHeightRef.current = MESSAGE_INPUT_DEFAULT_HEIGHT;
    applyInputHeightStyle(
      inputContainerRef.current,
      MESSAGE_INPUT_DEFAULT_HEIGHT,
    );
    setInputHeight(MESSAGE_INPUT_DEFAULT_HEIGHT);
    localStorage.setItem(
      MESSAGE_INPUT_HEIGHT_STORAGE_KEY,
      MESSAGE_INPUT_DEFAULT_HEIGHT.toString(),
    );
  };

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

  useEffect(() => {
    latestHeightRef.current = inputHeight;
    applyInputHeightStyle(inputContainerRef.current, inputHeight);
  }, [inputHeight]);

  useEffect(() => {
    if (isHeightControlled) return;
    localStorage.setItem(
      MESSAGE_INPUT_HEIGHT_STORAGE_KEY,
      inputHeight.toString(),
    );
  }, [inputHeight, isHeightControlled]);

  useEffect(() => {
    if (!isResizing || isHeightControlled) return;

    const scheduleHeightUpdate = (nextHeight: number) => {
      pendingHeightRef.current = nextHeight;
      if (rafIdRef.current !== null) return;

      rafIdRef.current = window.requestAnimationFrame(() => {
        rafIdRef.current = null;
        if (pendingHeightRef.current === null) return;
        const heightToApply = pendingHeightRef.current;
        pendingHeightRef.current = null;
        latestHeightRef.current = heightToApply;
        applyInputHeightStyle(inputContainerRef.current, heightToApply);
      });
    };

    const handleMouseMove = (e: MouseEvent) => {
      const delta = resizeStartYRef.current - e.clientY;
      const nextHeight = clampInputHeight(resizeStartHeightRef.current + delta);
      if (nextHeight === latestHeightRef.current) return;
      scheduleHeightUpdate(nextHeight);
    };

    const handleMouseUp = () => {
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }

      const finalHeight = pendingHeightRef.current ?? latestHeightRef.current;
      pendingHeightRef.current = null;
      latestHeightRef.current = finalHeight;
      applyInputHeightStyle(inputContainerRef.current, finalHeight);
      setInputHeight(finalHeight);
      setIsResizing(false);
      localStorage.setItem(
        MESSAGE_INPUT_HEIGHT_STORAGE_KEY,
        finalHeight.toString(),
      );
    };

    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
    document.body.style.userSelect = "none";
    document.body.style.cursor = "row-resize";

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      pendingHeightRef.current = null;
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
    };
  }, [isResizing, isHeightControlled]);

  const resolvedInputHeight = props.textAreaHeight ?? inputHeight;

  return (
    <div style={{ padding: "12px 20px" }}>
      {/* 输入框高度拖拽手柄 */}
      {!props.hideResizeHandle && (
        <div
          onMouseDown={props.onResizeHandleMouseDown ?? startResizing}
          onDoubleClick={props.onResizeHandleDoubleClick ?? resetInputHeight}
          style={{
            height: 8,
            marginTop: -4,
            marginBottom: 8,
            cursor: "row-resize",
            borderRadius: 4,
            backgroundColor: isResizing
              ? "rgba(24, 144, 255, 0.2)"
              : "transparent",
            transition: "background-color 0.2s",
          }}
          title={props.resizeHandleTitle ?? "拖拽调整高度，双击恢复默认"}
          onMouseEnter={(e) => {
            if (!isResizing)
              e.currentTarget.style.backgroundColor = "rgba(24, 144, 255, 0.1)";
          }}
          onMouseLeave={(e) => {
            if (!isResizing)
              e.currentTarget.style.backgroundColor = "transparent";
          }}
        />
      )}

      {/* 输入区域 */}
      <div style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
        <div
          ref={inputContainerRef}
          style={{
            flex: 1,
            height: resolvedInputHeight,
            minHeight: resolvedInputHeight,
          }}
        >
          <TextArea
            ref={textAreaRef}
            value={messageText}
            onChange={handleInputChange}
            onKeyDown={handleKeyPressEvent}
            onPaste={handlePasteEvent}
            onCompositionStart={handleCompositionStart}
            onCompositionEnd={handleCompositionEnd}
            placeholder={getPlaceholder()}
            autoSize={false}
            style={{
              height: "100%",
              resize: "none",
              border: "none",
              boxShadow: "none",
              fontSize: 14,
            }}
          />
        </div>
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
