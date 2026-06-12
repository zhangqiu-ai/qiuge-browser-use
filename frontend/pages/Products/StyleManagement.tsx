import { useEffect, useState, memo, useMemo, useCallback, useRef } from "react";
import {
  Card,
  Row,
  Col,
  Spin,
  Alert,
  Button,
  Space,
  Drawer,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Tag,
  Empty,
  Image,
  Table,
  Tooltip,
  Upload,
  Radio,
  Switch,
  Dropdown,
  message as antMessage,
} from "@/components/ui/antCompat";
import type { TableProps, UploadFile, UploadProps, MenuProps } from "@/components/ui/antCompat";
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  AppstoreOutlined,
  StarOutlined,
  StarFilled,
  MinusCircleOutlined,
} from "@/components/ui/antIconsCompat";
import { useProductStyleStore } from "../../stores/slice/useProductStyleStore";
import { useProductsStore } from "../../stores/slice/useProductsStore";
import { useAuthStore } from "../../stores/slice/useAuthStore";
import {
  ProductStyle,
  ProductStyleItem,
} from "../../api/slice/product-style/types";
import { productStyleService } from "../../api/slice/product-style";
import { productService } from "../../api/slice/product";
import { userSettingApi } from "../../api/slice/user-setting";
import type { StyleManagementViewConfig } from "../../api/slice/user-setting/types";
import { ProductInfoDisplay } from "../../components";
import { HighlightText } from "../../components/HighlightText";
import { ColumnFilterDropdown } from "../JobTasks/RegularTasks/components/ColumnFilterDropdown";
import { buildImageSrc, myAxios } from "../../common/utils";
import { getEnvironment } from "../../common/utils/slice/getEnvironment";
import {
  constrainedFormDrawerStyles,
  formOverlayTitleTextStyle,
  overlayActionButtonStyle,
} from "../../components/slice/modalViewport";
import { useBusinessWorkspaceStore } from "../../features/businessWorkspace/useBusinessWorkspaceStore";

const { Option } = Select;
const { confirm } = Modal;
const STYLE_CARD_HEIGHT = 360;
const STYLE_CARD_IMAGE_HEIGHT = 132;
const STYLE_CARD_CONTENT_HEIGHT = 198;

