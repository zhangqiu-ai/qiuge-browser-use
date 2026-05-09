import { useEffect, useRef, useState } from "react";
import {
  ExclamationCircleFilled,
  FileTextFilled,
  LoadingOutlined,
} from "@ant-design/icons";

type DocxPreviewProps = {
  previewUrl: string;
  loadingText: string;
  emptyText: string;
  failedText: string;
};

export const DocxPreview = ({
  previewUrl,
  loadingText,
  emptyText,
  failedText,
}: DocxPreviewProps) => {
  const bodyContainerRef = useRef<HTMLDivElement | null>(null);
  const styleContainerRef = useRef<HTMLDivElement | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [hasContent, setHasContent] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const bodyContainer = bodyContainerRef.current;
    const styleContainer = styleContainerRef.current;
    const revokeObjectUrls = (target: HTMLElement | null) => {
      if (!target) {
        return;
      }

      const objectUrls = new Set<string>();
      const objectUrlPattern = /blob:[^"')\s]+/g;

      target.querySelectorAll<HTMLElement>("[src], [href]").forEach((node) => {
        const src = node.getAttribute("src");
        const href = node.getAttribute("href");
        if (src?.startsWith("blob:")) {
          objectUrls.add(src);
        }
        if (href?.startsWith("blob:")) {
          objectUrls.add(href);
        }
      });

      for (const match of target.innerHTML.match(objectUrlPattern) || []) {
        objectUrls.add(match);
      }

      for (const objectUrl of objectUrls) {
        try {
          URL.revokeObjectURL(objectUrl);
        } catch {
          // ignore invalid object URLs during cleanup
        }
      }
    };

    const loadDocument = async () => {
      setIsLoading(true);
      setError("");
      setHasContent(false);

      try {
        const { renderAsync } = await import("docx-preview");
        const response = await fetch(previewUrl);
        if (!response.ok) {
          throw new Error(`Failed to fetch document: ${response.status}`);
        }
        const blob = await response.blob();
        if (!bodyContainer) {
          return;
        }
        bodyContainer.innerHTML = "";
        if (styleContainer) {
          styleContainer.innerHTML = "";
        }
        await renderAsync(blob, bodyContainer, styleContainer || undefined, {
          className: "tools-proto-docx",
          inWrapper: true,
          breakPages: true,
          useBase64URL: false,
          renderFootnotes: true,
          renderEndnotes: true,
          renderHeaders: true,
          renderFooters: true,
          renderAltChunks: true,
        });
        if (!cancelled) {
          setHasContent(Boolean(bodyContainer.textContent?.trim()));
        }
      } catch (nextError) {
        if (!cancelled) {
          setError(nextError instanceof Error ? nextError.message : failedText);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void loadDocument();

    return () => {
      cancelled = true;
      revokeObjectUrls(bodyContainer);
      revokeObjectUrls(styleContainer);
      if (bodyContainer) {
        bodyContainer.innerHTML = "";
      }
      if (styleContainer) {
        styleContainer.innerHTML = "";
      }
    };
  }, [failedText, previewUrl]);

  if (isLoading) {
    return (
      <div className="tools-proto-preview__placeholder">
        <LoadingOutlined />
        <p>{loadingText}</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="tools-proto-preview__placeholder">
        <ExclamationCircleFilled />
        <p>{error}</p>
      </div>
    );
  }

  return (
    <div className="tools-proto-preview__document-shell tools-proto-preview__docx-shell">
      <div ref={styleContainerRef} />
      <div
        ref={bodyContainerRef}
        className="tools-proto-preview__document-content tools-proto-preview__docx-content"
      />
      {!hasContent ? (
        <div className="tools-proto-preview__placeholder">
          <FileTextFilled />
          <p>{emptyText}</p>
        </div>
      ) : null}
    </div>
  );
};
