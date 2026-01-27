import { memo, useState, useCallback, useMemo } from "react";
import {
  Table,
  Spin,
  Button,
  Space,
  Row,
  Col,
  Input,
  Image,
  Tag,
  Modal,
  Select,
  DatePicker,
} from "antd";
import type { TableProps } from "antd";
import type { Dayjs } from "dayjs";
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  HistoryOutlined,
} from "@ant-design/icons";
import type { Mold } from "../../../api/slice/mold/types";
import { HighlightText } from "../../../components/HighlightText";
import { useAuthStore } from "../../../stores/slice/useAuthStore";
import { buildImageSrc, myAxios } from "../../../common/utils";
import { getEnvironment } from "../../../common/utils/slice/getEnvironment";
import { VersionHistoryModal } from "./VersionHistoryModal";

const { confirm } = Modal;
const { Option } = Select;
const { RangePicker } = DatePicker;

// 中文标签映射
const STATUS_LABELS: Record<string, string> = {
  planning: "规划中",
  in_progress: "进行中",
  completed: "已完成",
  delivered: "已交付",
  scrapped: "已报废",
};

interface MoldTableProps {
  molds: Mold[];
  count: number;
  isLoading: boolean;
  queryParams: any;
  products: any[];
  searchText: string;
  statusOptions: string[];
  requirementLevelOptions: string[];
  customerOptions: any[];
  statusFilter?: string;
  customerFilter?: string;
  requirementLevelFilter?: string;
  dateRange?: [Dayjs | null, Dayjs | null] | null;
  onSearchChange: (value: string) => void;
  onSearch: () => void;
  onReset: () => void;
  onStatusChange: (value?: string) => void;
  onCustomerChange: (value?: string) => void;
  onRequirementLevelChange: (value?: string) => void;
  onDateRangeChange: (value: [Dayjs | null, Dayjs | null] | null) => void;
  onShowMoldInfo: (mold: Mold) => void;
  onShowMoldProducts: (mold: Mold, product?: any) => void;
  onEdit: (mold: Mold) => void;
  onDelete: (id: string) => void;
  onAdd: () => void;
  onTableChange: (pagination: any) => void;
}

