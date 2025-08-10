import { useState, useEffect, memo } from "react";
import { Upload, Modal } from "antd";
import type { UploadFile, UploadProps } from "antd/es/upload/interface";
import { PersonalTaskImage } from "../api/slice/personal-task/types";

interface ImageListUploaderProps {
  value?: PersonalTaskImage[];
  onChange?: (value: PersonalTaskImage[]) => void;
  max?: number;
}

const fileToBase64 = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (error) => reject(error);
  });

// 确保组件能正确接收表单的 value 和 onChange
const ImageListUploaderComponent = ({
  value = [],
  onChange,
  max = 12,
}: ImageListUploaderProps) => {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewImage, setPreviewImage] = useState("");
  const [fileList, setFileList] = useState<UploadFile[]>([]);

  console.log("🔄 ImageListUploader props:", { value, onChange: !!onChange });

  useEffect(() => {
    console.log("🔄 ImageListUploader value changed:", value);
    // 从 value 生成 fileList
    if (value && value.length > 0) {
      const list: UploadFile[] = value.map((img, idx) => ({
        uid: `img-${idx}-${Date.now()}`,
        name: img.name || `image_${idx + 1}`,
        status: "done" as const,
        url: img.base64,
        thumbUrl: img.base64,
        type: img.type,
        size: img.size,
      }));
      console.log("🔄 Updating fileList from value:", list);
      setFileList(list);
    } else if ((!value || value.length === 0) && fileList.length > 0) {
      // 当value为空时，清空fileList
      console.log("🗑️ Clearing fileList");
      setFileList([]);
    }
  }, [value, value?.length, fileList.length]);

  const handlePreview: UploadProps["onPreview"] = async (file) => {
    setPreviewImage((file.url || file.thumbUrl) as string);
    setPreviewOpen(true);
  };

  const handleChange: UploadProps["onChange"] = async ({
    file,
    fileList: newFileList,
  }) => {
    console.log("📤 Image upload change:", file.name, file.status);
    console.log("🔗 onChange available:", !!onChange);
    console.log("📋 Current value length:", (value || []).length);

    // 始终更新展示用 fileList
    setFileList(newFileList);

    const currentImages = Array.isArray(value) ? value : [];

    // 1) 处理新增文件：在最新的 fileList 中找出带有 originFileObj 且尚未在 currentImages 中的文件
    const newlyAddedFiles = newFileList.filter((f) => {
      // 仅处理有原始文件对象的条目
      const hasOrigin = !!(f as any).originFileObj;
      if (!hasOrigin) return false;
      // 通过名称+大小去重（名称可能重复，用大小辅助）
      const exists = currentImages.some(
        (img) => img.name === f.name && (img.size || 0) === (f.size || 0),
      );
      return !exists;
    }) as Array<UploadFile & { originFileObj: File }>;

    if (newlyAddedFiles.length > 0) {
      try {
        const converted = await Promise.all(
          newlyAddedFiles.map(async (f) => {
            const base64 = await fileToBase64(f.originFileObj);
            return {
              name: f.name,
              base64,
              type: f.type || "image/jpeg",
              size: f.size || 0,
              upload_time: new Date().toISOString(),
            } as PersonalTaskImage;
          }),
        );
        const updated = [...currentImages, ...converted];
        console.log(
          "✅ Converted images count:",
          converted.length,
          "→ Updated length:",
          updated.length,
        );
        onChange?.(updated);
        return;
      } catch (err) {
        console.error("❌ Failed converting newly added files:", err);
      }
    }

    // 2) 处理删除：根据新的 fileList 过滤保留项
    if (file.status === "removed") {
      const remaining = currentImages.filter((img) =>
        newFileList.some(
          (f) =>
            f.name === img.name &&
            (f.size || 0) === (img.size || 0) &&
            f.status !== "removed",
        ),
      );
      console.log("🗑️ File removed → remaining length:", remaining.length);
      onChange?.(remaining);
    }
  };

  return (
    <>
      <Upload
        listType="picture-card"
        fileList={fileList}
        onPreview={handlePreview}
        onChange={handleChange}
        multiple
        maxCount={max}
        beforeUpload={() => false}
        accept="image/*"
      >
        {fileList.length >= max ? null : "+ 上传"}
      </Upload>
      <Modal
        open={previewOpen}
        footer={null}
        onCancel={() => setPreviewOpen(false)}
      >
        <img alt="preview" style={{ width: "100%" }} src={previewImage} />
      </Modal>
    </>
  );
};

// 使用 memo 包装组件并正确导出
export const ImageListUploader = memo(ImageListUploaderComponent);
ImageListUploader.displayName = "ImageListUploader";
