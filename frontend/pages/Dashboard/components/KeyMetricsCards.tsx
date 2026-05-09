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
import { useTranslation } from "react-i18next";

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
  const { t } = useTranslation();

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
        <Card className="theme-stat-card" styles={{ body: cardBodyStyle }}>
          <div className="flex justify-between items-start">
            <div>
              <Text
                className="mb-1 block text-xs"
                style={{ color: "var(--text-muted)" }}
              >
                {t("dashboard.metrics.totalTasks")}
              </Text>
              <Title
                level={2}
                style={{
                  margin: 0,
                  fontSize: "24px",
                  color: "var(--text-primary)",
                }}
              >
                {stats.total}
              </Title>
            </div>
            <div className="theme-icon-chip p-1.5 rounded-full">
              <UnorderedListOutlined style={{ fontSize: 16 }} />
            </div>
          </div>
          <div
            className="mt-3 pt-2"
            style={{ borderTop: "1px solid var(--border-default)" }}
          >
            <div className="flex justify-between items-center mb-1">
              <Space size={4}>
                <CheckCircleOutlined
                  style={{ color: "var(--text-muted)", fontSize: 12 }}
                />
                <Text style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  {t("dashboard.metrics.completionRate")}
                </Text>
              </Space>
              <Text
                strong
                style={{ fontSize: 12, color: "var(--text-primary)" }}
              >
                {stats.completionRate}%
              </Text>
            </div>
            <Progress
              percent={stats.completionRate}
              showInfo={false}
              strokeColor="var(--theme-status-progress)"
              size="small"
              status="active"
            />
          </div>
        </Card>
      </Col>

      <Col xs={24} sm={12} md={6} lg={6}>
        <Card className="theme-stat-card" styles={{ body: cardBodyStyle }}>
          <div className="flex justify-between items-start">
            <div>
              <Text
                className="mb-1 block text-xs"
                style={{ color: "var(--text-muted)" }}
              >
                {t("dashboard.metrics.inProgress")}
              </Text>
              <Title
                level={2}
                style={{
                  margin: 0,
                  color: "var(--theme-status-progress)",
                  fontSize: "24px",
                }}
              >
                {stats.inProgress}
              </Title>
            </div>
            <div className="theme-icon-chip p-1.5 rounded-full">
              <ClockCircleOutlined style={{ fontSize: 16 }} />
            </div>
          </div>
          <div
            className="mt-3 pt-2 flex justify-between items-center"
            style={{ borderTop: "1px solid var(--border-default)" }}
          >
            <Space size={4}>
              <PauseCircleOutlined
                style={{ color: "var(--theme-status-pending)", fontSize: 12 }}
              />
              <Text style={{ fontSize: 12, color: "var(--text-muted)" }}>
                {t("dashboard.metrics.pending")}
              </Text>
            </Space>
            <Text
              strong
              style={{ fontSize: 12, color: "var(--theme-status-pending)" }}
            >
              {stats.pending}
            </Text>
          </div>
        </Card>
      </Col>

      <Col xs={24} sm={12} md={6} lg={6}>
        <Card className="theme-stat-card" styles={{ body: cardBodyStyle }}>
          <div className="flex justify-between items-start">
            <div>
              <Text
                className="mb-1 block text-xs"
                style={{ color: "var(--text-muted)" }}
              >
                {t("dashboard.metrics.upcomingDeadline")}
              </Text>
              <Title
                level={2}
                style={{
                  margin: 0,
                  color: "var(--theme-status-pending)",
                  fontSize: "24px",
                }}
              >
                {stats.upcomingDeadline}
              </Title>
            </div>
            <div className="theme-icon-chip p-1.5 rounded-full">
              <CalendarOutlined style={{ fontSize: 16 }} />
            </div>
          </div>
          <div
            className="mt-3 pt-2 flex justify-between items-center"
            style={{ borderTop: "1px solid var(--border-default)" }}
          >
            <Space size={4}>
              <InfoCircleOutlined
                style={{ color: "var(--text-muted)", fontSize: 12 }}
              />
              <Text style={{ fontSize: 12, color: "var(--text-muted)" }}>
                {t("dashboard.metrics.needsAttention")}
              </Text>
            </Space>
            {stats.upcomingDeadline > 0 && <Badge status="warning" />}
          </div>
        </Card>
      </Col>

      <Col xs={24} sm={12} md={6} lg={6}>
        <Card className="theme-stat-card" styles={{ body: cardBodyStyle }}>
          <div className="flex justify-between items-start">
            <div>
              <Text
                className="mb-1 block text-xs"
                style={{ color: "var(--text-muted)" }}
              >
                {t("dashboard.metrics.overdue")}
              </Text>
              <Title
                level={2}
                style={{
                  margin: 0,
                  color: "var(--theme-status-overdue)",
                  fontSize: "24px",
                }}
              >
                {stats.overdue}
              </Title>
            </div>
            <div className="theme-icon-chip p-1.5 rounded-full">
              <WarningOutlined style={{ fontSize: 16 }} />
            </div>
          </div>
          <div
            className="mt-3 pt-2 flex justify-between items-center"
            style={{ borderTop: "1px solid var(--border-default)" }}
          >
            <Space size={4}>
              <ExclamationCircleOutlined
                style={{
                  color: "var(--theme-status-overdue)",
                  fontSize: "12px",
                }}
              />
              <Text style={{ fontSize: 12, color: "var(--text-muted)" }}>
                {t("dashboard.metrics.followUpNow")}
              </Text>
            </Space>
            {stats.overdue > 0 && <Badge status="error" />}
          </div>
        </Card>
      </Col>
    </Row>
  );
};
