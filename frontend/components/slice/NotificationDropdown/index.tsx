import { memo, useCallback } from "react";
import {
  Dropdown,
  Badge,
  List,
  Empty,
  Button,
  Space,
  Typography,
  Tag,
  Popover,
} from "antd";
import {
  BellOutlined,
  CheckOutlined,
  WifiOutlined,
  DisconnectOutlined,
  CloseOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import "dayjs/locale/zh-cn";
import { useNotificationStore } from "../../../stores";
import { Notification } from "../../../types/slice/notificationType";

dayjs.extend(relativeTime);
dayjs.locale("zh-cn");

const { Text, Title } = Typography;

interface NotificationDropdownProps {
  isDarkMode?: boolean;
}

export const NotificationDropdown = memo(
  ({ isDarkMode }: NotificationDropdownProps) => {
    const {
      notifications,
      unreadCount,
      wsStatus,
      markAsRead,
      markAllAsRead,
      clearNotifications,
    } = useNotificationStore();

    const getNotificationIcon = (type: Notification["type"]) => {
      switch (type) {
        case "JOB_TASK_ASSIGNED":
          return "📋";
        case "JOB_TASK_UPDATED":
          return "🔄";
        case "JOB_TASK_REASSIGNED":
          return "🔁";
        case "JOB_TASK_STATUS_UPDATE":
          return "📊";
        case "SYSTEM":
          return "⚙️";
        default:
          return "📢";
      }
    };

    const getNotificationColor = (type: Notification["type"]) => {
      switch (type) {
        case "JOB_TASK_ASSIGNED":
          return "blue";
        case "JOB_TASK_UPDATED":
          return "orange";
        case "JOB_TASK_REASSIGNED":
          return "volcano";
        case "JOB_TASK_STATUS_UPDATE":
          return "green";
        case "SYSTEM":
          return "purple";
        default:
          return "default";
      }
    };

    const handleNotificationClick = useCallback(
      (notification: Notification) => {
        if (!notification.isRead) {
          markAsRead(notification.id);
        }

        // 如果是任务相关通知，可以跳转到任务详情
        if (notification.data?.taskId) {
          // TODO: 实现跳转到任务详情的逻辑
          console.log("Navigate to task:", notification.data.taskId);
        }
      },
      [markAsRead],
    );

    const renderWebSocketStatus = () => {
      const statusColor = wsStatus.connected ? "#52c41a" : "#ff4d4f";
      const statusText = wsStatus.connected ? "已连接" : "已断开";
      const StatusIcon = wsStatus.connected ? WifiOutlined : DisconnectOutlined;

      const content = (
        <div style={{ maxWidth: 200 }}>
          <Space direction="vertical" size="small">
            <div>
              <Text strong>WebSocket 状态</Text>
            </div>
            <div>
              <Tag color={wsStatus.connected ? "success" : "error"}>
                <StatusIcon /> {statusText}
              </Tag>
            </div>
            {wsStatus.lastConnected && (
              <Text type="secondary" style={{ fontSize: 12 }}>
                最后连接: {dayjs(wsStatus.lastConnected).format("MM-DD HH:mm")}
              </Text>
            )}
            {wsStatus.lastDisconnected && !wsStatus.connected && (
              <Text type="secondary" style={{ fontSize: 12 }}>
                断开时间:{" "}
                {dayjs(wsStatus.lastDisconnected).format("MM-DD HH:mm")}
              </Text>
            )}
            {wsStatus.reconnectAttempts > 0 && (
              <Text type="secondary" style={{ fontSize: 12 }}>
                重连次数: {wsStatus.reconnectAttempts}
              </Text>
            )}
          </Space>
        </div>
      );

      return (
        <Popover content={content} placement="bottomRight">
          <div
            style={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              backgroundColor: statusColor,
              cursor: "pointer",
            }}
          />
        </Popover>
      );
    };

    const notificationList = (
      <div
        style={{
          width: 360,
          maxHeight: 480,
          backgroundColor: isDarkMode ? "#1f1f1f" : "#fff",
        }}
      >
        <div
          style={{
            padding: "12px 16px",
            borderBottom: `1px solid ${isDarkMode ? "#303030" : "#f0f0f0"}`,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Title level={5} style={{ margin: 0 }}>
              通知
            </Title>
            {renderWebSocketStatus()}
          </div>
          <Space size="small">
            {unreadCount > 0 && (
              <Button
                type="text"
                size="small"
                icon={<CheckOutlined />}
                onClick={markAllAsRead}
              >
                全部已读
              </Button>
            )}
            <Button
              type="text"
              size="small"
              icon={<CloseOutlined />}
              onClick={clearNotifications}
              danger
            >
              清空
            </Button>
          </Space>
        </div>

        <div style={{ maxHeight: 400, overflow: "auto" }}>
          {notifications.length === 0 ? (
            <Empty
              description="暂无通知"
              style={{ padding: "32px 16px" }}
              image={Empty.PRESENTED_IMAGE_SIMPLE}
            />
          ) : (
            <List
              size="small"
              dataSource={notifications}
              renderItem={(notification) => (
                <List.Item
                  style={{
                    padding: "12px 16px",
                    backgroundColor: notification.isRead
                      ? "transparent"
                      : isDarkMode
                        ? "rgba(24, 144, 255, 0.1)"
                        : "rgba(24, 144, 255, 0.05)",
                    borderBottom: `1px solid ${isDarkMode ? "#303030" : "#f0f0f0"}`,
                    cursor: "pointer",
                    transition: "background-color 0.2s",
                  }}
                  onClick={() => handleNotificationClick(notification)}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = isDarkMode
                      ? "rgba(255, 255, 255, 0.05)"
                      : "rgba(0, 0, 0, 0.02)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = notification.isRead
                      ? "transparent"
                      : isDarkMode
                        ? "rgba(24, 144, 255, 0.1)"
                        : "rgba(24, 144, 255, 0.05)";
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      width: "100%",
                    }}
                  >
                    <div style={{ marginRight: 8, fontSize: 16 }}>
                      {getNotificationIcon(notification.type)}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          marginBottom: 4,
                        }}
                      >
                        <Text
                          strong={!notification.isRead}
                          style={{ fontSize: 13 }}
                          ellipsis
                        >
                          {notification.title}
                        </Text>
                        <Tag
                          color={getNotificationColor(notification.type)}
                          style={{ marginLeft: 8, fontSize: 10 }}
                        >
                          {notification.type
                            .replace("JOB_TASK_", "")
                            .replace("_", " ")}
                        </Tag>
                      </div>
                      <Text
                        type="secondary"
                        style={{
                          fontSize: 12,
                          display: "-webkit-box",
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: "vertical",
                          overflow: "hidden",
                          lineHeight: "1.4",
                          marginBottom: 4,
                        }}
                      >
                        {notification.description}
                      </Text>
                      <Text type="secondary" style={{ fontSize: 11 }}>
                        {dayjs(notification.timestamp).fromNow()}
                      </Text>
                    </div>
                    {!notification.isRead && (
                      <div
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: "50%",
                          backgroundColor: "#1890ff",
                          marginLeft: 8,
                          marginTop: 4,
                          flexShrink: 0,
                        }}
                      />
                    )}
                  </div>
                </List.Item>
              )}
            />
          )}
        </div>
      </div>
    );

    return (
      <Dropdown
        trigger={["click"]}
        placement="bottomRight"
        dropdownRender={() => notificationList}
        overlayStyle={{ padding: 0 }}
      >
        <div
          style={{
            cursor: "pointer",
            padding: "4px 8px",
            borderRadius: 4,
            transition: "background-color 0.2s",
            display: "flex",
            alignItems: "center",
            gap: 4,
          }}
          className="hover:bg-gray-100 dark:hover:bg-gray-800"
        >
          <Badge count={unreadCount} size="small" offset={[0, 0]}>
            <BellOutlined
              style={{
                fontSize: 16,
                color: isDarkMode ? "#fff" : "#666",
              }}
            />
          </Badge>
          {renderWebSocketStatus()}
        </div>
      </Dropdown>
    );
  },
);

NotificationDropdown.displayName = "NotificationDropdown";
