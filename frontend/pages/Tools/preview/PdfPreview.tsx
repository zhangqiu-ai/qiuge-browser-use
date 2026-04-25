import { useEffect, useRef, useState } from "react";
import {
  ExclamationCircleFilled,
  LeftOutlined,
  LoadingOutlined,
  MinusOutlined,
  PlusOutlined,
  RightOutlined,
} from "@ant-design/icons";
import {
  getDocument,
  GlobalWorkerOptions,
  type PDFDocumentLoadingTask,
  type PDFDocumentProxy,
} from "pdfjs-dist";
import {
  EventBus,
  PDFLinkService,
  PDFViewer,
} from "pdfjs-dist/web/pdf_viewer.mjs";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import "pdfjs-dist/web/pdf_viewer.css";

GlobalWorkerOptions.workerSrc = workerUrl;

type PdfPreviewProps = {
  previewUrl: string;
  labels: {
    loading: string;
    failed: string;
    previousPage: string;
    nextPage: string;
    zoomIn: string;
    zoomOut: string;
    page: string;
  };
};

export const PdfPreview = ({ previewUrl, labels }: PdfPreviewProps) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<HTMLDivElement | null>(null);
  const viewerInstanceRef = useRef<PDFViewer | null>(null);
  const pdfDocumentRef = useRef<PDFDocumentProxy | null>(null);
  const loadingTaskRef = useRef<PDFDocumentLoadingTask | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageCount, setPageCount] = useState(0);
  const [scalePercent, setScalePercent] = useState(100);

  useEffect(() => {
    let cancelled = false;
    const container = containerRef.current;
    const viewerElement = viewerRef.current;

    if (!container || !viewerElement) {
      return;
    }

    const eventBus = new EventBus();
    const linkService = new PDFLinkService({
      eventBus,
      externalLinkTarget: 2,
    });
    const pdfViewer = new PDFViewer({
      container,
      viewer: viewerElement,
      eventBus,
      linkService,
      textLayerMode: 1,
      removePageBorders: true,
    });
    viewerInstanceRef.current = pdfViewer;
    linkService.setViewer(pdfViewer);

    const onPagesInit = () => {
      pdfViewer.currentScaleValue = "page-width";
      setScalePercent(Math.round(pdfViewer.currentScale * 100));
      setPageCount(pdfViewer.pagesCount);
      setCurrentPage(pdfViewer.currentPageNumber);
      setIsLoading(false);
    };

    const onPageChanging = (event: { pageNumber: number }) => {
      setCurrentPage(event.pageNumber);
    };

    const onScaleChanging = (event: { scale: number }) => {
      setScalePercent(Math.round(event.scale * 100));
    };

    eventBus.on("pagesinit", onPagesInit);
    eventBus.on("pagechanging", onPageChanging);
    eventBus.on("scalechanging", onScaleChanging);

    const loadPdf = async () => {
      setIsLoading(true);
      setError("");
      setCurrentPage(1);
      setPageCount(0);
      setScalePercent(100);

      try {
        const loadingTask = getDocument({
          url: previewUrl,
          isOffscreenCanvasSupported: false,
          canvasMaxAreaInBytes: 64 * 1024 * 1024,
          stopAtErrors: true,
          disableFontFace: false,
          disableAutoFetch: true,
          enableHWA: false,
          useWasm: false,
        });
        loadingTaskRef.current = loadingTask;
        const pdfDocument = await loadingTask.promise;
        if (cancelled) {
          await loadingTask.destroy();
          return;
        }
        pdfDocumentRef.current = pdfDocument;
        pdfViewer.setDocument(pdfDocument);
        linkService.setDocument(pdfDocument, null);
      } catch (nextError) {
        if (!cancelled) {
          setError(
            nextError instanceof Error ? nextError.message : labels.failed,
          );
          setIsLoading(false);
        }
      }
    };

    void loadPdf();

    return () => {
      cancelled = true;
      eventBus.off("pagesinit", onPagesInit);
      eventBus.off("pagechanging", onPageChanging);
      eventBus.off("scalechanging", onScaleChanging);
      pdfViewer.cleanup();
      const loadingTask = loadingTaskRef.current;
      loadingTaskRef.current = null;
      void loadingTask?.destroy();
      pdfDocumentRef.current = null;
      viewerInstanceRef.current = null;
      viewerElement.innerHTML = "";
    };
  }, [labels.failed, previewUrl]);

  if (isLoading) {
    return (
      <div className="tools-proto-preview__placeholder">
        <LoadingOutlined />
        <p>{labels.loading}</p>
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
    <div className="tools-proto-preview__pdf-shell">
      <div className="tools-proto-preview__pdf-toolbar">
        <div className="tools-proto-preview__pdf-controls">
          <button
            type="button"
            className="tools-proto-icon-button"
            onClick={() => {
              if (!viewerInstanceRef.current) {
                return;
              }
              viewerInstanceRef.current.currentPageNumber = Math.max(
                1,
                viewerInstanceRef.current.currentPageNumber - 1,
              );
            }}
            disabled={currentPage <= 1}
            aria-label={labels.previousPage}
          >
            <LeftOutlined />
          </button>
          <span className="tools-proto-preview__pdf-page">
            {labels.page}: {currentPage} / {pageCount}
          </span>
          <button
            type="button"
            className="tools-proto-icon-button"
            onClick={() => {
              if (!viewerInstanceRef.current) {
                return;
              }
              viewerInstanceRef.current.currentPageNumber = Math.min(
                pageCount,
                viewerInstanceRef.current.currentPageNumber + 1,
              );
            }}
            disabled={currentPage >= pageCount}
            aria-label={labels.nextPage}
          >
            <RightOutlined />
          </button>
        </div>
        <div className="tools-proto-preview__pdf-controls">
          <button
            type="button"
            className="tools-proto-icon-button"
            onClick={() => {
              if (!viewerInstanceRef.current) {
                return;
              }
              viewerInstanceRef.current.currentScale *= 0.9;
            }}
            aria-label={labels.zoomOut}
          >
            <MinusOutlined />
          </button>
          <span className="tools-proto-preview__pdf-page">{scalePercent}%</span>
          <button
            type="button"
            className="tools-proto-icon-button"
            onClick={() => {
              if (!viewerInstanceRef.current) {
                return;
              }
              viewerInstanceRef.current.currentScale *= 1.1;
            }}
            aria-label={labels.zoomIn}
          >
            <PlusOutlined />
          </button>
        </div>
      </div>
      <div ref={containerRef} className="tools-proto-preview__pdf-container">
        <div ref={viewerRef} className="pdfViewer" />
      </div>
    </div>
  );
};
