import { useState, useEffect, memo, useRef, useCallback } from "react";
import { Upload, Modal, message } from "antd";
import type { UploadFile, UploadProps } from "antd/es/upload/interface";
import { JobTaskImage } from "../api/slice/job-task/types";
import { getEnvironment } from "../common/utils/slice/getEnvironment";
import { useAuthStore } from "../stores/slice/useAuthStore";
import { myAxios } from "../common/utils";

// 通用图片类型接口
interface BaseImage {
  name: string;
  base64?: string;
  url?: string;
  type: string;
  size: number;
  upload_time?: string;
}

interface ImageListUploaderProps<T extends BaseImage = JobTaskImage> {
  value?: T[];
  onChange?: (value: T[]) => void;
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
const ImageListUploaderComponent = <T extends BaseImage = JobTaskImage>({
  value = [],
  onChange,
  max = 12,
}: ImageListUploaderProps<T>) => {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewImage, setPreviewImage] = useState("");
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const tokenFromStore = useAuthStore((state) => state.token);
  const token =
    tokenFromStore ||
    (() => {
      try {
        const raw = localStorage.getItem("auth-storage");
        if (!raw) return "";
        const parsed = JSON.parse(raw);
        return parsed?.state?.token || "";
      } catch {
        return "";
      }
    })();

  const apiBaseUrl = (() => {
    const axiosBase = myAxios.defaults.baseURL;
    const envBase = getEnvironment.getUrl();
    const winBase =
      typeof window !== "undefined" ? window.location.origin : undefined;
    const base = axiosBase || envBase || winBase || "";
    return base.replace(/\/$/, "");
  })();

  const buildImageUrl = useCallback(
    (img: BaseImage) => {
      if (!img) return undefined;
      const rawUrl = img.url
        ? img.url.startsWith("http")
          ? img.url
          : `${apiBaseUrl}${img.url}`
        : img.base64;
      if (!rawUrl) return undefined;
      if (img.url && token) {
        const sep = rawUrl.includes("?") ? "&" : "?";
        return `${rawUrl}${sep}token=${token}`;
      }
      return rawUrl;
    },
    [apiBaseUrl, token],
  );

  useEffect(() => {
    // 从 value 生成 fileList
    if (value && value.length > 0) {
      const list: UploadFile[] = value.map((img, idx) => ({
        uid: `img-${idx}-${Date.now()}`,
        name: img.name || `image_${idx + 1}`,
        status: "done" as const,
        url: buildImageUrl(img),
        thumbUrl: buildImageUrl(img),
        type: img.type,
        size: img.size,
      }));
      setFileList(list);
    } else if ((!value || value.length === 0) && fileList.length > 0) {
      // 当value为空时，清空fileList
      setFileList([]);
    }
  }, [value, value?.length, fileList.length, buildImageUrl]);

  const handlePreview: UploadProps["onPreview"] = async (file) => {
    setPreviewImage((file.url || file.thumbUrl) as string);
    setPreviewOpen(true);
  };

  // 处理粘贴事件
  const handlePaste = useCallback(
    async (event: ClipboardEvent) => {
      const items = event.clipboardData?.items;
      if (!items) return;

      // 检查是否已达到最大数量
      if (fileList.length >= max) {
        message.warning(`最多只能上传 ${max} 张图片`);
        return;
      }

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.startsWith("image/")) {
          event.preventDefault();

          const file = item.getAsFile();
          if (!file) continue;

          try {
            // 转换为base64
            const base64 = await fileToBase64(file);
            const newImage = {
              name: `粘贴图片_${Date.now()}.${file.type.split("/")[1] || "png"}`,
              base64,
              type: file.type,
              size: file.size,
              upload_time: new Date().toISOString(),
            } as T;

            // 添加到现有图片列表
            const currentImages = Array.isArray(value) ? value : [];
            const updated = [...currentImages, newImage];
            onChange?.(updated);

            message.success("图片粘贴成功");
          } catch (error) {
            console.error("粘贴图片失败:", error);
            message.error("图片粘贴失败");
          }
        }
      }
    },
    [fileList.length, max, value, onChange],
  );

  // 添加粘贴事件监听
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.addEventListener("paste", handlePaste);
    return () => {
      container.removeEventListener("paste", handlePaste);
    };
  }, [handlePaste]);

  const handleChange: UploadProps["onChange"] = async ({
    file,
    fileList: newFileList,
  }) => {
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
            } as T;
          }),
        );
        const updated = [...currentImages, ...converted];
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
            f.status !== "removed" &&
            ((f.size || 0) === (img.size || 0) || f.url === img.url),
        ),
      );
      console.log("🗑️ File removed → remaining length:", remaining.length);
      onChange?.(remaining);
    }
  };

  return (
    <div ref={containerRef} style={{ position: "relative" }}>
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
        {fileList.length >= max ? null : (
          <div style={{ textAlign: "center" }}>
            <div>+ 上传</div>
            <div style={{ fontSize: "12px", color: "#999", marginTop: "4px" }}>
              或按 Ctrl+V 粘贴
            </div>
          </div>
        )}
      </Upload>
      <Modal
        open={previewOpen}
        footer={null}
        onCancel={() => setPreviewOpen(false)}
      >
        <img alt="preview" style={{ width: "100%" }} src={previewImage} />
      </Modal>
    </div>
  );
};

// 使用 memo 包装组件并正确导出
const MemoizedImageListUploader = memo(ImageListUploaderComponent);
(MemoizedImageListUploader as any).displayName = "ImageListUploader";
export const ImageListUploader = MemoizedImageListUploader;
