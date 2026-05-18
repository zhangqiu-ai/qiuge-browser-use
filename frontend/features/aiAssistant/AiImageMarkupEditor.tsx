import {
  AimOutlined,
  ArrowRightOutlined,
  BorderOuterOutlined,
  CheckOutlined,
  DeleteOutlined,
  FontSizeOutlined,
  HighlightOutlined,
  MinusOutlined,
  NumberOutlined,
  RollbackOutlined,
  SelectOutlined,
  UndoOutlined,
  ZoomInOutlined,
  ZoomOutOutlined,
} from "@ant-design/icons";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from "react";
import type Konva from "konva";
import type { KonvaEventObject } from "konva/lib/Node";
import {
  Arrow,
  Circle,
  Ellipse,
  Image as KonvaImage,
  Layer,
  Line,
  Rect,
  Stage,
  Text,
  Group,
} from "react-konva";
import { useTranslation } from "react-i18next";

type MarkupTool =
  | "select"
  | "arrow"
  | "line"
  | "freehand"
  | "circle"
  | "rectangle"
  | "text"
  | "number";

type MarkupShapeBase = {
  id: string;
  color: string;
};

type MarkupLineShape = MarkupShapeBase & {
  type: "arrow" | "line";
  points: [number, number, number, number];
};

type MarkupFreehandShape = MarkupShapeBase & {
  type: "freehand";
  points: number[];
};

type MarkupCircleShape = MarkupShapeBase & {
  type: "circle";
  x: number;
  y: number;
  radiusX: number;
  radiusY: number;
};

type MarkupRectangleShape = MarkupShapeBase & {
  type: "rectangle";
  x: number;
  y: number;
  width: number;
  height: number;
};

type MarkupTextShape = MarkupShapeBase & {
  type: "text";
  x: number;
  y: number;
  text: string;
  fontSize: number;
};

type MarkupNumberShape = MarkupShapeBase & {
  type: "number";
  x: number;
  y: number;
  text: string;
  radius: number;
};

type MarkupShape =
  | MarkupLineShape
  | MarkupFreehandShape
  | MarkupCircleShape
  | MarkupRectangleShape
  | MarkupTextShape
  | MarkupNumberShape;

type AiImageMarkupEditorProps = {
  src: string;
  fileName: string;
  onCancel: () => void;
  onSave: (file: File) => boolean | void | Promise<boolean | void>;
  onDirtyChange?: (dirty: boolean) => void;
};

type Point = {
  x: number;
  y: number;
};

type TextDraft =
  | {
      kind: "create";
      point: Point;
      value: string;
    }
  | {
      kind: "edit";
      shapeId: string;
      value: string;
    };

type CommitShapeOptions = {
  selectedShapeId?: string | null;
  tool?: MarkupTool;
};

type PanDragState = {
  pointerId: number;
  x: number;
  y: number;
  scrollLeft: number;
  scrollTop: number;
};

const MIN_ZOOM = 0.3;
const MAX_ZOOM = 3;
const DEFAULT_ANNOTATION_COLOR = "#ef4444";
const ANNOTATION_COLORS = [
  "#ef4444",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#3b82f6",
  "#111827",
  "#ffffff",
];

const createShapeId = () =>
  `markup-${Date.now()}-${Math.random().toString(16).slice(2)}`;

const clampZoom = (value: number) =>
  Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));

const getEditedFileName = (fileName: string) => {
  const safeName = fileName.trim() || "image.png";
  const dotIndex = safeName.lastIndexOf(".");
  if (dotIndex <= 0) return `${safeName}-edited.jpg`;
  return `${safeName.slice(0, dotIndex)}-edited.jpg`;
};

const isLineShape = (shape: MarkupShape): shape is MarkupLineShape =>
  shape.type === "arrow" || shape.type === "line";

const isEditableTextShape = (
  shape: MarkupShape,
): shape is MarkupTextShape | MarkupNumberShape =>
  shape.type === "text" || shape.type === "number";

