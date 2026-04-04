import {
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
  EditOutlined,
  InboxOutlined,
  PaperClipOutlined,
} from "@ant-design/icons";
import { Avatar, Button, Dropdown, Empty } from "antd";
import type { MenuProps } from "antd";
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
import type {
  JobTask,
  JobTaskCardBoardState,
} from "../../../../api/slice/job-task/types";
import { getStatusText } from "../utils/statusHelpers";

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
  onTaskStatusChange: (task: JobTask, status: string) => void;
  statuses: Record<string, string>;
  isTaskTrayOpen: boolean;
  onTaskTrayOpenChange: (open: boolean) => void;
  preserveUnknownTaskIds: boolean;
  searchKeyword?: string;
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
): JobTaskCardBoardState => ({
  version: 1,
  buckets: {
    today: [...bucketOrder.today],
    tomorrow: [...bucketOrder.tomorrow],
    dayAfterTomorrow: [...bucketOrder.dayAfterTomorrow],
    pool: [...bucketOrder.pool],
  },
});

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
  tasks,
  now,
  preserveUnknownTaskIds,
}: {
  sourceOrders?: Partial<BucketOrderMap> | null;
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

  ORDERED_BUCKETS.forEach((bucket) => {
    normalizedSource[bucket].forEach((id) => {
      if (!preserveUnknownTaskIds && !visibleTaskIds.has(id)) {
        return;
      }

      if (seen.has(id)) {
        return;
      }

      nextOrder[bucket].push(id);
      seen.add(id);
    });
  });

  const orderedTasks = tasks.slice().sort((a, b) => {
    const aTime = a.planned_completion_at
      ? dayjs(a.planned_completion_at).valueOf()
      : Number.MAX_SAFE_INTEGER;
    const bTime = b.planned_completion_at
      ? dayjs(b.planned_completion_at).valueOf()
      : Number.MAX_SAFE_INTEGER;
    return aTime - bTime;
  });

  orderedTasks.forEach((task) => {
    if (seen.has(task.id)) {
      return;
    }

    const bucket = getInitialBucket(task, now) ?? "pool";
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
    low: "#cbd5e1",
    medium: "#2563eb",
    high: "#15803d",
    urgent: "#dc2626",
  };

  return colorMap[priority] || "#cbd5e1";
};

const getTaskTimeLabel = (task: JobTask): string => {
  if (!task.planned_completion_at) return "NO TIME";
  return dayjs(task.planned_completion_at).format("hh:mm A");
};

const getInitialBucket = (
  task: JobTask,
  now: dayjs.Dayjs,
): CardBucket | null => {
  if (!task.planned_completion_at) return null;

  const target = dayjs(task.planned_completion_at).startOf("day");
  const diff = target.diff(now.startOf("day"), "day");

  if (diff === 0) return "today";
  if (diff === 1) return "tomorrow";
  if (diff >= 2) return "dayAfterTomorrow";

  return null;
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
      headingSize: 30,
      gap: 18,
      columnGap: 26,
      headerDateSize: 15,
      compactThirdColumn: false,
      emptyCardMinHeight: 162,
      compactCardPadding: "16px 16px 14px",
      regularCardPadding: "18px 18px 16px",
      footerSize: 13,
      deadlineMinHeight: 164,
    };
  }

  if (containerWidth >= 1380) {
    return {
      titleSize: 64,
      subtitleSize: 24,
      headingSize: 24,
      gap: 16,
      columnGap: 20,
      headerDateSize: 14,
      compactThirdColumn: true,
      emptyCardMinHeight: 150,
      compactCardPadding: "15px 15px 13px",
      regularCardPadding: "17px 17px 15px",
      footerSize: 12,
      deadlineMinHeight: 156,
    };
  }

  return {
    titleSize: 56,
    subtitleSize: 20,
    headingSize: 19,
    gap: 14,
    columnGap: 16,
    headerDateSize: 13,
    compactThirdColumn: true,
    emptyCardMinHeight: 138,
    compactCardPadding: "14px 14px 12px",
    regularCardPadding: "16px 16px 14px",
    footerSize: 12,
    deadlineMinHeight: 148,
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

  return {
    width: "100%",
    minWidth: 0,
    textAlign: "left",
    borderRadius: compact ? 18 : 22,
    border: isHovered
      ? "1px solid rgba(37,99,235,0.34)"
      : "1px solid rgba(15,23,42,0.04)",
    backgroundColor: "#ffffff",
    padding: compact ? ui.compactCardPadding : ui.regularCardPadding,
    boxShadow: isDragging
      ? "0 16px 34px rgba(15,23,42,0.16)"
      : isHovered
        ? "0 16px 34px rgba(37,99,235,0.14)"
        : "0 10px 28px rgba(15,23,42,0.045)",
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
            backgroundColor: "rgba(250, 204, 21, 0.55)",
            color: "#0f172a",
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
) => {
  const priorityColor = getPriorityColor(task.priority);

  return (
    <>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          marginBottom: 14,
          gap: 10,
        }}
      >
        <span
          style={{
            width: 10,
            height: 10,
            marginTop: 4,
            borderRadius: 999,
            backgroundColor: priorityColor,
            display: "inline-block",
            flexShrink: 0,
          }}
        />
        <span
          style={{
            fontSize: compact ? 10 : 11,
            color: "#475569",
            fontWeight: 700,
            letterSpacing: compact ? 0.55 : 0.7,
            marginLeft: "auto",
            whiteSpace: "nowrap",
          }}
        >
          {getTaskTimeLabel(task)}
        </span>
      </div>

      <div
        style={{
          fontSize: compact ? 15 : 17,
          lineHeight: compact ? "21px" : "24px",
          fontWeight: 800,
          color: "#111827",
          marginBottom: 8,
          display: "-webkit-box",
          WebkitLineClamp: 2,
          WebkitBoxOrient: "vertical",
          overflow: "hidden",
          wordBreak: "break-word",
        }}
      >
        {renderHighlightedText(task.title, searchKeyword)}
      </div>

      <div
        style={{
          fontSize: compact ? 12 : 13,
          lineHeight: 1.55,
          color: "#475569",
          marginBottom: assigneeName || fileCount > 0 ? 16 : 0,
          display: "-webkit-box",
          WebkitLineClamp: compact ? 2 : 3,
          WebkitBoxOrient: "vertical",
          overflow: "hidden",
          wordBreak: "break-word",
        }}
      >
        {renderHighlightedText(task.task_content, searchKeyword)}
      </div>

      {(assigneeName || fileCount > 0) && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          {assigneeName && (
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Avatar
                size={23}
                style={{ backgroundColor: "#0f5dc7", fontSize: 11 }}
              >
                {assigneeName.slice(0, 1)}
              </Avatar>
              <span style={{ fontSize: 12, color: "#334155", fontWeight: 700 }}>
                {assigneeName}
              </span>
            </div>
          )}
          {fileCount > 0 && (
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                fontSize: 12,
                color: "#1e293b",
                fontWeight: 700,
              }}
            >
              <PaperClipOutlined />
              {fileCount} Files
            </span>
          )}
        </div>
      )}
    </>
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
  onTaskStatusChange,
  statuses,
  ui,
  searchKeyword,
}: {
  task: JobTask;
  compact: boolean;
  assigneeName: string;
  fileCount: number;
  onTaskClick: (task: JobTask) => void;
  onTaskEdit: (task: JobTask) => void;
  onTaskStatusChange: (task: JobTask, status: string) => void;
  statuses: Record<string, string>;
  ui: OverviewUi;
  searchKeyword: string;
}) => {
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
      label: "编辑任务",
      onClick: () => onTaskEdit(task),
    },
    { type: "divider" },
    {
      type: "group",
      label: "快速修改状态",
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
    onTaskStatusChange,
    statuses,
    isTaskTrayOpen,
    onTaskTrayOpenChange,
    preserveUnknownTaskIds,
    searchKeyword = "",
  }: RegularTaskOverviewProps) => {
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
    const [isBoardStateLoaded, setIsBoardStateLoaded] = useState(false);
    const [savedBoardState, setSavedBoardState] =
      useState<JobTaskCardBoardState | null>(null);
    const bucketMapRef = useRef<CardBucketMap>({});
    const bucketOrderRef = useRef<BucketOrderMap>(createEmptyBucketOrders());
    const hasHydratedBoardRef = useRef(false);
    const saveBoardTimerRef = useRef<number | null>(null);
    const lastSavedBoardStateRef = useRef<string | null>(null);
    const now = useMemo(() => dayjs(), []);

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
      let cancelled = false;

      const loadBoardState = async () => {
        try {
          const boardState = await JobTaskService.getJobTaskCardBoardState();
          if (cancelled) return;
          setSavedBoardState(boardState);
          lastSavedBoardStateRef.current = boardState
            ? JSON.stringify(boardState)
            : null;
        } catch (error) {
          if (cancelled) return;
          console.error("Failed to load job task card board state:", error);
          setSavedBoardState(null);
          lastSavedBoardStateRef.current = null;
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
        }
      };
    }, []);

    const tasksById = useMemo(() => {
      const map = new Map<string, JobTask>();
      flatTasks.forEach((task) => map.set(task.id, task));
      return map;
    }, [flatTasks]);

    useEffect(() => {
      if (!isBoardStateLoaded) {
        return;
      }

      const sourceOrders = hasHydratedBoardRef.current
        ? bucketOrderRef.current
        : savedBoardState?.buckets || null;

      const nextState = reconcileBucketState({
        sourceOrders,
        tasks: flatTasks,
        now,
        preserveUnknownTaskIds,
      });

      hasHydratedBoardRef.current = true;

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
      flatTasks,
      isBoardStateLoaded,
      now,
      preserveUnknownTaskIds,
      savedBoardState,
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
          label: "今天",
          dateLabel: today.format("MM月DD日"),
          count: grouped.today.length,
        },
        {
          key: "tomorrow",
          label: "明天",
          dateLabel: tomorrow.format("MM月DD日"),
          count: grouped.tomorrow.length,
        },
        {
          key: "dayAfterTomorrow",
          label: "后续",
          dateLabel: `${dayAfterTomorrow.format("MM月DD日")}后`,
          count: grouped.dayAfterTomorrow.length,
        },
      ];

      return { grouped, meta };
    }, [bucketOrder, now, tasksById]);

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
          .filter((task) => task.planned_completion_at)
          .sort(
            (a, b) =>
              dayjs(a.planned_completion_at).valueOf() -
              dayjs(b.planned_completion_at).valueOf(),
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

    const scheduleBoardStateSave = (nextOrder: BucketOrderMap) => {
      const nextBoardState = createBoardStateFromOrders(nextOrder);
      const serializedState = JSON.stringify(nextBoardState);

      if (serializedState === lastSavedBoardStateRef.current) {
        return;
      }

      if (saveBoardTimerRef.current !== null) {
        window.clearTimeout(saveBoardTimerRef.current);
      }

      saveBoardTimerRef.current = window.setTimeout(async () => {
        try {
          const savedState =
            await JobTaskService.updateJobTaskCardBoardState(nextBoardState);
          setSavedBoardState(savedState);
          lastSavedBoardStateRef.current = JSON.stringify(savedState);
        } catch (error) {
          console.error("Failed to save job task card board state:", error);
        }
      }, 350);
    };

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
      scheduleBoardStateSave(nextOrder);
    };

    const activeTask = draggingTaskId ? tasksById.get(draggingTaskId) : null;

    const renderEmptyCard = (label: string) => (
      <div
        style={{
          minHeight: ui.emptyCardMinHeight,
          borderRadius: 22,
          border: "2px dashed #d7dee8",
          backgroundColor: "#ffffff",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
          color: "#a0aec0",
          fontSize: isTight ? 14 : 15,
          fontWeight: 700,
          padding: "18px 18px",
        }}
      >
        {label}
      </div>
    );

    const renderDeadlineCard = () => (
      <div
        style={{
          minHeight: ui.deadlineMinHeight,
          borderRadius: 24,
          padding: "20px 18px",
          border: "1px solid rgba(148,163,184,0.22)",
          backgroundColor: "rgba(244,245,248,0.8)",
          minWidth: 0,
        }}
      >
        <div
          style={{
            fontSize: 11,
            fontWeight: 900,
            letterSpacing: 1.6,
            color: "#475569",
            marginBottom: 18,
          }}
        >
          UPCOMING DEADLINE
        </div>

        {deadlineTask ? (
          <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
            <div
              style={{
                width: 54,
                height: 54,
                borderRadius: "50%",
                border: "4px solid #0f5dc7",
                borderTopColor: "transparent",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 800,
                color: "#334155",
                fontSize: 12,
                flexShrink: 0,
              }}
            >
              75%
            </div>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: isTight ? 15 : 17,
                  lineHeight: "24px",
                  fontWeight: 800,
                  color: "#111827",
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
                  fontSize: 12,
                  color: "#64748b",
                }}
              >
                剩余{" "}
                {Math.max(
                  0,
                  dayjs(deadlineTask.planned_completion_at).diff(
                    dayjs().startOf("day"),
                    "day",
                  ),
                )}{" "}
                天
              </div>
            </div>
          </div>
        ) : (
          <div style={{ fontSize: 14, color: "#94a3b8", lineHeight: 1.7 }}>
            暂无即将到期任务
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
                ? "今日暂无计划任务"
                : bucket === "tomorrow"
                  ? "明日暂无计划任务"
                  : "后续暂无计划任务",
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
                onTaskClick={onTaskClick}
                onTaskEdit={onTaskEdit}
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
            borderRadius: 24,
            border: "1px solid rgba(226,232,240,0.95)",
            background:
              "linear-gradient(180deg, rgba(255,255,255,0.98) 0%, rgba(248,250,252,0.98) 100%)",
            boxShadow: "0 22px 50px rgba(15,23,42,0.14)",
            backdropFilter: "blur(16px)",
            padding: "14px 16px 14px",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 16,
              marginBottom: 12,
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
                color: "#475569",
                flexShrink: 0,
              }}
            />
          </div>

          <DroppableColumn
            bucket="pool"
            style={{
              minWidth: 0,
              borderRadius: 20,
              border:
                poolTasks.length > 0
                  ? "1px solid rgba(226,232,240,0.9)"
                  : "2px dashed #d7dee8",
              backgroundColor: "rgba(248,250,252,0.92)",
              padding: "14px",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
                marginBottom: 12,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 12,
                    backgroundColor: "#e8f0ff",
                    color: "#0f5dc7",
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
                      fontSize: 14,
                      fontWeight: 800,
                      color: "#0f172a",
                    }}
                  >
                    未安排任务
                  </div>
                  <div
                    style={{
                      fontSize: 12,
                      color: "#64748b",
                    }}
                  >
                    左右滑动浏览，拖到目标列即可
                  </div>
                </div>
              </div>
              <span
                style={{
                  minWidth: 28,
                  height: 28,
                  borderRadius: 999,
                  backgroundColor: "#e2e8f0",
                  color: "#334155",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: "0 10px",
                  fontSize: 13,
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
                  description="当前筛选结果里的任务都已经进入三列了"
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
                    gap: 12,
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
                        flex: "0 0 288px",
                        minWidth: 0,
                      }}
                    >
                      <DraggableTaskCard
                        task={task}
                        compact
                        assigneeName={getUserName(task.assigned_to_id)}
                        fileCount={task.images?.length || 0}
                        onTaskClick={onTaskClick}
                        onTaskEdit={onTaskEdit}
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
          paddingTop: 6,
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
                    backgroundColor: "rgba(255,255,255,0.36)",
                    padding: "0 0 8px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                      marginBottom: 12,
                      minWidth: 0,
                      padding: "0 0 6px",
                      flexShrink: 0,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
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
                          color: "#0f172a",
                          lineHeight: 1.12,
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
                          color: "#64748b",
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
                          height: 24,
                          borderRadius: 999,
                          backgroundColor:
                            column.key === "today" ? "#1677ff" : "#e5e7eb",
                          color: column.key === "today" ? "#fff" : "#334155",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 12,
                          fontWeight: 800,
                          padding: "0 8px",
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
                )}
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      </div>
    );
  },
);

RegularTaskOverview.displayName = "RegularTaskOverview";