export const StyleManagement = memo(() => {
  const {
    styles,
    isLoading,
    error,
    fetchStyles,
    createStyle,
    updateStyle,
    deleteStyle,
    addProducts,
    removeProduct,
    updateProduct,
    queryParams,
  } = useProductStyleStore();

  const { products, fetchProducts } = useProductsStore();
  const openTask = useBusinessWorkspaceStore((state) => state.openTask);

  const [isDrawerVisible, setIsDrawerVisible] = useState(false);
  const [editingStyle, setEditingStyle] = useState<ProductStyle | null>(null);
  const [form] = Form.useForm();
  const [isDetailModalVisible, setIsDetailModalVisible] = useState(false);
  const [selectedStyle, setSelectedStyle] = useState<ProductStyle | null>(null);
  const [isProductModalVisible, setIsProductModalVisible] = useState(false);
  const [selectedProduct] = useState<any>(null);

  // 图片上传相关状态
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const [coverImageIndex, setCoverImageIndex] = useState<number | null>(null);

  // 视图模式
  const [viewMode, setViewMode] = useState<"card" | "table">("card");

  const [keyword, setKeyword] = useState("");
  const [tableFilters, setTableFilters] = useState<Record<string, any[]>>({});
  const [tableSort, setTableSort] = useState<{
    column: string | null;
    direction: "asc" | "desc" | null;
  }>({
    column: null,
    direction: null,
  });
  const [contextMenu, setContextMenu] = useState<{
    visible: boolean;
    x: number;
    y: number;
    record: ProductStyle | null;
  }>({
    visible: false,
    x: 0,
    y: 0,
    record: null,
  });

  // 产品版本信息缓存
  const [productVersions, setProductVersions] = useState<Record<string, any[]>>(
    {},
  );
  const loadingVersionsRef = useRef<Set<string>>(new Set());
  const isViewModeLoadedRef = useRef(false);
  const saveViewModeTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    fetchStyles(queryParams);
    fetchProducts({ page: 1, size: 999 });
  }, [fetchStyles, fetchProducts, queryParams]);

  useEffect(() => {
    let isMounted = true;

    const loadViewModeConfig = async () => {
      try {
        const config: StyleManagementViewConfig =
          await userSettingApi.getStyleManagementViewConfig();
        if (!isMounted) return;
        setViewMode(config.viewMode === "table" ? "table" : "card");
      } catch (error) {
        console.error(
          "[StyleManagement] Failed to load view mode config:",
          error,
        );
      } finally {
        isViewModeLoadedRef.current = true;
      }
    };

    loadViewModeConfig();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!isViewModeLoadedRef.current) return;

    if (saveViewModeTimeoutRef.current) {
      clearTimeout(saveViewModeTimeoutRef.current);
    }

    saveViewModeTimeoutRef.current = setTimeout(async () => {
      try {
        await userSettingApi.updateStyleManagementViewConfig({ viewMode });
      } catch (error) {
        console.error(
          "[StyleManagement] Failed to save view mode config:",
          error,
        );
      }
    }, 300);

    return () => {
      if (saveViewModeTimeoutRef.current) {
        clearTimeout(saveViewModeTimeoutRef.current);
      }
    };
  }, [viewMode]);

  // 当styles更新时，自动刷新selectedStyle
  useEffect(() => {
    if (selectedStyle && isDetailModalVisible) {
      const updatedStyle = styles.find((s) => s.id === selectedStyle.id);
      if (updatedStyle) {
        const mergedStyle = {
          ...selectedStyle,
          ...updatedStyle,
          items: updatedStyle.items ?? selectedStyle.items,
        };
        if (JSON.stringify(mergedStyle) !== JSON.stringify(selectedStyle)) {
          setSelectedStyle(mergedStyle);
        }
      }
    }
  }, [styles, selectedStyle, isDetailModalVisible]);

  // 加载产品版本历史
  const loadProductVersions = useCallback(
    async (productId: string) => {
      if (!productId) return;
      if (productVersions[productId]) return;
      if (loadingVersionsRef.current.has(productId)) return;
      loadingVersionsRef.current.add(productId);
      try {
        const result = await productService.getVersionHistory(productId);
        const versions = Array.isArray(result)
          ? result
          : Array.isArray(result?.data)
            ? result.data
            : [];
        setProductVersions((prev) => ({
          ...prev,
          [productId]: versions,
        }));
      } catch (error) {
        console.error("[StyleManagement] Failed to load versions:", error);
        setProductVersions((prev) => ({
          ...prev,
          [productId]: [],
        }));
      } finally {
        loadingVersionsRef.current.delete(productId);
      }
    },
    [productVersions],
  );

  // 格式化版本显示
  const formatVersions = useCallback(
    (versions?: string[] | null, productId?: string) => {
      if (!versions || versions.length === 0) return [];
      const options = productId ? productVersions[productId] || [] : [];
      return versions.map((versionId) => {
        const match = options.find((item: any) => item.id === versionId);
        const versionNumber = match?.version || versionId;
        // 如果版本号不是以 V 开头，则添加 V 前缀
        return versionNumber.startsWith("V")
          ? versionNumber
          : `V${versionNumber}`;
      });
    },
    [productVersions],
  );

  // 自动加载所有款式中产品的版本
  useEffect(() => {
    styles.forEach((style) => {
      style.items?.forEach((item: ProductStyleItem) => {
        if (item?.product_id) {
          loadProductVersions(item.product_id);
        }
      });
    });
  }, [styles, loadProductVersions]);

  const onDrawerClose = () => {
    setIsDrawerVisible(false);
    setEditingStyle(null);
    form.resetFields();
    setFileList([]);
    setCoverImageIndex(null);
  };

  const onFinish = async (values: any) => {
    try {
      // 处理图片数据
      const images = fileList
        .map((file) => {
          if (file.url) return file.url;
          if (file.originFileObj) {
            // 这里应该已经有 base64 数据
            return (file as any).thumbUrl || "";
          }
          return "";
        })
        .filter(Boolean);

      // 设置封面图
      const cover_image =
        coverImageIndex !== null && images[coverImageIndex]
          ? images[coverImageIndex]
          : images.length > 0
            ? images[0]
            : null;

      const styleData = {
        ...values,
        images,
        cover_image,
      };

      if (editingStyle) {
        await updateStyle({ ...styleData, id: editingStyle.id });
      } else {
        await createStyle(styleData);
      }
      onDrawerClose();
    } catch (e) {
      // Error is already handled by the store
    }
  };

  // 图片上传处理
  const handleBeforeUpload: UploadProps["beforeUpload"] = (file) => {
    const isImage = file.type.startsWith("image/");
    if (!isImage) {
      antMessage.error("只能上传图片文件！");
      return Upload.LIST_IGNORE;
    }

    const isLt5M = file.size / 1024 / 1024 < 5;
    if (!isLt5M) {
      antMessage.error("图片大小不能超过 5MB！");
      return Upload.LIST_IGNORE;
    }

    // 转换为 base64
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const newFile: UploadFile = {
        uid: file.uid,
        name: file.name,
        status: "done",
        url: reader.result as string,
        thumbUrl: reader.result as string,
      };
      setFileList((prev) => [...prev, newFile]);
    };

    return false; // 阻止自动上传
  };

  const handleRemoveImage = (file: UploadFile) => {
    const index = fileList.findIndex((item) => item.uid === file.uid);
    setFileList((prev) => prev.filter((item) => item.uid !== file.uid));

    // 如果删除的是封面图，重置封面
    if (coverImageIndex === index) {
      setCoverImageIndex(null);
    } else if (coverImageIndex !== null && index < coverImageIndex) {
      // 如果删除的图片在封面前面，调整封面索引
      setCoverImageIndex(coverImageIndex - 1);
    }
  };

  const handleDelete = (id: string) => {
    confirm({
      title: "确定要删除此款式吗？",
      content: "此操作将同时删除该款式下的所有产品关联关系。",
      onOk: async () => {
        try {
          await deleteStyle(id);
        } catch (e) {
          // Error is already handled by the store
        }
      },
    });
  };

  // 右键菜单配置
  const getContextMenuItems = (style: ProductStyle): MenuProps["items"] => [
    {
      key: "edit",
      label: "编辑款式",
      icon: <EditOutlined />,
      onClick: () => {
        const tabId = openTask({
          entity: "style",
          mode: "edit",
          entityId: style.id,
          title: style.style_name,
          subtitle: style.style_code,
        });
        if (!tabId) antMessage.warning("最多只能同时打开 6 个工作区标签");
      },
    },
    {
      key: "delete",
      label: "删除款式",
      icon: <DeleteOutlined />,
      danger: true,
      onClick: () => handleDelete(style.id),
    },
  ];

  const showStyleDetail = (style: ProductStyle) => {
    const tabId = openTask({
      entity: "style",
      mode: "view",
      entityId: style.id,
      title: style.style_name,
      subtitle: style.style_code,
    });
    if (!tabId) antMessage.warning("最多只能同时打开 6 个工作区标签");
  };

  // 刷新选中的款式详情
  const refreshSelectedStyle = async (styleId?: string) => {
    const targetId = styleId || selectedStyle?.id;
    if (!targetId) return;
    try {
      const freshStyle = await productStyleService.getStyleById(targetId);
      setSelectedStyle(freshStyle);
    } catch (e) {
      // Ignore refresh errors to keep the modal responsive
    }
  };

  const showProductDetail = (product: any) => {
    const tabId = openTask({
      entity: "product",
      mode: "view",
      entityId: product.id,
      title: product.product_name,
      subtitle: product.product_number,
    });
    if (!tabId) antMessage.warning("最多只能同时打开 6 个工作区标签");
  };

  const handleKeywordChange = useCallback((value: string) => {
    try {
      setKeyword(value);
      return value;
    } catch (error) {
      console.error("[StyleManagement] Failed to update keyword:", error);
      return "";
    }
  }, []);

  const handleReset = useCallback(() => {
    try {
      setKeyword("");
      setTableFilters({});
      setTableSort({ column: null, direction: null });
      fetchStyles(queryParams);
      return true;
    } catch (error) {
      console.error("[StyleManagement] Failed to reset filters:", error);
      return false;
    }
  }, [fetchStyles, queryParams]);

  const handleRowClick = (record: ProductStyle, event?: React.MouseEvent) => {
    if (event) {
      const target = event.target as HTMLElement;
      if (target.closest(".ant-image") || target.tagName === "IMG") {
        return;
      }
    }
    showStyleDetail(record);
  };

  const handleRowContextMenu = (
    event: React.MouseEvent,
    record: ProductStyle,
  ) => {
    event.preventDefault();
    setContextMenu({
      visible: true,
      x: event.pageX,
      y: event.pageY,
      record,
    });
  };

  const handleMenuClick = (action: "edit" | "delete") => {
    if (!contextMenu.record) return;
    if (action === "edit") {
      const tabId = openTask({
        entity: "style",
        mode: "edit",
        entityId: contextMenu.record.id,
        title: contextMenu.record.style_name,
        subtitle: contextMenu.record.style_code,
      });
      if (!tabId) antMessage.warning("最多只能同时打开 6 个工作区标签");
    } else {
      handleDelete(contextMenu.record.id);
    }
    setContextMenu({ visible: false, x: 0, y: 0, record: null });
  };

  const hideContextMenu = () => {
    setContextMenu({ visible: false, x: 0, y: 0, record: null });
  };

  const handleFilterChange = useCallback((column: string, values: any[]) => {
    try {
      setTableFilters((prev) => ({
        ...prev,
        [column]: values,
      }));
      return values;
    } catch (error) {
      console.error("[StyleManagement] Failed to update filters:", error);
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
      console.error("[StyleManagement] Failed to clear filter:", error);
      return column;
    }
  }, []);

  const handleSortChange = useCallback(
    (column: string, direction: "asc" | "desc" | null) => {
      try {
        setTableSort({ column, direction });
        return { column, direction };
      } catch (error) {
        console.error("[StyleManagement] Failed to update sort:", error);
        return { column: null, direction: null };
      }
    },
    [],
  );

  const normalizedKeyword = useMemo(
    () => keyword.trim().toLowerCase(),
    [keyword],
  );

  const filteredStyles = useMemo(() => {
    try {
      if (!normalizedKeyword) return styles;
      return styles.filter((style) => {
        const fields = [
          style.style_name,
          style.style_code,
          style.category,
          style.description,
        ];
        return fields.some((field) =>
          String(field || "")
            .toLowerCase()
            .includes(normalizedKeyword),
        );
      });
    } catch (error) {
      console.error("[StyleManagement] Failed to filter styles:", error);
      return styles;
    }
  }, [styles, normalizedKeyword]);

  const getFilterValue = useCallback((style: ProductStyle, column: string) => {
    try {
      const rawValue = (style as Record<string, any>)[column];
      if (rawValue === "") return null;
      return rawValue ?? null;
    } catch (error) {
      console.error("[StyleManagement] Failed to read filter value:", error);
      return null;
    }
  }, []);

  const getSortValue = useCallback((style: ProductStyle, column: string) => {
    try {
      const rawValue = (style as Record<string, any>)[column];
      if (rawValue === "" || rawValue === null || rawValue === undefined) {
        return null;
      }
      if (column === "year") {
        const numericValue = Number(rawValue);
        return Number.isNaN(numericValue) ? null : numericValue;
      }
      if (column === "created_at") {
        const timestamp = new Date(rawValue).getTime();
        return Number.isNaN(timestamp) ? null : timestamp;
      }
      return rawValue;
    } catch (error) {
      console.error("[StyleManagement] Failed to read sort value:", error);
      return null;
    }
  }, []);

  const filteredTableStyles = useMemo(() => {
    try {
      if (!filteredStyles || filteredStyles.length === 0) return [];
      const activeFilters = Object.entries(tableFilters).filter(
        ([, values]) => values && values.length > 0,
      );
      if (activeFilters.length === 0) return filteredStyles;
      return filteredStyles.filter((style) =>
        activeFilters.every(([column, values]) => {
          const rawValue = getFilterValue(style, column);
          if (rawValue === null || rawValue === undefined) {
            return values.some((value) => value === null);
          }
          return values.some((value) => value === rawValue);
        }),
      );
    } catch (error) {
      console.error("[StyleManagement] Failed to apply table filters:", error);
      return filteredStyles;
    }
  }, [filteredStyles, tableFilters, getFilterValue]);

  const sortedTableStyles = useMemo(() => {
    try {
      if (!tableSort.column || !tableSort.direction) return filteredTableStyles;
      const { column, direction } = tableSort;
      const sorted = [...filteredTableStyles];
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
      console.error("[StyleManagement] Failed to sort table styles:", error);
      return filteredTableStyles;
    }
  }, [filteredTableStyles, getSortValue, tableSort]);

  const columns: TableProps<ProductStyle>["columns"] = [
    {
      title: (
        <ColumnFilterDropdown
          column={{
            title: "编号",
            dataIndex: "style_code",
            key: "style_code",
            sortable: true,
          }}
          data={filteredStyles}
          onFilter={handleFilterChange}
          onSort={handleSortChange}
          onClearFilter={handleClearFilter}
          currentFilter={tableFilters.style_code || []}
          currentSort={tableSort}
        >
          <span>编号</span>
        </ColumnFilterDropdown>
      ),
      dataIndex: "style_code",
      key: "style_code",
      width: 150,
      render: (code) => (
        <Tag color="blue">
          <HighlightText text={String(code || "")} keyword={keyword} />
        </Tag>
      ),
    },
    {
      title: (
        <ColumnFilterDropdown
          column={{
            title: "名称",
            dataIndex: "style_name",
            key: "style_name",
            sortable: true,
          }}
          data={filteredStyles}
          onFilter={handleFilterChange}
          onSort={handleSortChange}
          onClearFilter={handleClearFilter}
          currentFilter={tableFilters.style_name || []}
          currentSort={tableSort}
        >
          <span>名称</span>
        </ColumnFilterDropdown>
      ),
      dataIndex: "style_name",
      key: "style_name",
      width: 200,
      render: (name, record) => (
        <a onClick={() => showStyleDetail(record)}>
          <HighlightText text={String(name || "")} keyword={keyword} />
        </a>
      ),
    },
    {
      title: "图片",
      dataIndex: "images",
      key: "images",
      width: 150,
      render: (images) => {
        const imageList = images && images.length > 0 ? images : [];
        return (
          <Image.PreviewGroup>
            <Space size={4}>
              {imageList.length > 0 ? (
                <>
                  <Image
                    src={imageList[0]}
                    alt="image-1"
                    style={{
                      width: 40,
                      height: 40,
                      objectFit: "cover",
                      borderRadius: 4,
                    }}
                  />
                  {imageList.length > 1 && (
                    <div
                      style={{
                        width: 40,
                        height: 40,
                        background: "#f5f5f5",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        borderRadius: 4,
                        cursor: "pointer",
                        border: "1px dashed #d9d9d9",
                      }}
                      onClick={() => {
                        const imgElement = document.createElement("img");
                        imgElement.src = imageList[1];
                        imgElement.click();
                      }}
                    >
                      <span style={{ fontSize: 12, color: "#666" }}>
                        +{imageList.length - 1}
                      </span>
                    </div>
                  )}
                  {imageList.slice(1).map((img: string, idx: number) => (
                    <Image
                      key={idx}
                      src={img}
                      alt={`image-${idx + 2}`}
                      style={{ display: "none" }}
                    />
                  ))}
                </>
              ) : (
                <div
                  style={{
                    width: 40,
                    height: 40,
                    background: "#f5f5f5",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: 4,
                  }}
                >
                  <AppstoreOutlined style={{ color: "#d9d9d9" }} />
                </div>
              )}
            </Space>
          </Image.PreviewGroup>
        );
      },
    },
    {
      title: (
        <ColumnFilterDropdown
          column={{
            title: "分类",
            dataIndex: "category",
            key: "category",
            sortable: true,
          }}
          data={filteredStyles}
          onFilter={handleFilterChange}
          onSort={handleSortChange}
          onClearFilter={handleClearFilter}
          currentFilter={tableFilters.category || []}
          currentSort={tableSort}
        >
          <span>分类</span>
        </ColumnFilterDropdown>
      ),
      dataIndex: "category",
      key: "category",
      width: 100,
      render: (cat) =>
        cat ? (
          <Tag color="cyan">
            <HighlightText text={String(cat || "")} keyword={keyword} />
          </Tag>
        ) : (
          <span>-</span>
        ),
    },
    {
      title: (
        <ColumnFilterDropdown
          column={{
            title: "年份",
            dataIndex: "year",
            key: "year",
            sortable: true,
          }}
          data={filteredStyles}
          onFilter={handleFilterChange}
          onSort={handleSortChange}
          onClearFilter={handleClearFilter}
          currentFilter={tableFilters.year || []}
          currentSort={tableSort}
          valueFormatter={(value) =>
            value ? `${value}年` : String(value ?? "")
          }
        >
          <span>年份</span>
        </ColumnFilterDropdown>
      ),
      dataIndex: "year",
      key: "year",
      width: 100,
      render: (year) =>
        year ? <Tag color="purple">{year}年</Tag> : <span>-</span>,
    },
    {
      title: "产品明细",
      dataIndex: "items",
      key: "items_detail",
      width: 250,
      render: (items) => {
        if (!items || items.length === 0) {
          return <span style={{ color: "#999" }}>暂无产品</span>;
        }
        return (
          <Space size={4} wrap>
            {items.map((item: ProductStyleItem) => {
              const product = products.find((p) => p.id === item.product_id);
              const versionLabels = formatVersions(
                item.versions,
                item.product_id,
              );
              const versionText =
                versionLabels.length > 0 ? versionLabels.join("/") : "";
              return (
                <Tag
                  key={item.id}
                  color="blue"
                  style={{ cursor: "pointer", margin: "2px 0" }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (product) showProductDetail(product);
                  }}
                >
                  {product?.product_name || "未知"}
                  {versionText ? ` (${versionText})` : ""} x{item.quantity || 1}
                </Tag>
              );
            })}
          </Space>
        );
      },
    },
    {
      title: (
        <ColumnFilterDropdown
          column={{
            title: "创建时间",
            dataIndex: "created_at",
            key: "created_at",
            sortable: true,
          }}
          data={filteredStyles}
          onFilter={handleFilterChange}
          onSort={handleSortChange}
          onClearFilter={handleClearFilter}
          currentFilter={tableFilters.created_at || []}
          currentSort={tableSort}
          valueFormatter={(value) => {
            try {
              return value ? new Date(value).toLocaleString("zh-CN") : "";
            } catch {
              return String(value ?? "");
            }
          }}
        >
          <span>创建时间</span>
        </ColumnFilterDropdown>
      ),
      dataIndex: "created_at",
      key: "created_at",
      width: 180,
      render: (time) => new Date(time).toLocaleString("zh-CN"),
    },
  ];

  if (error) {
    return <Alert message="错误" description={error} type="error" showIcon />;
  }

  return (
    <div className="theme-page theme-page--management">
      <div className="theme-page-toolbar">
        <Row gutter={16} align="middle">
          <Col span={10}>
            <Input.Search
              allowClear
              placeholder="搜索款式名称/编号/分类/描述"
              value={keyword}
              onChange={(event) => handleKeywordChange(event.target.value)}
            />
          </Col>
          <Col span={14} style={{ textAlign: "right" }}>
            <Space>
              <Button onClick={handleReset}>重置</Button>
              <Space align="center" size={8}>
                <Switch
                  checked={viewMode === "table"}
                  onChange={(checked) =>
                    setViewMode(checked ? "table" : "card")
                  }
                  checkedChildren="表格"
                  unCheckedChildren="卡片"
                />
              </Space>
              <Button
                type="primary"
                icon={<PlusOutlined />}
                style={{ fontWeight: 600 }}
                onClick={() => {
                  const tabId = openTask({ entity: "style", mode: "create" });
                  if (!tabId) {
                    antMessage.warning("最多只能同时打开 6 个工作区标签");
                  }
                }}
              >
                新建款式
              </Button>
            </Space>
          </Col>
        </Row>
      </div>

      {/* 款式列表 */}
      <Spin spinning={isLoading}>
        {filteredStyles.length === 0 ? (
          <div className="theme-page-empty">
            <Empty description="暂无款式数据" />
          </div>
        ) : viewMode === "card" ? (
          <Row gutter={[12, 12]}>
            {filteredStyles.map((style) => (
              <Col
                key={style.id}
                xs={24}
                sm={12}
                md={8}
                lg={6}
                xl={5}
                xxl={4}
                style={{ display: "flex" }}
              >
                <Dropdown
                  menu={{ items: getContextMenuItems(style) }}
                  trigger={["contextMenu"]}
                >
                  <Card
                    hoverable
                    size="small"
                    cover={
                      style.cover_image ? (
                        <Image
                          src={style.cover_image}
                          alt={style.style_name}
                          style={{
                            height: STYLE_CARD_IMAGE_HEIGHT,
                            objectFit: "cover",
                          }}
                          preview={false}
                        />
                      ) : (
                        <div
                          style={{
                            height: STYLE_CARD_IMAGE_HEIGHT,
                            background: "#f5f5f5",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <AppstoreOutlined
                            style={{ fontSize: 24, color: "#d9d9d9" }}
                          />
                        </div>
                      )
                    }
                    onClick={() => showStyleDetail(style)}
                    style={{
                      cursor: "pointer",
                      width: "100%",
                      minHeight: STYLE_CARD_HEIGHT,
                      maxHeight: STYLE_CARD_HEIGHT,
                    }}
                    styles={{
                      body: {
                        height: STYLE_CARD_CONTENT_HEIGHT,
                        padding: 10,
                        overflow: "hidden",
                      },
                    }}
                  >
                    <Card.Meta
                      title={
                        <div
                          style={{
                            fontWeight: 600,
                            fontSize: 13,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          <HighlightText
                            text={String(style.style_name || "")}
                            keyword={keyword}
                          />
                        </div>
                      }
                      description={
                        <div
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            height: "100%",
                          }}
                        >
                          <Space size={4} wrap style={{ marginBottom: 4 }}>
                            <Tag
                              color="blue"
                              style={{ fontSize: 10, padding: "0 4px" }}
                            >
                              <HighlightText
                                text={String(style.style_code || "")}
                                keyword={keyword}
                              />
                            </Tag>
                            {style.year && (
                              <Tag
                                color="purple"
                                style={{ fontSize: 10, padding: "0 4px" }}
                              >
                                {style.year}年
                              </Tag>
                            )}
                            {style.category && (
                              <Tag
                                color="cyan"
                                style={{ fontSize: 10, padding: "0 4px" }}
                              >
                                <HighlightText
                                  text={String(style.category || "")}
                                  keyword={keyword}
                                />
                              </Tag>
                            )}
                          </Space>
                          <div
                            style={{
                              marginBottom: 4,
                              color: "#999",
                              fontSize: 10,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              display: "-webkit-box",
                              WebkitLineClamp: 1,
                              WebkitBoxOrient: "vertical",
                            }}
                          >
                            {style.description ? (
                              <HighlightText
                                text={String(style.description || "")}
                                keyword={keyword}
                              />
                            ) : (
                              "暂无描述"
                            )}
                          </div>
                          <div style={{ flex: 1, overflow: "hidden" }}>
                            <div
                              style={{
                                fontSize: 10,
                                color: "#666",
                                marginBottom: 4,
                              }}
                            >
                              包含 {style.items?.length || 0} 个产品
                            </div>
                            {style.items && style.items.length > 0 ? (
                              <Space
                                size={4}
                                wrap
                                style={{ maxHeight: 72, overflowY: "auto" }}
                              >
                                {style.items.slice(0, 3).map((item) => {
                                  const product = products.find(
                                    (p) => p.id === item.product_id,
                                  );
                                  const versionLabels = formatVersions(
                                    item.versions,
                                    item.product_id,
                                  );
                                  const versionText =
                                    versionLabels.length > 0
                                      ? versionLabels.join("/")
                                      : "";
                                  return (
                                    <Tag
                                      key={item.id}
                                      color="blue"
                                      style={{
                                        cursor: "pointer",
                                        fontSize: 9,
                                        padding: "0 4px",
                                        margin: "2px 0",
                                      }}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        if (product) showProductDetail(product);
                                      }}
                                    >
                                      {product?.product_name || "未知"}
                                      {versionText ? ` (${versionText})` : ""} x
                                      {item.quantity || 1}
                                    </Tag>
                                  );
                                })}
                                {style.items.length > 3 && (
                                  <Tag
                                    style={{ fontSize: 9, padding: "0 4px" }}
                                  >
                                    +{style.items.length - 3}...
                                  </Tag>
                                )}
                              </Space>
                            ) : (
                              <span style={{ color: "#999", fontSize: 10 }}>
                                暂无产品
                              </span>
                            )}
                          </div>
                        </div>
                      }
                    />
                  </Card>
                </Dropdown>
              </Col>
            ))}
          </Row>
        ) : (
          <>
            <Table
              className="theme-page-panel theme-entity-table"
              columns={columns}
              dataSource={sortedTableStyles}
              rowKey="id"
              pagination={{
                total: sortedTableStyles.length,
                pageSize: 10,
                showSizeChanger: true,
                showTotal: (total) => `共 ${total} 条`,
              }}
              onRow={(record) => ({
                onClick: (event) => handleRowClick(record, event),
                onContextMenu: (event) => handleRowContextMenu(event, record),
                style: { cursor: "pointer" },
              })}
            />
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
                  onClick={(event) => event.stopPropagation()}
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
                    onMouseEnter={(event) => {
                      event.currentTarget.style.backgroundColor = "#f5f5f5";
                    }}
                    onMouseLeave={(event) => {
                      event.currentTarget.style.backgroundColor = "transparent";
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
                      color: "#ff4d4f",
                    }}
                    onMouseEnter={(event) => {
                      event.currentTarget.style.backgroundColor = "#fff2f0";
                    }}
                    onMouseLeave={(event) => {
                      event.currentTarget.style.backgroundColor = "transparent";
                    }}
                    onClick={() => handleMenuClick("delete")}
                  >
                    <DeleteOutlined />
                    删除
                  </div>
                </div>
              </>
            )}
          </>
        )}
      </Spin>

      {/* 创建/编辑款式抽屉 */}
      <Drawer
        title={
          <div style={formOverlayTitleTextStyle}>
            {editingStyle ? "编辑款式" : "新建款式"}
          </div>
        }
        width={500}
        onClose={onDrawerClose}
        open={isDrawerVisible}
        styles={constrainedFormDrawerStyles}
        getContainer={false}
        maskClosable={false}
        extra={
          <Space>
            <Button onClick={onDrawerClose} style={overlayActionButtonStyle}>
              取消
            </Button>
            <Button
              onClick={() => form.submit()}
              type="primary"
              style={overlayActionButtonStyle}
            >
              提交
            </Button>
          </Space>
        }
      >
        <Form layout="vertical" form={form} onFinish={onFinish}>
          <Form.Item
            name="style_name"
            label="名称"
            rules={[{ required: true, message: "请输入名称" }]}
          >
            <Input placeholder="如：第三代铝底壳" />
          </Form.Item>
          <Form.Item
            name="style_code"
            label="编号"
            rules={[{ required: true, message: "请输入编号" }]}
          >
            <Input placeholder="如：SS2024-001" />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input.TextArea rows={3} placeholder="输入描述..." />
          </Form.Item>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="year" label="年份">
                <InputNumber
                  placeholder="2024"
                  style={{ width: "100%" }}
                  min={2000}
                  max={2100}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="category" label="分类">
                <Input placeholder="如：铝底壳、塑胶底壳、软底壳" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item label="图片">
            <Upload
              listType="picture-card"
              fileList={fileList}
              beforeUpload={handleBeforeUpload}
              onRemove={handleRemoveImage}
              multiple
            >
              {fileList.length >= 8 ? null : (
                <div>
                  <PlusOutlined />
                  <div style={{ marginTop: 8 }}>上传图片</div>
                </div>
              )}
            </Upload>
            <div style={{ color: "#999", fontSize: 12, marginTop: 8 }}>
              支持上传多张图片，最多 8 张，单张不超过 5MB
            </div>
          </Form.Item>

          {fileList.length > 0 && (
            <Form.Item label="选择封面图片">
              <Radio.Group
                value={coverImageIndex}
                onChange={(e) => setCoverImageIndex(e.target.value)}
                style={{ width: "100%" }}
              >
                <Row gutter={[12, 12]}>
                  {fileList.map((file, index) => (
                    <Col span={6} key={file.uid}>
                      <div
                        style={{
                          border:
                            coverImageIndex === index
                              ? "2px solid #1890ff"
                              : "2px solid #d9d9d9",
                          borderRadius: 8,
                          padding: 8,
                          textAlign: "center",
                          cursor: "pointer",
                          transition: "all 0.3s",
                        }}
                        onClick={() => setCoverImageIndex(index)}
                      >
                        <Image
                          src={file.url || file.thumbUrl}
                          alt={`image-${index}`}
                          style={{
                            width: "100%",
                            height: 80,
                            objectFit: "cover",
                            borderRadius: 4,
                          }}
                          preview={false}
                        />
                        <div
                          style={{
                            marginTop: 8,
                            fontSize: 12,
                            color:
                              coverImageIndex === index ? "#1890ff" : "#666",
                            fontWeight: coverImageIndex === index ? 600 : 400,
                          }}
                        >
                          <Radio value={index} style={{ marginRight: 4 }} />
                          图片 {index + 1}
                        </div>
                      </div>
                    </Col>
                  ))}
                </Row>
              </Radio.Group>
              <div style={{ color: "#999", fontSize: 12, marginTop: 8 }}>
                {coverImageIndex !== null
                  ? `已选择图片 ${coverImageIndex + 1} 作为封面`
                  : "请选择一张图片作为封面，默认使用第一张"}
              </div>
            </Form.Item>
          )}
        </Form>
      </Drawer>

      {/* 款式详情 Modal */}
      <StyleDetailModal
        visible={isDetailModalVisible}
        style={selectedStyle}
        products={products}
        onClose={() => setIsDetailModalVisible(false)}
        onAddProducts={async (styleId, data) => {
          await addProducts(styleId, data);
          await refreshSelectedStyle(styleId);
        }}
        onRemoveProduct={async (styleId, productId) => {
          await removeProduct(styleId, productId);
          await refreshSelectedStyle(styleId);
        }}
        onUpdateProduct={async (styleId, productId, data) => {
          await updateProduct(styleId, productId, data);
          await refreshSelectedStyle(styleId);
        }}
        onShowProduct={showProductDetail}
      />

      {/* 产品详情 Modal */}
      <Modal
        title="产品详情"
        open={isProductModalVisible}
        onCancel={() => setIsProductModalVisible(false)}
        zIndex={1200}
        footer={[
          <Button key="close" onClick={() => setIsProductModalVisible(false)}>
            关闭
          </Button>,
        ]}
        width={1000}
      >
        {selectedProduct && (
          <ProductInfoDisplay
            product={selectedProduct}
            showBackButton={false}
          />
        )}
      </Modal>
    </div>
  );
});

