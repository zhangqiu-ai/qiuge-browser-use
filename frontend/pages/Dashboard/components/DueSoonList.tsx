import {
  Badge,
  Button,
  Card,
  Col,
  Empty,
  List,
  Space,
  Tag,
  Tooltip,
  Typography,
} from "antd";
import { ClockCircleOutlined, UserOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { PRIORITY_META } from "../constants";
import { JobTask } from "../../../api/slice/job-task/types";

const { Text } = Typography;

interface DueSoonListProps {
  tasks: JobTask[];
}

export const DueSoonList = ({ tasks }: DueSoonListProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <Col xs={24} xl={8}>
      <Card
        className="theme-page-panel"
        title={
          <Space>
            <ClockCircleOutlined />
            {t("dashboard.sections.dueSoon")}
          </Space>
        }
        extra={
          <Button
            type="link"
            size="small"
            onClick={() => navigate("/job-tasks/regular")}
          >
            {t("common.actions.viewAll")}
          </Button>
        }
        styles={{
          body: { padding: "0 20px", height: "260px", overflowY: "auto" },
        }}
      >
        <List
          dataSource={tasks}
          renderItem={(item) => (
            <List.Item
              key={item.id}
              className="px-4 py-3 border-b border-gray-50 last:border-b-0 hover:bg-gray-50 transition-colors cursor-pointer"
              onClick={() => navigate("/job-tasks/regular")}
            >
              <List.Item.Meta
                avatar={
                  <Badge
                    status={
                      dayjs(
                        item.required_completion_at ||
                          item.planned_completion_at,
                      ).isBefore(dayjs())
                        ? "error"
                        : "warning"
                    }
                  />
                }
                title={
                  <Text
                    ellipsis={{ tooltip: item.title }}
                    style={{
                      maxWidth: 180,
                      display: "inline-block",
                      fontSize: "13px",
                    }}
                  >
                    {item.title}
                  </Text>
                }
                description={
                  <Space size="small">
                    <Tag
                      color={
                        PRIORITY_META[item.priority]?.tagColor || "default"
                      }
                      style={{
                        marginRight: 0,
                        fontSize: 10,
                        lineHeight: "16px",
                        padding: "0 4px",
                      }}
                    >
                      {t(
                        PRIORITY_META[item.priority]?.labelKey ||
                          "common.priority.medium",
                      )}
                    </Tag>
                    <Text style={{ fontSize: 11, color: "var(--text-muted)" }}>
                      {item.required_completion_at || item.planned_completion_at
                        ? dayjs(
                            item.required_completion_at ||
                              item.planned_completion_at,
                          ).format("MM-DD HH:mm")
                        : t("common.time.noDeadline")}
                    </Text>
                  </Space>
                }
              />
              {item.assigned_to_id && (
                <Tooltip title={t("common.fields.contactName")}>
                  <UserOutlined
                    style={{ color: "var(--text-muted)", fontSize: "12px" }}
                  />
                </Tooltip>
              )}
            </List.Item>
          )}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={t("dashboard.empty.noDueSoon")}
                style={{ margin: "16px 0" }}
              />
            ),
          }}
        />
      </Card>
    </Col>
  );
};
