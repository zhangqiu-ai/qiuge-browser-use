import { memo, useMemo } from "react";
import {
  CalendarOutlined,
  ClockCircleOutlined,
  EnvironmentOutlined,
  FileOutlined,
  FireOutlined,
  LinkOutlined,
  PaperClipOutlined,
  PlusCircleOutlined,
  StarFilled,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { Avatar } from "antd";
import type { JobTask } from "../../../../api/slice/job-task/types";

interface RegularTaskOverviewProps {
  tasks: JobTask[];
  users: Array<{
    id: string;
    nickname?: string | null;
    username?: string | null;
    avatar?: string | null;
  }>;
  onTaskClick: (task: JobTask) => void;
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

const getTaskDateKey = (task: JobTask): string | null => {
  if (!task.planned_completion_at) return null;
  return dayjs(task.planned_completion_at).startOf("day").format("YYYY-MM-DD");
};

const getTaskTimeLabel = (task: JobTask): string => {
  if (!task.planned_completion_at) return "未设置";
  return dayjs(task.planned_completion_at).format("hh:mm A");
};

const emptyCardStyle: React.CSSProperties = {
  minHeight: 182,
  borderRadius: 28,
  border: "2px dashed #d7dee8",
  backgroundColor: "#ffffff",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  textAlign: "center",
  color: "#a0aec0",
  fontSize: 16,
  fontWeight: 700,
  padding: "18px 22px",
};

export const RegularTaskOverview = memo(
  ({ tasks, users, onTaskClick }: RegularTaskOverviewProps) => {
    const timeline = useMemo(() => {
      const flatTasks = flattenTasks(tasks);
      const today = dayjs().startOf("day");
      const tomorrow = today.add(1, "day");
      const dayAfterTomorrow = today.add(2, "day");

      const grouped = {
        today: [] as JobTask[],
        tomorrow: [] as JobTask[],
        dayAfterTomorrow: [] as JobTask[],
      };

      flatTasks
        .slice()
        .sort((a, b) => {
          const aTime = a.planned_completion_at
            ? dayjs(a.planned_completion_at).valueOf()
            : Number.MAX_SAFE_INTEGER;
          const bTime = b.planned_completion_at
            ? dayjs(b.planned_completion_at).valueOf()
            : Number.MAX_SAFE_INTEGER;
          return aTime - bTime;
        })
        .forEach((task) => {
          const dateKey = getTaskDateKey(task);
          if (!dateKey) return;

          if (dateKey === today.format("YYYY-MM-DD")) grouped.today.push(task);
          else if (dateKey === tomorrow.format("YYYY-MM-DD"))
            grouped.tomorrow.push(task);
          else if (dateKey === dayAfterTomorrow.format("YYYY-MM-DD"))
            grouped.dayAfterTomorrow.push(task);
        });

      return {
        grouped,
        labels: {
          today: today.format("MM月DD日"),
          tomorrow: tomorrow.format("MM月DD日"),
          dayAfterTomorrow: dayAfterTomorrow.format("MM月DD日"),
        },
      };
    }, [tasks]);

    const getUserName = (userId?: string) => {
      if (!userId) return "";
      const user = users.find((item) => item.id === userId);
      return user?.nickname || user?.username || "";
    };

    const renderTaskCard = (task: JobTask, compact = false) => {
      const priorityColor = getPriorityColor(task.priority);
      const assigneeName = getUserName(task.assigned_to_id);
      const fileCount = task.images?.length || 0;

      return (
        <button
          key={task.id}
          type="button"
          onClick={() => onTaskClick(task)}
          style={{
            width: "100%",
            textAlign: "left",
            borderRadius: compact ? 24 : 28,
            border: "1px solid rgba(15,23,42,0.04)",
            backgroundColor: "#ffffff",
            padding: compact ? "20px 20px 18px" : "24px 26px 22px",
            boxShadow: "0 10px 30px rgba(15,23,42,0.04)",
            cursor: "pointer",
            transition: "transform 0.18s ease, box-shadow 0.18s ease",
          }}
          onMouseEnter={(event) => {
            event.currentTarget.style.transform = "translateY(-2px)";
            event.currentTarget.style.boxShadow =
              "0 16px 34px rgba(15,23,42,0.08)";
          }}
          onMouseLeave={(event) => {
            event.currentTarget.style.transform = "translateY(0)";
            event.currentTarget.style.boxShadow =
              "0 10px 30px rgba(15,23,42,0.04)";
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              marginBottom: 16,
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
              }}
            />
            <span
              style={{
                fontSize: 12,
                color: "#475569",
                fontWeight: 700,
                letterSpacing: 0.8,
              }}
            >
              {getTaskTimeLabel(task)}
            </span>
          </div>

          <div
            style={{
              fontSize: compact ? 18 : 20,
              lineHeight: compact ? "26px" : "30px",
              fontWeight: 800,
              color: "#111827",
              marginBottom: 10,
              display: "-webkit-box",
              WebkitLineClamp: compact ? 2 : 2,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
            }}
          >
            {task.title}
          </div>

          <div
            style={{
              fontSize: 14,
              lineHeight: 1.7,
              color: "#475569",
              marginBottom: fileCount > 0 || assigneeName ? 18 : 0,
              display: "-webkit-box",
              WebkitLineClamp: compact ? 3 : 2,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
            }}
          >
            {task.task_content}
          </div>

          {(assigneeName || fileCount > 0) && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 14,
                flexWrap: "wrap",
              }}
            >
              {assigneeName && (
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Avatar
                    size={24}
                    style={{ backgroundColor: "#0f5dc7", fontSize: 11 }}
                  >
                    {assigneeName.slice(0, 1)}
                  </Avatar>
                  <span
                    style={{ fontSize: 12, color: "#334155", fontWeight: 700 }}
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
        </button>
      );
    };

    const todayTasks = timeline.grouped.today;
    const tomorrowTasks = timeline.grouped.tomorrow;
    const dayAfterTasks = timeline.grouped.dayAfterTomorrow;
    const deadlineTask = [...todayTasks, ...tomorrowTasks, ...dayAfterTasks]
      .filter((task) => task.planned_completion_at)
      .sort(
        (a, b) =>
          dayjs(a.planned_completion_at).valueOf() -
          dayjs(b.planned_completion_at).valueOf(),
      )[0];

    return (
      <div style={{ width: "100%", paddingTop: 6 }}>
        <div style={{ marginBottom: 38 }}>
          <div
            style={{
              fontSize: 40,
              fontWeight: 900,
              color: "#0f172a",
              lineHeight: 1.12,
              marginBottom: 10,
              letterSpacing: -0.8,
            }}
          >
            Weekly Overview
          </div>
          <div style={{ fontSize: 20, color: "#475569", fontWeight: 500 }}>
            Your schedule for the next 72 hours.
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "minmax(430px,1.38fr) minmax(300px,0.94fr) minmax(240px,0.68fr)",
            gap: 28,
            alignItems: "start",
          }}
        >
          <section style={{ minWidth: 0 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 18,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <h4
                  style={{
                    margin: 0,
                    fontSize: 28,
                    fontWeight: 900,
                    color: "#0f172a",
                    whiteSpace: "nowrap",
                  }}
                >
                  今日任务
                </h4>
                <span
                  style={{
                    minWidth: 30,
                    height: 30,
                    borderRadius: 999,
                    backgroundColor: "#1677ff",
                    color: "#fff",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 14,
                    fontWeight: 800,
                    padding: "0 10px",
                  }}
                >
                  {todayTasks.length}
                </span>
              </div>
              <span style={{ fontSize: 14, color: "#64748b", fontWeight: 600 }}>
                {timeline.labels.today}
              </span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              {todayTasks.length === 0 ? (
                <div style={emptyCardStyle}>今日暂无计划任务</div>
              ) : (
                todayTasks.map((task) => renderTaskCard(task))
              )}
            </div>
          </section>

          <section style={{ minWidth: 0 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 18,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <h4
                  style={{
                    margin: 0,
                    fontSize: 28,
                    fontWeight: 900,
                    color: "#0f172a",
                    whiteSpace: "nowrap",
                  }}
                >
                  明日任务
                </h4>
                <span
                  style={{
                    minWidth: 30,
                    height: 30,
                    borderRadius: 999,
                    backgroundColor: "#e5e7eb",
                    color: "#334155",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 14,
                    fontWeight: 800,
                    padding: "0 10px",
                  }}
                >
                  {tomorrowTasks.length}
                </span>
              </div>
              <span style={{ fontSize: 14, color: "#64748b", fontWeight: 600 }}>
                {timeline.labels.tomorrow}
              </span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              {tomorrowTasks.length > 0 ? (
                <button
                  type="button"
                  onClick={() => onTaskClick(tomorrowTasks[0])}
                  style={{
                    minHeight: 182,
                    width: "100%",
                    textAlign: "left",
                    borderRadius: 28,
                    border: "none",
                    background:
                      "linear-gradient(160deg, #0f5dc7 0%, #0b4fab 60%, #0d58be 100%)",
                    padding: "24px 24px 22px",
                    color: "#fff",
                    position: "relative",
                    overflow: "hidden",
                    cursor: "pointer",
                    boxShadow: "0 16px 32px rgba(15,93,199,0.22)",
                  }}
                >
                  <div
                    style={{
                      fontSize: 12,
                      opacity: 0.82,
                      fontWeight: 700,
                      letterSpacing: 1.4,
                    }}
                  >
                    ALL DAY
                  </div>
                  <div
                    style={{
                      marginTop: 14,
                      maxWidth: "84%",
                      fontSize: 24,
                      lineHeight: "32px",
                      fontWeight: 900,
                      letterSpacing: -0.3,
                    }}
                  >
                    {tomorrowTasks[0].title}
                  </div>
                  <div
                    style={{
                      marginTop: 16,
                      display: "flex",
                      gap: 8,
                      flexWrap: "wrap",
                    }}
                  >
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 4,
                        borderRadius: 999,
                        backgroundColor: "rgba(255,255,255,0.18)",
                        padding: "4px 10px",
                        fontSize: 12,
                        fontWeight: 700,
                      }}
                    >
                      <EnvironmentOutlined />
                      任务计划
                    </span>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 4,
                        borderRadius: 999,
                        backgroundColor: "rgba(255,255,255,0.18)",
                        padding: "4px 10px",
                        fontSize: 12,
                        fontWeight: 700,
                      }}
                    >
                      <ClockCircleOutlined />
                      {getTaskTimeLabel(tomorrowTasks[0])}
                    </span>
                  </div>
                  <span
                    style={{
                      position: "absolute",
                      right: -18,
                      bottom: -22,
                      fontSize: 116,
                      opacity: 0.14,
                    }}
                  >
                    <FireOutlined />
                  </span>
                </button>
              ) : (
                <div style={emptyCardStyle}>明日暂无计划任务</div>
              )}

              {tomorrowTasks.slice(1).map((task) => renderTaskCard(task, true))}

              <button
                type="button"
                style={{
                  minHeight: 106,
                  width: "100%",
                  borderRadius: 24,
                  border: "2px dashed #d8e2ec",
                  backgroundColor: "#ffffff",
                  color: "#93a4bc",
                  fontWeight: 800,
                  letterSpacing: 1.2,
                  fontSize: 15,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 10,
                  cursor: "pointer",
                }}
              >
                <PlusCircleOutlined />
                ADD TOMORROW TASK
              </button>
            </div>
          </section>

          <section style={{ minWidth: 0 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 18,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <h4
                  style={{
                    margin: 0,
                    fontSize: 26,
                    fontWeight: 900,
                    color: "#0f172a",
                    whiteSpace: "nowrap",
                  }}
                >
                  后天任务
                </h4>
                <span
                  style={{
                    minWidth: 30,
                    height: 30,
                    borderRadius: 999,
                    backgroundColor: "#e5e7eb",
                    color: "#334155",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 14,
                    fontWeight: 800,
                    padding: "0 10px",
                  }}
                >
                  {dayAfterTasks.length}
                </span>
              </div>
              <span style={{ fontSize: 14, color: "#64748b", fontWeight: 600 }}>
                {timeline.labels.dayAfterTomorrow}
              </span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              {dayAfterTasks.length === 0 ? (
                <div
                  style={{
                    ...emptyCardStyle,
                    minHeight: 170,
                    borderRadius: 24,
                  }}
                >
                  后天暂无计划任务
                </div>
              ) : (
                dayAfterTasks.map((task) => renderTaskCard(task, true))
              )}

              <div
                style={{
                  minHeight: 166,
                  borderRadius: 28,
                  padding: "22px 20px",
                  border: "1px solid rgba(148,163,184,0.22)",
                  backgroundColor: "rgba(244,245,248,0.8)",
                }}
              >
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 900,
                    letterSpacing: 1.8,
                    color: "#475569",
                    marginBottom: 18,
                  }}
                >
                  UPCOMING DEADLINE
                </div>

                {deadlineTask ? (
                  <div
                    style={{ display: "flex", gap: 14, alignItems: "center" }}
                  >
                    <div
                      style={{
                        width: 58,
                        height: 58,
                        borderRadius: "50%",
                        border: "4px solid #0f5dc7",
                        borderTopColor: "transparent",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontWeight: 800,
                        color: "#334155",
                        fontSize: 12,
                      }}
                    >
                      75%
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 18,
                          lineHeight: "26px",
                          fontWeight: 800,
                          color: "#111827",
                          display: "-webkit-box",
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: "vertical",
                          overflow: "hidden",
                        }}
                      >
                        {deadlineTask.title}
                      </div>
                      <div
                        style={{ marginTop: 4, fontSize: 13, color: "#64748b" }}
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
                  <div
                    style={{ fontSize: 14, color: "#94a3b8", lineHeight: 1.7 }}
                  >
                    暂无即将到期任务
                  </div>
                )}
              </div>

              {dayAfterTasks.length > 0 && (
                <div
                  style={{
                    minHeight: 146,
                    borderRadius: 24,
                    border: "1px dashed #d6dde8",
                    backgroundColor: "#fbfcff",
                    padding: "20px",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <StarFilled style={{ color: "#2563eb", fontSize: 20 }} />
                    <span
                      style={{
                        fontSize: 12,
                        color: "#334155",
                        fontWeight: 700,
                        letterSpacing: 0.8,
                      }}
                    >
                      04:00 PM
                    </span>
                  </div>
                  <div>
                    <div
                      style={{
                        fontSize: 16,
                        fontWeight: 800,
                        color: "#111827",
                        marginBottom: 8,
                      }}
                    >
                      预留提醒时段
                    </div>
                    <div
                      style={{
                        fontSize: 14,
                        lineHeight: 1.7,
                        color: "#64748b",
                      }}
                    >
                      保持轻量排期，避免任务列视觉过满。
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>

        <div
          style={{
            marginTop: 20,
            display: "flex",
            gap: 18,
            flexWrap: "wrap",
            fontSize: 12,
            color: "#94a3b8",
          }}
        >
          <span
            style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            <CalendarOutlined />
            仅展示 planned_completion_at 在 72 小时内的任务
          </span>
          <span
            style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            <LinkOutlined />
            点击卡片可查看任务详情
          </span>
          <span
            style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            <FileOutlined />
            当前卡片与任务表格共享搜索和状态筛选
          </span>
        </div>
      </div>
    );
  },
);

RegularTaskOverview.displayName = "RegularTaskOverview";
