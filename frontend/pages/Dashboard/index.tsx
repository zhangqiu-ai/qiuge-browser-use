import { useEffect, useState } from "react";
import { Row, Spin } from "antd";
import { useJobTasksStore } from "../../stores";
import { useDashboardStats } from "./hooks/useDashboardStats";
import { DashboardHeader } from "./components/DashboardHeader";
import { KeyMetricsCards } from "./components/KeyMetricsCards";
import { TaskDistributionCharts } from "./components/TaskDistributionCharts";
import { DueSoonList } from "./components/DueSoonList";
import { RecentTasksTable } from "./components/RecentTasksTable";

export const Dashboard = () => {
  const { fetchAllJobTasksForSelection, allJobTasksForSelection, isLoading } =
    useJobTasksStore();
  const [refreshing, setRefreshing] = useState(false);

  // 初始化加载数据
  useEffect(() => {
    fetchAllJobTasksForSelection();
  }, [fetchAllJobTasksForSelection]);

  // 手动刷新
  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchAllJobTasksForSelection();
    setRefreshing(false);
  };

  const { stats, recentTasks, dueSoonTasks } = useDashboardStats();

  return (
    <div className="theme-page theme-page--overview">
      <DashboardHeader refreshing={refreshing} onRefresh={handleRefresh} />

      <Spin spinning={isLoading && !allJobTasksForSelection.length}>
        <KeyMetricsCards stats={stats} />

        <Row gutter={[12, 12]} className="mb-4">
          <TaskDistributionCharts stats={stats} />
          <DueSoonList tasks={dueSoonTasks} />
        </Row>

        <RecentTasksTable tasks={recentTasks} />
      </Spin>
    </div>
  );
};

export default Dashboard;
