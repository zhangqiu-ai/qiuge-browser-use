import React from "react";
import { Card, Row, Col, Image, Tag, Button } from "antd";
import { Mold } from "../../api/slice/mold/types";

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
                {mold.status}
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
              {mold.requirement_level || "未设置"}
            </p>
            <p>
              <strong>模具寿命：</strong>
              {mold.mold_life_shots ? `${mold.mold_life_shots}次` : "未设置"}
            </p>
          </Col>
          <Col span={12}>
            <p>
              <strong>流道类型：</strong>
              {mold.runner_type || "未设置"}
            </p>
            <p>
              <strong>浇口类型：</strong>
              {mold.gate_type || "未设置"}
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
