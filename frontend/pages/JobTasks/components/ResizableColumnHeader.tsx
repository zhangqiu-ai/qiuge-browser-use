import React, { useState, useCallback, memo, useRef } from "react";

interface ResizableColumnHeaderProps {
  title: React.ReactNode;
  width: number;
  minWidth?: number;
  maxWidth?: number;
  onWidthChange: (width: number) => void;
  children?: React.ReactNode;
}

export const ResizableColumnHeader = memo(
  ({
    title,
    width,
    minWidth = 20,
    maxWidth = 400,
    onWidthChange,
    children,
  }: ResizableColumnHeaderProps) => {
    const [isResizing, setIsResizing] = useState(false);
    const [isHovering, setIsHovering] = useState(false);

    // Keep original width for double-click reset
    const initialWidthRef = useRef<number>(width);
    const rafIdRef = useRef<number | null>(null);
    const pendingWidthRef = useRef<number | null>(null);
    const guideRef = useRef<HTMLDivElement | null>(null);

    const removeGuide = useCallback(() => {
      if (guideRef.current && guideRef.current.parentNode) {
        guideRef.current.parentNode.removeChild(guideRef.current);
      }
      guideRef.current = null;
    }, []);

    const createGuide = useCallback((x: number) => {
      const guide = document.createElement("div");
      guide.style.position = "fixed";
      guide.style.top = "0";
      guide.style.bottom = "0";
      guide.style.left = `${x}px`;
      guide.style.width = "0";
      guide.style.borderLeft = "2px solid #1890ff";
      guide.style.pointerEvents = "none";
      guide.style.zIndex = "9999";
      document.body.appendChild(guide);
      guideRef.current = guide;
    }, []);

    const updateGuide = useCallback((x: number) => {
      if (!guideRef.current) return;
      guideRef.current.style.left = `${x}px`;
    }, []);

    const flushWidthChange = useCallback(() => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      if (pendingWidthRef.current === null) return;
      const w = pendingWidthRef.current;
      pendingWidthRef.current = null;
      onWidthChange(w);
    }, [onWidthChange]);

    const scheduleWidthChange = useCallback(
      (w: number) => {
        pendingWidthRef.current = w;
        if (rafIdRef.current !== null) return;
        rafIdRef.current = requestAnimationFrame(() => {
          rafIdRef.current = null;
          if (pendingWidthRef.current !== null) {
            const next = pendingWidthRef.current;
            pendingWidthRef.current = null;
            onWidthChange(next);
          }
        });
      },
      [onWidthChange],
    );

    const handleMouseDown = useCallback(
      (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();

        const initialX = e.clientX;
        const initialWidth = width;

        setIsResizing(true);

        // Prevent text selection while resizing
        const prevUserSelect = document.body.style.userSelect;
        document.body.style.userSelect = "none";

        // Create global vertical guide
        createGuide(initialX);

        const handleMouseMove = (ev: MouseEvent) => {
          const deltaX = ev.clientX - initialX;
          const newWidth = Math.max(
            minWidth,
            Math.min(maxWidth, initialWidth + deltaX),
          );
          scheduleWidthChange(newWidth);
          updateGuide(ev.clientX);
        };

        const handleMouseUp = () => {
          setIsResizing(false);
          document.removeEventListener("mousemove", handleMouseMove);
          document.removeEventListener("mouseup", handleMouseUp);
          document.body.style.userSelect = prevUserSelect;
          flushWidthChange();
          removeGuide();
        };

        document.addEventListener("mousemove", handleMouseMove);
        document.addEventListener("mouseup", handleMouseUp);
      },
      [
        width,
        minWidth,
        maxWidth,
        createGuide,
        scheduleWidthChange,
        updateGuide,
        flushWidthChange,
        removeGuide,
      ],
    );

    const handleDoubleClick = useCallback(
      (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        const base = initialWidthRef.current ?? width;
        const target = Math.max(minWidth, Math.min(maxWidth, base));
        onWidthChange(target);
      },
      [width, minWidth, maxWidth, onWidthChange],
    );

    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          height: "100%",
          position: "relative",
          width: "100%",
          minWidth: minWidth,
          maxWidth: maxWidth,
          paddingRight: 0,
        }}
        onMouseEnter={() => setIsHovering(true)}
        onMouseLeave={() => setIsHovering(false)}
      >
        <div style={{ flex: 1, overflow: "hidden", paddingRight: 6 }}>
          {title}
        </div>
        {children}
        <div
          style={{
            position: "absolute",
            right: -3,
            top: 0,
            bottom: 0,
            width: 10, // larger hit area
            cursor: "col-resize",
            backgroundColor: isResizing
              ? "#1890ff22"
              : isHovering
                ? "#f0f0f055"
                : "transparent",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transition: isResizing ? "none" : "background-color 0.12s ease",
            opacity: isHovering || isResizing ? 1 : 0,
            zIndex: 10,
          }}
          onMouseDown={handleMouseDown}
          onDoubleClick={handleDoubleClick}
          title="拖拽调整列宽（双击重置）"
        >
          <div
            style={{
              width: 2,
              height: 18,
              backgroundColor: isResizing ? "#1890ff" : "#bfbfbf",
              borderRadius: 1,
              transition: isResizing ? "none" : "background-color 0.12s ease",
            }}
          />
        </div>
      </div>
    );
  },
);

ResizableColumnHeader.displayName = "ResizableColumnHeader";
