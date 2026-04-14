import {
  useCallback,
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  CloseOutlined,
  DeleteOutlined,
  EditOutlined,
  InboxOutlined,
  PaperClipOutlined,
} from "@ant-design/icons";
import { Avatar, Button, Dropdown, Empty, Modal, Tooltip } from "antd";
import type { MenuProps } from "antd";
import { useTranslation } from "react-i18next";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
  useDroppable,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  horizontalListSortingStrategy,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import dayjs from "dayjs";
import { JobTaskService } from "../../../../api/slice/job-task";
import { buildImageSrc, getEnvironment } from "../../../../common/utils";
import { i18n } from "../../../../i18n";
import type {
  JobTask,
  JobTaskCardBoardState,
} from "../../../../api/slice/job-task/types";
import { getRemainingDaysText, getStatusText } from "../utils/statusHelpers";

const overviewScrollStyles = `
  .regular-task-scrollbar-hidden {
    scrollbar-width: none;
    -ms-overflow-style: none;
  }
  .regular-task-scrollbar-hidden::-webkit-scrollbar {
    width: 0;
    height: 0;
    display: none;
  }
`;

if (
  typeof document !== "undefined" &&
  !document.getElementById("regular-task-overview-scroll-styles")
) {
  const styleElement = document.createElement("style");
  styleElement.id = "regular-task-overview-scroll-styles";
  styleElement.textContent = overviewScrollStyles;
  document.head.appendChild(styleElement);
}

type CardBucket = "today" | "tomorrow" | "dayAfterTomorrow";
type PlacementBucket = CardBucket | "pool";
type CardBucketMap = Record<string, PlacementBucket>;
type BucketOrderMap = Record<PlacementBucket, string[]>;

const ORDERED_BUCKETS: PlacementBucket[] = [
  "today",
  "tomorrow",
  "dayAfterTomorrow",
  "pool",
];
const BOARD_REFERENCE_DATE_FORMAT = "YYYY-MM-DD";

interface RegularTaskOverviewProps {
  tasks: JobTask[];
  users: Array<{
    id: string;
    nickname?: string | null;
    username?: string | null;
    avatar?: string | null;
  }>;
  onTaskClick: (task: JobTask) => void;
  onTaskEdit: (task: JobTask) => void;
  onTaskDelete: (taskId: string) => void;
  onTaskStatusChange: (task: JobTask, status: string) => void;
  statuses: Record<string, string>;
  isTaskTrayOpen: boolean;
  onTaskTrayOpenChange: (open: boolean) => void;
  preserveUnknownTaskIds: boolean;
  boardPersistenceKey?: string;
  searchKeyword?: string;
  preferredCreateTaskId?: string | null;
  onPreferredTaskPlaced?: () => void;
}

interface BucketMeta {
  key: CardBucket;
  label: string;
  dateLabel: string;
  count: number;
}

interface OverviewUi {
  titleSize: number;
  subtitleSize: number;
  headingSize: number;
  gap: number;
  columnGap: number;
  headerDateSize: number;
  compactThirdColumn: boolean;
  emptyCardMinHeight: number;
  compactCardPadding: string;
  regularCardPadding: string;
  footerSize: number;
  deadlineMinHeight: number;
}

const flattenTasks = (items: JobTask[]): JobTask[] => {
  const result: JobTask[] = [];

  const walk = (taskList: JobTask[]) => {
    taskList.forEach((task) => {
      result.push(task);
      if (task.sub_tasks?.length) {
        walk(task.sub_tasks);
      }
    });
  };

  walk(items);
  return result;
};

const createEmptyBucketOrders = (): BucketOrderMap => ({
  today: [],
  tomorrow: [],
  dayAfterTomorrow: [],
  pool: [],
});

const areBucketMapsEqual = (
  left: CardBucketMap,
  right: CardBucketMap,
): boolean => {
  const leftKeys = Object.keys(left);
  const rightKeys = Object.keys(right);

  if (leftKeys.length !== rightKeys.length) {
    return false;
  }

  return leftKeys.every((key) => left[key] === right[key]);
};

const areBucketOrdersEqual = (
  left: BucketOrderMap,
  right: BucketOrderMap,
): boolean =>
  ORDERED_BUCKETS.every((bucket) => {
    const leftIds = left[bucket] || [];
    const rightIds = right[bucket] || [];
    return (
      leftIds.length === rightIds.length &&
      leftIds.every((id, index) => id === rightIds[index])
    );
  });

const createBoardStateFromOrders = (
  bucketOrder: BucketOrderMap,
  referenceDate: string,
  updatedAt?: string,
): JobTaskCardBoardState => {
  const state: JobTaskCardBoardState = {
    version: 1,
    referenceDate,
    buckets: {
      today: [...bucketOrder.today],
      tomorrow: [...bucketOrder.tomorrow],
      dayAfterTomorrow: [...bucketOrder.dayAfterTomorrow],
      pool: [...bucketOrder.pool],
    },
  };

  if (updatedAt) {
    state.updatedAt = updatedAt;
  }

  return state;
};

const getBoardStateSignature = (state: JobTaskCardBoardState): string =>
  JSON.stringify({
    version: state.version,
    referenceDate: state.referenceDate || "",
    buckets: normalizeBucketOrders(state.buckets),
  });

const getBoardStateTimestamp = (
  state?: JobTaskCardBoardState | null,
): number | null => {
  if (!state?.updatedAt) {
    return null;
  }

  const value = new Date(state.updatedAt).getTime();
  return Number.isNaN(value) ? null : value;
};

const selectPreferredBoardState = (
  remoteBoardState: JobTaskCardBoardState | null,
  localBoardState: JobTaskCardBoardState | null,
): JobTaskCardBoardState | null => {
  if (remoteBoardState && !localBoardState) {
    return remoteBoardState;
  }

  if (!remoteBoardState && localBoardState) {
    return localBoardState;
  }

  if (!remoteBoardState && !localBoardState) {
    return null;
  }

  const remoteTimestamp = getBoardStateTimestamp(remoteBoardState);
  const localTimestamp = getBoardStateTimestamp(localBoardState);

  if (remoteTimestamp !== null && localTimestamp !== null) {
    return localTimestamp >= remoteTimestamp
      ? localBoardState
      : remoteBoardState;
  }

  if (localTimestamp !== null) {
    return localBoardState;
  }

  if (remoteTimestamp !== null) {
    return remoteBoardState;
  }

  return localBoardState || remoteBoardState;
};

const getBoardReferenceDate = (value?: dayjs.ConfigType): string =>
  dayjs(value).format(BOARD_REFERENCE_DATE_FORMAT);

