import { getEnvironment } from "./getEnvironment";

interface BuildImageSrcParams {
  img?: {
    url?: string;
    base64?: string;
    path?: string;
  } | null;
  apiBaseUrl?: string;
  token?: string;
  path?: string;
}

export const buildImageSrc = ({
  img,
  apiBaseUrl,
  token,
  path,
}: BuildImageSrcParams): string => {
  try {
    if (!img) return "";

    const fallbackBaseUrl = getEnvironment.getUrl() || "";
    const resolvedBaseUrl = apiBaseUrl || fallbackBaseUrl;
    const normalizedBaseUrl = resolvedBaseUrl
      ? resolvedBaseUrl.replace(/\/$/, "")
      : "";
    const resolvedToken = (() => {
      if (typeof window === "undefined") return token || "";
      try {
        const raw = localStorage.getItem("auth-storage");
        if (!raw) return token || "";
        const parsed = JSON.parse(raw);
        return parsed?.state?.token || token || "";
      } catch {
        return token || "";
      }
    })();
    const normalizeUrl = (url: string) => {
      if (!url) return "";
      if (url.startsWith("http")) return url;
      if (!normalizedBaseUrl) return url;
      return `${normalizedBaseUrl}${url}`;
    };

    let rawUrl = "";

    if (img.url) {
      rawUrl = normalizeUrl(img.url);
    } else if (path && img.path) {
      rawUrl = normalizeUrl(path);
    }

    if (rawUrl) {
      if (!resolvedToken) return rawUrl;
      const sep = rawUrl.includes("?") ? "&" : "?";
      return `${rawUrl}${sep}token=${encodeURIComponent(resolvedToken)}`;
    }

    if (img.base64) {
      return img.base64.startsWith("data:")
        ? img.base64
        : `data:image/jpeg;base64,${img.base64}`;
    }

    return "";
  } catch (error) {
    console.warn("[buildImageSrc] Failed to build image src:", error);
    return "";
  }
};
