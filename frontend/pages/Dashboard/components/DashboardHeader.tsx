import { Button, Space, Typography } from "antd";
import { SyncOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { useNavigate } from "react-router-dom";

const { Text, Title } = Typography;

interface DashboardHeaderProps {
  refreshing: boolean;
  onRefresh: () => void;
}

export const DashboardHeader = ({
  refreshing,
  onRefresh,
}: DashboardHeaderProps) => {
  const navigate = useNavigate();

  return (
    <div className="mb-4 flex justify-between items-center">
      <div>
        <Title level={4} style={{ marginBottom: 0 }}>
          工作任务概览
        </Title>
        <Text type="secondary" style={{ fontSize: "12px" }}>
          实时监控任务进度、状态分布及预警信息
        </Text>
      </div>
      <Space>
        <Text type="secondary" style={{ fontSize: "12px" }}>
          上次更新: {dayjs().format("HH:mm:ss")}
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
          任务管理
        </Button>
      </Space>
    </div>
  );
};
