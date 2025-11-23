import React from "react";
import { Card, Row, Col, Image, Tag, Button } from "antd";
import { Mold } from "../../api/slice/mold/types";

// 中文标签映射
const STATUS_LABELS: Record<string, string> = {
  planning: "规划中",
  in_progress: "进行中",
  completed: "已完成",
  delivered: "已交付",
  scrapped: "已报废",
};

const REQUIREMENT_LEVEL_LABELS: Record<string, string> = {
  high: "高",
  medium: "中",
  low: "低",
};

const RUNNER_TYPE_LABELS: Record<string, string> = {
  cold_runner: "冷流道",
  hot_runner: "热流道",
};

const GATE_TYPE_LABELS: Record<string, string> = {
  sprue_gate: "直浇口",
  pin_point_gate: "针点浇口",
  submarine_gate: "潜伏式浇口",
  edge_gate: "侧浇口",
  fan_gate: "扇形浇口",
  other: "其他",
};

const HOT_RUNNER_TYPE_LABELS: Record<string, string> = {
  valve: "阀浇口",
  sequence: "顺序阀",
  pin_point: "针点式",
  open: "开放式",
  other: "其他",
};

interface MoldInfoDisplayProps {
  mold: Mold;
  showBackButton?: boolean;
  onBack?: () => void;
  showImage?: boolean;
  showTechnicalParams?: boolean;
  showSpecifications?: boolean;
}

export const MoldInfoDisplay: React.FC<MoldInfoDisplayProps> = ({
  mold,
  showBackButton = false,
  onBack,
  showImage = true,
  showTechnicalParams = true,
  showSpecifications = true,
}) => {
  if (!mold) {
    return <p>模具信息不可用。</p>;
  }

  return (
    <div>
      {showBackButton && onBack && (
        <Button type="link" onClick={onBack} style={{ marginBottom: 16 }}>
          ← 返回模具列表
        </Button>
      )}

      <Card title={`模具详情 - ${mold.mold_name}`}>
        <Row gutter={16}>
          <Col span={12}>
            <p>
              <strong>模具编号：</strong>
              {mold.mold_number}
            </p>
            <p>
              <strong>模具名称：</strong>
              {mold.mold_name}
            </p>
            <p>
              <strong>模具类型：</strong>
              {mold.mold_type || "未设置"}
            </p>
            <p>
              <strong>状态：</strong>
              <Tag color={mold.status === "active" ? "green" : "red"}>
                {STATUS_LABELS[mold.status] || mold.status}
              </Tag>
            </p>
            <p>
              <strong>位置：</strong>
              {mold.location || "未设置"}
            </p>
            <p>
              <strong>型腔数量：</strong>
              {mold.cavity_number || "未设置"}
            </p>
            <p>
              <strong>要求等级：</strong>
              {mold.requirement_level
                ? REQUIREMENT_LEVEL_LABELS[mold.requirement_level] ||
                  mold.requirement_level
                : "未设置"}
            </p>
            <p>
              <strong>模具寿命：</strong>
              {mold.mold_life_shots ? `${mold.mold_life_shots}次` : "未设置"}
            </p>
          </Col>
          <Col span={12}>
            <p>
              <strong>流道类型：</strong>
              {mold.runner_type
                ? RUNNER_TYPE_LABELS[mold.runner_type] || mold.runner_type
                : "未设置"}
            </p>
            <p>
              <strong>浇口类型：</strong>
              {mold.gate_type
                ? GATE_TYPE_LABELS[mold.gate_type] || mold.gate_type
                : "未设置"}
            </p>
            <p>
              <strong>热流道类型：</strong>
              {mold.hot_runner_type
                ? HOT_RUNNER_TYPE_LABELS[mold.hot_runner_type] ||
                  mold.hot_runner_type
                : "未设置"}
            </p>
            <p>
              <strong>客户ID：</strong>
              {mold.customer_id}
            </p>
            <p>
              <strong>创建时间：</strong>
              {new Date(mold.created_at).toLocaleString()}
            </p>
            <p>
              <strong>更新时间：</strong>
              {new Date(mold.updated_at).toLocaleString()}
            </p>
            <p>
              <strong>备注：</strong>
              {mold.notes || "无"}
            </p>
          </Col>
        </Row>

        {showImage && mold.image_data && (
          <div style={{ marginTop: 16 }}>
            <p>
              <strong>模具图片：</strong>
            </p>
            <Image
              width={200}
              height={200}
              src={`data:image/jpeg;base64,${mold.image_data}`}
              style={{ objectFit: "cover", borderRadius: 4 }}
              fallback="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAMIAAADDCAYAAADQvc6UAAABRWlDQ1BJQ0MgUHJvZmlsZQAAKJFjYGASSSwoyGFhYGDIzSspCnJ3UoiIjFJgf8LAwSDCIMogwMCcmFxc4BgQ4ANUwgCjUcG3awyMIPqyLsis7PPOq3QdDFcvjV3jOD1boQVTPQrgSkktTgbSf4A4LbmgqISBgTEFyFYuLykAsTuAbJEioKOA7DkgdjqEvQHEToKwj4DVhAQ5A9k3gGyB5IxEoBmML4BsnSQk8XQkNtReEOBxcfXxUQg1Mjc0dyHgXNJBSWpFCYh2zi+oLMpMzyhRcASGUqqCZ16yno6CkYGRAQMDKMwhqj/fAIcloxgHQqxAjIHBEugw5sUIsSQpBobtQPdLciLEVJYzMPBHMDBsayhILEqEO4DxG0txmrERhM29nYGBddr//5/DGRjYNRkY/l7////39v///y4Dmn+LgeHANwDrkl1AuO+pmgAAADhlWElmTU0AKgAAAAgAAYdpAAQAAAABAAAAGgAAAAAAAqACAAQAAAABAAAAwqADAAQAAAABAAAAwwAAAAD9b/HnAAAHlklEQVR4Ae3dP3Ik1RnG4W+FgYxN"
            />
          </div>
        )}

        {showTechnicalParams &&
          mold.technical_requirements &&
          mold.technical_requirements.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <p>
                <strong>技术参数：</strong>
              </p>
              <pre
                style={{
                  background: "#f5f5f5",
                  padding: 8,
                  borderRadius: 4,
                  maxHeight: 200,
                  overflow: "auto",
                }}
              >
                {mold.technical_requirements}
              </pre>
            </div>
          )}

        {showSpecifications &&
          mold.attributes &&
          Object.keys(mold.attributes).length > 0 && (
            <div style={{ marginTop: 16 }}>
              <p>
                <strong>模具规格：</strong>
              </p>
              <pre
                style={{
                  background: "#f5f5f5",
                  padding: 8,
                  borderRadius: 4,
                  maxHeight: 200,
                  overflow: "auto",
                }}
              >
                {JSON.stringify(mold.attributes, null, 2)}
              </pre>
            </div>
          )}
      </Card>
    </div>
  );
};
