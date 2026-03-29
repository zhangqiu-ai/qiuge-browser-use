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
  InboxOutlined,
  PaperClipOutlined,
} from "@ant-design/icons";
import { Avatar, Button, Empty } from "antd";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import dayjs from "dayjs";
import type { JobTask } from "../../../../api/slice/job-task/types";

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

interface RegularTaskOverviewProps {
  tasks: JobTask[];
  users: Array<{
    id: string;
    nickname?: string | null;
    username?: string | null;
    avatar?: string | null;
  }>;
  onTaskClick: (task: JobTask) => void;
  isTaskTrayOpen: boolean;
  onTaskTrayOpenChange: (open: boolean) => void;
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

const getTaskCardStyle = (compact: boolean, ui: OverviewUi): CSSProperties => ({
  width: "100%",
  minWidth: 0,
  textAlign: "left",
  borderRadius: compact ? 18 : 22,
  border: "1px solid rgba(15,23,42,0.04)",
  backgroundColor: "#ffffff",
  padding: compact ? ui.compactCardPadding : ui.regularCardPadding,
  boxShadow: "0 10px 28px rgba(15,23,42,0.045)",
  transition: "box-shadow 0.18s ease, transform 0.18s ease",
  userSelect: "none",
  touchAction: "none",
});

const renderTaskCardContent = (
  task: JobTask,
  compact: boolean,
  assigneeName: string,
  fileCount: number,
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
        {task.title}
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
        {task.task_content}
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
  ui,
}: {
  task: JobTask;
  compact: boolean;
  assigneeName: string;
  fileCount: number;
  onTaskClick: (task: JobTask) => void;
  ui: OverviewUi;
}) => {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: `task-${task.id}`,
    });

  return (
    <button
      ref={setNodeRef}
      type="button"
      {...listeners}
      {...attributes}
      onDoubleClick={() => onTaskClick(task)}
      style={{
        ...getTaskCardStyle(compact, ui),
        transform: CSS.Translate.toString(transform),
        opacity: isDragging ? 0.45 : 1,
        cursor: isDragging ? "grabbing" : "grab",
      }}
    >
      {renderTaskCardContent(task, compact, assigneeName, fileCount)}
    </button>
  );
};

export const RegularTaskOverview = memo(
  ({
    tasks,
    users,
    onTaskClick,
    isTaskTrayOpen,
    onTaskTrayOpenChange,
  }: RegularTaskOverviewProps) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const [containerWidth, setContainerWidth] = useState(1280);
    const [bucketMap, setBucketMap] = useState<CardBucketMap>({});
    const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null);
    const now = useMemo(() => dayjs(), []);

    const sensors = useSensors(
      useSensor(PointerSensor, {
        activationConstraint: { distance: 6 },
      }),
    );

    const flatTasks = useMemo(() => flattenTasks(tasks), [tasks]);

    useEffect(() => {
      const node = containerRef.current;
      if (!node || typeof ResizeObserver === "undefined") return;

      const updateWidth = (width: number) => {
        setContainerWidth(width);
      };

      updateWidth(node.getBoundingClientRect().width);

      const observer = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        updateWidth(entry.contentRect.width);
      });

      observer.observe(node);
      return () => observer.disconnect();
    }, []);

    useEffect(() => {
      setBucketMap((prev) => {
        const next: CardBucketMap = {};

        flatTasks.forEach((task) => {
          const previousBucket = prev[task.id];
          if (previousBucket) {
            next[task.id] = previousBucket;
            return;
          }

          const initialBucket = getInitialBucket(task, now);
          if (initialBucket) {
            next[task.id] = initialBucket;
          } else {
            next[task.id] = "pool";
          }
        });

        return next;
      });
    }, [flatTasks, now]);

    const tasksById = useMemo(() => {
      const map = new Map<string, JobTask>();
      flatTasks.forEach((task) => map.set(task.id, task));
      return map;
    }, [flatTasks]);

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
        today: [],
        tomorrow: [],
        dayAfterTomorrow: [],
      };

      flatTasks.forEach((task) => {
        const bucket = bucketMap[task.id];
        if (bucket && bucket !== "pool") {
          grouped[bucket].push(task);
        }
      });

      const sortByOriginalTime = (items: JobTask[]) =>
        items.slice().sort((a, b) => {
          const aTime = a.planned_completion_at
            ? dayjs(a.planned_completion_at).valueOf()
            : Number.MAX_SAFE_INTEGER;
          const bTime = b.planned_completion_at
            ? dayjs(b.planned_completion_at).valueOf()
            : Number.MAX_SAFE_INTEGER;
          return aTime - bTime;
        });

      grouped.today = sortByOriginalTime(grouped.today);
      grouped.tomorrow = sortByOriginalTime(grouped.tomorrow);
      grouped.dayAfterTomorrow = sortByOriginalTime(grouped.dayAfterTomorrow);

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
    }, [bucketMap, flatTasks, now]);

    const poolTasks = useMemo(
      () =>
        flatTasks.filter((task) => {
          const bucket = bucketMap[task.id];
          return bucket === "pool";
        }),
      [bucketMap, flatTasks],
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

    const handleDragStart = ({ active }: DragStartEvent) => {
      const taskId = String(active.id).replace("task-", "");
      setDraggingTaskId(taskId);
    };

    const handleDragEnd = ({ active, over }: DragEndEvent) => {
      setDraggingTaskId(null);
      if (!over) return;

      const taskId = String(active.id).replace("task-", "");
      const nextBucket = getDropBucketFromId(String(over.id), bucketMap);

      if (!taskId || !nextBucket) return;

      setBucketMap((prev) => {
        if (prev[taskId] === nextBucket) {
          return prev;
        }

        return {
          ...prev,
          [taskId]: nextBucket,
        };
      });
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
                ui={ui}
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
            position: "sticky",
            bottom: 18,
            width: "100%",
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
                      ui={ui}
                    />
                  </div>
                ))}
              </div>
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
          paddingBottom: isTaskTrayOpen ? 20 : 0,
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
                      display: "grid",
                      gridTemplateColumns: "minmax(0, 1fr) auto",
                      alignItems: "start",
                      columnGap: 10,
                      rowGap: 8,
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
                        flexWrap: "wrap",
                        gap: 10,
                        minWidth: 0,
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
                          minWidth: 30,
                          height: 30,
                          borderRadius: 999,
                          backgroundColor:
                            column.key === "today" ? "#1677ff" : "#e5e7eb",
                          color: column.key === "today" ? "#fff" : "#334155",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 14,
                          fontWeight: 800,
                          padding: "0 10px",
                          flexShrink: 0,
                        }}
                      >
                        {column.count}
                      </span>
                    </div>

                    <span
                      style={{
                        fontSize: ui.headerDateSize,
                        color: "#64748b",
                        fontWeight: 600,
                        lineHeight: 1.2,
                        whiteSpace: "nowrap",
                        alignSelf: "center",
                      }}
                    >
                      {column.dateLabel}
                    </span>
                  </div>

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
                </section>
              </DroppableColumn>
            ))}
          </div>

          {renderTaskTray()}

          <DragOverlay>
            {activeTask ? (
              <div
                style={{
                  ...getTaskCardStyle(true, ui),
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
