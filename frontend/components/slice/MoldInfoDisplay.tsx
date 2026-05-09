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
import { HistoryOutlined, InfoCircleOutlined } from "@ant-design/icons";
import { Mold } from "../../api/slice/mold/types";
import type { Product } from "../../api/slice/product/types";
import { moldService } from "../../api/slice/mold";
import { useAuthStore } from "../../stores/slice/useAuthStore";
import { buildImageSrc, myAxios } from "../../common/utils";
import { getEnvironment } from "../../common/utils/slice/getEnvironment";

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

const STATUS_COLORS: Record<string, string> = {
  planning: "orange",
  in_progress: "blue",
  completed: "green",
  delivered: "purple",
  scrapped: "red",
};

interface MoldInfoDisplayProps {
  mold: Mold;
  showBackButton?: boolean;
  onBack?: () => void;
  showImage?: boolean;
  showTechnicalParams?: boolean;
  showSpecifications?: boolean;
  embedded?: boolean;
  relatedProducts?: Product[];
  onOpenProduct?: (product: Product) => void;
}

export const MoldInfoDisplay: React.FC<MoldInfoDisplayProps> = ({
  mold,
  showBackButton = false,
  onBack,
  showTechnicalParams = true,
  embedded = false,
  relatedProducts = [],
  onOpenProduct,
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
    (img: any, moldId?: string, imageIndex?: number) => {
      const path =
        moldId !== undefined && imageIndex !== undefined
          ? `/api/v1/molds/${moldId}/images/${imageIndex}`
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
      if (!mold?.id) return;
      setVersionsLoading(true);
      try {
        const data = await moldService.getVersionHistory(mold.id);
        setVersions(data);
      } catch (error) {
        console.error("Failed to load version history:", error);
      } finally {
        setVersionsLoading(false);
      }
    };
    loadVersions();
  }, [mold?.id]);

  if (!mold) {
    return <p>模具信息不可用。</p>;
  }

  // 解析图片数据
  const parsedImages = (() => {
    try {
      if (Array.isArray(mold.images)) return mold.images;
      if (typeof mold.images === "string") {
        return JSON.parse(mold.images);
      }
      return [];
    } catch {
      return [];
    }
  })();

  const imageList = parsedImages
    .map((img: any, idx: number) => {
      const src = buildImageUrl(img, mold.id, idx);
      if (!src) return null;
      return { src, alt: img?.name || `图片${idx + 1}` };
    })
    .filter(Boolean) as { src: string; alt: string }[];

  const tabContent = (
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
            <div style={{ display: "grid", gap: 16 }}>
              <Descriptions bordered column={2} size="small">
                <Descriptions.Item label="模具编号">
                  {mold.mold_number}
                </Descriptions.Item>
                <Descriptions.Item label="模具名称">
                  {mold.mold_name}
                </Descriptions.Item>
                <Descriptions.Item label="关联产品" span={2}>
                  {relatedProducts.length > 0 ? (
                    <Space wrap size={[8, 8]}>
                      {relatedProducts.map((product) =>
                        onOpenProduct ? (
                          <Button
                            key={product.id}
                            type="link"
                            size="small"
                            onClick={() => onOpenProduct(product)}
                            style={{ paddingInline: 0 }}
                          >
                            {product.product_number} {product.product_name}
                          </Button>
                        ) : (
                          <Tag key={product.id} color="blue">
                            {product.product_number} {product.product_name}
                          </Tag>
                        ),
                      )}
                    </Space>
                  ) : (
                    "无关联产品"
                  )}
                </Descriptions.Item>
                <Descriptions.Item label="模具年份">
                  {mold.mold_year}
                </Descriptions.Item>
                <Descriptions.Item label="模具类型">
                  {mold.mold_type || "未设置"}
                </Descriptions.Item>
                <Descriptions.Item label="状态">
                  <Tag color={STATUS_COLORS[mold.status] || "default"}>
                    {STATUS_LABELS[mold.status] || mold.status}
                  </Tag>
                </Descriptions.Item>
                <Descriptions.Item label="位置">
                  {mold.location || "未设置"}
                </Descriptions.Item>
                <Descriptions.Item label="要求等级">
                  {mold.requirement_level
                    ? REQUIREMENT_LEVEL_LABELS[mold.requirement_level] ||
                      mold.requirement_level
                    : "未设置"}
                </Descriptions.Item>
                <Descriptions.Item label="型腔数量">
                  {mold.cavity_number || "未设置"}
                </Descriptions.Item>
                <Descriptions.Item label="模具尺寸">
                  {mold.mold_size || "未设置"}
                </Descriptions.Item>
                <Descriptions.Item label="模具材料">
                  {mold.mold_material || "未设置"}
                </Descriptions.Item>
                <Descriptions.Item label="模具寿命">
                  {mold.mold_life_shots
                    ? `${mold.mold_life_shots}次`
                    : "未设置"}
                </Descriptions.Item>
                <Descriptions.Item label="流道类型">
                  {mold.runner_type
                    ? RUNNER_TYPE_LABELS[mold.runner_type] || mold.runner_type
                    : "未设置"}
                </Descriptions.Item>
                <Descriptions.Item label="浇口类型">
                  {mold.gate_type
                    ? GATE_TYPE_LABELS[mold.gate_type] || mold.gate_type
                    : "未设置"}
                </Descriptions.Item>
                <Descriptions.Item label="浇口数量">
                  {mold.gate_count || "未设置"}
                </Descriptions.Item>
                <Descriptions.Item label="热流道类型">
                  {mold.hot_runner_type
                    ? HOT_RUNNER_TYPE_LABELS[mold.hot_runner_type] ||
                      mold.hot_runner_type
                    : "未设置"}
                </Descriptions.Item>
                <Descriptions.Item label="当前版本">
                  <Tag color="blue">{mold.current_version || "1.0"}</Tag>
                </Descriptions.Item>
                <Descriptions.Item label="修订号">
                  {mold.revision || 1}
                </Descriptions.Item>
                <Descriptions.Item label="客户ID">
                  {mold.customer_id}
                </Descriptions.Item>
                <Descriptions.Item label="创建时间">
                  {new Date(mold.created_at).toLocaleString("zh-CN")}
                </Descriptions.Item>
                <Descriptions.Item label="更新时间">
                  {new Date(mold.updated_at).toLocaleString("zh-CN")}
                </Descriptions.Item>
                <Descriptions.Item label="备注" span={2}>
                  {mold.notes || "无"}
                </Descriptions.Item>
                {showTechnicalParams && mold.technical_requirements && (
                  <Descriptions.Item label="技术要求" span={2}>
                    <pre
                      className="theme-preformatted"
                      style={{
                        padding: 8,
                        borderRadius: 4,
                        margin: 0,
                        maxHeight: 150,
                        overflow: "auto",
                      }}
                    >
                      {mold.technical_requirements}
                    </pre>
                  </Descriptions.Item>
                )}
              </Descriptions>
              <div>
                <div
                  style={{
                    color: "var(--text-secondary)",
                    fontSize: 13,
                    marginBottom: 10,
                  }}
                >
                  模具图片 ({imageList.length})
                </div>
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
                              {version.images && version.images.length > 0 && (
                                <Image.PreviewGroup>
                                  <Space size={4}>
                                    {version.images
                                      .slice(0, 4)
                                      .map((img: any, idx: number) => (
                                        <Image
                                          key={idx}
                                          src={buildVersionImageUrl(img.path)}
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
                              color: "var(--text-muted)",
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
  );

  return (
    <div>
      {showBackButton && onBack && (
        <Button type="link" onClick={onBack} style={{ marginBottom: 16 }}>
          ← 返回上一级
        </Button>
      )}

      {embedded ? (
        tabContent
      ) : (
        <Card
          title={
            <Space>
              <InfoCircleOutlined />
              {`模具详情 - ${mold.mold_number}`}
            </Space>
          }
        >
          {tabContent}
        </Card>
      )}
    </div>
  );
};
