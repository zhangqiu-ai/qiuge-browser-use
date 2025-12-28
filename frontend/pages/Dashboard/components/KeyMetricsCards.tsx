import { Card, Row, Col, Typography, Progress, Badge, Space } from "antd";
import {
  UnorderedListOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  PauseCircleOutlined,
  CalendarOutlined,
  InfoCircleOutlined,
  WarningOutlined,
  ExclamationCircleOutlined,
} from "@ant-design/icons";

const { Text, Title } = Typography;

interface KeyMetricsCardsProps {
  stats: {
    total: number;
    completionRate: number;
    inProgress: number;
    pending: number;
    upcomingDeadline: number;
    overdue: number;
  };
}

export const KeyMetricsCards = ({ stats }: KeyMetricsCardsProps) => {
  const cardStyle = {
    borderRadius: "12px",
    boxShadow: "0 1px 3px 0 rgba(0, 0, 0, 0.02), 0 0 0 1px rgba(0, 0, 0, 0.02)",
    height: "100%",
    border: "none",
  };

  const cardBodyStyle = {
    padding: "16px 20px",
    height: "100%",
    display: "flex",
    flexDirection: "column" as const,
    justifyContent: "space-between",
  };

  return (
    <Row gutter={[12, 12]} className="mb-4">
      <Col xs={24} sm={12} md={6} lg={6}>
        <Card style={cardStyle} bodyStyle={cardBodyStyle}>
          <div className="flex justify-between items-start">
            <div>
              <Text type="secondary" className="mb-1 block text-xs">
                总任务数
              </Text>
              <Title level={2} style={{ margin: 0, fontSize: "24px" }}>
                {stats.total}
              </Title>
            </div>
            <div className="p-1.5 rounded-full bg-blue-50 text-blue-500">
              <UnorderedListOutlined style={{ fontSize: 16 }} />
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-gray-100">
            <div className="flex justify-between items-center mb-1">
              <Space size={4}>
                <CheckCircleOutlined className="text-gray-400 text-xs" />
                <Text type="secondary" style={{ fontSize: 12 }}>
                  完成率
                </Text>
              </Space>
              <Text strong style={{ fontSize: 12 }}>
                {stats.completionRate}%
              </Text>
            </div>
            <Progress
              percent={stats.completionRate}
              showInfo={false}
              strokeColor="#1890ff"
              size="small"
              status="active"
              strokeWidth={6}
            />
          </div>
        </Card>
      </Col>

      <Col xs={24} sm={12} md={6} lg={6}>
        <Card style={cardStyle} bodyStyle={cardBodyStyle}>
          <div className="flex justify-between items-start">
            <div>
              <Text type="secondary" className="mb-1 block text-xs">
                进行中
              </Text>
              <Title
                level={2}
                style={{ margin: 0, color: "#1890ff", fontSize: "24px" }}
              >
                {stats.inProgress}
              </Title>
            </div>
            <div className="p-1.5 rounded-full bg-blue-50 text-blue-500">
              <ClockCircleOutlined style={{ fontSize: 16 }} />
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-gray-100 flex justify-between items-center">
            <Space size={4}>
              <PauseCircleOutlined
                style={{ color: "#faad14", fontSize: "12px" }}
              />
              <Text type="secondary" style={{ fontSize: 12 }}>
                等待中
              </Text>
            </Space>
            <Text strong style={{ fontSize: 12, color: "#faad14" }}>
              {stats.pending}
            </Text>
          </div>
        </Card>
      </Col>

      <Col xs={24} sm={12} md={6} lg={6}>
        <Card style={cardStyle} bodyStyle={cardBodyStyle}>
          <div className="flex justify-between items-start">
            <div>
              <Text type="secondary" className="mb-1 block text-xs">
                本周即将到期
              </Text>
              <Title
                level={2}
                style={{ margin: 0, color: "#faad14", fontSize: "24px" }}
              >
                {stats.upcomingDeadline}
              </Title>
            </div>
            <div className="p-1.5 rounded-full bg-orange-50 text-orange-500">
              <CalendarOutlined style={{ fontSize: 16 }} />
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-gray-100 flex justify-between items-center">
            <Space size={4}>
              <InfoCircleOutlined className="text-gray-400 text-xs" />
              <Text type="secondary" style={{ fontSize: 12 }}>
                需优先处理
              </Text>
            </Space>
            {stats.upcomingDeadline > 0 && <Badge status="warning" />}
          </div>
        </Card>
      </Col>

      <Col xs={24} sm={12} md={6} lg={6}>
        <Card style={cardStyle} bodyStyle={cardBodyStyle}>
          <div className="flex justify-between items-start">
            <div>
              <Text type="secondary" className="mb-1 block text-xs">
                已逾期
              </Text>
              <Title
                level={2}
                style={{ margin: 0, color: "#ff4d4f", fontSize: "24px" }}
              >
                {stats.overdue}
              </Title>
            </div>
            <div className="p-1.5 rounded-full bg-red-50 text-red-500">
              <WarningOutlined style={{ fontSize: 16 }} />
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-gray-100 flex justify-between items-center">
            <Space size={4}>
              <ExclamationCircleOutlined
                style={{ color: "#ff4d4f", fontSize: "12px" }}
              />
              <Text type="secondary" style={{ fontSize: 12 }}>
                请立即跟进
              </Text>
            </Space>
            {stats.overdue > 0 && <Badge status="error" />}
          </div>
        </Card>
      </Col>
    </Row>
  );
};
