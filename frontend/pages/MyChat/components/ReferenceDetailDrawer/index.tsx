import React from "react";
import {
  Drawer,
  Descriptions,
  Typography,
  Space,
  Tag,
  Avatar,
  Divider,
  Button,
  Card,
} from "antd";
import {
  UserOutlined,
  ToolOutlined,
  ProjectOutlined,
  DollarCircleOutlined,
  CheckSquareOutlined,
  AppstoreOutlined,
  ShopOutlined,
  BuildOutlined,
  ExperimentOutlined,
  EditOutlined,
  TeamOutlined,
  LinkOutlined,
} from "@ant-design/icons";
import {
  getModelConfig,
  getFieldLabel,
  formatFieldValue,
} from "../../../../config/modelStoreMapping";
import type { Message } from "../../../../stores/slice/useChatStore";

const { Title, Text } = Typography;

/**
 * 图标映射
 */
const ICON_MAP: Record<string, React.ReactNode> = {
  UserOutlined: <UserOutlined />,
  ToolOutlined: <ToolOutlined />,
  ProjectOutlined: <ProjectOutlined />,
  DollarCircleOutlined: <DollarCircleOutlined />,
  CheckSquareOutlined: <CheckSquareOutlined />,
  AppstoreOutlined: <AppstoreOutlined />,
  ShopOutlined: <ShopOutlined />,
  BuildOutlined: <BuildOutlined />,
  ExperimentOutlined: <ExperimentOutlined />,
  EditOutlined: <EditOutlined />,
  TeamOutlined: <TeamOutlined />,
};

interface ReferenceDetailDrawerProps {
  visible: boolean;
  onClose: () => void;
  message: Message | null;
}

