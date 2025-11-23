import React from "react";
import { Card, Row, Col, Image, Tag, Button } from "antd";
import { Product } from "../../api/slice/product/types";

// 产品状态中文映射
const PRODUCT_STATUS_LABELS: Record<string, string> = {
  planning: "规划中",
  in_development: "开发中",
  trial_production: "试产中",
  mass_production: "量产中",
  discontinued: "已停产",
};

interface ProductInfoDisplayProps {
  product: Product;
  showBackButton?: boolean;
  onBack?: () => void;
  showImage?: boolean;
  showSpecifications?: boolean;
  showTechnicalParams?: boolean;
  showPackagingInfo?: boolean;
  showDesignFiles?: boolean;
  showAttributes?: boolean;
}

export const ProductInfoDisplay: React.FC<ProductInfoDisplayProps> = ({
  product,
  showBackButton = false,
  onBack,
  showImage = true,
  showSpecifications = true,
  showTechnicalParams = true,
  showPackagingInfo = true,
  showDesignFiles = true,
  showAttributes = true,
}) => {
  return (
    <div>
      {showBackButton && onBack && (
        <Button type="link" onClick={onBack} style={{ marginBottom: 16 }}>
          ← 返回产品列表
        </Button>
      )}

      <Card title={`产品详情 - ${product.product_name}`}>
        <Row gutter={16}>
          <Col span={12}>
            <p>
              <strong>产品编号：</strong>
              {product.product_number}
            </p>
            <p>
              <strong>产品名称：</strong>
              {product.product_name}
            </p>
            <p>
              <strong>产品类型：</strong>
              {product.product_type}
            </p>
            <p>
              <strong>状态：</strong>
              <Tag color={product.is_active ? "green" : "red"}>
                {PRODUCT_STATUS_LABELS[product.status] || product.status}
              </Tag>
            </p>
            <p>
              <strong>是否激活：</strong>
              <Tag color={product.is_active ? "green" : "red"}>
                {product.is_active ? "是" : "否"}
              </Tag>
            </p>
            <p>
              <strong>质量要求：</strong>
              {product.quality_requirements || "无"}
            </p>
            <p>
              <strong>生产周期：</strong>
              {product.production_cycle
                ? `${product.production_cycle}天`
                : "未设置"}
            </p>
            <p>
              <strong>最小订单量：</strong>
              {product.min_order_quantity || "未设置"}
            </p>
            <p>
              <strong>年需求量：</strong>
              {product.annual_demand || "未设置"}
            </p>
          </Col>
          <Col span={12}>
            <p>
              <strong>单位成本：</strong>
              {product.unit_cost ? `¥${product.unit_cost}` : "未设置"}
            </p>
            <p>
              <strong>目标价格：</strong>
              {product.target_price ? `¥${product.target_price}` : "未设置"}
            </p>
            <p>
              <strong>创建时间：</strong>
              {new Date(product.created_at).toLocaleString()}
            </p>
            <p>
              <strong>更新时间：</strong>
              {new Date(product.updated_at).toLocaleString()}
            </p>
            <p>
              <strong>备注：</strong>
              {product.notes || "无"}
            </p>
          </Col>
        </Row>

        {showImage && product.image_data && (
          <div style={{ marginTop: 16 }}>
            <p>
              <strong>产品图片：</strong>
            </p>
            <Image
              width={200}
              height={200}
              src={`data:image/jpeg;base64,${product.image_data}`}
              style={{ objectFit: "cover", borderRadius: 4 }}
              fallback="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAMIAAADDCAYAAADQvc6UAAABRWlDQ1BJQ0MgUHJvZmlsZQAAKJFjYGASSSwoyGFhYGDIzSspCnJ3UoiIjFJgf8LAwSDCIMogwMCcmFxc4BgQ4ANUwgCjUcG3awyMIPqyLsis7PPOq3QdDFcvjV3jOD1boQVTPQrgSkktTgbSf4A4LbmgqISBgTEFyFYuLykAsTuAbJEioKOA7DkgdjqEvQHEToKwj4DVhAQ5A9k3gGyB5IxEoBmML4BsnSQk8XQkNtReEOBxcfXxUQg1Mjc0dyHgXNJBSWpFCYh2zi+oLMpMzyhRcASGUqqCZ16yno6CkYGRAQMDKMwhqj/fAIcloxgHQqxAjIHBEugw5sUIsSQpBobtQPdLciLEVJYzMPBHMDBsayhILEqEO4DxG0txmrERhM29nYGBddr//5/DGRjYNRkY/l7////39v///y4Dmn+LgeHANwDrkl1AuO+pmgAAADhlWElmTU0AKgAAAAgAAYdpAAQAAAABAAAAGgAAAAAAAqACAAQAAAABAAAAwqADAAQAAAABAAAAwwAAAAD9b/HnAAAHlklEQVR4Ae3dP3Ik1RnG4W+FgYxN"
            />
          </div>
        )}

        {showSpecifications &&
          product.specifications &&
          Object.keys(product.specifications).length > 0 && (
            <div style={{ marginTop: 16 }}>
              <p>
                <strong>产品规格：</strong>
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
                {JSON.stringify(product.specifications, null, 2)}
              </pre>
            </div>
          )}

        {showTechnicalParams &&
          product.technical_parameters &&
          Object.keys(product.technical_parameters).length > 0 && (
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
                {JSON.stringify(product.technical_parameters, null, 2)}
              </pre>
            </div>
          )}

        {showPackagingInfo &&
          product.packaging_info &&
          Object.keys(product.packaging_info).length > 0 && (
            <div style={{ marginTop: 16 }}>
              <p>
                <strong>包装信息：</strong>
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
                {JSON.stringify(product.packaging_info, null, 2)}
              </pre>
            </div>
          )}

        {showDesignFiles &&
          product.design_files &&
          product.design_files.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <p>
                <strong>设计文件：</strong>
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
                {JSON.stringify(product.design_files, null, 2)}
              </pre>
            </div>
          )}

        {showAttributes &&
          product.attributes &&
          Object.keys(product.attributes).length > 0 && (
            <div style={{ marginTop: 16 }}>
              <p>
                <strong>自定义属性：</strong>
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
                {JSON.stringify(product.attributes, null, 2)}
              </pre>
            </div>
          )}
      </Card>
    </div>
  );
};
