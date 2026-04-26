import { memo, useEffect, useRef, useState } from "react";
import { Button, Input } from "antd";
import { SendOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";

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

const isLegacyProps = (
  props: MessageInputProps,
): props is LegacyMessageInputProps => {
  return "messageText" in props;
};

export const MessageInput = memo<MessageInputProps>((props) => {
  const { t } = useTranslation();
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

  const getText = () => {
    if (isLegacyProps(props)) {
      return props.messageText;
    }
    return props.value;
  };

  const setText = (text: string) => {
    if (isLegacyProps(props)) {
      props.setMessageText(text);
      return;
    }
    props.onChange(text);
  };

  const getPendingCounts = () => {
    if (isLegacyProps(props)) {
      return {
        files: props.pendingFilesLength,
        folders: props.pendingFoldersLength || 0,
        references: props.pendingReferencesLength,
      };
    }

    return {
      files: props.pendingFilesLength || 0,
      folders: props.pendingFoldersLength || 0,
      references: props.pendingReferencesLength || 0,
    };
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

  const handleSendClick = async () => {
    if (isLegacyProps(props)) {
      await props.handleSend();
      return;
    }
    props.onSend(messageText);
  };

  const handleKeyPressEvent = (e: React.KeyboardEvent) => {
    if (isLegacyProps(props)) {
      props.handleKeyPress(e);
      return;
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSendClick();
    }
  };

  const handlePasteEvent = async (e: React.ClipboardEvent) => {
    if (isLegacyProps(props)) {
      await props.handlePaste(e);
    }
  };

  const handleCompositionStart = () => {
    if (isLegacyProps(props)) {
      props.setIsComposing(true);
      return;
    }
    props.onComposingChange?.(true);
  };

  const handleCompositionEnd = () => {
    if (isLegacyProps(props)) {
      props.setIsComposing(false);
      return;
    }
    props.onComposingChange?.(false);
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
    <div className="my-chat-input">
      {!props.hideResizeHandle && (
        <div
          onMouseDown={props.onResizeHandleMouseDown ?? startResizing}
          onDoubleClick={props.onResizeHandleDoubleClick ?? resetInputHeight}
          className={`my-chat-composer-resize${isResizing ? " is-active" : ""}`}
          title={props.resizeHandleTitle ?? t("myChat.resizeInput")}
        />
      )}

      <div className="my-chat-input__row">
        <div
          ref={inputContainerRef}
          className="my-chat-input__field"
          style={{
            height: resolvedInputHeight,
            minHeight: resolvedInputHeight,
          }}
        >
          <TextArea
            ref={textAreaRef}
            value={messageText}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyPressEvent}
            onPaste={handlePasteEvent}
            onCompositionStart={handleCompositionStart}
            onCompositionEnd={handleCompositionEnd}
            placeholder={
              isLegacyProps(props)
                ? t("myChat.inputPlaceholder")
                : props.placeholder || t("myChat.inputPlaceholder")
            }
            autoSize={false}
            style={{
              height: "100%",
              resize: "none",
              border: "none",
              boxShadow: "none",
            }}
          />
        </div>

        <Button
          type="primary"
          icon={<SendOutlined />}
          onClick={() => void handleSendClick()}
          disabled={!hasContent}
          className="my-chat-send-button"
        >
          {t("common.actions.send")}
        </Button>
      </div>

      <div className="my-chat-input__footer">{t("myChat.inputHint")}</div>
    </div>
  );
});
