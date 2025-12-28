import { Button, Card, Table, Tag, Typography } from "antd";
import { ArrowRightOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { useNavigate } from "react-router-dom";
import { STATUS_LABELS, PRIORITY_LABELS } from "../constants";
import { JobTask } from "../../../api/slice/job-task/types";

const { Text } = Typography;

interface RecentTasksTableProps {
  tasks: JobTask[];
}

export const RecentTasksTable = ({ tasks }: RecentTasksTableProps) => {
  const navigate = useNavigate();

  const cardStyle = {
    borderRadius: "12px",
    boxShadow: "0 1px 3px 0 rgba(0, 0, 0, 0.02), 0 0 0 1px rgba(0, 0, 0, 0.02)",
    height: "100%",
    border: "none",
  };

  return (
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
        dataSource={tasks}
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
  );
};