export const MoldTable = memo(
  ({
    molds,
    count,
    isLoading,
    queryParams,
    products,
    searchText,
    statusOptions,
    requirementLevelOptions,
    customerOptions,
    statusFilter,
    customerFilter,
    requirementLevelFilter,
    dateRange,
    onSearchChange,
    onSearch,
    onReset,
    onStatusChange,
    onCustomerChange,
    onRequirementLevelChange,
    onDateRangeChange,
    onShowMoldInfo,
    onShowMoldProducts,
    onEdit,
    onDelete,
    onAdd,
    onTableChange,
  }: MoldTableProps) => {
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

    const [contextMenu, setContextMenu] = useState<{
      visible: boolean;
      x: number;
      y: number;
      record: Mold | null;
    }>({
      visible: false,
      x: 0,
      y: 0,
      record: null,
    });

    const [versionModalVisible, setVersionModalVisible] = useState(false);
    const [selectedMoldForVersion, setSelectedMoldForVersion] =
      useState<Mold | null>(null);

    const handleSearchChange = useCallback(
      (value: string) => {
        onSearchChange(value);
      },
      [onSearchChange],
    );

    const handleDelete = (id: string) => {
      confirm({
        title: "确定要删除此模具吗？",
        content: "此操作无法撤销。",
        onOk: async () => {
          onDelete(id);
        },
      });
    };

    const handleRowClick = (record: Mold, event?: React.MouseEvent) => {
      // 如果点击的是图片相关元素，不触发行点击事件
      if (event) {
        const target = event.target as HTMLElement;
        const isImageClick =
          target.closest(".ant-image") ||
          target.tagName === "IMG" ||
          target.closest("[data-image-container]");
        if (isImageClick) {
          return;
        }
      }
      onShowMoldInfo(record);
    };

    const handleContextMenu = (e: React.MouseEvent, record: Mold) => {
      e.preventDefault();
      setContextMenu({
        visible: true,
        x: e.pageX,
        y: e.pageY,
        record,
      });
    };

    const handleMenuClick = (action: string) => {
      if (contextMenu.record) {
        if (action === "edit") {
          onEdit(contextMenu.record);
        } else if (action === "delete") {
          handleDelete(contextMenu.record.id);
        } else if (action === "version") {
          setSelectedMoldForVersion(contextMenu.record);
          setVersionModalVisible(true);
        }
      }
      setContextMenu({ visible: false, x: 0, y: 0, record: null });
    };

    const hideContextMenu = () => {
      setContextMenu({ visible: false, x: 0, y: 0, record: null });
    };

    const columns: TableProps<Mold>["columns"] = [
      {
        title: "模具编号",
        dataIndex: "mold_number",
        key: "mold_number",
        width: 120,
        render: (value: string) => (
          <HighlightText text={value || ""} keyword={searchText} />
        ),
      },
      {
        title: "模具名称",
        dataIndex: "mold_name",
        key: "mold_name",
        width: 150,
        render: (value: string) => (
          <HighlightText text={value || ""} keyword={searchText} />
        ),
      },
      {
        title: "状态",
        dataIndex: "status",
        key: "status",
        width: 100,
        render: (status: string) => (
          <Tag color={getStatusColor(status)}>
            {STATUS_LABELS[status] || status}
          </Tag>
        ),
      },
      {
        title: "位置",
        dataIndex: "location",
        key: "location",
        width: 120,
        render: (value: string) => (
          <HighlightText text={value || ""} keyword={searchText} />
        ),
      },
      {
        title: "产品",
        key: "products",
        width: 200,
        render: (_, record) => {
          // 查找该模具关联的产品
          const relatedProducts = products.filter(
            (p) => p.mold_id === record.id,
          );
          if (relatedProducts.length === 0) {
            return <span style={{ color: "#999" }}>无关联产品</span>;
          }
          return (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
              {relatedProducts.slice(0, 2).map((product) => (
                <Tag
                  key={product.id}
                  color="blue"
                  style={{ cursor: "pointer" }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onShowMoldProducts(record, product);
                  }}
                >
                  {product.product_name}
                </Tag>
              ))}
              {relatedProducts.length > 2 && (
                <Tag
                  color="default"
                  style={{ cursor: "pointer" }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onShowMoldProducts(record);
                  }}
                >
                  +{relatedProducts.length - 2}更多
                </Tag>
              )}
            </div>
          );
        },
      },
      {
        title: "模具图片",
        key: "image",
        width: 80,
        render: (_, record) => {
          const parsedImages = (() => {
            try {
              const rawImages = record.images as unknown;
              if (Array.isArray(rawImages)) return rawImages;
              if (typeof rawImages === "string") {
                const parsed = JSON.parse(rawImages);
                return Array.isArray(parsed) ? parsed : [];
              }
              return [];
            } catch (error) {
              console.warn("[MoldTable] Failed to parse images:", error);
              return [];
            }
          })();

          // 优先使用 images 数组，向后兼容 image_data
          const images =
            parsedImages.length > 0
              ? parsedImages
              : record.image_data
                ? [
                    {
                      name: "image",
                      base64: record.image_data,
                      type: "image/jpeg",
                      size: 0,
                    },
                  ]
                : [];

          if (images.length === 0) {
            return <span style={{ color: "#999" }}>无图片</span>;
          }

          const previewItems = images
            .map((img, idx) => {
              const src = buildImageUrl(img, record.id, idx);
              if (!src) return null;
              return { src, alt: img?.name || "image" };
            })
            .filter(Boolean) as { src: string; alt: string }[];

          if (previewItems.length === 0) {
            return (
              <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <span style={{ color: "#1890ff", fontSize: "12px" }}>📎</span>
                <span style={{ color: "#666", fontSize: "12px" }}>
                  {images.length}个文件
                </span>
              </div>
            );
          }

          const firstImageSrc = previewItems[0]?.src;

          return (
            <div
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onMouseUp={(e) => e.stopPropagation()}
              data-image-container="true"
              style={{ display: "inline-block", position: "relative" }}
            >
              <Image.PreviewGroup items={previewItems}>
                <Image
                  width={50}
                  height={50}
                  src={firstImageSrc}
                  style={{ objectFit: "cover", borderRadius: 4 }}
                  fallback="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="
                />
              </Image.PreviewGroup>
              {images.length > 1 && (
                <span
                  style={{
                    position: "absolute",
                    top: 2,
                    right: 2,
                    background: "rgba(0,0,0,0.6)",
                    color: "white",
                    fontSize: "10px",
                    padding: "1px 4px",
                    borderRadius: 2,
                  }}
                >
                  +{images.length - 1}
                </span>
              )}
            </div>
          );
        },
      },
    ];

    return (
      <div style={{ padding: 24 }}>
        {/* 搜索和操作区域 */}
        <div
          style={{
            marginBottom: 16,
            background: "#fafafa",
            padding: 16,
            borderRadius: 6,
          }}
        >
          <Row gutter={16} align="middle">
            <Col span={16}>
              <Input.Search
                placeholder="搜索模具编号、名称、类型、位置等"
                allowClear
                value={searchText}
                onChange={(e) => handleSearchChange(e.target.value)}
                onSearch={onSearch}
              />
            </Col>
            <Col span={8} style={{ textAlign: "right" }}>
              <Space>
                <Button onClick={onReset}>重置</Button>
                <Button type="primary" icon={<PlusOutlined />} onClick={onAdd}>
                  添加模具
                </Button>
              </Space>
            </Col>
          </Row>
          <Row gutter={16} style={{ marginTop: 12 }}>
            <Col span={6}>
              <Select
                allowClear
                placeholder="状态"
                style={{ width: "100%" }}
                value={statusFilter}
                onChange={(value) => onStatusChange(value || undefined)}
              >
                {statusOptions.map((status) => (
                  <Option key={status} value={status}>
                    {STATUS_LABELS[status] || status}
                  </Option>
                ))}
              </Select>
            </Col>
            <Col span={6}>
              <Select
                allowClear
                placeholder="客户"
                showSearch
                optionFilterProp="children"
                style={{ width: "100%" }}
                value={customerFilter}
                onChange={(value) => onCustomerChange(value || undefined)}
              >
                {customerOptions.map((customer) => (
                  <Option key={customer.id} value={customer.id}>
                    {customer.name}
                  </Option>
                ))}
              </Select>
            </Col>
            <Col span={6}>
              <Select
                allowClear
                placeholder="需求等级"
                style={{ width: "100%" }}
                value={requirementLevelFilter}
                onChange={(value) =>
                  onRequirementLevelChange(value || undefined)
                }
              >
                {requirementLevelOptions.map((level) => (
                  <Option key={level} value={level}>
                    {level}
                  </Option>
                ))}
              </Select>
            </Col>
            <Col span={6}>
              <RangePicker
                style={{ width: "100%" }}
                value={dateRange || undefined}
                onChange={(value) => onDateRangeChange(value ?? null)}
                placeholder={["开始日期", "结束日期"]}
              />
            </Col>
          </Row>
        </div>

        {/* 表格 */}
        <Spin spinning={isLoading}>
          <Table
            columns={columns}
            dataSource={molds}
            rowKey="id"
            scroll={{ x: 1000 }}
            pagination={{
              current: queryParams.page,
              pageSize: queryParams.size,
              total: count,
              showSizeChanger: true,
              showQuickJumper: true,
              showTotal: (total: number, range: [number, number]) =>
                `第 ${range[0]}-${range[1]} 条/共 ${total} 条`,
            }}
            onChange={onTableChange}
            onRow={(record) => ({
              onClick: (e) => handleRowClick(record, e),
              onContextMenu: (e) => handleContextMenu(e, record),
              style: { cursor: "pointer" },
            })}
          />
        </Spin>

        {/* 右键上下文菜单 */}
        {contextMenu.visible && (
          <>
            <div
              style={{
                position: "fixed",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                zIndex: 999,
              }}
              onClick={hideContextMenu}
            />
            <div
              style={{
                position: "fixed",
                left: contextMenu.x,
                top: contextMenu.y,
                zIndex: 1000,
                background: "#fff",
                boxShadow: "0 3px 6px rgba(0, 0, 0, 0.15)",
                borderRadius: 6,
                padding: 4,
                minWidth: 120,
                border: "1px solid #d9d9d9",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                style={{
                  padding: "8px 12px",
                  cursor: "pointer",
                  borderRadius: 4,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = "#f5f5f5";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = "transparent";
                }}
                onClick={() => handleMenuClick("edit")}
              >
                <EditOutlined />
                编辑
              </div>
              <div
                style={{
                  padding: "8px 12px",
                  cursor: "pointer",
                  borderRadius: 4,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  color: "#1890ff",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = "#e6f7ff";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = "transparent";
                }}
                onClick={() => handleMenuClick("version")}
              >
                <HistoryOutlined />
                版本历史
              </div>
              <div
                style={{
                  padding: "8px 12px",
                  cursor: "pointer",
                  borderRadius: 4,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  color: "#ff4d4f",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = "#fff2f0";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = "transparent";
                }}
                onClick={() => handleMenuClick("delete")}
              >
                <DeleteOutlined />
                删除
              </div>
            </div>
          </>
        )}

        {/* 版本历史弹窗 */}
        <VersionHistoryModal
          visible={versionModalVisible}
          mold={selectedMoldForVersion}
          onClose={() => {
            setVersionModalVisible(false);
            setSelectedMoldForVersion(null);
          }}
          onVersionRestored={() => {
            onSearch();
          }}
        />
      </div>
    );
  },
);

// 状态颜色映射
const getStatusColor = (status: string): string => {
  const colorMap: Record<string, string> = {
    planning: "orange",
    in_progress: "blue",
    completed: "green",
    delivered: "purple",
    scrapped: "red",
  };
  return colorMap[status] || "default";
};

MoldTable.displayName = "MoldTable";
