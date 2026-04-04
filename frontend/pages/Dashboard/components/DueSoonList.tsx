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
import { PRIORITY_LABELS } from "../constants";
import { JobTask } from "../../../api/slice/job-task/types";

const { Text } = Typography;

interface DueSoonListProps {
  tasks: JobTask[];
}

export const DueSoonList = ({ tasks }: DueSoonListProps) => {
  const navigate = useNavigate();

  const cardStyle = {
    borderRadius: "12px",
    boxShadow: "0 1px 3px 0 rgba(0, 0, 0, 0.02), 0 0 0 1px rgba(0, 0, 0, 0.02)",
    height: "100%",
    border: "none",
  };

  return (
    <Col xs={24} xl={8}>
      <Card
        title={
          <Space>
            <ClockCircleOutlined />
            即将到期
          </Space>
        }
        extra={
          <Button
            type="link"
            size="small"
            onClick={() => navigate("/job-tasks/regular")}
          >
            查看全部
          </Button>
        }
        style={cardStyle}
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
                      color={PRIORITY_LABELS[item.priority]?.color || "default"}
                      style={{
                        marginRight: 0,
                        fontSize: 10,
                        lineHeight: "16px",
                        padding: "0 4px",
                      }}
                    >
                      {PRIORITY_LABELS[item.priority]?.text}
                    </Tag>
                    <Text type="secondary" style={{ fontSize: 11 }}>
                      {item.required_completion_at || item.planned_completion_at
                        ? dayjs(
                            item.required_completion_at ||
                              item.planned_completion_at,
                          ).format("MM-DD HH:mm")
                        : "无截止日期"}
                    </Text>
                  </Space>
                }
              />
              {item.assigned_to_id && (
                <Tooltip title="负责人">
                  <UserOutlined
                    style={{ color: "#bfbfbf", fontSize: "12px" }}
                  />
                </Tooltip>
              )}
            </List.Item>
          )}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="没有即将到期的任务"
                style={{ margin: "16px 0" }}
              />
            ),
          }}
        />
      </Card>
    </Col>
  );
};
