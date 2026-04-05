import { memo, useState, useCallback, useMemo, type ReactNode } from "react";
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
  Tooltip,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  HistoryOutlined,
} from "@ant-design/icons";
import type { Product } from "../../../api/slice/product/types";
import { HighlightText } from "../../../components/HighlightText";
import { ColumnFilterDropdown } from "../../JobTasks/RegularTasks/components/ColumnFilterDropdown";
import { useAuthStore } from "../../../stores/slice/useAuthStore";
import { buildImageSrc, myAxios } from "../../../common/utils";
import { getEnvironment } from "../../../common/utils/slice/getEnvironment";
import { ProductVersionHistoryModal } from "./ProductVersionHistoryModal";
import type { Mold } from "../../../api/slice/mold/types";
import { MoldInfoDisplay } from "../../../components/slice/MoldInfoDisplay";
import {
  getProductStatusColor,
  getProductStatusLabel,
  getProductStatusLabelMap,
} from "../../../common/constants/productStatus";

const { confirm } = Modal;

interface ProductTableProps {
  products: Product[];
  molds?: Mold[];
  count: number;
  isLoading: boolean;
  queryParams: any;
  searchText: string;
  onSearchChange: (value: string) => void;
  onSearch: () => void;
  onReset: () => void;
  onShowProductInfo: (product: Product) => void;
  onEdit: (product: Product) => void;
  onDelete: (id: string) => void;
  onAdd: () => void;
  onTableChange: (pagination: any) => void;
  showActions?: boolean;
  showReset?: boolean;
  showSpecificationsColumn?: boolean;
  hiddenColumns?: string[];
  columnOrder?: string[];
  density?: "default" | "compact";
  afterSearchContent?: ReactNode;
  actionExtras?: ReactNode;
  productStatuses?: Record<string, string>;
  openOnDoubleClick?: boolean;
  onShowRelatedMold?: (mold: Mold) => void;
}

