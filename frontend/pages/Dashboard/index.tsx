import { useEffect, useMemo, useState } from "react";
import {
  Card,
  Row,
  Col,
  List,
  Typography,
  Tag,
  Progress,
  Button,
  Space,
  Table,
  Tooltip,
  Badge,
  Empty,
  Spin,
} from "antd";
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  WarningOutlined,
  UserOutlined,
  ArrowRightOutlined,
  PieChartOutlined,
  BarChartOutlined,
  UnorderedListOutlined,
  CalendarOutlined,
  SyncOutlined,
  PauseCircleOutlined,
  InfoCircleOutlined,
  ExclamationCircleOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { useJobTasksStore } from "../../stores";
import { useNavigate } from "react-router-dom";

const { Text, Title } = Typography;

// 状态标签映射
const STATUS_LABELS: Record<string, { text: string; color: string }> = {
  in_progress: { text: "进行中", color: "processing" },
  pending: { text: "等待中", color: "warning" },
  paused: { text: "暂停中", color: "default" },
  completed: { text: "已完成", color: "success" },
  archived: { text: "已归档", color: "purple" },
  discarded: { text: "废弃", color: "error" },
  other: { text: "其它", color: "default" },
};

// 优先级映射
const PRIORITY_LABELS: Record<string, { text: string; color: string }> = {
  urgent: { text: "紧急", color: "#f5222d" },
  high: { text: "高", color: "#fa541c" },
  medium: { text: "中", color: "#fa8c16" },
  low: { text: "低", color: "#52c41a" },
};