const readLocalBoardState = (
  storageKey?: string,
): JobTaskCardBoardState | null => {
  if (!storageKey || typeof window === "undefined") {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw) as Partial<JobTaskCardBoardState>;
    if (!parsed?.buckets || typeof parsed.buckets !== "object") {
      return null;
    }

    return createBoardStateFromOrders(
      normalizeBucketOrders(parsed.buckets),
      typeof parsed.referenceDate === "string"
        ? parsed.referenceDate
        : getBoardReferenceDate(),
      typeof parsed.updatedAt === "string" ? parsed.updatedAt : undefined,
    );
  } catch (error) {
    console.error("Failed to read local job task card board state:", error);
    return null;
  }
};

const writeLocalBoardState = (
  storageKey: string | undefined,
  state: JobTaskCardBoardState,
) => {
  if (!storageKey || typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(storageKey, JSON.stringify(state));
  } catch (error) {
    console.error("Failed to persist local job task card board state:", error);
  }
};

const shiftRelativeBucket = (
  bucket: PlacementBucket,
  dayOffset: number,
): PlacementBucket => {
  if (dayOffset <= 0 || bucket === "pool" || bucket === "today") {
    return bucket;
  }

  if (bucket === "tomorrow") {
    return "today";
  }

  if (bucket === "dayAfterTomorrow") {
    return dayOffset === 1 ? "tomorrow" : "today";
  }

  return bucket;
};

const resolveTaskBucket = ({
  fallbackBucket,
  dayOffset,
}: {
  fallbackBucket: PlacementBucket;
  dayOffset: number;
}): PlacementBucket => shiftRelativeBucket(fallbackBucket, dayOffset);

const normalizeBucketOrders = (
  source?: Partial<BucketOrderMap> | null,
): BucketOrderMap => {
  const next = createEmptyBucketOrders();
  const seen = new Set<string>();

  ORDERED_BUCKETS.forEach((bucket) => {
    const items = source?.[bucket];
    if (!Array.isArray(items)) {
      return;
    }

    next[bucket] = items
      .map((id) => String(id || "").trim())
      .filter(Boolean)
      .filter((id) => {
        if (seen.has(id)) {
          return false;
        }
        seen.add(id);
        return true;
      });
  });

  return next;
};

const reconcileBucketState = ({
  sourceOrders,
  sourceReferenceDate,
  tasks,
  now,
  preserveUnknownTaskIds,
}: {
  sourceOrders?: Partial<BucketOrderMap> | null;
  sourceReferenceDate?: string | null;
  tasks: JobTask[];
  now: dayjs.Dayjs;
  preserveUnknownTaskIds: boolean;
}): {
  bucketMap: CardBucketMap;
  bucketOrder: BucketOrderMap;
} => {
  const nextOrder = createEmptyBucketOrders();
  const normalizedSource = normalizeBucketOrders(sourceOrders);
  const visibleTaskIds = new Set(tasks.map((task) => task.id));
  const seen = new Set<string>();
  const dayOffset = sourceReferenceDate
    ? now.startOf("day").diff(dayjs(sourceReferenceDate).startOf("day"), "day")
    : 0;

  ORDERED_BUCKETS.forEach((bucket) => {
    normalizedSource[bucket].forEach((id) => {
      if (!preserveUnknownTaskIds && !visibleTaskIds.has(id)) {
        return;
      }

      if (seen.has(id)) {
        return;
      }

      const targetBucket = resolveTaskBucket({
        fallbackBucket: bucket,
        dayOffset,
      });

      nextOrder[targetBucket].push(id);
      seen.add(id);
    });
  });

  const orderedTasks = tasks.slice().sort((a, b) => {
    const aScheduleDate = getTaskScheduleDate(a);
    const bScheduleDate = getTaskScheduleDate(b);
    const aTime = aScheduleDate
      ? dayjs(aScheduleDate).valueOf()
      : Number.MAX_SAFE_INTEGER;
    const bTime = bScheduleDate
      ? dayjs(bScheduleDate).valueOf()
      : Number.MAX_SAFE_INTEGER;
    return aTime - bTime;
  });

  orderedTasks.forEach((task) => {
    if (seen.has(task.id)) {
      return;
    }

    const bucket = resolveTaskBucket({
      fallbackBucket: "pool",
      dayOffset,
    });
    nextOrder[bucket].push(task.id);
    seen.add(task.id);
  });

  const nextMap: CardBucketMap = {};

  ORDERED_BUCKETS.forEach((bucket) => {
    nextOrder[bucket].forEach((id) => {
      nextMap[id] = bucket;
    });
  });

  return {
    bucketMap: nextMap,
    bucketOrder: nextOrder,
  };
};

const getPriorityColor = (priority: string): string => {
  const colorMap: Record<string, string> = {
    low: "var(--theme-priority-low)",
    medium: "var(--theme-priority-medium)",
    high: "var(--theme-priority-high)",
    urgent: "var(--theme-priority-urgent)",
  };

  return colorMap[priority] || "var(--theme-priority-low)";
};

const getTaskScheduleDate = (task: JobTask): string | null =>
  task.required_completion_at || task.planned_completion_at || null;

const getTaskTimeLabel = (task: JobTask): string => {
  const scheduleDate = getTaskScheduleDate(task);
  if (!scheduleDate) return "--:--";
  return dayjs(scheduleDate).format("HH:mm");
};

const getTaskPreviewImageSrc = (
  task: JobTask,
  apiBaseUrl: string,
): string | null => {
  const previewImage = task.images?.[0];
  if (!previewImage) return null;

  const src = buildImageSrc({
    img: previewImage,
    apiBaseUrl,
  });

  return src || null;
};

const getDropBucketFromId = (
  overId: string,
  bucketMap: CardBucketMap,
): PlacementBucket | null => {
  if (overId.startsWith("bucket-")) {
    return overId.replace("bucket-", "") as PlacementBucket;
  }

  if (overId.startsWith("task-")) {
    return bucketMap[overId.replace("task-", "")] || null;
  }

  return null;
};