const isEditableTarget = (target: EventTarget | null) =>
  target instanceof HTMLInputElement ||
  target instanceof HTMLTextAreaElement ||
  target instanceof HTMLSelectElement ||
  (target instanceof HTMLElement && target.isContentEditable);

const getPolylineLength = (points: number[]) => {
  let length = 0;
  for (let index = 2; index < points.length; index += 2) {
    length += Math.hypot(
      points[index] - points[index - 2],
      points[index + 1] - points[index - 1],
    );
  }
  return length;
};

export const AiImageMarkupEditor = ({
  src,
  fileName,
  onCancel,
  onSave,
  onDirtyChange,
}: AiImageMarkupEditorProps) => {
  const { t } = useTranslation();
  const stageRef = useRef<Konva.Stage | null>(null);
  const canvasScrollRef = useRef<HTMLDivElement | null>(null);
  const draftStartPointRef = useRef<Point | null>(null);
  const panDragRef = useRef<PanDragState | null>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [imageSize, setImageSize] = useState({ width: 1, height: 1 });
  const [loadFailed, setLoadFailed] = useState(false);
  const [tool, setTool] = useState<MarkupTool>("select");
  const [color, setColor] = useState(DEFAULT_ANNOTATION_COLOR);
  const [zoom, setZoom] = useState(1);
  const [history, setHistory] = useState<MarkupShape[][]>([[]]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [draftShape, setDraftShape] = useState<MarkupShape | null>(null);
  const [selectedShapeId, setSelectedShapeId] = useState<string | null>(null);
  const [textDraft, setTextDraft] = useState<TextDraft | null>(null);
  const [isPanning, setIsPanning] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  const shapes = history[historyIndex] || [];
  const hasChanges = shapes.length > 0;
  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < history.length - 1;
  const selectedShape = shapes.find((shape) => shape.id === selectedShapeId);
  const canPanCanvas = tool === "select" && zoom > 1;

  useEffect(() => {
    let objectUrl: string | null = null;
    let cancelled = false;
    setLoadFailed(false);
    setImage(null);
    setImageSize({ width: 1, height: 1 });
    setHistory([[]]);
    setHistoryIndex(0);
    setDraftShape(null);
    setSelectedShapeId(null);
    setTextDraft(null);
    setSaveFailed(false);

    const loadImage = async () => {
      try {
        const response = await fetch(src);
        if (!response.ok) {
          throw new Error("image fetch failed");
        }
        const blob = await response.blob();
        objectUrl = URL.createObjectURL(blob);
        const nextImage = new Image();
        nextImage.onload = () => {
          if (cancelled) return;
          setImage(nextImage);
          setImageSize({
            width: Math.max(1, nextImage.naturalWidth),
            height: Math.max(1, nextImage.naturalHeight),
          });
        };
        nextImage.onerror = () => {
          if (!cancelled) setLoadFailed(true);
        };
        nextImage.src = objectUrl;
      } catch {
        if (!cancelled) setLoadFailed(true);
      }
    };

    void loadImage();

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [src]);

  useEffect(() => {
    onDirtyChange?.(hasChanges);
  }, [hasChanges, onDirtyChange]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!selectedShapeId || isEditableTarget(event.target)) {
        return;
      }

      if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        deleteSelectedShape();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  });

  useEffect(() => {
    const handleZoomKeyDown = (event: KeyboardEvent) => {
      if (isEditableTarget(event.target)) return;

      if (event.key === "+" || event.key === "=") {
        event.preventDefault();
        setZoom((current) => clampZoom(current + 0.15));
        return;
      }

      if (event.key === "-" || event.key === "_") {
        event.preventDefault();
        setZoom((current) => clampZoom(current - 0.15));
        return;
      }

      if (event.key === "0") {
        event.preventDefault();
        setZoom(1);
      }
    };

    window.addEventListener("keydown", handleZoomKeyDown);
    return () => window.removeEventListener("keydown", handleZoomKeyDown);
  }, []);

  const fitScale = useMemo(() => {
    const maxWidth = 1060;
    const maxHeight = 560;
    return Math.min(
      1,
      maxWidth / imageSize.width,
      maxHeight / imageSize.height,
    );
  }, [imageSize.height, imageSize.width]);

  const displayScale = clampZoom(fitScale * zoom);
  const stageWidth = Math.round(imageSize.width * displayScale);
  const stageHeight = Math.round(imageSize.height * displayScale);

  const commitShapes = (
    nextShapes: MarkupShape[],
    options: CommitShapeOptions = {},
  ) => {
    setHistory((current) => [
      ...current.slice(0, historyIndex + 1),
      nextShapes,
    ]);
    setHistoryIndex((current) => current + 1);
    if ("selectedShapeId" in options) {
      setSelectedShapeId(options.selectedShapeId ?? null);
    }
    if (options.tool) {
      setTool(options.tool);
    }
    setSaveFailed(false);
  };

  const getPointerPosition = (): Point | null => {
    const stage = stageRef.current;
    const pointer = stage?.getPointerPosition();
    if (!pointer) return null;
    return {
      x: pointer.x / displayScale,
      y: pointer.y / displayScale,
    };
  };

  const zoomFromCanvasPoint = (
    nextZoom: number,
    canvasX: number,
    canvasY: number,
  ) => {
    const scrollContainer = canvasScrollRef.current;
    if (!scrollContainer) {
      setZoom(nextZoom);
      return;
    }

    const previousZoom = zoom;
    const ratio = nextZoom / previousZoom;
    const nextScrollLeft =
      canvasX * ratio - canvasX + scrollContainer.scrollLeft;
    const nextScrollTop = canvasY * ratio - canvasY + scrollContainer.scrollTop;
    setZoom(nextZoom);
    window.requestAnimationFrame(() => {
      scrollContainer.scrollLeft = nextScrollLeft;
      scrollContainer.scrollTop = nextScrollTop;
    });
  };

  const handleCanvasWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    if (!event.ctrlKey && !event.metaKey && !event.altKey) return;
    event.preventDefault();
    const scrollContainer = canvasScrollRef.current;
    if (!scrollContainer) return;
    const rect = scrollContainer.getBoundingClientRect();
    const canvasX = event.clientX - rect.left + scrollContainer.scrollLeft;
    const canvasY = event.clientY - rect.top + scrollContainer.scrollTop;
    const delta = event.deltaY > 0 ? -0.12 : 0.12;
    zoomFromCanvasPoint(clampZoom(zoom + delta), canvasX, canvasY);
  };

  const handleCanvasPointerDown = (
    event: ReactPointerEvent<HTMLDivElement>,
  ) => {
    if (
      !canPanCanvas ||
      event.button !== 0 ||
      textDraft ||
      selectedShapeId ||
      !(event.target instanceof HTMLCanvasElement)
    ) {
      return;
    }

    const scrollContainer = canvasScrollRef.current;
    if (!scrollContainer) return;
    scrollContainer.setPointerCapture(event.pointerId);
    panDragRef.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      scrollLeft: scrollContainer.scrollLeft,
      scrollTop: scrollContainer.scrollTop,
    };
    setIsPanning(true);
  };

  const handleCanvasPointerMove = (
    event: ReactPointerEvent<HTMLDivElement>,
  ) => {
    const drag = panDragRef.current;
    const scrollContainer = canvasScrollRef.current;
    if (!drag || !scrollContainer || drag.pointerId !== event.pointerId) return;
    scrollContainer.scrollLeft = drag.scrollLeft - (event.clientX - drag.x);
    scrollContainer.scrollTop = drag.scrollTop - (event.clientY - drag.y);
  };

  const finishCanvasPan = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = panDragRef.current;
    const scrollContainer = canvasScrollRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    panDragRef.current = null;
    setIsPanning(false);
    if (scrollContainer?.hasPointerCapture(event.pointerId)) {
      scrollContainer.releasePointerCapture(event.pointerId);
    }
  };

  const createLineDraft = (
    shapeTool: Extract<MarkupTool, "arrow" | "line">,
    point: Point,
  ): MarkupLineShape => ({
    id: createShapeId(),
    type: shapeTool,
    color,
    points: [point.x, point.y, point.x, point.y],
  });

  const createFreehandDraft = (point: Point): MarkupFreehandShape => ({
    id: createShapeId(),
    type: "freehand",
    color,
    points: [point.x, point.y],
  });

  const createCircleDraft = (point: Point): MarkupCircleShape => ({
    id: createShapeId(),
    type: "circle",
    color,
    x: point.x,
    y: point.y,
    radiusX: 1,
    radiusY: 1,
  });

  const createRectangleDraft = (point: Point): MarkupRectangleShape => ({
    id: createShapeId(),
    type: "rectangle",
    color,
    x: point.x,
    y: point.y,
    width: 1,
    height: 1,
  });

  const createNumberShape = (point: Point): MarkupNumberShape => {
    const nextNumber =
      shapes.filter((shape) => shape.type === "number").length + 1;
    return {
      id: createShapeId(),
      type: "number",
      color,
      x: point.x,
      y: point.y,
      text: String(nextNumber),
      radius: 20,
    };
  };

  const handleStagePointerDown = (event: KonvaEventObject<MouseEvent>) => {
    const point = getPointerPosition();
    if (!point) return;

    if (tool === "select") {
      if (
        event.target === event.target.getStage() ||
        event.target.getClassName() === "Image"
      ) {
        setSelectedShapeId(null);
      }
      return;
    }

    if (tool === "text") {
      setTextDraft({
        kind: "create",
        point,
        value: "",
      });
      return;
    }

    if (tool === "number") {
      const nextShape = createNumberShape(point);
      commitShapes([...shapes, nextShape], {
        selectedShapeId: null,
      });
      return;
    }

    draftStartPointRef.current = point;
    setDraftShape(
      tool === "freehand"
        ? createFreehandDraft(point)
        : tool === "circle"
          ? createCircleDraft(point)
          : tool === "rectangle"
            ? createRectangleDraft(point)
            : createLineDraft(tool, point),
    );
  };

  const handleStagePointerMove = () => {
    if (!draftShape) return;
    const point = getPointerPosition();
    if (!point) return;

    if (isLineShape(draftShape)) {
      setDraftShape({
        ...draftShape,
        points: [draftShape.points[0], draftShape.points[1], point.x, point.y],
      });
      return;
    }

    if (draftShape.type === "freehand") {
      const lastX = draftShape.points[draftShape.points.length - 2];
      const lastY = draftShape.points[draftShape.points.length - 1];
      if (Math.hypot(point.x - lastX, point.y - lastY) < 2) return;
      setDraftShape({
        ...draftShape,
        points: [...draftShape.points, point.x, point.y],
      });
      return;
    }

    if (draftShape.type === "circle") {
      setDraftShape({
        ...draftShape,
        radiusX: Math.abs(point.x - draftShape.x),
        radiusY: Math.abs(point.y - draftShape.y),
      });
      return;
    }

    if (draftShape.type === "rectangle") {
      const start = draftStartPointRef.current ?? {
        x: draftShape.x,
        y: draftShape.y,
      };
      setDraftShape({
        ...draftShape,
        x: Math.min(start.x, point.x),
        y: Math.min(start.y, point.y),
        width: Math.abs(point.x - start.x),
        height: Math.abs(point.y - start.y),
      });
    }
  };

  const handleStagePointerUp = () => {
    if (!draftShape) return;

    const shouldCommit = isLineShape(draftShape)
      ? Math.hypot(
          draftShape.points[2] - draftShape.points[0],
          draftShape.points[3] - draftShape.points[1],
        ) > 4
      : draftShape.type === "freehand"
        ? getPolylineLength(draftShape.points) > 4
        : draftShape.type === "rectangle"
          ? draftShape.width > 4 && draftShape.height > 4
          : draftShape.type === "circle" &&
            draftShape.radiusX > 4 &&
            draftShape.radiusY > 4;

    if (shouldCommit) {
      commitShapes([...shapes, draftShape], {
        selectedShapeId: null,
      });
    }
    setDraftShape(null);
    draftStartPointRef.current = null;
  };

  const updateShape = (
    shapeId: string,
    updater: (shape: MarkupShape) => MarkupShape,
  ) => {
    commitShapes(
      shapes.map((shape) => (shape.id === shapeId ? updater(shape) : shape)),
      { selectedShapeId: shapeId },
    );
  };

  const deleteSelectedShape = () => {
    if (!selectedShapeId) return;
    commitShapes(
      shapes.filter((shape) => shape.id !== selectedShapeId),
      {
        selectedShapeId: null,
        tool: "select",
      },
    );
  };

  const editTextShape = (shape: MarkupTextShape | MarkupNumberShape) => {
    setTextDraft({
      kind: "edit",
      shapeId: shape.id,
      value: shape.text,
    });
  };

  const submitTextDraft = () => {
    if (!textDraft) return;
    const text = textDraft.value.trim();
    if (!text) {
      setTextDraft(null);
      return;
    }

    if (textDraft.kind === "create") {
      const nextShape: MarkupTextShape = {
        id: createShapeId(),
        type: "text",
        color,
        x: textDraft.point.x,
        y: textDraft.point.y,
        text,
        fontSize: 34,
      };
      commitShapes([...shapes, nextShape], {
        selectedShapeId: null,
      });
    } else {
      updateShape(textDraft.shapeId, (current) =>
        isEditableTextShape(current) ? { ...current, text } : current,
      );
    }

    setTextDraft(null);
  };

  const undo = () => {
    if (!canUndo) return;
    setHistoryIndex((current) => current - 1);
    setSelectedShapeId(null);
  };

  const redo = () => {
    if (!canRedo) return;
    setHistoryIndex((current) => current + 1);
    setSelectedShapeId(null);
  };

  const saveImage = async () => {
    const stage = stageRef.current;
    if (!stage || !image) return;

    setSelectedShapeId(null);
    setSaveFailed(false);
    setIsSaving(true);

    try {
      await new Promise((resolve) => window.requestAnimationFrame(resolve));
      const canvas = stage.toCanvas({
        pixelRatio: 1 / displayScale,
      });
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (nextBlob) => {
            if (nextBlob) {
              resolve(nextBlob);
              return;
            }
            reject(new Error("image export failed"));
          },
          "image/jpeg",
          0.92,
        );
      });
      const saved = await onSave(
        new File([blob], getEditedFileName(fileName), { type: "image/jpeg" }),
      );
      if (saved === false) {
        return;
      }
    } catch {
      setSaveFailed(true);
    } finally {
      setIsSaving(false);
    }
  };

  const renderShape = (shape: MarkupShape) => {
    const isSelected = selectedShapeId === shape.id;
    const commonProps = {
      draggable: tool === "select",
      onClick: (event: KonvaEventObject<MouseEvent>) => {
        event.cancelBubble = true;
        setSelectedShapeId(shape.id);
      },
      onTap: (event: KonvaEventObject<TouchEvent>) => {
        event.cancelBubble = true;
        setSelectedShapeId(shape.id);
      },
    };

    if (shape.type === "arrow") {
      return (
        <Arrow
          key={shape.id}
          {...commonProps}
          points={shape.points}
          stroke={shape.color}
          fill={shape.color}
          strokeWidth={5}
          pointerLength={18}
          pointerWidth={18}
          shadowColor={isSelected ? shape.color : undefined}
          shadowBlur={isSelected ? 8 : 0}
          onDragEnd={(event) => {
            const node = event.target;
            const dx = node.x();
            const dy = node.y();
            node.position({ x: 0, y: 0 });
            updateShape(shape.id, (current) =>
              isLineShape(current)
                ? {
                    ...current,
                    points: [
                      current.points[0] + dx,
                      current.points[1] + dy,
                      current.points[2] + dx,
                      current.points[3] + dy,
                    ],
                  }
                : current,
            );
          }}
        />
      );
    }

    if (shape.type === "line") {
      return (
        <Line
          key={shape.id}
          {...commonProps}
          points={shape.points}
          stroke={shape.color}
          strokeWidth={5}
          lineCap="round"
          lineJoin="round"
          shadowColor={isSelected ? shape.color : undefined}
          shadowBlur={isSelected ? 8 : 0}
          onDragEnd={(event) => {
            const node = event.target;
            const dx = node.x();
            const dy = node.y();
            node.position({ x: 0, y: 0 });
            updateShape(shape.id, (current) =>
              isLineShape(current)
                ? {
                    ...current,
                    points: [
                      current.points[0] + dx,
                      current.points[1] + dy,
                      current.points[2] + dx,
                      current.points[3] + dy,
                    ],
                  }
                : current,
            );
          }}
        />
      );
    }

    if (shape.type === "freehand") {
      return (
        <Line
          key={shape.id}
          {...commonProps}
          points={shape.points}
          stroke={shape.color}
          strokeWidth={5}
          lineCap="round"
          lineJoin="round"
          tension={0.35}
          shadowColor={isSelected ? shape.color : undefined}
          shadowBlur={isSelected ? 8 : 0}
          onDragEnd={(event) => {
            const node = event.target;
            const dx = node.x();
            const dy = node.y();
            node.position({ x: 0, y: 0 });
            updateShape(shape.id, (current) =>
              current.type === "freehand"
                ? {
                    ...current,
                    points: current.points.map((value, index) =>
                      index % 2 === 0 ? value + dx : value + dy,
                    ),
                  }
                : current,
            );
          }}
        />
      );
    }

    if (shape.type === "circle") {
      return (
        <Ellipse
          key={shape.id}
          {...commonProps}
          x={shape.x}
          y={shape.y}
          radiusX={shape.radiusX}
          radiusY={shape.radiusY}
          stroke={shape.color}
          strokeWidth={5}
          dash={isSelected ? [12, 8] : undefined}
          onDragEnd={(event) => {
            updateShape(shape.id, (current) =>
              current.type === "circle"
                ? { ...current, x: event.target.x(), y: event.target.y() }
                : current,
            );
          }}
        />
      );
    }

    if (shape.type === "rectangle") {
      return (
        <Rect
          key={shape.id}
          {...commonProps}
          x={shape.x}
          y={shape.y}
          width={shape.width}
          height={shape.height}
          stroke={shape.color}
          strokeWidth={5}
          dash={isSelected ? [12, 8] : undefined}
          onDragEnd={(event) => {
            updateShape(shape.id, (current) =>
              current.type === "rectangle"
                ? { ...current, x: event.target.x(), y: event.target.y() }
                : current,
            );
          }}
        />
      );
    }

    if (shape.type === "text") {
      return (
        <Text
          key={shape.id}
          {...commonProps}
          x={shape.x}
          y={shape.y}
          text={shape.text}
          fill={shape.color}
          fontSize={shape.fontSize}
          fontStyle="bold"
          shadowColor="rgba(0,0,0,0.38)"
          shadowBlur={4}
          shadowOffset={{ x: 0, y: 1 }}
          onDblClick={() => editTextShape(shape)}
          onDblTap={() => editTextShape(shape)}
          onDragEnd={(event) => {
            updateShape(shape.id, (current) =>
              current.type === "text"
                ? { ...current, x: event.target.x(), y: event.target.y() }
                : current,
            );
          }}
        />
      );
    }

    if (shape.type === "number") {
      return (
        <Group
          key={shape.id}
          {...commonProps}
          x={shape.x}
          y={shape.y}
          onDblClick={() => editTextShape(shape)}
          onDblTap={() => editTextShape(shape)}
          onDragEnd={(event) => {
            updateShape(shape.id, (current) =>
              current.type === "number"
                ? { ...current, x: event.target.x(), y: event.target.y() }
                : current,
            );
          }}
        >
          <Circle
            radius={shape.radius}
            fill={shape.color}
            stroke={isSelected ? "#ffffff" : "rgba(255,255,255,0.9)"}
            strokeWidth={3}
            shadowColor="rgba(0,0,0,0.28)"
            shadowBlur={6}
          />
          <Text
            text={shape.text}
            x={-shape.radius}
            y={-shape.radius + 2}
            width={shape.radius * 2}
            height={shape.radius * 2}
            align="center"
            verticalAlign="middle"
            fill="#ffffff"
            fontSize={24}
            fontStyle="bold"
          />
        </Group>
      );
    }

    return null;
  };

  const renderedShapes = draftShape ? [...shapes, draftShape] : shapes;

  return (
    <div className="ai-image-markup-editor">
      <div className="ai-image-markup-editor__canvas-shell">
        {loadFailed ? (
          <div className="ai-image-markup-editor__state">
            {t("aiAssistant.imageEditor.loadFailed")}
          </div>
        ) : !image ? (
          <div className="ai-image-markup-editor__state">
            {t("aiAssistant.imageEditor.loading")}
          </div>
        ) : (
          <div
            ref={canvasScrollRef}
            className={`ai-image-markup-editor__canvas-scroll${
              canPanCanvas ? " can-pan" : ""
            }${isPanning ? " is-panning" : ""}`}
            onWheel={handleCanvasWheel}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={finishCanvasPan}
            onPointerCancel={finishCanvasPan}
          >
            <Stage
              ref={stageRef}
              width={stageWidth}
              height={stageHeight}
              scaleX={displayScale}
              scaleY={displayScale}
              className={`ai-image-markup-editor__stage ai-image-markup-editor__stage--${tool}`}
              onMouseDown={handleStagePointerDown}
              onMouseMove={handleStagePointerMove}
              onMouseUp={handleStagePointerUp}
              onTouchStart={
                handleStagePointerDown as unknown as (
                  event: KonvaEventObject<TouchEvent>,
                ) => void
              }
              onTouchMove={handleStagePointerMove}
              onTouchEnd={handleStagePointerUp}
            >
              <Layer>
                <KonvaImage
                  image={image}
                  width={imageSize.width}
                  height={imageSize.height}
                />
                {renderedShapes.map(renderShape)}
              </Layer>
            </Stage>
          </div>
        )}
      </div>

      {textDraft ? (
        <div className="ai-image-markup-editor__text-panel">
          <span>{t("aiAssistant.imageEditor.textPrompt")}</span>
          <input
            autoFocus
            value={textDraft.value}
            placeholder={t("aiAssistant.imageEditor.textPlaceholder")}
            onChange={(event) =>
              setTextDraft((current) =>
                current ? { ...current, value: event.target.value } : current,
              )
            }
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                submitTextDraft();
              }
              if (event.key === "Escape") {
                event.preventDefault();
                setTextDraft(null);
              }
            }}
          />
          <button type="button" onClick={() => setTextDraft(null)}>
            {t("common.actions.cancel")}
          </button>
          <button type="button" onClick={submitTextDraft}>
            {t("common.actions.confirm")}
          </button>
        </div>
      ) : null}

      {saveFailed ? (
        <div className="ai-image-markup-editor__save-error" role="alert">
          {t("aiAssistant.imageEditor.saveFailed")}
        </div>
      ) : null}

      <div className="ai-image-markup-editor__toolbar" role="toolbar">
        <div className="ai-image-markup-editor__tool-strip">
          {(
            [
              ["select", <SelectOutlined />],
              ["arrow", <ArrowRightOutlined />],
              ["line", <MinusOutlined />],
              ["freehand", <HighlightOutlined />],
              ["circle", <AimOutlined />],
              ["rectangle", <BorderOuterOutlined />],
              ["text", <FontSizeOutlined />],
              ["number", <NumberOutlined />],
            ] as const
          ).map(([toolKey, icon]) => (
            <button
              key={toolKey}
              type="button"
              className={tool === toolKey ? "is-active" : ""}
              onClick={() => setTool(toolKey)}
              aria-label={t(`aiAssistant.imageEditor.tools.${toolKey}`)}
              title={t(`aiAssistant.imageEditor.tools.${toolKey}`)}
            >
              {icon}
              <span className="ai-image-markup-editor__button-label">
                {t(`aiAssistant.imageEditor.tools.${toolKey}`)}
              </span>
            </button>
          ))}
        </div>

        <span className="ai-image-markup-editor__divider" />

        <div
          className="ai-image-markup-editor__colors"
          aria-label={t("aiAssistant.imageEditor.color")}
        >
          {ANNOTATION_COLORS.map((item) => (
            <button
              key={item}
              type="button"
              className={color === item ? "is-active" : ""}
              style={{ "--annotation-color": item } as CSSProperties}
              onClick={() => setColor(item)}
              aria-label={item}
            />
          ))}
        </div>

        <span className="ai-image-markup-editor__divider" />

        <div className="ai-image-markup-editor__command-group">
          <button
            type="button"
            onClick={undo}
            disabled={!canUndo}
            aria-label={t("aiAssistant.imageEditor.undo")}
            title={t("aiAssistant.imageEditor.undo")}
          >
            <UndoOutlined />
            <span className="ai-image-markup-editor__button-label">
              {t("aiAssistant.imageEditor.undo")}
            </span>
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={!canRedo}
            aria-label={t("aiAssistant.imageEditor.redo")}
            title={t("aiAssistant.imageEditor.redo")}
          >
            <RollbackOutlined />
            <span className="ai-image-markup-editor__button-label">
              {t("aiAssistant.imageEditor.redo")}
            </span>
          </button>
          <button
            type="button"
            onClick={deleteSelectedShape}
            disabled={!selectedShape}
            aria-label={t("aiAssistant.imageEditor.deleteSelected")}
            title={t("aiAssistant.imageEditor.deleteSelected")}
          >
            <DeleteOutlined />
            <span className="ai-image-markup-editor__button-label">
              {t("aiAssistant.imageEditor.delete")}
            </span>
          </button>
        </div>

        <span className="ai-image-markup-editor__divider" />

        <div className="ai-image-markup-editor__zoom-group">
          <button
            type="button"
            onClick={() => setZoom((current) => clampZoom(current - 0.15))}
            aria-label={t("aiAssistant.imageViewer.zoomOut")}
            title={t("aiAssistant.imageViewer.zoomOut")}
          >
            <ZoomOutOutlined />
          </button>
          <button
            type="button"
            className="ai-image-markup-editor__zoom-value"
            onClick={() => setZoom(1)}
            aria-label={t("aiAssistant.imageViewer.fit")}
            title={t("aiAssistant.imageViewer.fit")}
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom((current) => clampZoom(current + 0.15))}
            aria-label={t("aiAssistant.imageViewer.zoomIn")}
            title={t("aiAssistant.imageViewer.zoomIn")}
          >
            <ZoomInOutlined />
          </button>
        </div>

        <span className="ai-image-markup-editor__spacer" />

        <button
          type="button"
          className="ai-image-markup-editor__cancel"
          onClick={onCancel}
        >
          {t("common.actions.cancel")}
        </button>
        <button
          type="button"
          className="ai-image-markup-editor__save"
          onClick={() => void saveImage()}
          disabled={!image || isSaving}
        >
          <CheckOutlined />
          <span>{t("aiAssistant.imageEditor.finish")}</span>
        </button>
      </div>
    </div>
  );
};

export default AiImageMarkupEditor;
