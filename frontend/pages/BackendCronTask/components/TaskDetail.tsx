import { Row, Col, Descriptions, Tag, Typography, Card } from "@/components/ui/antCompat";
import { useTranslation } from "react-i18next";
import { APSchedulerTask } from "../../../api/slice/cronTask/types";
import StatusBadge from "./StatusBadge";
import JSONView from "./JSONView";

const { Title, Paragraph } = Typography;

interface TaskDetailProps {
  task: APSchedulerTask;
  isDarkMode: boolean;
}

const TaskDetail = ({ task, isDarkMode }: TaskDetailProps) => {
  const { t } = useTranslation();

  return (
    <div className={isDarkMode ? "text-gray-100" : ""}>
      <Row gutter={[16, 16]}>
        <Col span={24}>
          <Card
            className={`border-0 shadow-sm ${isDarkMode ? "bg-gray-800 text-white" : ""}`}
            style={{ borderRadius: "8px" }}
          >
            <Descriptions
              title={
                <Title
                  level={4}
                  className={isDarkMode ? "text-white m-0" : "m-0"}
                >
                  {task.name}
                </Title>
              }
              className="mb-4"
              column={{ xxl: 3, xl: 3, lg: 3, md: 2, sm: 1, xs: 1 }}
              bordered
              size="small"
              labelStyle={isDarkMode ? { color: "#d9d9d9" } : {}}
              contentStyle={isDarkMode ? { color: "#fff" } : {}}
            >
              <Descriptions.Item label={t("id")}>
                <code
                  className={`px-2 py-1 rounded ${isDarkMode ? "bg-gray-700" : "bg-gray-100"}`}
                >
                  {task.id}
                </code>
              </Descriptions.Item>
              <Descriptions.Item label={t("userId")}>
                <code
                  className={`px-2 py-1 rounded ${isDarkMode ? "bg-gray-700" : "bg-gray-100"}`}
                >
                  {task.user_id}
                </code>
              </Descriptions.Item>
              <Descriptions.Item label={t("status")}>
                <StatusBadge status={task.status} />
              </Descriptions.Item>
              <Descriptions.Item label={t("strategyNumber")}>
                {task.task_number}
              </Descriptions.Item>
              <Descriptions.Item label={t("periodicity")}>
                <code
                  className={`px-2 py-1 rounded ${isDarkMode ? "bg-gray-700" : "bg-gray-100"}`}
                >
                  {task.periodicity}
                </code>
              </Descriptions.Item>
              <Descriptions.Item label={t("tags")} span={3}>
                {task.task_tags.split(",").map((tag) => (
                  <Tag color="blue" key={tag.trim()} className="mb-1">
                    {tag.trim()}
                  </Tag>
                ))}
              </Descriptions.Item>
              <Descriptions.Item label={t("description")} span={3}>
                <Paragraph
                  className={`mb-0 ${isDarkMode ? "text-gray-300" : ""}`}
                  ellipsis={{ rows: 3, expandable: true, symbol: t("more") }}
                >
                  {task.description || t("noDescription")}
                </Paragraph>
              </Descriptions.Item>
            </Descriptions>
          </Card>
        </Col>

        <Col span={24}>
          <Card
            title={t("parameters")}
            className={`border-0 shadow-sm ${isDarkMode ? "bg-gray-800 text-white" : ""}`}
            style={{ borderRadius: "8px" }}
            headStyle={
              isDarkMode
                ? { color: "#fff", borderBottom: "1px solid #303030" }
                : {}
            }
          >
            <JSONView data={task.parameters} isDarkMode={isDarkMode} />
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default TaskDetail;