const getOverviewUi = (containerWidth: number): OverviewUi => {
  if (containerWidth >= 1560) {
    return {
      titleSize: 76,
      subtitleSize: 30,
      headingSize: 24,
      gap: 9,
      columnGap: 12,
      headerDateSize: 14,
      compactThirdColumn: false,
      emptyCardMinHeight: 128,
      compactCardPadding: "10px 10px 9px",
      regularCardPadding: "11px 11px 10px",
      footerSize: 12,
      deadlineMinHeight: 148,
    };
  }

  if (containerWidth >= 1380) {
    return {
      titleSize: 64,
      subtitleSize: 24,
      headingSize: 20,
      gap: 8,
      columnGap: 10,
      headerDateSize: 13,
      compactThirdColumn: true,
      emptyCardMinHeight: 120,
      compactCardPadding: "9px 9px 8px",
      regularCardPadding: "10px 10px 9px",
      footerSize: 11,
      deadlineMinHeight: 138,
    };
  }

  return {
    titleSize: 56,
    subtitleSize: 20,
    headingSize: 16,
    gap: 7,
    columnGap: 8,
    headerDateSize: 12,
    compactThirdColumn: true,
    emptyCardMinHeight: 112,
    compactCardPadding: "8px 8px 7px",
    regularCardPadding: "9px 9px 8px",
    footerSize: 11,
    deadlineMinHeight: 128,
  };
};

const getTaskCardStyle = (
  compact: boolean,
  ui: OverviewUi,
  options?: {
    isHovered?: boolean;
    isDragging?: boolean;
  },
): CSSProperties => {
  const isHovered = options?.isHovered ?? false;
  const isDragging = options?.isDragging ?? false;
  const defaultBorderColor = "var(--border-strong)";
  const hoveredBorderColor =
    "color-mix(in srgb, var(--accent) 26%, var(--border-strong))";

  return {
    width: "100%",
    minWidth: 0,
    textAlign: "left",
    borderRadius: compact ? 16 : 18,
    border: isHovered
      ? `2px solid ${hoveredBorderColor}`
      : `2px solid ${defaultBorderColor}`,
    background: "var(--surface-1)",
    padding: compact ? ui.compactCardPadding : ui.regularCardPadding,
    boxShadow: isDragging
      ? "var(--shadow-elevated)"
      : isHovered
        ? "var(--shadow-soft)"
        : "var(--shadow-soft)",
    transform: isDragging
      ? "scale(0.995)"
      : isHovered
        ? "translateY(-2px)"
        : "translateY(0)",
    transition:
      "border-color 0.18s ease, box-shadow 0.18s ease, transform 0.18s ease",
    userSelect: "none",
    touchAction: "none",
  };
};

const escapeRegExp = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const renderHighlightedText = (
  text: string | null | undefined,
  keyword: string,
): ReactNode => {
  const rawText = text || "";
  const trimmedKeyword = keyword.trim();

  if (!trimmedKeyword || !rawText) {
    return rawText;
  }

  const pattern = new RegExp(`(${escapeRegExp(trimmedKeyword)})`, "gi");
  const segments = rawText.split(pattern);

  return segments.map((segment, index) => {
    if (!segment) {
      return null;
    }

    if (segment.toLowerCase() === trimmedKeyword.toLowerCase()) {
      return (
        <mark
          key={`${segment}-${index}`}
          style={{
            backgroundColor: "var(--highlight-bg)",
            color: "var(--highlight-text)",
            padding: "0 2px",
            borderRadius: 4,
          }}
        >
          {segment}
        </mark>
      );
    }

    return <span key={`${segment}-${index}`}>{segment}</span>;
  });
};

const renderTaskCardContent = (
  task: JobTask,
  compact: boolean,
  assigneeName: string,
  fileCount: number,
  searchKeyword: string,
  previewImageSrc?: string | null,
  onPreviewImage?: (src: string, title: string) => void,
) => {
  const priorityColor = getPriorityColor(task.priority);
  const previewSize = compact ? 54 : 62;
  const contentLineClamp = 2;

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: previewImageSrc
          ? `minmax(0, 1fr) ${previewSize}px`
          : "minmax(0, 1fr)",
        gap: previewImageSrc ? (compact ? 12 : 14) : 0,
        alignItems: "stretch",
      }}
    >
      <div
        style={{
          minWidth: 0,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            marginBottom: 8,
            gap: 8,
          }}
        >
          <span
            style={{
              width: 9,
              height: 9,
              marginTop: 3,
              borderRadius: 999,
              backgroundColor: priorityColor,
              display: "inline-block",
              flexShrink: 0,
            }}
          />
          <span
            style={{
              fontSize: 10,
              color: "var(--text-secondary)",
              fontWeight: 700,
              letterSpacing: 0.45,
              marginLeft: "auto",
              whiteSpace: "nowrap",
            }}
          >
            {getTaskTimeLabel(task)}
          </span>
        </div>

        <div
          style={{
            fontSize: compact ? 13 : 14,
            lineHeight: compact ? "18px" : "19px",
            fontWeight: 800,
            color: "var(--text-primary)",
            marginBottom: 4,
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
            wordBreak: "break-word",
          }}
        >
          {renderHighlightedText(task.title, searchKeyword)}
        </div>

        <Tooltip
          title={
            task.task_content ? (
              <div
                style={{
                  maxWidth: 360,
                  whiteSpace: "pre-wrap",
                  lineHeight: 1.65,
                }}
              >
                {task.task_content}
              </div>
            ) : null
          }
          placement="topLeft"
          mouseEnterDelay={0.18}
        >
          <div
            style={{
              fontSize: 11,
              lineHeight: 1.35,
              color: "var(--text-secondary)",
              marginBottom: assigneeName || fileCount > 0 ? 8 : 0,
              display: "-webkit-box",
              WebkitLineClamp: contentLineClamp,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
              wordBreak: "break-word",
              cursor: task.task_content ? "help" : "default",
            }}
          >
            {renderHighlightedText(task.task_content, searchKeyword)}
          </div>
        </Tooltip>

        {(assigneeName || fileCount > 0) && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              flexWrap: "wrap",
              marginTop: "auto",
            }}
          >
            {assigneeName && (
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <Avatar
                  size={19}
                  style={{
                    backgroundColor: "var(--accent)",
                    color: "#eff6ff",
                    fontSize: 10,
                  }}
                >
                  {assigneeName.slice(0, 1)}
                </Avatar>
                <span
                  style={{
                    fontSize: 11,
                    color: "var(--text-secondary)",
                    fontWeight: 700,
                  }}
                >
                  {assigneeName}
                </span>
              </div>
            )}
            {fileCount > 0 && (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  fontSize: 10,
                  color: "var(--text-primary)",
                  fontWeight: 700,
                }}
              >
                <PaperClipOutlined />
                {fileCount} {i18n.t("jobTasks.overview.attachments")}
              </span>
            )}
          </div>
        )}
      </div>
      {previewImageSrc ? (
        <div
          style={{
            width: previewSize,
            minWidth: previewSize,
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "flex-end",
          }}
        >
          <div
            style={{
              width: previewSize,
              height: previewSize,
              borderRadius: compact ? 12 : 14,
              overflow: "hidden",
              background: "var(--page-panel-muted-bg)",
              border: "1px solid var(--border-default)",
              boxShadow:
                "inset 0 1px 0 color-mix(in srgb, var(--surface-1) 40%, transparent)",
            }}
          >
            <img
              src={previewImageSrc}
              alt={task.title}
              draggable={false}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                onPreviewImage?.(previewImageSrc, task.title);
              }}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                display: "block",
                cursor: "zoom-in",
              }}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
};

