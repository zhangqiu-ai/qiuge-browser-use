import { memo } from "react";
import { Space, Button } from "antd";
import {
  SmileOutlined,
  PictureOutlined,
  FileOutlined,
  AudioOutlined,
  LinkOutlined,
} from "@ant-design/icons";

interface ToolbarProps {
  handleImageButtonClick: () => void;
  handleFileButtonClick: () => void;
  handleReferenceButtonClick: () => void;
}

export const Toolbar = memo<ToolbarProps>(
  ({
    handleImageButtonClick,
    handleFileButtonClick,
    handleReferenceButtonClick,
  }) => {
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
            icon={<PictureOutlined />}
            onClick={handleImageButtonClick}
            style={{ color: "#999" }}
            title="选择图片（支持多选）"
          />
          <Button
            type="text"
            icon={<FileOutlined />}
            onClick={handleFileButtonClick}
            style={{ color: "#999" }}
            title="选择文件（支持多选）"
          />
          <Button
            type="text"
            icon={<LinkOutlined />}
            onClick={handleReferenceButtonClick}
            style={{ color: "#999" }}
            title="引用数据"
          />
          <Button
            type="text"
            icon={<AudioOutlined />}
            style={{ color: "#999" }}
          />
        </Space>
      </div>
    );
  },
);
