import { memo } from "react";
import { Space, Button } from "antd";
import { SmileOutlined, FileOutlined, LinkOutlined } from "@ant-design/icons";

// 旧版本的接口（用于 ChatWindow）
interface LegacyToolbarProps {
  handleImageButtonClick: () => void;
  handleFileButtonClick: () => void;
  handleReferenceButtonClick: () => void;
}

// 新版本的接口（用于 UnifiedChatWindow）
interface NewToolbarProps {
  onFileSelect: (files: File[]) => void;
  onAddReference: () => void;
}

type ToolbarProps = LegacyToolbarProps | NewToolbarProps;

// 类型保护函数
const isLegacyProps = (props: ToolbarProps): props is LegacyToolbarProps => {
  return "handleImageButtonClick" in props;
};

export const Toolbar = memo<ToolbarProps>((props) => {
  // 处理文件选择
  const handleFileClick = () => {
    if (isLegacyProps(props)) {
      props.handleFileButtonClick();
    } else {
      const input = document.createElement("input");
      input.type = "file";
      input.multiple = true;
      input.onchange = (e) => {
        const files = (e.target as HTMLInputElement).files;
        if (files) props.onFileSelect(Array.from(files));
      };
      input.click();
    }
  };

  // 处理引用选择
  const handleReferenceClick = () => {
    if (isLegacyProps(props)) {
      props.handleReferenceButtonClick();
    } else {
      props.onAddReference();
    }
  };
  return (
    <div
      style={{
        padding: "8px 20px",
        borderBottom: "1px solid #f0f0f0",
        display: "flex",
        alignItems: "center",
      }}
    >
      <Space size={16}>
        <Button
          type="text"
          icon={<SmileOutlined />}
          style={{ color: "#999" }}
        />
        <Button
          type="text"
          icon={<FileOutlined />}
          onClick={handleFileClick}
          style={{ color: "#999" }}
          title="选择文件/图片（支持多选）"
        />
        <Button
          type="text"
          icon={<LinkOutlined />}
          onClick={handleReferenceClick}
          style={{ color: "#999" }}
          title="引用数据"
        />
      </Space>
    </div>
  );
});
