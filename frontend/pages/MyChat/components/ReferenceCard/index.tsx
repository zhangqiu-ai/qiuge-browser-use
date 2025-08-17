import React from "react";
import {
  Card,
  Typography,
  Space,
  Tag,
  Avatar,
  Button,
  Divider,
  Descriptions,
} from "antd";
import {
  EyeOutlined,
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
} from "@ant-design/icons";
import {
  getModelConfig,
  getFieldLabel,
  formatFieldValue,
} from "../../../../config/modelStoreMapping";
import type { Message } from "../../../../stores/slice/useChatStore";

const { Text } = Typography;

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

interface ReferenceCardProps {
  message: Message;
  onViewDetails?: () => void;
  compact?: boolean; // 紧凑模式
}

export const ReferenceCard: React.FC<ReferenceCardProps> = ({
  message,
  onViewDetails,
  compact = false,
}) => {
  const { referenceType, referenceSnapshot } = message;

  if (!referenceType || !referenceSnapshot) {
    return (
      <Card size="small" style={{ maxWidth: 400 }}>
        <Text type="secondary">引用数据不完整</Text>
      </Card>
    );
  }

  const modelConfig = getModelConfig(referenceType);

  if (!modelConfig) {
    return (
      <Card size="small" style={{ maxWidth: 400 }}>
        <Text type="secondary">未知的引用类型: {referenceType}</Text>
      </Card>
    );
  }

  const { modelName, title, data, displayFields } = referenceSnapshot;
  const icon = ICON_MAP[modelConfig.icon] || <UserOutlined />;

  // 紧凑模式渲染
  if (compact) {
    return (
      <Card
        size="small"
        style={{
          maxWidth: 300,
          borderLeft: `4px solid ${modelConfig.color}`,
          cursor: onViewDetails ? "pointer" : "default",
        }}
        onClick={onViewDetails}
        hoverable={!!onViewDetails}
      >
        <Space direction="vertical" size="small" style={{ width: "100%" }}>
          <Space>
            <Avatar
              size="small"
              style={{ backgroundColor: modelConfig.color }}
              icon={icon}
            />
            <Text strong>{title}</Text>
            <Tag color={modelConfig.color}>{modelName}</Tag>
          </Space>

          <div>
            {displayFields.slice(0, 2).map((field) => {
              const label = getFieldLabel(field);
              const value = formatFieldValue(data[field]);
              return (
                <div key={field}>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {label}: {value}
                  </Text>
                </div>
              );
            })}
            {displayFields.length > 2 && (
              <Text type="secondary" style={{ fontSize: 12 }}>
                +{displayFields.length - 2} 个字段
              </Text>
            )}
          </div>
        </Space>
      </Card>
    );
  }

  // 标准模式渲染
  return (
    <Card
      style={{
        maxWidth: 400,
        borderLeft: `4px solid ${modelConfig.color}`,
      }}
      actions={
        onViewDetails
          ? [
              <Button
                key="view"
                type="text"
                icon={<EyeOutlined />}
                onClick={onViewDetails}
              >
                查看详情
              </Button>,
            ]
          : undefined
      }
    >
      <Card.Meta
        avatar={
          <Avatar style={{ backgroundColor: modelConfig.color }} icon={icon} />
        }
        title={
          <Space>
            <Text strong>{title}</Text>
            <Tag color={modelConfig.color}>{modelName}</Tag>
          </Space>
        }
        description={
          <div style={{ marginTop: 8 }}>
            <Descriptions
              size="small"
              column={1}
              labelStyle={{ width: "80px" }}
            >
              {displayFields.slice(0, 4).map((field) => {
                const label = getFieldLabel(field);
                const value = formatFieldValue(data[field]);
                return (
                  <Descriptions.Item
                    key={field}
                    label={<Text type="secondary">{label}</Text>}
                  >
                    <Text>{value}</Text>
                  </Descriptions.Item>
                );
              })}
            </Descriptions>

            {displayFields.length > 4 && (
              <>
                <Divider style={{ margin: "8px 0" }} />
                <Text type="secondary" style={{ fontSize: 12 }}>
                  还有 {displayFields.length - 4} 个字段，点击查看详情
                </Text>
              </>
            )}

            <Divider style={{ margin: "8px 0" }} />
            <Text type="secondary" style={{ fontSize: 11 }}>
              引用时间:{" "}
              {new Date(referenceSnapshot.timestamp).toLocaleString("zh-CN")}
            </Text>
          </div>
        }
      />
    </Card>
  );
};

/**
 * 引用卡片预览组件（用于输入框预览）
 */
export const ReferenceCardPreview: React.FC<{
  referenceType: string;
  referenceSnapshot: Message["referenceSnapshot"];
  onRemove?: () => void;
}> = ({ referenceType, referenceSnapshot, onRemove }) => {
  if (!referenceSnapshot) return null;

  const modelConfig = getModelConfig(referenceType);
  if (!modelConfig) return null;

  const { modelName, title, data, displayFields } = referenceSnapshot;
  const icon = ICON_MAP[modelConfig.icon] || <UserOutlined />;

  return (
    <div
      style={{
        border: `1px solid ${modelConfig.color}`,
        borderRadius: 4,
        padding: 8,
        backgroundColor: `${modelConfig.color}08`,
        margin: "4px 0",
        position: "relative",
        fontSize: 12,
        lineHeight: 1.3,
      }}
    >
      {onRemove && (
        <Button
          type="text"
          size="small"
          style={{
            position: "absolute",
            top: 2,
            right: 2,
            fontSize: 10,
            width: 16,
            height: 16,
            minWidth: 16,
            padding: 0,
          }}
          onClick={onRemove}
        >
          ×
        </Button>
      )}

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          marginBottom: 4,
        }}
      >
        <Avatar
          size={16}
          style={{
            backgroundColor: modelConfig.color,
            fontSize: 10,
          }}
          icon={icon}
        />
        <Text strong style={{ fontSize: 12 }}>
          {title}
        </Text>
        <Tag
          color={modelConfig.color}
          style={{
            fontSize: 10,
            lineHeight: 1.2,
            margin: 0,
            padding: "0 4px",
            height: 16,
          }}
        >
          {modelName}
        </Tag>
      </div>

      <div style={{ fontSize: 10, color: "#666", paddingLeft: 22 }}>
        {displayFields.slice(0, 2).map((field, index) => {
          const label = getFieldLabel(field);
          const value = formatFieldValue(data[field]);
          return (
            <span key={field}>
              {index > 0 && " • "}
              {label}: {value}
            </span>
          );
        })}
        {displayFields.length > 2 && (
          <span style={{ color: "#999" }}>
            {" • +" + (displayFields.length - 2)}
          </span>
        )}
      </div>
    </div>
  );
};
