import { useEffect, useState, memo } from "react";
import {
  Card,
  Row,
  Col,
  Statistic,
  List,
  Typography,
  Tag,
  Progress,
  Button,
  Space,
  Tabs,
  message,
} from "antd";
import {
  ToolOutlined,
  ProjectOutlined,
  TeamOutlined,
  DollarOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import {
  moldService,
  projectService,
  quotationService,
  customerService,
  moldDevelopmentService,
  moldModificationService,
} from "../../api";
import type { Project } from "../../api/slice/project/types";
import type { Quotation } from "../../api/slice/quotation/types";
import type { MoldDevelopment } from "../../api/slice/mold-development/types";
import type { MoldModification } from "../../api/slice/mold-modification/types";
import type { Mold } from "../../api/slice/mold/types";

const { Title, Text } = Typography;

interface DashboardData {
  molds: {
    total: number;
    inUse: number;
    maintenance: number;
    retired: number;
  };
  projects: {
    total: number;
    ongoing: number;
    completed: number;
    delayed: number;
  };
  customers: {
    total: number;
    active: number;
  };
  quotations: {
    total: number;
    pending: number;
    approved: number;
  };
  recentMoldDevelopments: MoldDevelopment[];
  recentMoldModifications: MoldModification[];
  recentProjects: Project[];
  recentQuotations: Quotation[];
}

export const Dashboard = memo(() => {
  const { t } = useTranslation();
  const [isLoading, setIsLoading] = useState(true);
  const [dashboardData, setDashboardData] = useState<DashboardData>({
    molds: { total: 0, inUse: 0, maintenance: 0, retired: 0 },
    projects: { total: 0, ongoing: 0, completed: 0, delayed: 0 },
    customers: { total: 0, active: 0 },
    quotations: { total: 0, pending: 0, approved: 0 },
    recentMoldDevelopments: [],
    recentMoldModifications: [],
    recentProjects: [],
    recentQuotations: [],
  });

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setIsLoading(true);
        const [
          moldsRes,
          projectsRes,
          quotationsRes,
          customersRes,
          moldDevelopmentsRes,
          moldModificationsRes,
        ] = await Promise.all([
          moldService.getMolds({ page: 1, size: 10 }),
          projectService.getProjects({ page: 1, size: 10 }),
          quotationService.getQuotations({ page: 1, size: 10 }),
          customerService.getCustomers({ page: 1, size: 10 }),
          moldDevelopmentService.getMoldDevelopments({ page: 1, size: 5 }),
          moldModificationService.getMoldModifications({ page: 1, size: 5 }),
        ]);

        // 验证响应数据
        if (
          !moldsRes ||
          !projectsRes ||
          !quotationsRes ||
          !customersRes ||
          !moldDevelopmentsRes ||
          !moldModificationsRes
        ) {
          throw new Error("Invalid response data");
        }

        console.log("moldsRes:", moldsRes);

        setDashboardData({
          molds: {
            total: moldsRes.count,
            inUse: moldsRes.data.filter((m: Mold) => m.status === "in_use")
              .length,
            maintenance: moldsRes.data.filter(
              (m: Mold) => m.status === "maintenance",
            ).length,
            retired: moldsRes.data.filter((m: Mold) => m.status === "retired")
              .length,
          },
          projects: {
            total: projectsRes.count,
            ongoing: projectsRes.data.filter(
              (p: Project) => p.status === "in_progress",
            ).length,
            completed: projectsRes.data.filter(
              (p: Project) => p.status === "completed",
            ).length,
            delayed: projectsRes.data.filter(
              (p: Project) =>
                p.planned_end_date &&
                new Date(p.planned_end_date) < new Date() &&
                p.status !== "completed",
            ).length,
          },
          customers: {
            total: customersRes.count,
            active: customersRes.data.length,
          },
          quotations: {
            total: quotationsRes.count,
            pending: quotationsRes.data.filter(
              (q: Quotation) => q.status === "pending",
            ).length,
            approved: quotationsRes.data.filter(
              (q: Quotation) => q.status === "approved",
            ).length,
          },
          recentMoldDevelopments: moldDevelopmentsRes.data,
          recentMoldModifications: moldModificationsRes.data,
          recentProjects: projectsRes.data,
          recentQuotations: quotationsRes.data,
        });
      } catch (error) {
        console.error("Error fetching dashboard data:", error);
        message.error("获取数据失败，请稍后重试");
      } finally {
        setIsLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  const getStatusTag = (status: string) => {
    const statusMap: Record<string, { color: string; text: string }> = {
      in_use: { color: "success", text: "使用中" },
      maintenance: { color: "warning", text: "维护中" },
      retired: { color: "default", text: "已报废" },
      planning: { color: "blue", text: "计划中" },
      in_progress: { color: "processing", text: "进行中" },
      completed: { color: "success", text: "已完成" },
      on_hold: { color: "warning", text: "已暂停" },
      cancelled: { color: "default", text: "已取消" },
      pending: { color: "warning", text: "待审核" },
      approved: { color: "success", text: "已批准" },
    };

    const { color, text } = statusMap[status] || {
      color: "default",
      text: status,
    };
    return <Tag color={color}>{text}</Tag>;
  };

  const tabItems = [
    {
      key: "molds",
      label: (
        <span>
          <ToolOutlined />
          模具开发
        </span>
      ),
      children: (
        <List
          loading={isLoading}
          dataSource={dashboardData.recentMoldDevelopments}
          renderItem={(item) => (
            <List.Item
              key={item.id}
              actions={[
                <Button key="view" type="link" size="small">
                  查看
                </Button>,
              ]}
            >
              <List.Item.Meta
                title={
                  <Space>
                    {item.mold_id} {getStatusTag(item.development_status)}
                  </Space>
                }
                description={
                  <Space direction="vertical">
                    <Text type="secondary">
                      预计完成: {item.expected_completion_date}
                    </Text>
                    <Text type="secondary">
                      负责人: {item.responsible_person}
                    </Text>
                  </Space>
                }
              />
              <div style={{ width: 180 }}>
                <Progress
                  percent={
                    item.development_status === "completed"
                      ? 100
                      : item.development_status === "in_progress"
                        ? 50
                        : 0
                  }
                  size="small"
                />
              </div>
            </List.Item>
          )}
        />
      ),
    },
    {
      key: "projects",
      label: (
        <span>
          <ProjectOutlined />
          项目进度
        </span>
      ),
      children: (
        <List
          loading={isLoading}
          dataSource={dashboardData.recentProjects}
          renderItem={(item) => (
            <List.Item
              key={item.id}
              actions={[
                <Button key="view" type="link" size="small">
                  查看
                </Button>,
              ]}
            >
              <List.Item.Meta
                title={
                  <Space>
                    {item.name} {getStatusTag(item.status)}
                  </Space>
                }
                description={
                  <Space direction="vertical">
                    <Text type="secondary">
                      计划开始: {item.planned_start_date}
                    </Text>
                  </Space>
                }
              />
            </List.Item>
          )}
        />
      ),
    },
    {
      key: "quotations",
      label: (
        <span>
          <DollarOutlined />
          最新报价
        </span>
      ),
      children: (
        <List
          loading={isLoading}
          dataSource={dashboardData.recentQuotations}
          renderItem={(item) => (
            <List.Item
              key={item.id}
              actions={[
                <Button key="view" type="link" size="small">
                  查看
                </Button>,
              ]}
            >
              <List.Item.Meta
                title={
                  <Space>
                    报价单号: {item.code} {getStatusTag(item.status)}
                  </Space>
                }
                description={
                  <Space direction="vertical">
                    <Text type="secondary">
                      报价日期: {item.quotation_date}
                    </Text>
                    <Text type="secondary">
                      总金额: {item.total_amount} {item.currency}
                    </Text>
                  </Space>
                }
              />
            </List.Item>
          )}
        />
      ),
    },
  ];

  return (
    <div
      className="p-6"
      style={{ width: "100%", height: "100%", overflow: "auto" }}
    >
      <div className="mb-6">
        <Title level={2} className="mb-4">
          <ToolOutlined className="mr-2" />
          {t("模具管理系统")}
        </Title>
        <Text type="secondary" className="text-lg">
          实时监控模具生产、开发、维护等关键数据
        </Text>
      </div>

      {/* Statistics Cards */}
      <Row gutter={[16, 16]} className="mb-6">
        <Col xs={24} sm={12} md={6}>
          <Card
            variant="outlined"
            className="hover:shadow-md transition-shadow"
          >
            <Statistic
              title="模具总数"
              value={dashboardData.molds.total}
              prefix={<ToolOutlined />}
              valueStyle={{ color: "#1890ff" }}
            />
            <div className="mt-2">
              <Text type="secondary">使用中: {dashboardData.molds.inUse}</Text>
            </div>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card
            variant="outlined"
            className="hover:shadow-md transition-shadow"
          >
            <Statistic
              title="进行中项目"
              value={dashboardData.projects.ongoing}
              prefix={<ProjectOutlined />}
              valueStyle={{ color: "#faad14" }}
            />
            <div className="mt-2">
              <Text type="secondary">
                总项目: {dashboardData.projects.total}
              </Text>
            </div>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card
            variant="outlined"
            className="hover:shadow-md transition-shadow"
          >
            <Statistic
              title="客户数量"
              value={dashboardData.customers.total}
              prefix={<TeamOutlined />}
              valueStyle={{ color: "#52c41a" }}
            />
            <div className="mt-2">
              <Text type="secondary">
                活跃客户: {dashboardData.customers.active}
              </Text>
            </div>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card
            variant="outlined"
            className="hover:shadow-md transition-shadow"
          >
            <Statistic
              title="待审核报价"
              value={dashboardData.quotations.pending}
              prefix={<DollarOutlined />}
              valueStyle={{ color: "#722ed1" }}
            />
            <div className="mt-2">
              <Text type="secondary">
                已批准: {dashboardData.quotations.approved}
              </Text>
            </div>
          </Card>
        </Col>
      </Row>

      {/* Main Content Tabs */}
      <Card variant="outlined" className="mb-6">
        <Tabs defaultActiveKey="molds" items={tabItems} />
      </Card>

      {/* Quick Actions */}
      <Card variant="outlined" title="快捷操作">
        <Row gutter={[16, 16]}>
          <Col xs={12} sm={8} md={6} lg={4}>
            <Button className="w-full h-20 flex flex-col justify-center items-center">
              <ToolOutlined style={{ fontSize: 24 }} />
              <span>新建模具</span>
            </Button>
          </Col>
          <Col xs={12} sm={8} md={6} lg={4}>
            <Button className="w-full h-20 flex flex-col justify-center items-center">
              <ProjectOutlined style={{ fontSize: 24 }} />
              <span>创建项目</span>
            </Button>
          </Col>
          <Col xs={12} sm={8} md={6} lg={4}>
            <Button className="w-full h-20 flex flex-col justify-center items-center">
              <DollarOutlined style={{ fontSize: 24 }} />
              <span>新建报价</span>
            </Button>
          </Col>
          <Col xs={12} sm={8} md={6} lg={4}>
            <Button className="w-full h-20 flex flex-col justify-center items-center">
              <TeamOutlined style={{ fontSize: 24 }} />
              <span>客户管理</span>
            </Button>
          </Col>
        </Row>
      </Card>
    </div>
  );
});