export const ProductTable = memo(
  ({
    products,
    molds = [],
    count,
    isLoading,
    queryParams,
    searchText,
    onSearchChange,
    onSearch,
    onReset,
    onShowProductInfo,
    onEdit,
    onDelete,
    onAdd,
    onTableChange,
    showActions = true,
    showReset = true,
    showSpecificationsColumn = false,
    hiddenColumns = [],
    columnOrder,
    density = "default",
    afterSearchContent,
    actionExtras,
    productStatuses = {},
    openOnDoubleClick = false,
    onShowRelatedMold,
  }: ProductTableProps) => {
    const isActionsEnabled = showActions !== false;
    const isResetEnabled = showReset !== false;
    const isCompact = density === "compact";
    const hasAfterSearchContent = Boolean(afterSearchContent);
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

    const [contextMenu, setContextMenu] = useState<{
      visible: boolean;
      x: number;
      y: number;
      record: Product | null;
    }>({
      visible: false,
      x: 0,
      y: 0,
      record: null,
    });

    const [versionModalVisible, setVersionModalVisible] = useState(false);
    const [selectedProductForVersion, setSelectedProductForVersion] =
      useState<Product | null>(null);
    const [isMoldModalVisible, setIsMoldModalVisible] = useState(false);
    const [selectedMold, setSelectedMold] = useState<Mold | null>(null);
    const [selectedRowId, setSelectedRowId] = useState<string | null>(null);

    const [tableFilters, setTableFilters] = useState<Record<string, any[]>>({});
    const [tableSort, setTableSort] = useState<{
      column: string | null;
      direction: "asc" | "desc" | null;
    }>({
      column: null,
      direction: null,
    });

    const handleSearchChange = useCallback(
      (value: string) => {
        onSearchChange(value);
      },
      [onSearchChange],
    );

    const handleDelete = (id: string) => {
      confirm({
        title: "确定要删除此产品吗？",
        content: "此操作无法撤销。",
        onOk: async () => {
          onDelete(id);
        },
      });
    };

    const handleReset = useCallback(() => {
      try {
        setTableFilters({});
        setTableSort({ column: null, direction: null });
        onReset();
        return true;
      } catch (error) {
        console.error("[ProductTable] Failed to reset filters:", error);
        return false;
      }
    }, [onReset]);

    const handleFilterChange = useCallback((column: string, values: any[]) => {
      try {
        setTableFilters((prev) => ({
          ...prev,
          [column]: values,
        }));
        return values;
      } catch (error) {
        console.error("[ProductTable] Failed to update filters:", error);
        return [];
      }
    }, []);

    const handleClearFilter = useCallback((column: string) => {
      try {
        setTableFilters((prev) => {
          const next = { ...prev };
          delete next[column];
          return next;
        });
        return column;
      } catch (error) {
        console.error("[ProductTable] Failed to clear filters:", error);
        return column;
      }
    }, []);

    const handleSortChange = useCallback(
      (column: string, direction: "asc" | "desc" | null) => {
        try {
          setTableSort({ column, direction });
          return { column, direction };
        } catch (error) {
          console.error("[ProductTable] Failed to update sort:", error);
          return { column: null, direction: null };
        }
      },
      [],
    );

    const getFilterValue = useCallback((product: Product, column: string) => {
      try {
        const rawValue = (product as Record<string, any>)[column];
        if (rawValue === "") return null;
        return rawValue ?? null;
      } catch (error) {
        console.error("[ProductTable] Failed to read filter value:", error);
        return null;
      }
    }, []);

    const getSortValue = useCallback((product: Product, column: string) => {
      try {
        const rawValue = (product as Record<string, any>)[column];
        if (rawValue === "" || rawValue === null || rawValue === undefined) {
          return null;
        }
        if (column === "annual_demand" || column === "unit_cost") {
          const numericValue = Number(rawValue);
          return Number.isNaN(numericValue) ? null : numericValue;
        }
        return rawValue;
      } catch (error) {
        console.error("[ProductTable] Failed to read sort value:", error);
        return null;
      }
    }, []);

    const filteredProducts = useMemo(() => {
      try {
        if (!products || products.length === 0) return [];
        const activeFilters = Object.entries(tableFilters).filter(
          ([, values]) => values && values.length > 0,
        );
        if (activeFilters.length === 0) return products;
        return products.filter((product) =>
          activeFilters.every(([column, values]) => {
            const rawValue = getFilterValue(product, column);
            if (rawValue === null || rawValue === undefined) {
              return values.some((value) => value === null);
            }
            return values.some((value) => value === rawValue);
          }),
        );
      } catch (error) {
        console.error("[ProductTable] Failed to filter products:", error);
        return products;
      }
    }, [products, tableFilters, getFilterValue]);

    const sortedProducts = useMemo(() => {
      try {
        if (!tableSort.column || !tableSort.direction) return filteredProducts;
        const { column, direction } = tableSort;
        const sorted = [...filteredProducts];
        sorted.sort((a, b) => {
          const aValue = getSortValue(a, column);
          const bValue = getSortValue(b, column);
          if (aValue === null && bValue === null) return 0;
          if (aValue === null) return direction === "asc" ? 1 : -1;
          if (bValue === null) return direction === "asc" ? -1 : 1;
          if (typeof aValue === "number" && typeof bValue === "number") {
            return direction === "asc" ? aValue - bValue : bValue - aValue;
          }
          const compareResult = String(aValue).localeCompare(
            String(bValue),
            "zh-CN",
            {
              numeric: true,
              sensitivity: "base",
            },
          );
          return direction === "asc" ? compareResult : -compareResult;
        });
        return sorted;
      } catch (error) {
        console.error("[ProductTable] Failed to sort products:", error);
        return filteredProducts;
      }
    }, [filteredProducts, getSortValue, tableSort]);

    const handleRowClick = (record: Product, event?: React.MouseEvent) => {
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
      setSelectedRowId(record.id);
    };

    const handleRowDoubleClick = (
      record: Product,
      event?: React.MouseEvent,
    ) => {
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
      onShowProductInfo(record);
    };

    const handleContextMenu = (e: React.MouseEvent, record: Product) => {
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
          setSelectedProductForVersion(contextMenu.record);
          setVersionModalVisible(true);
        }
      }
      setContextMenu({ visible: false, x: 0, y: 0, record: null });
    };

    const hideContextMenu = () => {
      setContextMenu({ visible: false, x: 0, y: 0, record: null });
    };

    const statusLabelMap = useMemo(
      () => getProductStatusLabelMap(productStatuses),
      [productStatuses],
    );

    const moldMap = useMemo(() => {
      try {
        return new Map(molds.map((mold) => [mold.id, mold]));
      } catch (error) {
        console.error("[ProductTable] Failed to build mold map:", error);
        return new Map<string, Mold>();
      }
    }, [molds]);

    const handleShowMoldInfo = useCallback(
      (mold: Mold, event?: React.MouseEvent) => {
        try {
          if (event) event.stopPropagation();
          if (onShowRelatedMold) {
            onShowRelatedMold(mold);
            return mold;
          }
          setSelectedMold(mold);
          setIsMoldModalVisible(true);
          return mold;
        } catch (error) {
          console.error("[ProductTable] Failed to open mold modal:", error);
          return mold;
        }
      },
      [onShowRelatedMold],
    );

    const formatSpecificationValue = useCallback((value: any) => {
      try {
        if (value === null || value === undefined || value === "") {
          return "-";
        }
        if (Array.isArray(value)) {
          return value.filter(Boolean).join("、") || "-";
        }
        if (typeof value === "object") {
          const entries = Object.entries(value);
          if (entries.length === 0) return "-";
          return entries
            .map(([key, itemValue]) => `${key}:${itemValue ?? "-"}`)
            .join("，");
        }
        return String(value);
      } catch (error) {
        console.error("[ProductTable] Failed to format spec value:", error);
        return "-";
      }
    }, []);

    const renderSpecifications = useCallback(
      (value: Record<string, any>) => {
        try {
          if (!value || Object.keys(value).length === 0) {
            return <span className="theme-muted">-</span>;
          }
          const text = Object.entries(value)
            .map(
              ([key, itemValue]) =>
                `${key}:${formatSpecificationValue(itemValue)}`,
            )
            .join("，");
          const displayText =
            text.length > 80 ? `${text.slice(0, 80)}...` : text;
          return (
            <Tooltip title={text}>
              <span>{displayText}</span>
            </Tooltip>
          );
        } catch (error) {
          console.error(
            "[ProductTable] Failed to render specifications:",
            error,
          );
          return <span className="theme-muted">-</span>;
        }
      },
      [formatSpecificationValue],
    );

    const columns = useMemo<ColumnsType<Product>>(
      () => [
        {
          title: "产品图片",
          key: "image",
          width: 80,
          render: (_: unknown, record: Product) => {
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
                console.warn("[ProductTable] Failed to parse images:", error);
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
              return <span className="theme-muted">无图片</span>;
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
                  <span
                    className="theme-accent-text"
                    style={{ fontSize: "12px" }}
                  >
                    📎
                  </span>
                  <span
                    className="theme-secondary"
                    style={{ fontSize: "12px" }}
                  >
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
                    className="theme-image-count"
                    style={{
                      position: "absolute",
                      top: 2,
                      right: 2,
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
        {
          title: (
            <ColumnFilterDropdown
              column={{
                title: "产品编号",
                dataIndex: "product_number",
                key: "product_number",
                sortable: true,
              }}
              data={products}
              onFilter={handleFilterChange}
              onSort={handleSortChange}
              onClearFilter={handleClearFilter}
              currentFilter={tableFilters.product_number || []}
              currentSort={tableSort}
            >
              <span>产品编号</span>
            </ColumnFilterDropdown>
          ),
          dataIndex: "product_number",
          key: "product_number",
          width: 120,
          render: (value: string) => (
            <HighlightText text={value || ""} keyword={searchText} />
          ),
        },
        {
          title: (
            <ColumnFilterDropdown
              column={{
                title: "产品名称",
                dataIndex: "product_name",
                key: "product_name",
                sortable: true,
              }}
              data={products}
              onFilter={handleFilterChange}
              onSort={handleSortChange}
              onClearFilter={handleClearFilter}
              currentFilter={tableFilters.product_name || []}
              currentSort={tableSort}
            >
              <span>产品名称</span>
            </ColumnFilterDropdown>
          ),
          dataIndex: "product_name",
          key: "product_name",
          width: 150,
          render: (value: string) => (
            <HighlightText text={value || ""} keyword={searchText} />
          ),
        },
        {
          title: (
            <ColumnFilterDropdown
              column={{
                title: "产品类型",
                dataIndex: "product_type",
                key: "product_type",
                sortable: true,
              }}
              data={products}
              onFilter={handleFilterChange}
              onSort={handleSortChange}
              onClearFilter={handleClearFilter}
              currentFilter={tableFilters.product_type || []}
              currentSort={tableSort}
            >
              <span>产品类型</span>
            </ColumnFilterDropdown>
          ),
          dataIndex: "product_type",
          key: "product_type",
          width: 120,
          render: (value: string) => (
            <HighlightText text={value || ""} keyword={searchText} />
          ),
        },
        {
          title: "产品规格",
          dataIndex: "specifications",
          key: "specifications",
          width: 220,
          render: (value: Record<string, any>) => renderSpecifications(value),
        },
        {
          title: "模具",
          key: "mold",
          width: 180,
          render: (_: unknown, record: Product) => {
            const moldId = record.mold_id;
            if (!moldId) {
              return <span className="theme-muted">-</span>;
            }
            const mold = moldMap.get(moldId);
            if (!mold) {
              return <span className="theme-muted">未找到</span>;
            }
            return (
              <Button
                type="link"
                size="small"
                onClick={(event) => handleShowMoldInfo(mold, event)}
                style={{ padding: 0 }}
              >
                {mold.mold_number} {mold.mold_name}
              </Button>
            );
          },
        },
        {
          title: (
            <ColumnFilterDropdown
              column={{
                title: "状态",
                dataIndex: "status",
                key: "status",
                sortable: true,
              }}
              data={products}
              onFilter={handleFilterChange}
              onSort={handleSortChange}
              onClearFilter={handleClearFilter}
              currentFilter={tableFilters.status || []}
              currentSort={tableSort}
              valueFormatter={(value) =>
                getProductStatusLabel(String(value || ""), statusLabelMap)
              }
            >
              <span>状态</span>
            </ColumnFilterDropdown>
          ),
          dataIndex: "status",
          key: "status",
          width: 100,
          render: (status: string) => (
            <Tag color={getProductStatusColor(status)}>
              {getProductStatusLabel(status, statusLabelMap)}
            </Tag>
          ),
        },
        {
          title: (
            <ColumnFilterDropdown
              column={{
                title: "年需求量",
                dataIndex: "annual_demand",
                key: "annual_demand",
                sortable: true,
              }}
              data={products}
              onFilter={handleFilterChange}
              onSort={handleSortChange}
              onClearFilter={handleClearFilter}
              currentFilter={tableFilters.annual_demand || []}
              currentSort={tableSort}
              valueFormatter={(value) =>
                typeof value === "number"
                  ? value.toLocaleString()
                  : String(value)
              }
            >
              <span>年需求量</span>
            </ColumnFilterDropdown>
          ),
          dataIndex: "annual_demand",
          key: "annual_demand",
          width: 100,
          render: (value: number) => (value ? value.toLocaleString() : "-"),
        },
        {
          title: (
            <ColumnFilterDropdown
              column={{
                title: "单位成本",
                dataIndex: "unit_cost",
                key: "unit_cost",
                sortable: true,
              }}
              data={products}
              onFilter={handleFilterChange}
              onSort={handleSortChange}
              onClearFilter={handleClearFilter}
              currentFilter={tableFilters.unit_cost || []}
              currentSort={tableSort}
              valueFormatter={(value) =>
                typeof value === "number"
                  ? `¥${value.toFixed(2)}`
                  : String(value)
              }
            >
              <span>单位成本</span>
            </ColumnFilterDropdown>
          ),
          dataIndex: "unit_cost",
          key: "unit_cost",
          width: 100,
          render: (value: number) => (value ? `¥${value.toFixed(2)}` : "-"),
        },
      ],
      [
        buildImageUrl,
        handleClearFilter,
        handleFilterChange,
        handleShowMoldInfo,
        handleSortChange,
        moldMap,
        products,
        renderSpecifications,
        searchText,
        statusLabelMap,
        tableFilters.annual_demand,
        tableFilters.product_name,
        tableFilters.product_number,
        tableFilters.product_type,
        tableFilters.status,
        tableFilters.unit_cost,
        tableSort,
      ],
    );
    const getColumnKey = useCallback((column: ColumnsType<Product>[number]) => {
      try {
        const dataIndex = "dataIndex" in column ? column.dataIndex : undefined;
        return String(column.key ?? dataIndex ?? "");
      } catch (error) {
        console.error("[ProductTable] Failed to read column key:", error);
        return "";
      }
    }, []);

    const visibleColumns = useMemo(() => {
      try {
        const filtered = columns.filter((column) => {
          const columnKey = getColumnKey(column);
          if (!columnKey) return true;
          if (!showSpecificationsColumn && columnKey === "specifications") {
            return false;
          }
          return !hiddenColumns.includes(columnKey);
        });
        if (!columnOrder || columnOrder.length === 0) return filtered;
        const orderMap = new Map(columnOrder.map((key, index) => [key, index]));
        return [...filtered].sort((a, b) => {
          const aKey = getColumnKey(a);
          const bKey = getColumnKey(b);
          const aIndex = orderMap.has(aKey) ? orderMap.get(aKey)! : Infinity;
          const bIndex = orderMap.has(bKey) ? orderMap.get(bKey)! : Infinity;
          if (aIndex === bIndex) return 0;
          return aIndex - bIndex;
        });
      } catch (error) {
        console.error("[ProductTable] Failed to build columns:", error);
        return columns;
      }
    }, [
      columns,
      columnOrder,
      getColumnKey,
      hiddenColumns,
      showSpecificationsColumn,
    ]);

    return (
      <div
        className="theme-panel"
        style={{
          borderRadius: 22,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            padding: isCompact ? "10px 12px" : "12px 14px",
            borderBottom: "1px solid var(--border-default)",
          }}
        >
          <Row gutter={isCompact ? 8 : 16} align="middle">
            <Col span={16}>
              <Input.Search
                placeholder="搜索产品编号、名称、类型等"
                allowClear
                size={isCompact ? "middle" : "large"}
                value={searchText}
                onChange={(e) => handleSearchChange(e.target.value)}
                onSearch={onSearch}
              />
            </Col>
            <Col span={8} style={{ textAlign: "right" }}>
              <Space>
                {actionExtras}
                {isResetEnabled && <Button onClick={handleReset}>重置</Button>}
                {isActionsEnabled && (
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    onClick={onAdd}
                    size={isCompact ? "middle" : "large"}
                  >
                    新建产品
                  </Button>
                )}
              </Space>
            </Col>
          </Row>
          {hasAfterSearchContent && (
            <div style={{ marginTop: isCompact ? 8 : 10 }}>
              {afterSearchContent}
            </div>
          )}
        </div>

        <Spin spinning={isLoading}>
          <Table
            className="theme-entity-table"
            columns={visibleColumns}
            dataSource={sortedProducts}
            rowKey="id"
            scroll={{ x: 1000 }}
            size={isCompact ? "small" : "middle"}
            pagination={{
              current: queryParams.page,
              pageSize: queryParams.size,
              total: count,
              showSizeChanger: true,
              showQuickJumper: true,
              showTotal: (total, range) =>
                `第 ${range[0]}-${range[1]} 条/共 ${total} 条`,
            }}
            onChange={onTableChange}
            rowClassName={(record) =>
              record.id === selectedRowId ? "row-selected" : ""
            }
            onRow={(record) => ({
              onClick: (e) => handleRowClick(record, e),
              onDoubleClick: openOnDoubleClick
                ? (e) => handleRowDoubleClick(record, e)
                : undefined,
              onContextMenu: isActionsEnabled
                ? (e) => handleContextMenu(e, record)
                : undefined,
              style: { cursor: "pointer" },
            })}
          />
        </Spin>

        {/* 右键上下文菜单 */}
        {isActionsEnabled && contextMenu.visible && (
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
              className="theme-context-menu"
              style={{
                position: "fixed",
                left: contextMenu.x,
                top: contextMenu.y,
                zIndex: 1000,
                borderRadius: 12,
                padding: 4,
                minWidth: 120,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                className="theme-context-menu-item"
                style={{
                  padding: "8px 12px",
                  cursor: "pointer",
                  borderRadius: 4,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
                onClick={() => handleMenuClick("edit")}
              >
                <EditOutlined />
                编辑
              </div>
              <div
                className="theme-context-menu-item theme-accent-text"
                style={{
                  padding: "8px 12px",
                  cursor: "pointer",
                  borderRadius: 4,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
                onClick={() => handleMenuClick("version")}
              >
                <HistoryOutlined />
                版本历史
              </div>
              <div
                className="theme-context-menu-item theme-danger-text"
                style={{
                  padding: "8px 12px",
                  cursor: "pointer",
                  borderRadius: 4,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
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
        <ProductVersionHistoryModal
          visible={versionModalVisible}
          product={selectedProductForVersion}
          onClose={() => {
            setVersionModalVisible(false);
            setSelectedProductForVersion(null);
          }}
          onVersionRestored={() => {
            onSearch();
          }}
        />

        {!onShowRelatedMold && (
          <Modal
            title={selectedMold?.mold_name || "模具详情"}
            open={isMoldModalVisible}
            onCancel={() => setIsMoldModalVisible(false)}
            footer={null}
            width={900}
            destroyOnHidden
          >
            {selectedMold ? <MoldInfoDisplay mold={selectedMold} /> : null}
          </Modal>
        )}
      </div>
    );
  },
);

ProductTable.displayName = "ProductTable";
