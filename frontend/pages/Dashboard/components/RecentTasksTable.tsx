import { Button, Card, Table, Tag, Typography } from "antd";
import { ArrowRightOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { STATUS_META, PRIORITY_META } from "../constants";
import { JobTask } from "../../../api/slice/job-task/types";

const { Text } = Typography;

interface RecentTasksTableProps {
  tasks: JobTask[];
}

export const RecentTasksTable = ({ tasks }: RecentTasksTableProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <Card
      title={t("dashboard.sections.recentTasks")}
      extra={
        <Button type="link" onClick={() => navigate("/job-tasks/regular")}>
          {t("dashboard.navigateToTasks")} <ArrowRightOutlined />
        </Button>
      }
      className="theme-page-panel mb-6"
    >
      <Table
        dataSource={tasks}
        rowKey="id"
        pagination={false}
        columns={[
          {
            title: t("dashboard.table.taskTitle"),
            dataIndex: "title",
            key: "title",
            render: (text) => <Text strong>{text}</Text>,
          },
          {
            title: t("dashboard.table.status"),
            dataIndex: "status",
            key: "status",
            render: (status) => (
              <Tag color={STATUS_META[status]?.tagColor || "default"}>
                {t(STATUS_META[status]?.labelKey || "common.status.other")}
              </Tag>
            ),
          },
          {
            title: t("dashboard.table.priority"),
            dataIndex: "priority",
            key: "priority",
            render: (priority) => (
              <Tag color={PRIORITY_META[priority]?.tagColor || "default"}>
                {t(
                  PRIORITY_META[priority]?.labelKey || "common.priority.medium",
                )}
              </Tag>
            ),
          },
          {
            title: t("dashboard.table.requiredCompletionAt"),
            dataIndex: "required_completion_at",
            key: "required_completion_at",
            render: (date) =>
              date ? dayjs(date).format("YYYY-MM-DD HH:mm") : "-",
            responsive: ["md"],
          },
          {
            title: t("dashboard.table.updatedAt"),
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
