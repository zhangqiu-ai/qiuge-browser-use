/**
 * 文件下载工具
 * 支持带认证的文件下载
 */

import { myAxios } from "./myAxios";

export interface FileDownloadOptions {
  /** 文件名，用于下载时的文件名 */
  filename?: string;
  /** 是否在新窗口打开（用于预览） */
  openInNewTab?: boolean;
  /** 下载进度回调 */
  onProgress?: (progress: number) => void;
}

/**
 * 下载文件
 * @param url 文件URL
 * @param options 下载选项
 */
export const downloadFile = async (
  url: string,
  options: FileDownloadOptions = {},
): Promise<void> => {
  try {
    const { filename, openInNewTab = false, onProgress } = options;

    // 如果是外部URL或已经包含完整协议，直接使用
    if (url.startsWith("http://") || url.startsWith("https://")) {
      if (openInNewTab) {
        window.open(url, "_blank");
      } else {
        // 对于外部URL，直接创建下载链接
        const link = document.createElement("a");
        link.href = url;
        if (filename) {
          link.download = filename;
        }
        link.target = "_blank";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
      return;
    }

    // 对于内部API URL，使用认证请求
    const response = await myAxios.get(url, {
      responseType: "blob",
      onDownloadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const progress = Math.round(
            (progressEvent.loaded * 100) / progressEvent.total,
          );
          onProgress(progress);
        }
      },
    });

    // 获取文件名
    let downloadFilename = filename;
    if (!downloadFilename) {
      // 尝试从响应头获取文件名
      const contentDisposition = response.headers["content-disposition"];
      if (contentDisposition) {
        const matches = /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/.exec(
          contentDisposition,
        );
        if (matches && matches[1]) {
          downloadFilename = matches[1].replace(/['"]/g, "");
        }
      }

      // 如果还是没有文件名，从URL中提取
      if (!downloadFilename) {
        const urlParts = url.split("/");
        const lastPart = urlParts[urlParts.length - 1];
        downloadFilename = lastPart.split("?")[0] || "download";
      }
    }

    // 创建Blob URL
    const blob = new Blob([response.data], {
      type: response.headers["content-type"] || "application/octet-stream",
    });

    if (openInNewTab && blob.type.startsWith("image/")) {
      // 对于图片，在新窗口预览
      const blobUrl = URL.createObjectURL(blob);
      window.open(blobUrl, "_blank");
      // 延迟释放URL，给浏览器时间加载
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
    } else {
      // 下载文件
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = downloadFilename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
    }
  } catch (error) {
    console.error("文件下载失败:", error);
    throw new Error("文件下载失败");
  }
};

/**
 * 预览文件（在新窗口打开）
 * @param url 文件URL
 * @param filename 文件名
 */
export const previewFile = (url: string, filename?: string): void => {
  downloadFile(url, { filename, openInNewTab: true });
};

/**
 * 获取文件预览URL（用于在组件中显示）
 * @param url 原始URL
 * @returns 处理后的URL
 */
export const getFilePreviewUrl = (url: string): string => {
  // 如果是外部URL，直接返回
  if (url.startsWith("http://") || url.startsWith("https://")) {
    return url;
  }

  // 对于内部URL，需要确保包含认证信息
  // 这里我们返回原URL，让浏览器在请求时通过cookies发送认证信息
  return url;
};

/**
 * 检查文件是否可以在浏览器中预览
 * @param mimeType 文件MIME类型
 * @param filename 文件名
 * @returns 是否可预览
 */
export const isPreviewableFile = (
  mimeType?: string,
  filename?: string,
): boolean => {
  if (!mimeType && !filename) return false;

  // 通过MIME类型判断
  if (mimeType) {
    const previewableMimeTypes = [
      "image/jpeg",
      "image/jpg",
      "image/png",
      "image/gif",
      "image/webp",
      "image/svg+xml",
      "application/pdf",
      "text/plain",
      "text/html",
      "text/css",
      "text/javascript",
      "application/json",
      "application/xml",
    ];

    if (previewableMimeTypes.includes(mimeType)) {
      return true;
    }

    // 检查是否为文本类型
    if (mimeType.startsWith("text/") || mimeType.startsWith("image/")) {
      return true;
    }
  }

  // 通过文件扩展名判断
  if (filename) {
    const ext = filename.toLowerCase().split(".").pop();
    const previewableExtensions = [
      "jpg",
      "jpeg",
      "png",
      "gif",
      "webp",
      "svg",
      "pdf",
      "txt",
      "html",
      "css",
      "js",
      "json",
      "xml",
      "md",
    ];

    if (ext && previewableExtensions.includes(ext)) {
      return true;
    }
  }

  return false;
};
