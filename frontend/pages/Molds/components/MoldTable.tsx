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
} from "antd";
import type { TableProps } from "antd";
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  HistoryOutlined,
} from "@ant-design/icons";
import type { Mold } from "../../../api/slice/mold/types";
import { HighlightText } from "../../../components/HighlightText";
import { ColumnFilterDropdown } from "../../JobTasks/RegularTasks/components/ColumnFilterDropdown";
import { useAuthStore } from "../../../stores/slice/useAuthStore";
import { buildImageSrc, myAxios } from "../../../common/utils";
import { getEnvironment } from "../../../common/utils/slice/getEnvironment";
import { VersionHistoryModal } from "./VersionHistoryModal";

const { confirm } = Modal;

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
  onSearchChange: (value: string) => void;
  onSearch: () => void;
  onReset: () => void;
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
    onSearchChange,
    onSearch,
    onReset,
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
        title: "确定要删除此模具吗？",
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
        console.error("[MoldTable] Failed to reset filters:", error);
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
        console.error("[MoldTable] Failed to update filters:", error);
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
        console.error("[MoldTable] Failed to clear filters:", error);
        return column;
      }
    }, []);

    const handleSortChange = useCallback(
      (column: string, direction: "asc" | "desc" | null) => {
        try {
          setTableSort({ column, direction });
          return { column, direction };
        } catch (error) {
          console.error("[MoldTable] Failed to update sort:", error);
          return { column: null, direction: null };
        }
      },
      [],
    );

    const moldRows = useMemo(() => {
      try {
        return molds.map((mold) => {
          const relatedProducts = products.filter(
            (product) => product.mold_id === mold.id,
          );
          const productNames = relatedProducts
            .map((product) =>
              [product.product_number, product.product_name]
                .filter((value) => typeof value === "string" && value.trim())
                .join(" "),
            )
            .filter((name) => typeof name === "string" && name.trim());
          return {
            ...mold,
            product_names: productNames.join(", "),
          };
        });
      } catch (error) {
        console.error("[MoldTable] Failed to build row data:", error);
        return molds;
      }
    }, [molds, products]);

    const getFilterValue = useCallback((mold: Mold, column: string) => {
      try {
        const rawValue = (mold as Record<string, any>)[column];
        if (rawValue === "") return null;
        return rawValue ?? null;
      } catch (error) {
        console.error("[MoldTable] Failed to read filter value:", error);
        return null;
      }
    }, []);

    const getSortValue = useCallback((mold: Mold, column: string) => {
      try {
        const rawValue = (mold as Record<string, any>)[column];
        if (rawValue === "" || rawValue === null || rawValue === undefined) {
          return null;
        }
        return rawValue;
      } catch (error) {
        console.error("[MoldTable] Failed to read sort value:", error);
        return null;
      }
    }, []);

    const filteredMolds = useMemo(() => {
      try {
        if (!moldRows || moldRows.length === 0) return [];
        const activeFilters = Object.entries(tableFilters).filter(
          ([, values]) => values && values.length > 0,
        );
        if (activeFilters.length === 0) return moldRows;
        return moldRows.filter((mold) =>
          activeFilters.every(([column, values]) => {
            const rawValue = getFilterValue(mold, column);
            if (rawValue === null || rawValue === undefined) {
              return values.some((value) => value === null);
            }
            return values.some((value) => value === rawValue);
          }),
        );
      } catch (error) {
        console.error("[MoldTable] Failed to filter molds:", error);
        return moldRows;
      }
    }, [moldRows, tableFilters, getFilterValue]);

    const sortedMolds = useMemo(() => {
      try {
        if (!tableSort.column || !tableSort.direction) return filteredMolds;
        const { column, direction } = tableSort;
        const sorted = [...filteredMolds];
        sorted.sort((a, b) => {
          const aValue = getSortValue(a, column);
          const bValue = getSortValue(b, column);
          if (aValue === null && bValue === null) return 0;
          if (aValue === null) return direction === "asc" ? 1 : -1;
          if (bValue === null) return direction === "asc" ? -1 : 1;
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
        console.error("[MoldTable] Failed to sort molds:", error);
        return filteredMolds;
      }
    }, [filteredMolds, getSortValue, tableSort]);

    const handleRowClick = (record: Mold, event?: React.MouseEvent) => {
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

    const handleRowDoubleClick = (record: Mold, event?: React.MouseEvent) => {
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
                  附件
                </span>
                <span className="theme-secondary" style={{ fontSize: "12px" }}>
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
      {
        title: (
          <ColumnFilterDropdown
            column={{
              title: "模具编号",
              dataIndex: "mold_number",
              key: "mold_number",
              sortable: true,
            }}
            data={moldRows}
            onFilter={handleFilterChange}
            onSort={handleSortChange}
            onClearFilter={handleClearFilter}
            currentFilter={tableFilters.mold_number || []}
            currentSort={tableSort}
          >
            <span>模具编号</span>
          </ColumnFilterDropdown>
        ),
        dataIndex: "mold_number",
        key: "mold_number",
        width: 120,
        render: (value: string) => (
          <HighlightText text={value || ""} keyword={searchText} />
        ),
      },
      {
        title: (
          <ColumnFilterDropdown
            column={{
              title: "模具名称",
              dataIndex: "mold_name",
              key: "mold_name",
              sortable: true,
            }}
            data={moldRows}
            onFilter={handleFilterChange}
            onSort={handleSortChange}
            onClearFilter={handleClearFilter}
            currentFilter={tableFilters.mold_name || []}
            currentSort={tableSort}
          >
            <span>模具名称</span>
          </ColumnFilterDropdown>
        ),
        dataIndex: "mold_name",
        key: "mold_name",
        width: 150,
        render: (value: string) => (
          <HighlightText text={value || ""} keyword={searchText} />
        ),
      },
      {
        title: (
          <ColumnFilterDropdown
            column={{
              title: "产品",
              dataIndex: "product_names",
              key: "product_names",
              sortable: true,
            }}
            data={moldRows}
            onFilter={handleFilterChange}
            onSort={handleSortChange}
            onClearFilter={handleClearFilter}
            currentFilter={tableFilters.product_names || []}
            currentSort={tableSort}
          >
            <span>产品</span>
          </ColumnFilterDropdown>
        ),
        dataIndex: "product_names",
        key: "product_names",
        width: 220,
        render: (_, record) => {
          // 查找该模具关联的产品
          const relatedProducts = products.filter(
            (p) => p.mold_id === record.id,
          );
          if (relatedProducts.length === 0) {
            return <span className="theme-muted">无关联产品</span>;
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
                  {product.product_number} {product.product_name}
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
        title: "共用信息",
        dataIndex: "shared_info",
        key: "shared_info",
        width: 220,
        render: (value: string) => (
          <HighlightText text={value || ""} keyword={searchText} />
        ),
      },
      {
        title: "备注",
        dataIndex: "notes",
        key: "notes",
        width: 200,
        render: (value: string) => (
          <HighlightText text={value || ""} keyword={searchText} />
        ),
      },
      {
        title: (
          <ColumnFilterDropdown
            column={{
              title: "位置",
              dataIndex: "location",
              key: "location",
              sortable: true,
            }}
            data={moldRows}
            onFilter={handleFilterChange}
            onSort={handleSortChange}
            onClearFilter={handleClearFilter}
            currentFilter={tableFilters.location || []}
            currentSort={tableSort}
          >
            <span>位置</span>
          </ColumnFilterDropdown>
        ),
        dataIndex: "location",
        key: "location",
        width: 120,
        render: (value: string) => (
          <HighlightText text={value || ""} keyword={searchText} />
        ),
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
            data={moldRows}
            onFilter={handleFilterChange}
            onSort={handleSortChange}
            onClearFilter={handleClearFilter}
            currentFilter={tableFilters.status || []}
            currentSort={tableSort}
            valueFormatter={(value) => STATUS_LABELS[value] || String(value)}
          >
            <span>状态</span>
          </ColumnFilterDropdown>
        ),
        dataIndex: "status",
        key: "status",
        width: 100,
        render: (status: string) => (
          <Tag color={getStatusColor(status)}>
            {STATUS_LABELS[status] || status}
          </Tag>
        ),
      },
    ];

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
            padding: "10px 12px",
            borderBottom: "1px solid var(--border-default)",
          }}
        >
          <Row gutter={16} align="middle">
            <Col span={16}>
              <Input.Search
                placeholder="搜索模具编号、名称、类型、位置等"
                allowClear
                size="middle"
                value={searchText}
                onChange={(e) => handleSearchChange(e.target.value)}
                onSearch={onSearch}
              />
            </Col>
            <Col span={8} style={{ textAlign: "right" }}>
              <Space>
                <Button onClick={handleReset}>重置</Button>
                <Button type="primary" icon={<PlusOutlined />} onClick={onAdd}>
                  新建模具
                </Button>
              </Space>
            </Col>
          </Row>
        </div>

        <Spin spinning={isLoading}>
          <Table
            className="theme-entity-table"
            columns={columns}
            dataSource={sortedMolds}
            rowKey="id"
            scroll={{ x: 1000 }}
            size="small"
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
            rowClassName={(record) =>
              record.id === selectedRowId ? "row-selected" : ""
            }
            onRow={(record) => ({
              onClick: (e) => handleRowClick(record, e),
              onDoubleClick: (e) => handleRowDoubleClick(record, e),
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