const DroppableColumn = ({
  bucket,
  style,
  children,
}: {
  bucket: PlacementBucket;
  style?: CSSProperties;
  children: ReactNode;
}) => {
  const { isOver, setNodeRef } = useDroppable({
    id: `bucket-${bucket}`,
  });

  return (
    <div
      ref={setNodeRef}
      style={{
        ...style,
        outline: isOver ? "2px solid rgba(37,99,235,0.32)" : "none",
        outlineOffset: isOver ? 4 : 0,
        transition: "outline 0.18s ease",
      }}
    >
      {children}
    </div>
  );
};

const DraggableTaskCard = ({
  task,
  compact,
  assigneeName,
  fileCount,
  onTaskClick,
  onTaskEdit,
  onTaskDelete,
  onTaskStatusChange,
  statuses,
  ui,
  searchKeyword,
  previewImageSrc,
  onPreviewImage,
}: {
  task: JobTask;
  compact: boolean;
  assigneeName: string;
  fileCount: number;
  onTaskClick: (task: JobTask) => void;
  onTaskEdit: (task: JobTask) => void;
  onTaskDelete: (taskId: string) => void;
  onTaskStatusChange: (task: JobTask, status: string) => void;
  statuses: Record<string, string>;
  ui: OverviewUi;
  searchKeyword: string;
  previewImageSrc?: string | null;
  onPreviewImage?: (src: string, title: string) => void;
}) => {
  const { t } = useTranslation();
  const [isHovered, setIsHovered] = useState(false);
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: `task-${task.id}`,
  });

  const contextMenuItems: MenuProps["items"] = [
    {
      key: "edit",
      icon: <EditOutlined />,
      label: t("common.actions.edit"),
      onClick: () => onTaskEdit(task),
    },
    {
      key: "delete",
      icon: <DeleteOutlined />,
      label: t("common.actions.delete"),
      danger: true,
      onClick: () => onTaskDelete(task.id),
    },
    { type: "divider" },
    {
      type: "group",
      label: t("jobTasks.actions.quickStatus"),
      children: Object.values(statuses).map((status) => ({
        key: `status-${status}`,
        label: getStatusText(status),
        disabled: task.status === status,
        onClick: () => onTaskStatusChange(task, status),
      })),
    },
  ];

  return (
    <Dropdown trigger={["contextMenu"]} menu={{ items: contextMenuItems }}>
      <button
        ref={setNodeRef}
        type="button"
        {...listeners}
        {...attributes}
        onDoubleClick={() => onTaskClick(task)}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        style={{
          ...getTaskCardStyle(compact, ui, {
            isHovered: isHovered && !isDragging,
            isDragging,
          }),
          transform: CSS.Transform.toString(transform),
          transition: transition
            ? `${transition}, border-color 0.18s ease, box-shadow 0.18s ease`
            : "border-color 0.18s ease, box-shadow 0.18s ease, transform 0.18s ease",
          opacity: isDragging ? 0.45 : 1,
          cursor: isDragging ? "grabbing" : "default",
        }}
      >
        {renderTaskCardContent(
          task,
          compact,
          assigneeName,
          fileCount,
          searchKeyword,
          previewImageSrc,
          onPreviewImage,
        )}
      </button>
    </Dropdown>
  );
};