export const ReferenceDetailDrawer: React.FC<ReferenceDetailDrawerProps> = ({
  visible,
  onClose,
  message,
}) => {
  if (!message || !message.referenceType || !message.referenceSnapshot) {
    return (
      <Drawer
        title="引用详情"
        placement="right"
        onClose={onClose}
        open={visible}
        width={600}
      >
        <Text type="secondary">暂无引用数据</Text>
      </Drawer>
    );
  }

  const { referenceType, referenceSnapshot, referenceId } = message;
  const modelConfig = getModelConfig(referenceType);

  if (!modelConfig) {
    return (
      <Drawer
        title="引用详情"
        placement="right"
        onClose={onClose}
        open={visible}
        width={600}
      >
        <Text type="secondary">未知的引用类型: {referenceType}</Text>
      </Drawer>
    );
  }

  const { modelName, title, data, displayFields, timestamp } =
    referenceSnapshot;
  const icon = ICON_MAP[modelConfig.icon] || <UserOutlined />;

  return (
    <Drawer
      title={
        <Space>
          <Avatar style={{ backgroundColor: modelConfig.color }} icon={icon} />
          <span>引用详情</span>
        </Space>
      }
      placement="right"
      onClose={onClose}
      open={visible}
      width={600}
    >
      <Space direction="vertical" style={{ width: "100%" }} size="large">
        {/* 基本信息 */}
        <Card>
          <Space direction="vertical" style={{ width: "100%" }}>
            <Space>
              <Avatar
                size="large"
                style={{ backgroundColor: modelConfig.color }}
                icon={icon}
              />
              <div>
                <Title level={4} style={{ margin: 0 }}>
                  {title}
                </Title>
                <Space>
                  <Tag color={modelConfig.color}>{modelName}</Tag>
                  <Tag icon={<LinkOutlined />}>ID: {referenceId}</Tag>
                </Space>
              </div>
            </Space>

            <Divider style={{ margin: "16px 0" }} />

            <Text type="secondary">
              引用时间: {new Date(timestamp).toLocaleString("zh-CN")}
            </Text>
          </Space>
        </Card>

        {/* 详细数据 */}
        <Card title="引用数据详情">
          <Descriptions
            bordered
            column={1}
            labelStyle={{
              width: "120px",
              backgroundColor: "#fafafa",
              fontWeight: 500,
            }}
          >
            {displayFields.map((field) => {
              const label = getFieldLabel(field);
              const value = data[field];
              const formattedValue = formatFieldValue(value);

              return (
                <Descriptions.Item key={field} label={label}>
                  <div style={{ wordBreak: "break-word" }}>
                    {/* 特殊字段的特殊处理 */}
                    {field === "status" && value ? (
                      <Tag color={getStatusColor(value)}>{formattedValue}</Tag>
                    ) : field === "priority" && value ? (
                      <Tag color={getPriorityColor(value)}>
                        {formattedValue}
                      </Tag>
                    ) : field.includes("date") || field.includes("time") ? (
                      <Text>{formattedValue}</Text>
                    ) : field.includes("price") || field.includes("cost") ? (
                      <Text strong style={{ color: "#f5222d" }}>
                        {formattedValue}
                      </Text>
                    ) : (
                      <Text>{formattedValue}</Text>
                    )}
                  </div>
                </Descriptions.Item>
              );
            })}
          </Descriptions>
        </Card>

        {/* 操作按钮 */}
        <Card>
          <Space>
            <Button type="primary" onClick={onClose}>
              关闭
            </Button>
            <Button
              onClick={() => {
                // 可以实现跳转到具体模块的功能
                console.log("跳转到具体模块:", referenceType, referenceId);
              }}
            >
              查看原始数据
            </Button>
          </Space>
        </Card>

        {/* 引用信息 */}
        <Card title="引用信息" size="small">
          <Descriptions size="small" column={1}>
            <Descriptions.Item label="引用类型">
              {modelConfig.storeName}
            </Descriptions.Item>
            <Descriptions.Item label="数据ID">{referenceId}</Descriptions.Item>
            <Descriptions.Item label="显示字段数">
              {displayFields.length} 个字段
            </Descriptions.Item>
            <Descriptions.Item label="引用时间">
              {new Date(timestamp).toLocaleString("zh-CN")}
            </Descriptions.Item>
          </Descriptions>

          <Divider style={{ margin: "12px 0" }} />

          <div>
            <Text strong>显示字段列表：</Text>
            <div style={{ marginTop: 8 }}>
              {displayFields.map((field) => (
                <Tag key={field} style={{ margin: "2px" }}>
                  {getFieldLabel(field)}
                </Tag>
              ))}
            </div>
          </div>
        </Card>
      </Space>
    </Drawer>
  );
};

/**
 * 获取状态颜色
 */
const getStatusColor = (status: string): string => {
  const statusLower = status.toLowerCase();

  if (
    statusLower.includes("完成") ||
    statusLower.includes("成功") ||
    statusLower.includes("active")
  ) {
    return "success";
  }
  if (
    statusLower.includes("进行") ||
    statusLower.includes("处理") ||
    statusLower.includes("pending")
  ) {
    return "processing";
  }
  if (
    statusLower.includes("失败") ||
    statusLower.includes("错误") ||
    statusLower.includes("error")
  ) {
    return "error";
  }
  if (
    statusLower.includes("等待") ||
    statusLower.includes("暂停") ||
    statusLower.includes("waiting")
  ) {
    return "warning";
  }

  return "default";
};

/**
 * 获取优先级颜色
 */
const getPriorityColor = (priority: string): string => {
  const priorityLower = priority.toLowerCase();

  if (
    priorityLower.includes("高") ||
    priorityLower.includes("urgent") ||
    priorityLower.includes("high")
  ) {
    return "red";
  }
  if (
    priorityLower.includes("中") ||
    priorityLower.includes("medium") ||
    priorityLower.includes("normal")
  ) {
    return "orange";
  }
  if (priorityLower.includes("低") || priorityLower.includes("low")) {
    return "green";
  }

  return "default";
};
