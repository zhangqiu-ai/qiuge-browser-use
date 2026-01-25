import { useEffect, useState, memo } from "react";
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
  Divider,
  Image,
  Table,
  Tooltip,
  Upload,
  Radio,
  message as antMessage,
} from "antd";
import type { TableProps, UploadFile, UploadProps } from "antd";
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  AppstoreOutlined,
  StarOutlined,
  StarFilled,
  MinusCircleOutlined,
  TableOutlined,
} from "@ant-design/icons";
import { useProductStyleStore } from "../../stores/slice/useProductStyleStore";
import { useProductsStore } from "../../stores/slice/useProductsStore";
import {
  ProductStyle,
  ProductStyleItem,
} from "../../api/slice/product-style/types";
import { ProductInfoDisplay } from "../../components";

const { Option } = Select;
const { confirm } = Modal;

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

  const [isDrawerVisible, setIsDrawerVisible] = useState(false);
  const [editingStyle, setEditingStyle] = useState<ProductStyle | null>(null);
  const [form] = Form.useForm();
  const [isDetailModalVisible, setIsDetailModalVisible] = useState(false);
  const [selectedStyle, setSelectedStyle] = useState<ProductStyle | null>(null);
  const [isProductModalVisible, setIsProductModalVisible] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<any>(null);

  // 图片上传相关状态
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const [coverImageIndex, setCoverImageIndex] = useState<number | null>(null);

  // 视图模式
  const [viewMode, setViewMode] = useState<"card" | "table">("card");

  // 筛选器
  const [filterYear, setFilterYear] = useState<number | undefined>(undefined);
  const [filterCategory, setFilterCategory] = useState<string | undefined>(
    undefined,
  );

  useEffect(() => {
    fetchStyles(queryParams);
    fetchProducts({ page: 1, size: 999 });
  }, [fetchStyles, fetchProducts, queryParams]);

  const showDrawer = (style: ProductStyle | null) => {
    if (style) {
      setEditingStyle(style);
      form.setFieldsValue({
        style_name: style.style_name,
        style_code: style.style_code,
        description: style.description,
        year: style.year,
        category: style.category,
      });

      // 设置图片列表
      if (style.images && style.images.length > 0) {
        const imageFiles: UploadFile[] = style.images.map((url, index) => ({
          uid: `${index}`,
          name: `image-${index}.jpg`,
          status: "done",
          url: url,
        }));
        setFileList(imageFiles);

        // 找到封面图索引
        const coverIndex = style.images.findIndex(
          (img) => img === style.cover_image,
        );
        setCoverImageIndex(coverIndex >= 0 ? coverIndex : null);
      } else {
        setFileList([]);
        setCoverImageIndex(null);
      }
    } else {
      setEditingStyle(null);
      form.resetFields();
      setFileList([]);
      setCoverImageIndex(null);
    }
    setIsDrawerVisible(true);
  };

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

  const showStyleDetail = (style: ProductStyle) => {
    setSelectedStyle(style);
    setIsDetailModalVisible(true);
  };

  const showProductDetail = (product: any) => {
    setSelectedProduct(product);
    setIsProductModalVisible(true);
  };

  const handleFilter = () => {
    fetchStyles({
      ...queryParams,
      year: filterYear,
      category: filterCategory,
    });
  };

  const handleReset = () => {
    setFilterYear(undefined);
    setFilterCategory(undefined);
    fetchStyles({ is_active: true });
  };

  // 获取所有唯一的年份和分类
  const years = Array.from(
    new Set(styles.map((s) => s.year).filter(Boolean)),
  ).sort((a, b) => (b as number) - (a as number));
  const categories = Array.from(
    new Set(styles.map((s) => s.category).filter(Boolean)),
  );

  if (error) {
    return <Alert message="错误" description={error} type="error" showIcon />;
  }

  return (
    <div style={{ padding: 24 }}>
      {/* 搜索和操作区域 */}
      <Row gutter={16} align="middle" style={{ marginBottom: 16 }}>
        <Col span={6}>
          <Select
            allowClear
            placeholder="筛选年份"
            value={filterYear}
            onChange={setFilterYear}
            style={{ width: "100%" }}
          >
            {years.map((year) => (
              <Option key={year} value={year}>
                {year}年
              </Option>
            ))}
          </Select>
        </Col>
        <Col span={6}>
          <Select
            allowClear
            placeholder="筛选分类"
            value={filterCategory}
            onChange={setFilterCategory}
            style={{ width: "100%" }}
          >
            {categories.map((cat) => (
              <Option key={cat} value={cat}>
                {cat}
              </Option>
            ))}
          </Select>
        </Col>
        <Col span={12} style={{ textAlign: "right" }}>
          <Space>
            <Button onClick={handleReset}>重置</Button>
            <Button type="primary" onClick={handleFilter}>
              筛选
            </Button>
            <Button
              icon={<AppstoreOutlined />}
              type={viewMode === "card" ? "primary" : "default"}
              onClick={() => setViewMode("card")}
            >
              卡片视图
            </Button>
            <Button
              icon={<TableOutlined />}
              type={viewMode === "table" ? "primary" : "default"}
              onClick={() => setViewMode("table")}
            >
              表格视图
            </Button>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              style={{ fontWeight: 600 }}
              onClick={() => showDrawer(null)}
            >
              新建款式
            </Button>
          </Space>
        </Col>
      </Row>

      <Divider style={{ margin: "16px 0" }} />

      {/* 款式列表 */}
      <Spin spinning={isLoading}>
        {styles.length === 0 ? (
          <Empty description="暂无款式数据" />
        ) : viewMode === "card" ? (
          <Row gutter={[16, 16]}>
            {styles.map((style) => (
              <Col key={style.id} xs={24} sm={12} md={8} lg={6}>
                <Card
                  hoverable
                  cover={
                    style.cover_image ? (
                      <Image
                        src={style.cover_image}
                        alt={style.style_name}
                        style={{ height: 200, objectFit: "cover" }}
                        preview={false}
                      />
                    ) : (
                      <div
                        style={{
                          height: 200,
                          background: "#f5f5f5",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <AppstoreOutlined
                          style={{ fontSize: 48, color: "#d9d9d9" }}
                        />
                      </div>
                    )
                  }
                  actions={[
                    <Tooltip title="查看详情">
                      <AppstoreOutlined
                        key="detail"
                        onClick={(e) => {
                          e.stopPropagation();
                          showStyleDetail(style);
                        }}
                      />
                    </Tooltip>,
                    <Tooltip title="编辑">
                      <EditOutlined
                        key="edit"
                        onClick={(e) => {
                          e.stopPropagation();
                          showDrawer(style);
                        }}
                      />
                    </Tooltip>,
                    <Tooltip title="删除">
                      <DeleteOutlined
                        key="delete"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(style.id);
                        }}
                      />
                    </Tooltip>,
                  ]}
                  onClick={() => showStyleDetail(style)}
                  style={{ cursor: "pointer" }}
                >
                  <Card.Meta
                    title={
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 16 }}>
                          {style.style_name}
                        </div>
                        <Tag color="blue" style={{ marginTop: 4 }}>
                          {style.style_code}
                        </Tag>
                      </div>
                    }
                    description={
                      <div>
                        <Space size={4} wrap>
                          {style.year && (
                            <Tag color="purple">{style.year}年</Tag>
                          )}
                          {style.category && (
                            <Tag color="cyan">{style.category}</Tag>
                          )}
                        </Space>
                        <div style={{ marginTop: 8, color: "#999" }}>
                          {style.description || "暂无描述"}
                        </div>
                        <div style={{ marginTop: 8 }}>
                          <Tag color="green">
                            {style.items?.length || 0} 个产品
                          </Tag>
                        </div>
                      </div>
                    }
                  />
                </Card>
              </Col>
            ))}
          </Row>
        ) : (
          <Table
            columns={[
              {
                title: "款式编号",
                dataIndex: "style_code",
                key: "style_code",
                width: 150,
                render: (code) => <Tag color="blue">{code}</Tag>,
              },
              {
                title: "款式名称",
                dataIndex: "style_name",
                key: "style_name",
                width: 200,
                render: (name, record) => (
                  <a onClick={() => showStyleDetail(record)}>{name}</a>
                ),
              },
              {
                title: "封面",
                dataIndex: "cover_image",
                key: "cover_image",
                width: 80,
                render: (img) =>
                  img ? (
                    <Image
                      src={img}
                      alt="cover"
                      style={{ width: 50, height: 50, objectFit: "cover" }}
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
                      }}
                    >
                      <AppstoreOutlined style={{ color: "#d9d9d9" }} />
                    </div>
                  ),
              },
              {
                title: "分类",
                dataIndex: "category",
                key: "category",
                width: 100,
                render: (cat) =>
                  cat ? <Tag color="cyan">{cat}</Tag> : <span>-</span>,
              },
              {
                title: "年份",
                dataIndex: "year",
                key: "year",
                width: 100,
                render: (year) =>
                  year ? <Tag color="purple">{year}年</Tag> : <span>-</span>,
              },
              {
                title: "产品数量",
                dataIndex: "items",
                key: "items_count",
                width: 100,
                render: (items) => (
                  <Tag color="green">{items?.length || 0} 个产品</Tag>
                ),
              },
              {
                title: "创建时间",
                dataIndex: "created_at",
                key: "created_at",
                width: 180,
                render: (time) => new Date(time).toLocaleString("zh-CN"),
              },
              {
                title: "操作",
                key: "actions",
                width: 150,
                fixed: "right",
                render: (_, record) => (
                  <Space>
                    <Tooltip title="查看">
                      <Button
                        type="link"
                        size="small"
                        icon={<AppstoreOutlined />}
                        onClick={() => showStyleDetail(record)}
                      />
                    </Tooltip>
                    <Tooltip title="编辑">
                      <Button
                        type="link"
                        size="small"
                        icon={<EditOutlined />}
                        onClick={() => showDrawer(record)}
                      />
                    </Tooltip>
                    <Tooltip title="删除">
                      <Button
                        type="link"
                        size="small"
                        danger
                        icon={<DeleteOutlined />}
                        onClick={() => handleDelete(record.id)}
                      />
                    </Tooltip>
                  </Space>
                ),
              },
            ]}
            dataSource={styles}
            rowKey="id"
            pagination={{
              total: styles.length,
              pageSize: 10,
              showSizeChanger: true,
              showTotal: (total) => `共 ${total} 条`,
            }}
          />
        )}
      </Spin>

      {/* 创建/编辑款式抽屉 */}
      <Drawer
        title={editingStyle ? "编辑款式" : "新建款式"}
        width={500}
        onClose={onDrawerClose}
        open={isDrawerVisible}
        styles={{ body: { paddingBottom: 80 } }}
        getContainer={false}
        maskClosable={false}
        extra={
          <Space>
            <Button onClick={onDrawerClose}>取消</Button>
            <Button onClick={() => form.submit()} type="primary">
              提交
            </Button>
          </Space>
        }
      >
        <Form layout="vertical" form={form} onFinish={onFinish}>
          <Form.Item
            name="style_name"
            label="款式名称"
            rules={[{ required: true, message: "请输入款式名称" }]}
          >
            <Input placeholder="如：2024春季系列" />
          </Form.Item>
          <Form.Item
            name="style_code"
            label="款式编号"
            rules={[{ required: true, message: "请输入款式编号" }]}
          >
            <Input placeholder="如：SS2024-001" />
          </Form.Item>
          <Form.Item name="description" label="款式描述">
            <Input.TextArea rows={3} placeholder="输入款式的详细描述..." />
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
                <Input placeholder="如：商务、休闲" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item label="款式图片">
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
              >
                <Row gutter={[8, 8]}>
                  {fileList.map((file, index) => (
                    <Col span={6} key={file.uid}>
                      <Radio value={index}>
                        <div style={{ textAlign: "center" }}>
                          <Image
                            src={file.url || file.thumbUrl}
                            alt={`image-${index}`}
                            style={{
                              width: 60,
                              height: 60,
                              objectFit: "cover",
                              borderRadius: 4,
                            }}
                            preview={false}
                          />
                          <div style={{ fontSize: 12, marginTop: 4 }}>
                            图片 {index + 1}
                          </div>
                        </div>
                      </Radio>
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
        onAddProducts={addProducts}
        onRemoveProduct={removeProduct}
        onUpdateProduct={updateProduct}
        onShowProduct={showProductDetail}
      />

      {/* 产品详情 Modal */}
      <Modal
        title="产品详情"
        open={isProductModalVisible}
        onCancel={() => setIsProductModalVisible(false)}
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

    if (!style) return null;

    const styleProducts = (style.items || [])
      .map((item) => {
        const product = products.find((p) => p.id === item.product_id);
        return product ? { ...item, product } : null;
      })
      .filter(Boolean);

    const handleAddProducts = async (values: any) => {
      try {
        await onAddProducts(style.id, {
          products: values.products.map((p: any, index: number) => ({
            product_id: p.product_id,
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
          await onRemoveProduct(style.id, productId);
        },
      });
    };

    const handleTogglePrimary = async (item: ProductStyleItem) => {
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
                    {fields.map((field) => (
                      <Row gutter={8} key={field.key} align="middle">
                        <Col span={10}>
                          <Form.Item
                            {...field}
                            name={[field.name, "product_id"]}
                            rules={[{ required: true, message: "请选择产品" }]}
                          >
                            <Select
                              placeholder="选择产品"
                              showSearch
                              optionFilterProp="children"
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
                        <Col span={4}>
                          <Form.Item
                            {...field}
                            name={[field.name, "sort_order"]}
                          >
                            <InputNumber
                              placeholder="排序"
                              style={{ width: "100%" }}
                              min={0}
                            />
                          </Form.Item>
                        </Col>
                        <Col span={4}>
                          <Form.Item {...field} name={[field.name, "quantity"]}>
                            <InputNumber
                              placeholder="数量"
                              style={{ width: "100%" }}
                              min={1}
                            />
                          </Form.Item>
                        </Col>
                        <Col span={4}>
                          <Form.Item
                            {...field}
                            name={[field.name, "is_primary"]}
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
                              onClick={() => remove(field.name)}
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
