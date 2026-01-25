import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Card,
  Row,
  Col,
  Image,
  Tag,
  Button,
  Tabs,
  Descriptions,
  Timeline,
  Space,
  Empty,
} from "antd";
import {
  HistoryOutlined,
  PictureOutlined,
  InfoCircleOutlined,
} from "@ant-design/icons";
import { Product } from "../../api/slice/product/types";
import { productService } from "../../api/slice/product";
import { useAuthStore } from "../../stores/slice/useAuthStore";
import { buildImageSrc, myAxios } from "../../common/utils";
import { getEnvironment } from "../../common/utils/slice/getEnvironment";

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
  showSpecifications = true,
  showTechnicalParams = true,
  showPackagingInfo = true,
}) => {
  const [versions, setVersions] = useState<any[]>([]);
  const [versionsLoading, setVersionsLoading] = useState(false);

  const tokenFromStore = useAuthStore((state) => state.token);
  const token =
    tokenFromStore ||
    (() => {
      try {
        const raw = localStorage.getItem("auth-storage");
        if (!raw) return "";
        const parsed = JSON.parse(raw);
        return parsed?.state?.token || "";
      } catch {
        return "";
      }
    })();

  const apiBaseUrl = useMemo(() => {
    const axiosBase = myAxios.defaults.baseURL;
    const envBase = getEnvironment.getUrl();
    const base = axiosBase || envBase || "";
    return base.replace(/\/$/, "");
  }, []);

  const buildImageUrl = useCallback(
    (img: any, productId?: string, imageIndex?: number) => {
      const path =
        productId !== undefined && imageIndex !== undefined
          ? `/api/v1/products/${productId}/images/${imageIndex}`
          : undefined;
      return buildImageSrc({
        img,
        apiBaseUrl,
        token: token || undefined,
        path,
      });
    },
    [apiBaseUrl, token],
  );

  const buildVersionImageUrl = useCallback(
    (imagePath: string) => {
      return buildImageSrc({
        img: { path: imagePath },
        apiBaseUrl,
        token: token || undefined,
        path: imagePath,
      });
    },
    [apiBaseUrl, token],
  );

  useEffect(() => {
    const loadVersions = async () => {
      if (!product?.id) return;
      setVersionsLoading(true);
      try {
        const data = await productService.getVersionHistory(product.id);
        setVersions(data);
      } catch (error) {
        console.error("Failed to load version history:", error);
      } finally {
        setVersionsLoading(false);
      }
    };
    loadVersions();
  }, [product?.id]);

  // 解析图片数据
  const parsedImages = (() => {
    try {
      if (Array.isArray(product.images)) return product.images;
      if (typeof product.images === "string") {
        return JSON.parse(product.images);
      }
      return [];
    } catch {
      return [];
    }
  })();

  const imageList = parsedImages
    .map((img: any, idx: number) => {
      const src = buildImageUrl(img, product.id, idx);
      if (!src) return null;
      return { src, alt: img?.name || `图片${idx + 1}` };
    })
    .filter(Boolean) as { src: string; alt: string }[];

  return (
    <div>
      {showBackButton && onBack && (
        <Button type="link" onClick={onBack} style={{ marginBottom: 16 }}>
          ← 返回产品列表
        </Button>
      )}

      <Card
        title={
          <Space>
            <InfoCircleOutlined />
            {`产品详情 - ${product.product_number}`}
          </Space>
        }
      >
        <Tabs
          defaultActiveKey="basic"
          items={[
            {
              key: "basic",
              label: (
                <span>
                  <InfoCircleOutlined />
                  基本信息
                </span>
              ),
              children: (
                <Descriptions bordered column={2} size="small">
                  <Descriptions.Item label="产品编号">
                    {product.product_number}
                  </Descriptions.Item>
                  <Descriptions.Item label="产品名称">
                    {product.product_name}
                  </Descriptions.Item>
                  <Descriptions.Item label="产品类型">
                    {product.product_type}
                  </Descriptions.Item>
                  <Descriptions.Item label="状态">
                    <Tag color={product.is_active ? "green" : "red"}>
                      {PRODUCT_STATUS_LABELS[product.status] || product.status}
                    </Tag>
                  </Descriptions.Item>
                  <Descriptions.Item label="是否激活">
                    <Tag color={product.is_active ? "green" : "red"}>
                      {product.is_active ? "是" : "否"}
                    </Tag>
                  </Descriptions.Item>
                  <Descriptions.Item label="当前版本">
                    <Tag color="blue">{product.current_version || "1.0"}</Tag>
                  </Descriptions.Item>
                  <Descriptions.Item label="修订号">
                    {product.revision || 1}
                  </Descriptions.Item>
                  <Descriptions.Item label="生产周期">
                    {product.production_cycle
                      ? `${product.production_cycle}天`
                      : "未设置"}
                  </Descriptions.Item>
                  <Descriptions.Item label="最小订单量">
                    {product.min_order_quantity || "未设置"}
                  </Descriptions.Item>
                  <Descriptions.Item label="年需求量">
                    {product.annual_demand || "未设置"}
                  </Descriptions.Item>
                  <Descriptions.Item label="单位成本">
                    {product.unit_cost ? `¥${product.unit_cost}` : "未设置"}
                  </Descriptions.Item>
                  <Descriptions.Item label="目标价格">
                    {product.target_price
                      ? `¥${product.target_price}`
                      : "未设置"}
                  </Descriptions.Item>
                  <Descriptions.Item label="创建时间">
                    {new Date(product.created_at).toLocaleString("zh-CN")}
                  </Descriptions.Item>
                  <Descriptions.Item label="更新时间">
                    {new Date(product.updated_at).toLocaleString("zh-CN")}
                  </Descriptions.Item>
                  <Descriptions.Item label="质量要求" span={2}>
                    {product.quality_requirements || "无"}
                  </Descriptions.Item>
                  <Descriptions.Item label="备注" span={2}>
                    {product.notes || "无"}
                  </Descriptions.Item>
                  {showSpecifications &&
                    product.specifications &&
                    Object.keys(product.specifications).length > 0 && (
                      <Descriptions.Item label="产品规格" span={2}>
                        <pre
                          style={{
                            background: "#fafafa",
                            padding: 8,
                            borderRadius: 4,
                            margin: 0,
                            maxHeight: 150,
                            overflow: "auto",
                          }}
                        >
                          {JSON.stringify(product.specifications, null, 2)}
                        </pre>
                      </Descriptions.Item>
                    )}
                  {showTechnicalParams &&
                    product.technical_parameters &&
                    Object.keys(product.technical_parameters).length > 0 && (
                      <Descriptions.Item label="技术参数" span={2}>
                        <pre
                          style={{
                            background: "#fafafa",
                            padding: 8,
                            borderRadius: 4,
                            margin: 0,
                            maxHeight: 150,
                            overflow: "auto",
                          }}
                        >
                          {JSON.stringify(
                            product.technical_parameters,
                            null,
                            2,
                          )}
                        </pre>
                      </Descriptions.Item>
                    )}
                  {showPackagingInfo &&
                    product.packaging_info &&
                    Object.keys(product.packaging_info).length > 0 && (
                      <Descriptions.Item label="包装信息" span={2}>
                        <pre
                          style={{
                            background: "#fafafa",
                            padding: 8,
                            borderRadius: 4,
                            margin: 0,
                            maxHeight: 150,
                            overflow: "auto",
                          }}
                        >
                          {JSON.stringify(product.packaging_info, null, 2)}
                        </pre>
                      </Descriptions.Item>
                    )}
                </Descriptions>
              ),
            },
            {
              key: "images",
              label: (
                <span>
                  <PictureOutlined />
                  产品图片 ({imageList.length})
                </span>
              ),
              children: (
                <div style={{ padding: "16px 0" }}>
                  {imageList.length > 0 ? (
                    <Image.PreviewGroup>
                      <Row gutter={[16, 16]}>
                        {imageList.map((item, index) => (
                          <Col key={index} xs={12} sm={8} md={6} lg={4}>
                            <Image
                              src={item.src}
                              alt={item.alt}
                              style={{
                                width: "100%",
                                height: 150,
                                objectFit: "cover",
                                borderRadius: 8,
                              }}
                            />
                          </Col>
                        ))}
                      </Row>
                    </Image.PreviewGroup>
                  ) : (
                    <Empty description="暂无图片" />
                  )}
                </div>
              ),
            },
            {
              key: "versions",
              label: (
                <span>
                  <HistoryOutlined />
                  版本历史 ({versions.length})
                </span>
              ),
              children: (
                <div style={{ padding: "16px 0" }}>
                  {versionsLoading ? (
                    <Empty description="加载中..." />
                  ) : versions.length > 0 ? (
                    <Timeline
                      mode="left"
                      items={versions.map((version: any) => ({
                        children: (
                          <Card size="small" style={{ marginBottom: 8 }}>
                            <Row gutter={16}>
                              <Col span={16}>
                                <Space direction="vertical" size={4}>
                                  <div>
                                    <Tag color="blue">v{version.version}</Tag>
                                    <Tag>修订 #{version.revision}</Tag>
                                  </div>
                                  <div style={{ color: "#666" }}>
                                    {version.change_description || "无变更说明"}
                                  </div>
                                  {version.images &&
                                    version.images.length > 0 && (
                                      <Image.PreviewGroup>
                                        <Space size={4}>
                                          {version.images
                                            .slice(0, 4)
                                            .map((img: any, idx: number) => (
                                              <Image
                                                key={idx}
                                                src={buildVersionImageUrl(
                                                  img.path,
                                                )}
                                                alt={`版本图片${idx + 1}`}
                                                width={50}
                                                height={50}
                                                style={{
                                                  objectFit: "cover",
                                                  borderRadius: 4,
                                                }}
                                              />
                                            ))}
                                          {version.images.length > 4 && (
                                            <div
                                              style={{
                                                width: 50,
                                                height: 50,
                                                display: "flex",
                                                alignItems: "center",
                                                justifyContent: "center",
                                                background: "#f0f0f0",
                                                borderRadius: 4,
                                                fontSize: 12,
                                              }}
                                            >
                                              +{version.images.length - 4}
                                            </div>
                                          )}
                                        </Space>
                                      </Image.PreviewGroup>
                                    )}
                                </Space>
                              </Col>
                              <Col
                                span={8}
                                style={{
                                  textAlign: "right",
                                  color: "#999",
                                  fontSize: 12,
                                }}
                              >
                                {new Date(version.created_at).toLocaleString(
                                  "zh-CN",
                                )}
                              </Col>
                            </Row>
                          </Card>
                        ),
                      }))}
                    />
                  ) : (
                    <Empty description="暂无版本历史" />
                  )}
                </div>
              ),
            },
          ]}
        />
      </Card>
    </div>
  );
};
