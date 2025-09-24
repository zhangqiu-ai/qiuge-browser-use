import { useState, useRef } from "react";
import { Upload, Button, message as antdMessage } from "antd";
import {
  PaperClipOutlined,
  LoadingOutlined,
  PlusOutlined,
  InboxOutlined,
} from "@ant-design/icons";
import type { UploadFile, UploadProps } from "antd";
import { chatApi } from "../../api/slice/chat";

export interface FileUploadProps {
  onUploadSuccess: (fileInfo: {
    file_url: string;
    file_name: string;
    file_size: number;
    file_type: string;
  }) => void;
  onUploadError?: (error: string) => void;
  accept?: string;
  maxSize?: number; // MB
  children?: React.ReactNode;
  style?: React.CSSProperties;
  className?: string;
  multiple?: boolean;
  listType?: "text" | "picture" | "picture-card";
  showUploadList?: boolean;
}

export const FileUpload: React.FC<FileUploadProps> = ({
  onUploadSuccess,
  onUploadError,
  accept = "*",
  maxSize = 100, // 100MB
  children,
  style,
  className,
  multiple = false,
  listType = "text",
  showUploadList = true,
}) => {
  const [uploading, setUploading] = useState(false);
  const [fileList, setFileList] = useState<UploadFile[]>([]);

  const handleUpload = async (file: File): Promise<boolean> => {
    try {
      setUploading(true);

      // 检查文件大小
      if (file.size > maxSize * 1024 * 1024) {
        antdMessage.error(`文件大小不能超过 ${maxSize}MB`);
        onUploadError?.(`文件大小不能超过 ${maxSize}MB`);
        return false;
      }

      // 上传文件
      const response = await chatApi.messages.uploadFile(file);

      // 成功回调
      onUploadSuccess(response.data);
      antdMessage.success("文件上传成功");

      return true;
    } catch (error) {
      console.error("文件上传失败:", error);
      const errorMsg = error instanceof Error ? error.message : "文件上传失败";
      antdMessage.error(errorMsg);
      onUploadError?.(errorMsg);
      return false;
    } finally {
      setUploading(false);
    }
  };

  const uploadProps: UploadProps = {
    name: "file",
    multiple,
    accept,
    fileList,
    listType,
    showUploadList,
    beforeUpload: (file) => {
      // 不使用 antd 的默认上传，而是使用自定义上传
      handleUpload(file);
      return false; // 阻止默认上传
    },
    onChange: (info) => {
      setFileList(info.fileList);
    },
    onRemove: (file) => {
      setFileList(fileList.filter((item) => item.uid !== file.uid));
    },
  };

  if (children) {
    return (
      <Upload {...uploadProps} style={style} className={className}>
        {children}
      </Upload>
    );
  }

  // 默认的上传按钮
  if (listType === "picture-card") {
    return (
      <Upload {...uploadProps} style={style} className={className}>
        <div>
          {uploading ? <LoadingOutlined /> : <PlusOutlined />}
          <div style={{ marginTop: 8 }}>上传</div>
        </div>
      </Upload>
    );
  }

  return (
    <Upload.Dragger {...uploadProps} style={style} className={className}>
      <p className="ant-upload-drag-icon">
        {uploading ? <LoadingOutlined /> : <InboxOutlined />}
      </p>
      <p className="ant-upload-text">点击或拖拽文件到此区域上传</p>
      <p className="ant-upload-hint">
        支持单个或批量上传，文件大小不超过 {maxSize}MB
      </p>
    </Upload.Dragger>
  );
};

// 快速文件上传按钮组件
export const QuickFileUpload: React.FC<{
  onUploadSuccess: FileUploadProps["onUploadSuccess"];
  accept?: string;
  icon?: React.ReactNode;
  loading?: boolean;
}> = ({
  onUploadSuccess,
  accept = "*",
  icon = <PaperClipOutlined />,
  loading = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const handleClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      setUploading(true);

      // 检查文件大小 (100MB)
      if (file.size > 100 * 1024 * 1024) {
        antdMessage.error("文件大小不能超过 100MB");
        return;
      }

      // 上传文件
      const response = await chatApi.messages.uploadFile(file);
      onUploadSuccess(response.data);
      antdMessage.success("文件上传成功");
    } catch (error) {
      console.error("文件上传失败:", error);
      antdMessage.error("文件上传失败");
    } finally {
      setUploading(false);
      // 清空 input 值，允许重复上传同一文件
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  return (
    <>
      <Button
        type="text"
        icon={uploading || loading ? <LoadingOutlined /> : icon}
        onClick={handleClick}
        loading={uploading || loading}
        style={{ color: "#999" }}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept={accept}
        style={{ display: "none" }}
        onChange={handleFileChange}
      />
    </>
  );
};

export default FileUpload;