// 款式详情 Modal 子组件
interface StyleDetailModalProps {
  visible: boolean;
  style: ProductStyle | null;
  products: any[];
  onClose: () => void;
  onAddProducts: (styleId: string, data: any) => Promise<void>;
  onRemoveProduct: (styleId: string, productId: string) => Promise<void>;
  onUpdateProduct: (
    styleId: string,
    productId: string,
    data: any,
  ) => Promise<void>;
  onShowProduct: (product: any) => void;
}

const StyleDetailModal = memo(
  ({
    visible,
    style,
    products,
    onClose,
    onAddProducts,
    onRemoveProduct,
    onUpdateProduct,
    onShowProduct,
  }: StyleDetailModalProps) => {
    const [addProductForm] = Form.useForm();
    const [isAddingProducts, setIsAddingProducts] = useState(false);
    const [draftProductIds, setDraftProductIds] = useState<
      Record<number, string | undefined>
    >({});
    const [productVersions, setProductVersions] = useState<
      Record<string, any[]>
    >({});
    const loadingVersionsRef = useRef<Set<string>>(new Set());
    const tokenFromStore = useAuthStore((state) => state.token);
    const apiBaseUrl = useMemo(() => {
      const axiosBase = myAxios.defaults.baseURL;
      const envBase = getEnvironment.getUrl();
      const base = axiosBase || envBase || "";
      return base.replace(/\/$/, "");
    }, []);
    const resolveProductImages = useCallback((images: any) => {
      try {
        if (Array.isArray(images)) return images;
        if (typeof images === "string") {
          return JSON.parse(images);
        }
        return [];
      } catch {
        return [];
      }
    }, []);
    const buildProductImageUrl = useCallback(
      (img: any, productId?: string, imageIndex?: number) => {
        const normalizedImg = typeof img === "string" ? { url: img } : img;
        const path =
          productId !== undefined && imageIndex !== undefined
            ? `/api/v1/products/${productId}/images/${imageIndex}`
            : undefined;
        return buildImageSrc({
          img: normalizedImg,
          apiBaseUrl,
          token: tokenFromStore || undefined,
          path,
        });
      },
      [apiBaseUrl, tokenFromStore],
    );

    const styleProducts = useMemo(() => {
      if (!style) return [];
      return (style.items || [])
        .map((item) => {
          const product = products.find((p) => p.id === item.product_id);
          return product ? { ...item, product } : null;
        })
        .filter(Boolean);
    }, [style, products]);

    const loadProductVersions = useCallback(
      async (productId: string) => {
        if (!productId) return;
        if (productVersions[productId]) return;
        if (loadingVersionsRef.current.has(productId)) return;
        loadingVersionsRef.current.add(productId);
        try {
          const result = await productService.getVersionHistory(productId);
          const versions = Array.isArray(result)
            ? result
            : Array.isArray(result?.data)
              ? result.data
              : [];
          setProductVersions((prev) => ({
            ...prev,
            [productId]: versions,
          }));
        } catch (error) {
          console.error("[StyleDetailModal] Failed to load versions:", error);
          setProductVersions((prev) => ({
            ...prev,
            [productId]: [],
          }));
        } finally {
          loadingVersionsRef.current.delete(productId);
        }
      },
      [productVersions],
    );

    useEffect(() => {
      styleProducts.forEach((item: any) => {
        if (item?.product_id) {
          loadProductVersions(item.product_id);
        }
      });
    }, [styleProducts, loadProductVersions]);

    const formatVersions = useCallback(
      (versions?: string[] | null, productId?: string) => {
        if (!versions || versions.length === 0) return [];
        const options = productId ? productVersions[productId] || [] : [];
        return versions.map((versionId) => {
          const match = options.find((item: any) => item.id === versionId);
          const versionNumber = match?.version || versionId;
          // 如果版本号不是以 V 开头，则添加 V 前缀
          return versionNumber.startsWith("V")
            ? versionNumber
            : `V${versionNumber}`;
        });
      },
      [productVersions],
    );

    const handleAddProducts = async (values: any) => {
      try {
        if (!style) return;
        await onAddProducts(style.id, {
          products: values.products.map((p: any, index: number) => ({
            product_id: p.product_id,
            versions: p.versions,
            sort_order: p.sort_order ?? index + styleProducts.length,
            is_primary: p.is_primary ?? false,
            quantity: p.quantity,
            notes: p.notes,
          })),
        });
        setIsAddingProducts(false);
        addProductForm.resetFields();
      } catch (e) {
        // Error already handled
      }
    };

    const handleRemoveProduct = (productId: string) => {
      confirm({
        title: "确定要移除此产品吗？",
        content: "产品本身不会被删除，只是从该款式中移除。",
        onOk: async () => {
          if (!style) return;
          await onRemoveProduct(style.id, productId);
        },
      });
    };

    const handleTogglePrimary = async (item: ProductStyleItem) => {
      if (!style) return;
      await onUpdateProduct(style.id, item.product_id, {
        is_primary: !item.is_primary,
      });
    };

    const columns: TableProps<any>["columns"] = [
      {
        title: "排序",
        dataIndex: "sort_order",
        key: "sort_order",
        width: 80,
        sorter: (a, b) => a.sort_order - b.sort_order,
        render: (order) => <Tag color="blue">{order}</Tag>,
      },
      {
        title: "产品图片",
        dataIndex: "product",
        key: "product_image",
        width: 80,
        render: (product) => {
          if (!product) return "-";
          const images = resolveProductImages(product.images);
          const firstImage = images.length > 0 ? images[0] : null;
          const firstImageSrc = firstImage
            ? buildProductImageUrl(firstImage, product.id, 0)
            : "";

          return firstImageSrc ? (
            <Image
              src={firstImageSrc}
              alt={product.product_name}
              style={{
                width: 50,
                height: 50,
                objectFit: "cover",
                borderRadius: 4,
              }}
              preview={false}
            />
          ) : (
            <div
              style={{
                width: 50,
                height: 50,
                background: "#f5f5f5",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 4,
              }}
            >
              <AppstoreOutlined style={{ color: "#d9d9d9" }} />
            </div>
          );
        },
      },
      {
        title: "产品名称",
        dataIndex: "product",
        key: "product",
        render: (product) =>
          product ? (
            <a onClick={() => onShowProduct(product)}>{product.product_name}</a>
          ) : (
            <span style={{ color: "#999" }}>产品已删除</span>
          ),
      },
      {
        title: "产品编号",
        dataIndex: "product",
        key: "product_number",
        render: (product) =>
          product ? <Tag color="geekblue">{product.product_number}</Tag> : "-",
      },
      {
        title: "版本",
        dataIndex: "versions",
        key: "versions",
        width: 160,
        render: (versions, record) => {
          const versionLabels = formatVersions(versions, record.product_id);
          if (!versionLabels.length) return <span>-</span>;
          return (
            <Space size={4} wrap>
              {versionLabels.map((versionLabel: string) => (
                <Tag key={versionLabel} color="purple">
                  {versionLabel}
                </Tag>
              ))}
            </Space>
          );
        },
      },
      {
        title: "主打",
        dataIndex: "is_primary",
        key: "is_primary",
        width: 80,
        render: (isPrimary, record) => (
          <Button
            type="text"
            icon={
              isPrimary ? (
                <StarFilled style={{ color: "#faad14" }} />
              ) : (
                <StarOutlined />
              )
            }
            onClick={() => handleTogglePrimary(record)}
          />
        ),
      },
      {
        title: "数量",
        dataIndex: "quantity",
        key: "quantity",
        width: 80,
        render: (qty) => (qty ? <Tag color="green">{qty}</Tag> : "-"),
      },
      {
        title: "备注",
        dataIndex: "notes",
        key: "notes",
        ellipsis: true,
        render: (notes) => notes || "-",
      },
      {
        title: "操作",
        key: "action",
        width: 80,
        render: (_, record) => (
          <Button
            type="link"
            danger
            icon={<DeleteOutlined />}
            onClick={() => handleRemoveProduct(record.product_id)}
          >
            移除
          </Button>
        ),
      },
    ];

    if (!style) return null;

    return (
      <Modal
        title={
          <Space>
            <AppstoreOutlined />
            {`款式详情 - ${style.style_name}`}
          </Space>
        }
        open={visible}
        onCancel={onClose}
        zIndex={1000}
        footer={[
          <Button key="close" onClick={onClose}>
            关闭
          </Button>,
        ]}
        width={900}
      >
        <Card size="small" style={{ marginBottom: 16 }}>
          <Row gutter={16}>
            <Col span={12}>
              <div>
                <strong>款式编号：</strong>
                <Tag color="blue">{style.style_code}</Tag>
              </div>
            </Col>
            <Col span={12}>
              <div>
                <strong>分类：</strong>
                {style.category ? (
                  <Tag color="cyan">{style.category}</Tag>
                ) : (
                  <span style={{ color: "#999" }}>未设置</span>
                )}
              </div>
            </Col>
            <Col span={12} style={{ marginTop: 8 }}>
              <div>
                <strong>年份：</strong>
                {style.year ? (
                  <Tag color="purple">{style.year}年</Tag>
                ) : (
                  <span style={{ color: "#999" }}>未设置</span>
                )}
              </div>
            </Col>
            <Col span={12} style={{ marginTop: 8 }}>
              <div>
                <strong>创建时间：</strong>
                {new Date(style.created_at).toLocaleString("zh-CN")}
              </div>
            </Col>
            {style.description && (
              <Col span={24} style={{ marginTop: 8 }}>
                <div>
                  <strong>描述：</strong>
                  {style.description}
                </div>
              </Col>
            )}
            {style.images && style.images.length > 0 && (
              <Col span={24} style={{ marginTop: 8 }}>
                <div>
                  <strong>款式图片：</strong>
                </div>
                <Image.PreviewGroup>
                  <Space size={8} style={{ marginTop: 8 }}>
                    {style.images.map((img, index) => (
                      <Image
                        key={index}
                        src={img}
                        alt={`style-image-${index + 1}`}
                        style={{
                          width: 80,
                          height: 80,
                          objectFit: "cover",
                          borderRadius: 4,
                        }}
                      />
                    ))}
                  </Space>
                </Image.PreviewGroup>
              </Col>
            )}
          </Row>
        </Card>

        <div style={{ marginBottom: 8 }}>
          <Space>
            <strong>包含的产品 ({styleProducts.length})</strong>
            {!isAddingProducts && (
              <Button
                size="small"
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => setIsAddingProducts(true)}
              >
                添加产品
              </Button>
            )}
          </Space>
        </div>

        {isAddingProducts && (
          <Card
            size="small"
            style={{ marginBottom: 16, background: "#fafafa" }}
          >
            <Form form={addProductForm} onFinish={handleAddProducts}>
              <Form.List name="products" initialValue={[{}]}>
                {(fields, { add, remove }) => (
                  <>
                    {fields.map(({ key, name, ...restField }) => (
                      <Row gutter={8} key={key} align="middle">
                        <Col span={8}>
                          <Form.Item
                            {...restField}
                            name={[name, "product_id"]}
                            rules={[{ required: true, message: "请选择产品" }]}
                          >
                            <Select
                              placeholder="选择产品"
                              showSearch
                              optionFilterProp="children"
                              onChange={(value) => {
                                loadProductVersions(value);
                                addProductForm.setFieldValue(
                                  ["products", name, "versions"],
                                  [],
                                );
                                setDraftProductIds((prev) => ({
                                  ...prev,
                                  [name]: value,
                                }));
                              }}
                            >
                              {products
                                .filter(
                                  (p) =>
                                    !styleProducts.some(
                                      (sp: any) => sp?.product_id === p.id,
                                    ),
                                )
                                .map((product) => (
                                  <Option key={product.id} value={product.id}>
                                    {product.product_name}
                                  </Option>
                                ))}
                            </Select>
                          </Form.Item>
                        </Col>
                        <Col span={6}>
                          <Form.Item {...restField} name={[name, "versions"]}>
                            <Select
                              mode="multiple"
                              allowClear
                              placeholder="选择版本"
                              showSearch
                              optionFilterProp="children"
                              onDropdownVisibleChange={(open) => {
                                if (open) {
                                  const productId =
                                    draftProductIds[name] ||
                                    addProductForm.getFieldValue([
                                      "products",
                                      name,
                                      "product_id",
                                    ]);
                                  if (productId) loadProductVersions(productId);
                                }
                              }}
                            >
                              {(
                                productVersions[
                                  draftProductIds[name] ||
                                    addProductForm.getFieldValue([
                                      "products",
                                      name,
                                      "product_id",
                                    ])
                                ] || []
                              ).map((version: any) => (
                                <Option key={version.id} value={version.id}>
                                  {version.version || version.id}
                                </Option>
                              ))}
                            </Select>
                          </Form.Item>
                        </Col>
                        <Col span={3}>
                          <Form.Item {...restField} name={[name, "sort_order"]}>
                            <InputNumber
                              placeholder="排序"
                              style={{ width: "100%" }}
                              min={0}
                            />
                          </Form.Item>
                        </Col>
                        <Col span={3}>
                          <Form.Item
                            {...restField}
                            name={[name, "quantity"]}
                            initialValue={1}
                          >
                            <InputNumber
                              placeholder="数量"
                              style={{ width: "100%" }}
                              min={1}
                            />
                          </Form.Item>
                        </Col>
                        <Col span={2}>
                          <Form.Item
                            {...restField}
                            name={[name, "is_primary"]}
                            valuePropName="checked"
                          >
                            <Tooltip title="主打产品">
                              <StarOutlined style={{ fontSize: 20 }} />
                            </Tooltip>
                          </Form.Item>
                        </Col>
                        <Col span={2}>
                          {fields.length > 1 && (
                            <MinusCircleOutlined
                              style={{ color: "red" }}
                              onClick={() => remove(name)}
                            />
                          )}
                        </Col>
                      </Row>
                    ))}
                    <Button
                      type="dashed"
                      onClick={() => add()}
                      block
                      icon={<PlusOutlined />}
                    >
                      继续添加
                    </Button>
                  </>
                )}
              </Form.List>
              <Space style={{ marginTop: 8 }}>
                <Button type="primary" htmlType="submit">
                  确认添加
                </Button>
                <Button
                  onClick={() => {
                    setIsAddingProducts(false);
                    addProductForm.resetFields();
                  }}
                >
                  取消
                </Button>
              </Space>
            </Form>
          </Card>
        )}

        <Table
          columns={columns}
          dataSource={styleProducts}
          rowKey="id"
          pagination={false}
          size="small"
        />
      </Modal>
    );
  },
);
