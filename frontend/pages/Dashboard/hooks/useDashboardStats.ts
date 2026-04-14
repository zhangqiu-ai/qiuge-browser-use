import { useMemo } from "react";
import dayjs from "dayjs";
import { useJobTasksStore } from "../../../stores";
import { STATUS_META, PRIORITY_META } from "../constants";

export const useDashboardStats = () => {
  const { allJobTasksForSelection } = useJobTasksStore();

  const stats = useMemo(() => {
    const tasks = allJobTasksForSelection || [];
    const total = tasks.length;
    const completed = tasks.filter((t) => t.status === "completed").length;
    const pending = tasks.filter((t) => t.status === "pending").length;
    const inProgress = tasks.filter((t) => t.status === "in_progress").length;

    // 计算逾期任务 (未完成 且 计划完成时间 < 当前时间)
    const now = dayjs();

    // 定义非活跃状态（已结束的任务）
    const INACTIVE_STATUSES = ["completed", "archived", "discarded"];

    // 筛选出所有活跃任务（未完成）
    const activeTasks = tasks.filter(
      (t) => !INACTIVE_STATUSES.includes(t.status),
    );

    const overdue = activeTasks.filter((t) => {
      // 优先使用要求完成时间，如果没有则使用计划完成时间
      const deadline = t.required_completion_at || t.planned_completion_at;
      if (!deadline) return false;
      // 只要截止时间在当前时间之前，就算逾期
      return dayjs(deadline).isBefore(now);
    }).length;

    // 本周即将到期 (未来7天内到期)
    const upcomingDeadline = activeTasks.filter((t) => {
      const deadline = t.required_completion_at || t.planned_completion_at;
      if (!deadline) return false;
      const date = dayjs(deadline);
      const sevenDaysLater = now.add(7, "day");

      // 截止时间在当前时间之后，且在7天后之前
      return date.isAfter(now) && date.isBefore(sevenDaysLater);
    }).length;

    const completionRate =
      total > 0 ? Math.round((completed / total) * 100) : 0;

    // 状态分布
    const statusDist = Object.keys(STATUS_META)
      .map((key) => ({
        key,
        labelKey: STATUS_META[key].labelKey,
        color: STATUS_META[key].chartColor,
        count: tasks.filter((t) => t.status === key).length,
      }))
      .sort((a, b) => b.count - a.count);

    // 优先级分布
    const priorityDist = Object.keys(PRIORITY_META).map((key) => ({
      key,
      labelKey: PRIORITY_META[key].labelKey,
      color: PRIORITY_META[key].chartColor,
      count: tasks.filter((t) => t.priority === key).length,
    }));

    return {
      total,
      completed,
      pending,
      inProgress,
      overdue,
      completionRate,
      statusDist,
      priorityDist,
      upcomingDeadline,
    };
  }, [allJobTasksForSelection]);

  // 获取最近任务 (按更新时间倒序，取前5条)
  const recentTasks = useMemo(() => {
    return [...(allJobTasksForSelection || [])]
      .sort(
        (a, b) =>
          new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime(),
      )
      .slice(0, 5);
  }, [allJobTasksForSelection]);

  // 获取即将到期任务 (未完成，按计划完成时间排序，取前5条)
  const dueSoonTasks = useMemo(() => {
    return [...(allJobTasksForSelection || [])]
      .filter(
        (t) =>
          t.status !== "completed" &&
          t.status !== "archived" &&
          (t.required_completion_at || t.planned_completion_at),
      )
      .sort((a, b) => {
        const dateA = new Date(
          a.required_completion_at || a.planned_completion_at || 0,
        ).getTime();
        const dateB = new Date(
          b.required_completion_at || b.planned_completion_at || 0,
        ).getTime();
        return dateA - dateB;
      })
      .slice(0, 5);
  }, [allJobTasksForSelection]);

  return {
    stats,
    recentTasks,
    dueSoonTasks,
  };
};
