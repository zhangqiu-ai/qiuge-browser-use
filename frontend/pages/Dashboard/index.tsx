import { useEffect, useState } from "react";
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
} from "antd";
import {
  DashboardOutlined,
  ClockCircleOutlined,
  CheckCircleOutlined,
  SyncOutlined,
  AreaChartOutlined,
  BarChartOutlined,
  FileTextOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";

const { Title, Text } = Typography;
const { TabPane } = Tabs;

interface TaskItem {
  id: string;
  title: string;
  status: "pending" | "processing" | "completed";
  progress: number;
  dueDate: string;
}

export const Dashboard = () => {
  const { t } = useTranslation();
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Simulate data loading
  useEffect(() => {
    const timer = setTimeout(() => {
      setTasks([
        {
          id: "1",
          title: "系统更新",
          status: "completed",
          progress: 100,
          dueDate: "2023-04-15",
        },
        {
          id: "2",
          title: "数据备份",
          status: "processing",
          progress: 65,
          dueDate: "2023-04-18",
        },
        {
          id: "3",
          title: "文件同步",
          status: "pending",
          progress: 0,
          dueDate: "2023-04-20",
        },
        {
          id: "4",
          title: "安全扫描",
          status: "processing",
          progress: 32,
          dueDate: "2023-04-25",
        },
      ]);
      setIsLoading(false);
    }, 800);

    return () => clearTimeout(timer);
  }, []);

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "pending":
        return <ClockCircleOutlined style={{ color: "#faad14" }} />;
      case "processing":
        return <SyncOutlined spin style={{ color: "#1890ff" }} />;
      case "completed":
        return <CheckCircleOutlined style={{ color: "#52c41a" }} />;
      default:
        return null;
    }
  };

  const getStatusTag = (status: string) => {
    switch (status) {
      case "pending":
        return <Tag color="warning">待处理</Tag>;
      case "processing":
        return <Tag color="processing">进行中</Tag>;
      case "completed":
        return <Tag color="success">已完成</Tag>;
      default:
        return null;
    }
  };

  return (
    <div
      className="p-6"
      style={{ width: "100%", height: "100%", overflow: "auto" }}
    >
      <div className="mb-6">
        <Title level={2} className="mb-4">
          <DashboardOutlined className="mr-2" />
          {t("控制面板")}
        </Title>
        <Text type="secondary" className="text-lg">
          欢迎使用电子桌面应用系统，在这里您可以管理和监控所有系统功能。
        </Text>
      </div>

      {/* Statistics Cards */}
      <Row gutter={[16, 16]} className="mb-6">
        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} className="hover:shadow-md transition-shadow">
            <Statistic
              title="总任务数"
              value={12}
              prefix={<FileTextOutlined />}
              valueStyle={{ color: "#1890ff" }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} className="hover:shadow-md transition-shadow">
            <Statistic
              title="进行中"
              value={4}
              prefix={<SyncOutlined />}
              valueStyle={{ color: "#faad14" }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} className="hover:shadow-md transition-shadow">
            <Statistic
              title="已完成"
              value={7}
              prefix={<CheckCircleOutlined />}
              valueStyle={{ color: "#52c41a" }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} className="hover:shadow-md transition-shadow">
            <Statistic
              title="系统健康度"
              value={92}
              suffix="%"
              precision={0}
              valueStyle={{ color: "#3f8600" }}
            />
          </Card>
        </Col>
      </Row>

      {/* Main Content Tabs */}
      <Card className="mb-6">
        <Tabs defaultActiveKey="tasks">
          <TabPane
            tab={
              <span>
                <FileTextOutlined />
                任务管理
              </span>
            }
            key="tasks"
          >
            <div className="mb-4 flex justify-between items-center">
              <Text strong>最近任务</Text>
              <Button type="primary" size="small">
                新建任务
              </Button>
            </div>
            <List
              loading={isLoading}
              dataSource={tasks}
              renderItem={(item) => (
                <List.Item
                  key={item.id}
                  actions={[
                    <Button key="view" type="link" size="small">
                      查看
                    </Button>,
                    <Button key="edit" type="link" size="small">
                      编辑
                    </Button>,
                  ]}
                >
                  <List.Item.Meta
                    avatar={getStatusIcon(item.status)}
                    title={
                      <Space>
                        {item.title} {getStatusTag(item.status)}
                      </Space>
                    }
                    description={
                      <Text type="secondary">截止日期: {item.dueDate}</Text>
                    }
                  />
                  <div style={{ width: 180 }}>
                    <Progress percent={item.progress} size="small" />
                  </div>
                </List.Item>
              )}
            />
          </TabPane>
          <TabPane
            tab={
              <span>
                <AreaChartOutlined />
                数据分析
              </span>
            }
            key="analytics"
          >
            <div className="flex justify-center items-center h-64">
              <Space direction="vertical" align="center">
                <AreaChartOutlined style={{ fontSize: 64, color: "#bfbfbf" }} />
                <Text type="secondary">数据分析模块将在此显示</Text>
                <Button type="primary">生成报告</Button>
              </Space>
            </div>
          </TabPane>
          <TabPane
            tab={
              <span>
                <BarChartOutlined />
                系统状态
              </span>
            }
            key="system"
          >
            <Row gutter={[16, 16]}>
              <Col span={12}>
                <Card title="系统资源" size="small">
                  <div className="mb-2">
                    <Text>CPU 使用率</Text>
                    <Progress percent={45} size="small" />
                  </div>
                  <div className="mb-2">
                    <Text>内存使用率</Text>
                    <Progress percent={62} size="small" />
                  </div>
                  <div>
                    <Text>存储空间</Text>
                    <Progress percent={28} size="small" />
                  </div>
                </Card>
              </Col>
              <Col span={12}>
                <Card title="网络状态" size="small">
                  <div className="mb-2">
                    <Text>服务器连接</Text>
                    <Tag color="success">正常</Tag>
                  </div>
                  <div className="mb-2">
                    <Text>上行带宽</Text>
                    <Text type="secondary" className="ml-2">
                      5.2 Mbps
                    </Text>
                  </div>
                  <div>
                    <Text>下行带宽</Text>
                    <Text type="secondary" className="ml-2">
                      18.7 Mbps
                    </Text>
                  </div>
                </Card>
              </Col>
            </Row>
          </TabPane>
        </Tabs>
      </Card>

      {/* Quick Actions */}
      <Card title="快捷操作">
        <Row gutter={[16, 16]}>
          <Col xs={12} sm={8} md={6} lg={4}>
            <Button className="w-full h-20 flex flex-col justify-center items-center">
              <FileTextOutlined style={{ fontSize: 24 }} />
              <span>浏览文件</span>
            </Button>
          </Col>
          <Col xs={12} sm={8} md={6} lg={4}>
            <Button className="w-full h-20 flex flex-col justify-center items-center">
              <SyncOutlined style={{ fontSize: 24 }} />
              <span>同步数据</span>
            </Button>
          </Col>
          <Col xs={12} sm={8} md={6} lg={4}>
            <Button className="w-full h-20 flex flex-col justify-center items-center">
              <CheckCircleOutlined style={{ fontSize: 24 }} />
              <span>检查更新</span>
            </Button>
          </Col>
          <Col xs={12} sm={8} md={6} lg={4}>
            <Button className="w-full h-20 flex flex-col justify-center items-center">
              <AreaChartOutlined style={{ fontSize: 24 }} />
              <span>统计报表</span>
            </Button>
          </Col>
        </Row>
      </Card>
    </div>
  );
};