export const RegularTaskOverview = memo(
  ({
    tasks,
    users,
    onTaskClick,
    onTaskEdit,
    onTaskDelete,
    onTaskStatusChange,
    statuses,
    isTaskTrayOpen,
    onTaskTrayOpenChange,
    preserveUnknownTaskIds,
    boardPersistenceKey,
    searchKeyword = "",
    preferredCreateTaskId = null,
    onPreferredTaskPlaced,
  }: RegularTaskOverviewProps) => {
    const { t } = useTranslation();
    const containerRef = useRef<HTMLDivElement | null>(null);
    const [containerWidth, setContainerWidth] = useState(1280);
    const [containerMetrics, setContainerMetrics] = useState({
      left: 0,
      width: 0,
    });
    const [bucketMap, setBucketMap] = useState<CardBucketMap>({});
    const [bucketOrder, setBucketOrder] = useState<BucketOrderMap>(
      createEmptyBucketOrders(),
    );
    const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null);
    const [previewImage, setPreviewImage] = useState<{
      src: string;
      title: string;
    } | null>(null);
    const [isBoardStateLoaded, setIsBoardStateLoaded] = useState(false);
    const [savedBoardState, setSavedBoardState] =
      useState<JobTaskCardBoardState | null>(null);
    const [dayKey, setDayKey] = useState(() => getBoardReferenceDate());
    const bucketMapRef = useRef<CardBucketMap>({});
    const bucketOrderRef = useRef<BucketOrderMap>(createEmptyBucketOrders());
    const boardReferenceDateRef = useRef(dayKey);
    const hasHydratedBoardRef = useRef(false);
    const canAutoPersistBoardStateRef = useRef(false);
    const saveBoardTimerRef = useRef<number | null>(null);
    const pendingBoardStateRef = useRef<JobTaskCardBoardState | null>(null);
    const lastSavedBoardStateRef = useRef<string | null>(null);
    const now = useMemo(() => dayjs(dayKey), [dayKey]);
    const apiBaseUrl = useMemo(() => getEnvironment.getUrl() || "", []);

    const sensors = useSensors(
      useSensor(PointerSensor, {
        activationConstraint: { distance: 6 },
      }),
    );

    const flatTasks = useMemo(() => flattenTasks(tasks), [tasks]);

    useEffect(() => {
      bucketMapRef.current = bucketMap;
    }, [bucketMap]);

    useEffect(() => {
      bucketOrderRef.current = bucketOrder;
    }, [bucketOrder]);

    useEffect(() => {
      const node = containerRef.current;
      if (!node || typeof ResizeObserver === "undefined") return;

      const updateMetrics = () => {
        const rect = node.getBoundingClientRect();
        setContainerWidth(rect.width);
        setContainerMetrics({
          left: rect.left,
          width: rect.width,
        });
      };

      updateMetrics();

      const observer = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        setContainerWidth(entry.contentRect.width);
        updateMetrics();
      });

      observer.observe(node);

      window.addEventListener("resize", updateMetrics);
      window.addEventListener("scroll", updateMetrics, true);

      return () => {
        observer.disconnect();
        window.removeEventListener("resize", updateMetrics);
        window.removeEventListener("scroll", updateMetrics, true);
      };
    }, []);

    useEffect(() => {
      let timerId: number | null = null;

      const clearTimer = () => {
        if (timerId !== null) {
          window.clearTimeout(timerId);
        }
      };

      const syncDayKey = () => {
        const nextDayKey = getBoardReferenceDate();
        setDayKey((prev) => (prev === nextDayKey ? prev : nextDayKey));

        clearTimer();
        timerId = window.setTimeout(
          () => {
            syncDayKey();
          },
          Math.max(1000, dayjs().add(1, "day").startOf("day").diff(dayjs())),
        );
      };

      const handleVisibilityChange = () => {
        if (document.visibilityState === "visible") {
          syncDayKey();
        }
      };

      syncDayKey();
      window.addEventListener("focus", syncDayKey);
      document.addEventListener("visibilitychange", handleVisibilityChange);

      return () => {
        clearTimer();
        window.removeEventListener("focus", syncDayKey);
        document.removeEventListener(
          "visibilitychange",
          handleVisibilityChange,
        );
      };
    }, []);

    useEffect(() => {
      let cancelled = false;
      const emptyOrders = createEmptyBucketOrders();

      hasHydratedBoardRef.current = false;
      bucketMapRef.current = {};
      bucketOrderRef.current = emptyOrders;
      boardReferenceDateRef.current = getBoardReferenceDate();
      canAutoPersistBoardStateRef.current = false;
      pendingBoardStateRef.current = null;
      lastSavedBoardStateRef.current = null;
      setSavedBoardState(null);
      setBucketMap({});
      setBucketOrder(emptyOrders);
      setIsBoardStateLoaded(false);

      const loadBoardState = async () => {
        const localBoardState = readLocalBoardState(boardPersistenceKey);

        try {
          const remoteBoardState =
            await JobTaskService.getJobTaskCardBoardState();
          const boardState = selectPreferredBoardState(
            remoteBoardState,
            localBoardState,
          );
          if (cancelled) return;
          canAutoPersistBoardStateRef.current = Boolean(boardState);
          setSavedBoardState(boardState);
          boardReferenceDateRef.current =
            boardState?.referenceDate || getBoardReferenceDate();
          lastSavedBoardStateRef.current = boardState
            ? getBoardStateSignature(boardState)
            : null;
          if (boardState) {
            writeLocalBoardState(boardPersistenceKey, boardState);
          }
        } catch (error) {
          if (cancelled) return;
          console.error("Failed to load job task card board state:", error);
          canAutoPersistBoardStateRef.current = Boolean(localBoardState);
          setSavedBoardState(localBoardState);
          boardReferenceDateRef.current =
            localBoardState?.referenceDate || getBoardReferenceDate();
          lastSavedBoardStateRef.current = localBoardState
            ? getBoardStateSignature(localBoardState)
            : null;
          if (localBoardState) {
            writeLocalBoardState(boardPersistenceKey, localBoardState);
          }
        } finally {
          if (!cancelled) {
            setIsBoardStateLoaded(true);
          }
        }
      };

      loadBoardState();

      return () => {
        cancelled = true;
        if (saveBoardTimerRef.current !== null) {
          window.clearTimeout(saveBoardTimerRef.current);
          saveBoardTimerRef.current = null;
        }
        if (pendingBoardStateRef.current) {
          void JobTaskService.updateJobTaskCardBoardState(
            pendingBoardStateRef.current,
          ).catch((error) => {
            console.error(
              "Failed to flush pending job task card board state:",
              error,
            );
          });
        }
      };
    }, [boardPersistenceKey]);

    const tasksById = useMemo(() => {
      const map = new Map<string, JobTask>();
      flatTasks.forEach((task) => map.set(task.id, task));
      return map;
    }, [flatTasks]);

    const handlePreviewImage = (src: string, title: string) => {
      setPreviewImage({ src, title });
    };

    const scheduleBoardStateSave = useCallback(
      (
        nextOrder: BucketOrderMap,
        options?: {
          force?: boolean;
        },
      ) => {
        if (!options?.force && !canAutoPersistBoardStateRef.current) {
          return;
        }

        canAutoPersistBoardStateRef.current = true;
        const nextBoardState = createBoardStateFromOrders(
          nextOrder,
          dayKey,
          new Date().toISOString(),
        );
        const serializedState = getBoardStateSignature(nextBoardState);

        if (serializedState === lastSavedBoardStateRef.current) {
          return;
        }

        pendingBoardStateRef.current = nextBoardState;
        writeLocalBoardState(boardPersistenceKey, nextBoardState);

        if (saveBoardTimerRef.current !== null) {
          window.clearTimeout(saveBoardTimerRef.current);
        }

        saveBoardTimerRef.current = window.setTimeout(async () => {
          try {
            const savedState =
              await JobTaskService.updateJobTaskCardBoardState(nextBoardState);
            setSavedBoardState(savedState);
            boardReferenceDateRef.current = savedState.referenceDate || dayKey;
            lastSavedBoardStateRef.current = getBoardStateSignature(savedState);
            pendingBoardStateRef.current = null;
            writeLocalBoardState(boardPersistenceKey, savedState);
          } catch (error) {
            console.error("Failed to save job task card board state:", error);
          }
        }, 350);
      },
      [boardPersistenceKey, dayKey],
    );

    useEffect(() => {
      if (!isBoardStateLoaded) {
        return;
      }

      const sourceOrders = hasHydratedBoardRef.current
        ? bucketOrderRef.current
        : savedBoardState?.buckets || null;
      const sourceReferenceDate = hasHydratedBoardRef.current
        ? boardReferenceDateRef.current
        : savedBoardState?.referenceDate || null;

      const nextState = reconcileBucketState({
        sourceOrders,
        sourceReferenceDate,
        tasks: flatTasks,
        now,
        preserveUnknownTaskIds:
          preserveUnknownTaskIds ||
          (!hasHydratedBoardRef.current && flatTasks.length === 0),
      });

      hasHydratedBoardRef.current = true;
      boardReferenceDateRef.current = dayKey;

      setBucketMap((prev) =>
        areBucketMapsEqual(prev, nextState.bucketMap)
          ? prev
          : nextState.bucketMap,
      );
      setBucketOrder((prev) =>
        areBucketOrdersEqual(prev, nextState.bucketOrder)
          ? prev
          : nextState.bucketOrder,
      );
    }, [
      dayKey,
      flatTasks,
      isBoardStateLoaded,
      now,
      preserveUnknownTaskIds,
      savedBoardState,
    ]);

    useEffect(() => {
      if (!preferredCreateTaskId || !isBoardStateLoaded) {
        return;
      }

      if (!tasksById.has(preferredCreateTaskId)) {
        return;
      }

      const currentBucket = bucketMapRef.current[preferredCreateTaskId];
      if (currentBucket === "today") {
        onPreferredTaskPlaced?.();
        return;
      }

      const nextOrder: BucketOrderMap = {
        today: [preferredCreateTaskId],
        tomorrow: [...bucketOrderRef.current.tomorrow],
        dayAfterTomorrow: [...bucketOrderRef.current.dayAfterTomorrow],
        pool: [...bucketOrderRef.current.pool],
      };

      ORDERED_BUCKETS.forEach((bucket) => {
        if (bucket === "today") {
          nextOrder.today = [
            preferredCreateTaskId,
            ...bucketOrderRef.current.today.filter(
              (id) => id !== preferredCreateTaskId,
            ),
          ];
          return;
        }

        nextOrder[bucket] = nextOrder[bucket].filter(
          (id) => id !== preferredCreateTaskId,
        );
      });

      const nextBucketMap: CardBucketMap = {
        ...bucketMapRef.current,
        [preferredCreateTaskId]: "today",
      };

      ORDERED_BUCKETS.forEach((bucket) => {
        nextOrder[bucket].forEach((id) => {
          nextBucketMap[id] = bucket;
        });
      });

      bucketMapRef.current = nextBucketMap;
      bucketOrderRef.current = nextOrder;
      setBucketMap(nextBucketMap);
      setBucketOrder(nextOrder);
      scheduleBoardStateSave(nextOrder, { force: true });
      onPreferredTaskPlaced?.();
    }, [
      isBoardStateLoaded,
      onPreferredTaskPlaced,
      preferredCreateTaskId,
      scheduleBoardStateSave,
      tasksById,
    ]);

    const getUserName = (userId?: string) => {
      if (!userId) return "";
      const user = users.find((item) => item.id === userId);
      return user?.nickname || user?.username || "";
    };

    const columns = useMemo(() => {
      const today = now.startOf("day");
      const tomorrow = today.add(1, "day");
      const dayAfterTomorrow = today.add(2, "day");

      const grouped: Record<CardBucket, JobTask[]> = {
        today: (bucketOrder.today || [])
          .map((id) => tasksById.get(id))
          .filter((task): task is JobTask => Boolean(task)),
        tomorrow: (bucketOrder.tomorrow || [])
          .map((id) => tasksById.get(id))
          .filter((task): task is JobTask => Boolean(task)),
        dayAfterTomorrow: (bucketOrder.dayAfterTomorrow || [])
          .map((id) => tasksById.get(id))
          .filter((task): task is JobTask => Boolean(task)),
      };

      const meta: BucketMeta[] = [
        {
          key: "today",
          label: t("jobTasks.overview.today"),
          dateLabel: today.format("MM月DD日"),
          count: grouped.today.length,
        },
        {
          key: "tomorrow",
          label: t("jobTasks.overview.tomorrow"),
          dateLabel: tomorrow.format("MM月DD日"),
          count: grouped.tomorrow.length,
        },
        {
          key: "dayAfterTomorrow",
          label: t("jobTasks.overview.later"),
          dateLabel: t("jobTasks.overview.afterDate", {
            date: dayAfterTomorrow.format("MM月DD日"),
          }),
          count: grouped.dayAfterTomorrow.length,
        },
      ];

      return { grouped, meta };
    }, [bucketOrder, now, t, tasksById]);

    const poolTasks = useMemo(
      () =>
        (bucketOrder.pool || [])
          .map((id) => tasksById.get(id))
          .filter((task): task is JobTask => Boolean(task)),
      [bucketOrder.pool, tasksById],
    );

    const deadlineTask = useMemo(
      () =>
        flatTasks
          .filter((task) => getTaskScheduleDate(task))
          .sort(
            (a, b) =>
              dayjs(getTaskScheduleDate(a)!).valueOf() -
              dayjs(getTaskScheduleDate(b)!).valueOf(),
          )[0],
      [flatTasks],
    );

    const ui = useMemo(() => getOverviewUi(containerWidth), [containerWidth]);
    const isTight = containerWidth < 1420;
    const columnBoardHeight = isTaskTrayOpen
      ? "clamp(480px, calc(100vh - 330px), 860px)"
      : "clamp(560px, calc(100vh - 250px), 920px)";
    const taskPoolHeight = isTaskTrayOpen ? 168 : 0;

    const gridTemplateColumns = useMemo(() => {
      if (containerWidth >= 1520) {
        return "minmax(0, 1.34fr) minmax(0, 0.95fr) minmax(0, 0.71fr)";
      }

      if (containerWidth >= 1360) {
        return "minmax(0, 1.24fr) minmax(0, 0.94fr) minmax(0, 0.82fr)";
      }

      return "minmax(0, 1.16fr) minmax(0, 0.97fr) minmax(0, 0.87fr)";
    }, [containerWidth]);

    const handleDragStart = ({ active }: DragStartEvent) => {
      const taskId = String(active.id).replace("task-", "");
      setDraggingTaskId(taskId);
    };

    const handleDragEnd = ({ active, over }: DragEndEvent) => {
      setDraggingTaskId(null);
      if (!over) return;

      const taskId = String(active.id).replace("task-", "");
      const overId = String(over.id);
      const currentBucketMap = bucketMapRef.current;
      const currentBucketOrder = bucketOrderRef.current;
      const activeBucket = currentBucketMap[taskId];
      const overTaskId = overId.startsWith("task-")
        ? overId.replace("task-", "")
        : null;
      const nextBucket =
        overTaskId && currentBucketMap[overTaskId]
          ? currentBucketMap[overTaskId]
          : getDropBucketFromId(overId, currentBucketMap);

      if (!taskId || !activeBucket || !nextBucket) return;

      const nextOrder: BucketOrderMap = {
        today: [...currentBucketOrder.today],
        tomorrow: [...currentBucketOrder.tomorrow],
        dayAfterTomorrow: [...currentBucketOrder.dayAfterTomorrow],
        pool: [...currentBucketOrder.pool],
      };

      const activeItems = nextOrder[activeBucket];
      const activeIndex = activeItems.indexOf(taskId);

      if (activeIndex === -1) {
        return;
      }

      if (activeBucket === nextBucket) {
        if (!overTaskId) {
          const [moved] = activeItems.splice(activeIndex, 1);
          activeItems.push(moved);
        } else {
          const overIndex = activeItems.indexOf(overTaskId);
          if (overIndex === -1 || overIndex === activeIndex) {
            return;
          }
          nextOrder[activeBucket] = arrayMove(
            activeItems,
            activeIndex,
            overIndex,
          );
        }
      } else {
        const [moved] = activeItems.splice(activeIndex, 1);
        const targetItems = nextOrder[nextBucket];
        const targetIndex =
          overTaskId && targetItems.includes(overTaskId)
            ? targetItems.indexOf(overTaskId)
            : targetItems.length;
        targetItems.splice(targetIndex, 0, moved);
      }

      const nextBucketMap: CardBucketMap = {
        ...currentBucketMap,
        [taskId]: nextBucket,
      };

      ORDERED_BUCKETS.forEach((bucket) => {
        nextOrder[bucket].forEach((id) => {
          nextBucketMap[id] = bucket;
        });
      });

      if (
        activeBucket === nextBucket &&
        areBucketOrdersEqual(nextOrder, currentBucketOrder)
      ) {
        return;
      }

      bucketMapRef.current = nextBucketMap;
      bucketOrderRef.current = nextOrder;
      setBucketMap(nextBucketMap);
      setBucketOrder(nextOrder);
      scheduleBoardStateSave(nextOrder, { force: true });
    };

    const activeTask = draggingTaskId ? tasksById.get(draggingTaskId) : null;

    const renderEmptyCard = (label: string) => (
      <div
        style={{
          minHeight: ui.emptyCardMinHeight,
          borderRadius: 18,
          border:
            "1px dashed color-mix(in srgb, var(--border-strong) 70%, transparent)",
          backgroundColor:
            "color-mix(in srgb, var(--surface-1) 52%, transparent)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
          color: "var(--text-muted)",
          fontSize: isTight ? 13 : 14,
          fontWeight: 700,
          padding: "14px 14px",
        }}
      >
        {label}
      </div>
    );

    const renderDeadlineCard = () => (
      <div
        style={{
          minHeight: ui.deadlineMinHeight,
          borderRadius: 20,
          padding: "16px 14px",
          border:
            "1px solid color-mix(in srgb, var(--border-default) 72%, transparent)",
          backgroundColor:
            "color-mix(in srgb, var(--surface-1) 68%, transparent)",
          minWidth: 0,
        }}
      >
        <div
          style={{
            fontSize: 10,
            fontWeight: 900,
            letterSpacing: 1.4,
            color: "var(--text-secondary)",
            marginBottom: 12,
          }}
        >
          {t("jobTasks.overview.upcomingDeadlineTitle")}
        </div>

        {deadlineTask ? (
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <div
              style={{
                width: 46,
                height: 46,
                borderRadius: "50%",
                border: "4px solid var(--accent)",
                borderTopColor: "transparent",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 800,
                color: "var(--text-secondary)",
                fontSize: 11,
                flexShrink: 0,
              }}
            >
              75%
            </div>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: isTight ? 14 : 15,
                  lineHeight: "20px",
                  fontWeight: 800,
                  color: "var(--text-primary)",
                  display: "-webkit-box",
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: "vertical",
                  overflow: "hidden",
                  wordBreak: "break-word",
                }}
              >
                {deadlineTask.title}
              </div>
              <div
                style={{
                  marginTop: 4,
                  fontSize: 11,
                  color: "var(--text-muted)",
                }}
              >
                {getRemainingDaysText(getTaskScheduleDate(deadlineTask)!)}
              </div>
            </div>
          </div>
        ) : (
          <div
            style={{
              fontSize: 14,
              color: "var(--text-muted)",
              lineHeight: 1.7,
            }}
          >
            {t("jobTasks.overview.emptyUpcomingDeadline")}
          </div>
        )}
      </div>
    );

    const renderColumnContent = (bucket: CardBucket) => {
      const items = columns.grouped[bucket];
      const isDayAfterTomorrow = bucket === "dayAfterTomorrow";

      if (items.length === 0) {
        return (
          <>
            {renderEmptyCard(
              bucket === "today"
                ? t("jobTasks.overview.emptyToday")
                : bucket === "tomorrow"
                  ? t("jobTasks.overview.emptyTomorrow")
                  : t("jobTasks.overview.emptyLater"),
            )}
            {isDayAfterTomorrow && renderDeadlineCard()}
          </>
        );
      }

      return (
        <>
          {items.map((task) => {
            const compact =
              bucket === "tomorrow" ||
              (bucket === "dayAfterTomorrow" && ui.compactThirdColumn);

            return (
              <DraggableTaskCard
                key={task.id}
                task={task}
                compact={compact}
                assigneeName={getUserName(task.assigned_to_id)}
                fileCount={task.images?.length || 0}
                previewImageSrc={getTaskPreviewImageSrc(task, apiBaseUrl)}
                onPreviewImage={handlePreviewImage}
                onTaskClick={onTaskClick}
                onTaskEdit={onTaskEdit}
                onTaskDelete={onTaskDelete}
                onTaskStatusChange={onTaskStatusChange}
                statuses={statuses}
                ui={ui}
                searchKeyword={searchKeyword}
              />
            );
          })}
          {isDayAfterTomorrow && renderDeadlineCard()}
        </>
      );
    };

    const renderTaskTray = () => {
      if (!isTaskTrayOpen) return null;

      return (
        <div
          style={{
            position: "fixed",
            left: containerMetrics.left || 24,
            width: containerMetrics.width || undefined,
            right: containerMetrics.width ? undefined : 24,
            bottom: 88,
            zIndex: 12,
            borderRadius: 20,
            border: "1px solid var(--border-default)",
            background: "var(--surface-overlay)",
            boxShadow: "var(--shadow-elevated)",
            backdropFilter: "blur(16px)",
            padding: "12px 14px 12px",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 16,
              marginBottom: 8,
            }}
          >
            <Button
              type="text"
              icon={<CloseOutlined />}
              onClick={() => onTaskTrayOpenChange(false)}
              style={{
                width: 38,
                height: 38,
                borderRadius: 999,
                color: "var(--text-secondary)",
                flexShrink: 0,
              }}
            />
          </div>

          <DroppableColumn
            bucket="pool"
            style={{
              minWidth: 0,
              borderRadius: 18,
              border:
                poolTasks.length > 0
                  ? "1px solid var(--border-default)"
                  : "2px dashed color-mix(in srgb, var(--border-strong) 90%, transparent)",
              backgroundColor: "var(--page-panel-muted-bg)",
              padding: "12px",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 10,
                marginBottom: 8,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 10,
                    backgroundColor: "var(--surface-accent)",
                    color: "var(--accent)",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <InboxOutlined />
                </div>
                <div>
                  <div
                    style={{
                      fontSize: 13,
                      fontWeight: 800,
                      color: "var(--text-primary)",
                    }}
                  >
                    {t("jobTasks.overview.taskPoolTitle")}
                  </div>
                  <div
                    style={{
                      fontSize: 11,
                      color: "var(--text-muted)",
                    }}
                  >
                    {t("jobTasks.overview.taskPoolHint")}
                  </div>
                </div>
              </div>
              <span
                style={{
                  minWidth: 24,
                  height: 24,
                  borderRadius: 999,
                  backgroundColor: "var(--surface-3)",
                  color: "var(--text-secondary)",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: "0 8px",
                  fontSize: 12,
                  fontWeight: 800,
                }}
              >
                {poolTasks.length}
              </span>
            </div>

            {poolTasks.length === 0 ? (
              <div
                style={{
                  height: taskPoolHeight,
                  minHeight: taskPoolHeight,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  textAlign: "center",
                }}
              >
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={t("jobTasks.overview.taskPoolEmpty")}
                />
              </div>
            ) : (
              <SortableContext
                items={poolTasks.map((task) => `task-${task.id}`)}
                strategy={horizontalListSortingStrategy}
              >
                <div
                  className="regular-task-scrollbar-hidden"
                  style={{
                    display: "flex",
                    gap: 10,
                    overflowX: "auto",
                    overflowY: "hidden",
                    paddingBottom: 2,
                    minHeight: taskPoolHeight,
                  }}
                >
                  {poolTasks.map((task) => (
                    <div
                      key={task.id}
                      style={{
                        flex: "0 0 252px",
                        minWidth: 0,
                      }}
                    >
                      <DraggableTaskCard
                        task={task}
                        compact
                        assigneeName={getUserName(task.assigned_to_id)}
                        fileCount={task.images?.length || 0}
                        previewImageSrc={getTaskPreviewImageSrc(
                          task,
                          apiBaseUrl,
                        )}
                        onPreviewImage={handlePreviewImage}
                        onTaskClick={onTaskClick}
                        onTaskEdit={onTaskEdit}
                        onTaskDelete={onTaskDelete}
                        onTaskStatusChange={onTaskStatusChange}
                        statuses={statuses}
                        ui={ui}
                        searchKeyword={searchKeyword}
                      />
                    </div>
                  ))}
                </div>
              </SortableContext>
            )}
          </DroppableColumn>
        </div>
      );
    };

    return (
      <div
        ref={containerRef}
        style={{
          width: "100%",
          minWidth: 0,
          paddingTop: 8,
          paddingBottom: isTaskTrayOpen ? taskPoolHeight + 132 : 0,
          overflowX: "hidden",
        }}
      >
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns,
              gap: ui.columnGap,
              alignItems: "start",
              width: "100%",
              minWidth: 0,
            }}
          >
            {columns.meta.map((column) => (
              <DroppableColumn
                key={column.key}
                bucket={column.key}
                style={{
                  minWidth: 0,
                  height: columnBoardHeight,
                }}
              >
                <section
                  style={{
                    minWidth: 0,
                    height: "100%",
                    display: "flex",
                    flexDirection: "column",
                    borderRadius: 24,
                    backgroundColor: "transparent",
                    border: "none",
                    padding: "12px 8px 6px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      justifyContent: "space-between",
                      gap: 10,
                      marginBottom: 8,
                      minWidth: 0,
                      padding: "0 0 2px",
                      flexShrink: 0,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "flex-start",
                        flexWrap: "nowrap",
                        gap: 8,
                        minWidth: 0,
                        overflow: "hidden",
                      }}
                    >
                      <h4
                        style={{
                          margin: 0,
                          fontSize: ui.headingSize,
                          fontWeight: 900,
                          color: "var(--text-primary)",
                          lineHeight: 1.02,
                          minWidth: 0,
                          flex: "1 1 auto",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {column.label}
                      </h4>
                      <span
                        style={{
                          fontSize: ui.headerDateSize,
                          color: "var(--text-muted)",
                          fontWeight: 600,
                          lineHeight: 1.2,
                          whiteSpace: "nowrap",
                          flexShrink: 0,
                        }}
                      >
                        {column.dateLabel}
                      </span>
                      <span
                        style={{
                          minWidth: 24,
                          height: 22,
                          borderRadius: 999,
                          backgroundColor:
                            column.key === "today"
                              ? "var(--accent)"
                              : "var(--surface-3)",
                          color:
                            column.key === "today"
                              ? "#eff6ff"
                              : "var(--text-secondary)",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 11,
                          fontWeight: 800,
                          padding: "0 7px",
                          flexShrink: 0,
                        }}
                      >
                        {column.count}
                      </span>
                    </div>
                  </div>

                  <SortableContext
                    items={columns.grouped[column.key].map(
                      (task) => `task-${task.id}`,
                    )}
                    strategy={verticalListSortingStrategy}
                  >
                    <div
                      className="regular-task-scrollbar-hidden"
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: ui.gap,
                        minWidth: 0,
                        flex: 1,
                        overflowY: "auto",
                        overflowX: "hidden",
                        paddingRight: 4,
                        paddingBottom: 8,
                      }}
                    >
                      {renderColumnContent(column.key)}
                    </div>
                  </SortableContext>
                </section>
              </DroppableColumn>
            ))}
          </div>

          {renderTaskTray()}

          <DragOverlay>
            {activeTask ? (
              <div
                style={{
                  ...getTaskCardStyle(true, ui, {
                    isHovered: true,
                    isDragging: true,
                  }),
                  boxShadow: "0 20px 40px rgba(15,23,42,0.16)",
                  cursor: "grabbing",
                  transform: "rotate(2deg)",
                }}
              >
                {renderTaskCardContent(
                  activeTask,
                  true,
                  getUserName(activeTask.assigned_to_id),
                  activeTask.images?.length || 0,
                  searchKeyword,
                  getTaskPreviewImageSrc(activeTask, apiBaseUrl),
                  handlePreviewImage,
                )}
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
        <Modal
          open={Boolean(previewImage)}
          footer={null}
          onCancel={() => setPreviewImage(null)}
          width={920}
          centered
          styles={{
            body: {
              padding: 16,
              background: "var(--surface-1)",
            },
          }}
          title={previewImage?.title || "附件预览"}
        >
          {previewImage ? (
            <img
              src={previewImage.src}
              alt={previewImage.title}
              style={{
                width: "100%",
                maxHeight: "72vh",
                objectFit: "contain",
                display: "block",
                borderRadius: 16,
                background: "var(--surface-2)",
              }}
            />
          ) : null}
        </Modal>
      </div>
    );
  },
);

RegularTaskOverview.displayName = "RegularTaskOverview";