export const Dashboard = () => {
  const navigate = useNavigate();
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

  // 计算统计数据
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

    console.log("Dashboard Stats Debug:", {
      total: tasks.length,
      active: activeTasks.length,
      overdue,
      upcomingDeadline,
      sampleTask: activeTasks[0],
    });

    const completionRate =
      total > 0 ? Math.round((completed / total) * 100) : 0;

    // 状态分布
    const statusDist = Object.keys(STATUS_LABELS)
      .map((key) => ({
        key,
        label: STATUS_LABELS[key].text,
        color: STATUS_LABELS[key].color,
        count: tasks.filter((t) => t.status === key).length,
      }))
      .sort((a, b) => b.count - a.count);

    // 优先级分布
    const priorityDist = Object.keys(PRIORITY_LABELS).map((key) => ({
      key,
      label: PRIORITY_LABELS[key].text,
      color: PRIORITY_LABELS[key].color,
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

  const cardStyle = {
    borderRadius: "12px",
    boxShadow: "0 2px 8px rgba(0,0,0,0.05)",
    height: "100%",
    border: "none",
  };

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      {/* 顶部标题栏 */}
      <div className="mb-6 flex justify-between items-center">
        <div>
          <Title level={3} style={{ marginBottom: 0 }}>
            工作任务概览
          </Title>
          <Text type="secondary">实时监控任务进度、状态分布及预警信息</Text>
        </div>
        <Space>
          <Text type="secondary" style={{ fontSize: "12px" }}>
            上次更新: {dayjs().format("HH:mm:ss")}
          </Text>
          <Button
            icon={<SyncOutlined spin={refreshing} />}
            onClick={handleRefresh}
            type="text"
          />
          <Button type="primary" onClick={() => navigate("/job-tasks/regular")}>
            任务管理
          </Button>
        </Space>
      </div>

      <Spin spinning={isLoading && !allJobTasksForSelection.length}>
        {/* 关键指标卡片 */}
        <Row gutter={[16, 16]} className="mb-6">
          <Col xs={24} sm={12} md={6} lg={6}>
            <Card
              style={cardStyle}
              bodyStyle={{
                padding: "20px 24px",
                height: "100%",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              <div className="flex justify-between items-start">
                <div>
                  <Text type="secondary" className="mb-1 block">
                    总任务数
                  </Text>
                  <Title level={2} style={{ margin: 0 }}>
                    {stats.total}
                  </Title>
                </div>
                <div className="p-2 rounded-full bg-blue-50 text-blue-500">
                  <UnorderedListOutlined style={{ fontSize: 20 }} />
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-gray-100">
                <div className="flex justify-between items-center mb-1">
                  <Space size={4}>
                    <CheckCircleOutlined className="text-gray-400" />
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      完成率
                    </Text>
                  </Space>
                  <Text strong style={{ fontSize: 14 }}>
                    {stats.completionRate}%
                  </Text>
                </div>
                <Progress
                  percent={stats.completionRate}
                  showInfo={false}
                  strokeColor="#1890ff"
                  size="small"
                  status="active"
                />
              </div>
            </Card>
          </Col>

          <Col xs={24} sm={12} md={6} lg={6}>
            <Card
              style={cardStyle}
              bodyStyle={{
                padding: "20px 24px",
                height: "100%",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              <div className="flex justify-between items-start">
                <div>
                  <Text type="secondary" className="mb-1 block">
                    进行中
                  </Text>
                  <Title level={2} style={{ margin: 0, color: "#1890ff" }}>
                    {stats.inProgress}
                  </Title>
                </div>
                <div className="p-2 rounded-full bg-blue-50 text-blue-500">
                  <ClockCircleOutlined style={{ fontSize: 20 }} />
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-gray-100 flex justify-between items-center">
                <Space size={4}>
                  <PauseCircleOutlined style={{ color: "#faad14" }} />
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    等待中
                  </Text>
                </Space>
                <Text strong style={{ fontSize: 14, color: "#faad14" }}>
                  {stats.pending}
                </Text>
              </div>
            </Card>
          </Col>

          <Col xs={24} sm={12} md={6} lg={6}>
            <Card
              style={cardStyle}
              bodyStyle={{
                padding: "20px 24px",
                height: "100%",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              <div className="flex justify-between items-start">
                <div>
                  <Text type="secondary" className="mb-1 block">
                    本周即将到期
                  </Text>
                  <Title level={2} style={{ margin: 0, color: "#faad14" }}>
                    {stats.upcomingDeadline}
                  </Title>
                </div>
                <div className="p-2 rounded-full bg-orange-50 text-orange-500">
                  <CalendarOutlined style={{ fontSize: 20 }} />
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-gray-100 flex justify-between items-center">
                <Space size={4}>
                  <InfoCircleOutlined className="text-gray-400" />
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    需优先处理
                  </Text>
                </Space>
                {stats.upcomingDeadline > 0 && <Badge status="warning" />}
              </div>
            </Card>
          </Col>

          <Col xs={24} sm={12} md={6} lg={6}>
            <Card
              style={cardStyle}
              bodyStyle={{
                padding: "20px 24px",
                height: "100%",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              <div className="flex justify-between items-start">
                <div>
                  <Text type="secondary" className="mb-1 block">
                    已逾期
                  </Text>
                  <Title level={2} style={{ margin: 0, color: "#ff4d4f" }}>
                    {stats.overdue}
                  </Title>
                </div>
                <div className="p-2 rounded-full bg-red-50 text-red-500">
                  <WarningOutlined style={{ fontSize: 20 }} />
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-gray-100 flex justify-between items-center">
                <Space size={4}>
                  <ExclamationCircleOutlined style={{ color: "#ff4d4f" }} />
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    请立即跟进
                  </Text>
                </Space>
                {stats.overdue > 0 && <Badge status="error" />}
              </div>
            </Card>
          </Col>
        </Row>

        {/* 图表分析区域 */}
        <Row gutter={[16, 16]} className="mb-6">
          {/* 状态分布 */}
          <Col xs={24} lg={12} xl={8}>
            <Card
              title={
                <Space>
                  <PieChartOutlined />
                  任务状态分布
                </Space>
              }
              style={cardStyle}
            >
              <div className="flex flex-col gap-4">
                {stats.statusDist.map((item) => (
                  <div key={item.key} className="w-full">
                    <div className="flex justify-between mb-1">
                      <Text>{item.label}</Text>
                      <Text type="secondary">
                        {item.count} (
                        {Math.round((item.count / stats.total) * 100) || 0}%)
                      </Text>
                    </div>
                    <Progress
                      percent={
                        Math.round((item.count / stats.total) * 100) || 0
                      }
                      status="active"
                      strokeColor={
                        item.key === "in_progress"
                          ? "#1890ff"
                          : item.key === "completed"
                            ? "#52c41a"
                            : item.key === "pending"
                              ? "#faad14"
                              : item.key === "overdue"
                                ? "#ff4d4f"
                                : "#d9d9d9"
                      }
                      showInfo={false}
                      size="small"
                    />
                  </div>
                ))}
                {stats.total === 0 && (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="暂无数据"
                  />
                )}
              </div>
            </Card>
          </Col>

          {/* 优先级分布 (模拟柱状图) */}
          <Col xs={24} lg={12} xl={8}>
            <Card
              title={
                <Space>
                  <BarChartOutlined />
                  优先级分布
                </Space>
              }
              style={cardStyle}
            >
              <div className="h-full flex flex-col justify-center">
                {stats.total > 0 ? (
                  <div className="flex justify-around items-end h-48 pb-4">
                    {stats.priorityDist.map((item) => (
                      <div
                        key={item.key}
                        className="flex flex-col items-center gap-2 group"
                      >
                        <div className="relative flex items-end h-32 w-12 bg-gray-100 rounded-t-lg overflow-hidden">
                          <div
                            className="w-full transition-all duration-500 ease-in-out"
                            style={{
                              height: `${Math.max((item.count / stats.total) * 100, 5)}%`,
                              backgroundColor:
                                item.key === "urgent"
                                  ? "#f5222d"
                                  : item.key === "high"
                                    ? "#fa541c"
                                    : item.key === "medium"
                                      ? "#fa8c16"
                                      : "#52c41a",
                            }}
                          />
                          <div className="absolute top-0 w-full text-center text-xs font-bold text-gray-600 mt-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            {item.count}
                          </div>
                        </div>
                        <Text style={{ fontSize: 12 }}>{item.label}</Text>
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          {Math.round((item.count / stats.total) * 100)}%
                        </Text>
                      </div>
                    ))}
                  </div>
                ) : (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="暂无数据"
                  />
                )}
              </div>
            </Card>
          </Col>

          {/* 即将到期任务列表 */}
          <Col xs={24} xl={8}>
            <Card
              title={
                <Space>
                  <ClockCircleOutlined />
                  即将到期
                </Space>
              }
              extra={
                <Button
                  type="link"
                  size="small"
                  onClick={() => navigate("/job-tasks/regular")}
                >
                  查看全部
                </Button>
              }
              style={cardStyle}
            >
              <List
                dataSource={dueSoonTasks}
                renderItem={(item) => (
                  <List.Item key={item.id} className="px-0">
                    <List.Item.Meta
                      avatar={
                        <Badge
                          status={
                            dayjs(
                              item.required_completion_at ||
                                item.planned_completion_at,
                            ).isBefore(dayjs())
                              ? "error"
                              : "warning"
                          }
                        />
                      }
                      title={
                        <Text
                          ellipsis={{ tooltip: item.title }}
                          style={{ maxWidth: 200, display: "inline-block" }}
                        >
                          {item.title}
                        </Text>
                      }
                      description={
                        <Space size="small">
                          <Tag
                            color={
                              PRIORITY_LABELS[item.priority]?.color || "default"
                            }
                            style={{
                              marginRight: 0,
                              fontSize: 10,
                              lineHeight: "18px",
                            }}
                          >
                            {PRIORITY_LABELS[item.priority]?.text}
                          </Tag>
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            {item.required_completion_at ||
                            item.planned_completion_at
                              ? dayjs(
                                  item.required_completion_at ||
                                    item.planned_completion_at,
                                ).format("MM-DD HH:mm")
                              : "无截止日期"}
                          </Text>
                        </Space>
                      }
                    />
                    {item.assigned_to_id && (
                      <Tooltip title="负责人">
                        <UserOutlined style={{ color: "#bfbfbf" }} />
                      </Tooltip>
                    )}
                  </List.Item>
                )}
                locale={{
                  emptyText: (
                    <Empty
                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                      description="没有即将到期的任务"
                    />
                  ),
                }}
              />
            </Card>
          </Col>
        </Row>

        {/* 最近更新任务表格 */}
        <Card
          title="最近更新任务"
          extra={
            <Button type="link" onClick={() => navigate("/job-tasks/regular")}>
              进入任务管理 <ArrowRightOutlined />
            </Button>
          }
          style={cardStyle}
          className="mb-6"
        >
          <Table
            dataSource={recentTasks}
            rowKey="id"
            pagination={false}
            columns={[
              {
                title: "任务标题",
                dataIndex: "title",
                key: "title",
                render: (text) => <Text strong>{text}</Text>,
              },
              {
                title: "状态",
                dataIndex: "status",
                key: "status",
                render: (status) => (
                  <Tag color={STATUS_LABELS[status]?.color || "default"}>
                    {STATUS_LABELS[status]?.text || status}
                  </Tag>
                ),
              },
              {
                title: "优先级",
                dataIndex: "priority",
                key: "priority",
                render: (priority) => (
                  <Tag color={PRIORITY_LABELS[priority]?.color || "default"}>
                    {PRIORITY_LABELS[priority]?.text || priority}
                  </Tag>
                ),
              },
              {
                title: "要求完成时间",
                dataIndex: "required_completion_at",
                key: "required_completion_at",
                render: (date) =>
                  date ? dayjs(date).format("YYYY-MM-DD HH:mm") : "-",
                responsive: ["md"],
              },
              {
                title: "更新时间",
                dataIndex: "updated_at",
                key: "updated_at",
                render: (date) => dayjs(date).format("MM-DD HH:mm"),
                responsive: ["lg"],
              },
            ]}
          />
        </Card>
      </Spin>
    </div>
  );
};

export default Dashboard;
