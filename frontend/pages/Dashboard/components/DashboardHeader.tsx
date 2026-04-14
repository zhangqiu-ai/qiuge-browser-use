import { Button, Space, Typography } from "antd";
import { SyncOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";

const { Text, Title } = Typography;

interface DashboardHeaderProps {
  refreshing: boolean;
  onRefresh: () => void;
}

export const DashboardHeader = ({
  refreshing,
  onRefresh,
}: DashboardHeaderProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <div
      className="theme-page-toolbar"
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 16,
      }}
    >
      <div>
        <Title
          level={4}
          style={{ marginBottom: 0, color: "var(--text-primary)" }}
        >
          {t("dashboard.title")}
        </Title>
        <Text style={{ fontSize: "12px", color: "var(--text-muted)" }}>
          {t("dashboard.subtitle")}
        </Text>
      </div>
      <Space>
        <Text style={{ fontSize: "12px", color: "var(--text-muted)" }}>
          {t("dashboard.lastUpdated")}: {dayjs().format("HH:mm:ss")}
        </Text>
        <Button
          icon={<SyncOutlined spin={refreshing} />}
          onClick={onRefresh}
          type="text"
          size="small"
        />
        <Button
          type="primary"
          onClick={() => navigate("/job-tasks/regular")}
          size="middle"
        >
          {t("dashboard.navigateToTasks")}
        </Button>
      </Space>
    </div>
  );
};
