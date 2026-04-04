import { useCallback, useEffect, useState } from "react";
import {
  Button,
  Card,
  Empty,
  message,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
} from "antd";
import { ReloadOutlined } from "@ant-design/icons";
import { maintenanceApi } from "../../../api";
import type {
  MaintenanceSchedulerStatus,
  MaintenanceTaskStatus,
} from "../../../api/slice/maintenance/types";

const { Text } = Typography;

interface MaintenanceTaskPanelProps {
  isDarkMode: boolean;
}

const MaintenanceTaskPanel = ({ isDarkMode }: MaintenanceTaskPanelProps) => {
  const [maintenanceStatus, setMaintenanceStatus] =
    useState<MaintenanceSchedulerStatus | null>(null);
  const [maintenanceLoading, setMaintenanceLoading] = useState(false);
  const [triggeringTaskName, setTriggeringTaskName] = useState<string | null>(
    null,
  );

  const fetchMaintenanceStatus = useCallback(async () => {
    setMaintenanceLoading(true);
    try {
      const response = await maintenanceApi.getTasksStatus();
      setMaintenanceStatus(response);
    } catch (error: any) {
      console.error("Failed to fetch maintenance tasks:", error);
      const statusCode = error?.response?.status;
      if (statusCode === 403) {
        message.warning("仅管理员可查看维护任务");
      } else {
        message.error("获取维护任务状态失败");
      }
    } finally {
      setMaintenanceLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMaintenanceStatus();
  }, [fetchMaintenanceStatus]);

  const handleTriggerMaintenanceTask = async (taskName: string) => {
    try {
      setTriggeringTaskName(taskName);
      await maintenanceApi.triggerTask(taskName);
      message.success(`已触发任务: ${taskName}`);
      await fetchMaintenanceStatus();
    } catch (error: any) {
      console.error("Failed to trigger maintenance task:", error);
      const statusCode = error?.response?.status;
      if (statusCode === 409) {
        message.warning("任务正在运行中");
      } else if (statusCode === 403) {
        message.warning("仅管理员可触发维护任务");
      } else {
        message.error("触发维护任务失败");
      }
    } finally {
      setTriggeringTaskName(null);
    }
  };

  const formatDateTime = (value: string | null) => {
    if (!value) return "-";
    try {
      return new Date(value).toLocaleString();
    } catch {
      return value;
    }
  };

  const maintenanceColumns = [
    {
      title: "任务名称",
      dataIndex: "name",
      key: "name",
      render: (value: string) => <Text code>{value}</Text>,
    },
    {
      title: "执行间隔",
      dataIndex: "intervalMs",
      key: "intervalMs",
      render: (value: number) => `${Math.round(value / 60000)} 分钟`,
    },
    {
      title: "下次执行",
      dataIndex: "nextRunAt",
      key: "nextRunAt",
      render: (value: string | null) => formatDateTime(value),
    },
    {
      title: "最近执行",
      key: "lastRun",
      render: (_: unknown, record: MaintenanceTaskStatus) => (
        <Space direction="vertical" size={0}>
          <Text>{formatDateTime(record.lastRunAt)}</Text>
          <Text type="secondary">
            {record.lastDurationMs !== null
              ? `${record.lastDurationMs} ms`
              : "-"}
          </Text>
        </Space>
      ),
    },
    {
      title: "结果",
      key: "result",
      render: (_: unknown, record: MaintenanceTaskStatus) => {
        if (record.isRunning) {
          return <Tag color="processing">运行中</Tag>;
        }
        if (record.lastSuccess === true) {
          return <Tag color="success">成功</Tag>;
        }
        if (record.lastSuccess === false) {
          return (
            <Tooltip title={record.lastError || "执行失败"}>
              <Tag color="error">失败</Tag>
            </Tooltip>
          );
        }
        return <Tag>未执行</Tag>;
      },
    },
    {
      title: "操作",
      key: "actions",
      render: (_: unknown, record: MaintenanceTaskStatus) => (
        <Button
          type="primary"
          size="small"
          loading={triggeringTaskName === record.name}
          disabled={record.isRunning || !!triggeringTaskName}
          onClick={() => handleTriggerMaintenanceTask(record.name)}
        >
          手动触发
        </Button>
      ),
    },
  ];

  return (
    <Card
      className={`shadow-lg overflow-hidden transition-all duration-300 mt-6 ${
        isDarkMode ? "bg-gray-800 border-gray-700 text-gray-100" : "bg-white"
      }`}
      variant="borderless"
      style={{ borderRadius: "12px" }}
      title="维护任务管理"
      extra={
        <Button
          icon={<ReloadOutlined />}
          onClick={fetchMaintenanceStatus}
          loading={maintenanceLoading}
        >
          刷新状态
        </Button>
      }
    >
      <Table
        rowKey="name"
        loading={maintenanceLoading}
        dataSource={maintenanceStatus?.tasks || []}
        columns={maintenanceColumns}
        pagination={false}
        locale={{
          emptyText: (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="暂无维护任务或无权限查看"
            />
          ),
        }}
      />
    </Card>
  );
};

export default MaintenanceTaskPanel;
