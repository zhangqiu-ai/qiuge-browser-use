import { useEffect, useState, memo, useCallback } from "react";
import {
  Table,
  Spin,
  Alert,
  Button,
  Space,
  Drawer,
  Form,
  Input,
  Select,
  Row,
  Col,
  Modal,
  InputNumber,
  Tabs,
  Upload,
  Image,
} from "antd";
import type { TableProps } from "antd";
import {
  PlusOutlined,
  UploadOutlined,
  DeleteOutlined,
} from "@ant-design/icons";
import { useProductsStore } from "../../stores/slice/useProductsStore";
import { useCustomerStore } from "../../stores/slice/useCustomerStore";
import { useMoldsStore } from "../../stores/slice/useMoldsStore";
import { usePlasticsStore } from "../../stores/slice/usePlasticsStore";
import { ProductInfoDisplay } from "../../components";
import { Product } from "../../api/slice/product/types";

const { Option } = Select;
const { confirm } = Modal;
const { TabPane } = Tabs;

export const ProductManagement = memo(() => {
  const {
    products,
    count,
    isLoading,
    error,
    fetchProducts,
    createProduct,
    updateProduct,
    deleteProduct,
    queryParams,
    productStatuses,
    fetchProductStatuses,
  } = useProductsStore();
  const { customers, fetchCustomers } = useCustomerStore();
  const { molds, fetchMolds } = useMoldsStore();
  const { plastics, fetchPlastics } = usePlasticsStore();

  const [isDrawerVisible, setIsDrawerVisible] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form] = Form.useForm();
  const [searchText, setSearchText] = useState("");
  const [searchTimeout, setSearchTimeout] = useState<NodeJS.Timeout | null>(
    null,
  );
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isProductModalVisible, setIsProductModalVisible] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  useEffect(() => {
    fetchProducts(queryParams);
    fetchProductStatuses();
    fetchCustomers({ page: 1, size: 999 });
    fetchMolds({ page: 1, size: 999 });
    fetchPlastics({ page: 1, size: 999 });
  }, [
    fetchProducts,
    queryParams,
    fetchProductStatuses,
    fetchCustomers,
    fetchMolds,
    fetchPlastics,
  ]);

  console.log("molds", molds);

  const handleTableChange = (pagination: any) => {
    fetchProducts({
      ...queryParams,
      page: pagination.current,
      size: pagination.pageSize,
    });
  };

  const showDrawer = (product: Product | null) => {
    setEditingProduct(product);
    if (product) {
      form.setFieldsValue(product);
      // 设置图片预览
      if (product.image_data) {
        setImageUrl(`data:image/jpeg;base64,${product.image_data}`);
      } else {
        setImageUrl(null);
      }
    } else {
      form.resetFields();
      setImageUrl(null);
    }
    setIsDrawerVisible(true);
  };

  const onDrawerClose = () => {
    setIsDrawerVisible(false);
    setEditingProduct(null);
    form.resetFields();
    setImageUrl(null);
  };

  const onFinish = async (values: any) => {
    try {
      // 处理图片数据
      let imageData = null;
      if (imageUrl && imageUrl.startsWith("data:")) {
        // 从 base64 数据 URL 中提取 base64 字符串
        imageData = imageUrl.split(",")[1];
      }

      const submitData = {
        ...values,
        image_data: imageData,
      };

      if (editingProduct) {
        await updateProduct({ ...submitData, id: editingProduct.id });
      } else {
        await createProduct(submitData);
      }
      onDrawerClose();
    } catch (e) {
      // Error is already handled by the store
    }
  };

  // 处理图片上传
  const handleImageUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      setImageUrl(result);
      form.setFieldsValue({ image_data: result.split(",")[1] });
    };
    reader.readAsDataURL(file);
    return false; // 阻止默认上传行为
  };

  // 删除图片
  const handleRemoveImage = () => {
    setImageUrl(null);
    form.setFieldsValue({ image_data: null });
  };

  const handleDelete = (id: string) => {
    confirm({
      title: "确定要删除此产品吗？",
      content: "此操作无法撤销。",
      onOk: async () => {
        try {
          await deleteProduct(id);
        } catch (e) {
          // Error is already handled by the store
        }
      },
    });
  };

  const handleSearch = useCallback(() => {
    fetchProducts({
      ...queryParams,
      product_number: searchText || undefined,
      product_name: searchText || undefined,
    });
  }, [searchText, queryParams, fetchProducts]);

  const handleSearchChange = (value: string) => {
    setSearchText(value);

    // 清除之前的定时器
    if (searchTimeout) {
      clearTimeout(searchTimeout);
    }

    // 设置新的定时器，500ms后执行搜索
    const timeout = setTimeout(() => {
      handleSearch();
    }, 500);

    setSearchTimeout(timeout);
  };

  const handleReset = () => {
    setSearchText("");
    fetchProducts(queryParams);
  };

  const showProductDetail = (product: Product) => {
    setSelectedProduct(product);
    setIsProductModalVisible(true);
  };

  const columns: TableProps<Product>["columns"] = [
    {
      title: "产品编号",
      dataIndex: "product_number",
      key: "product_number",
    },
    { title: "产品名称", dataIndex: "product_name", key: "product_name" },
    { title: "产品类型", dataIndex: "product_type", key: "product_type" },
    { title: "状态", dataIndex: "status", key: "status" },
    {
      title: "产品图片",
      key: "image",
      render: (_, record) =>
        record.image_data ? (
          <Image
            width={50}
            height={50}
            src={`data:image/jpeg;base64,${record.image_data}`}
            style={{ objectFit: "cover", borderRadius: 4 }}
            fallback="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAMIAAADDCAYAAADQvc6UAAABRWlDQ1BJQ0MgUHJvZmlsZQAAKJFjYGASSSwoyGFhYGDIzSspCnJ3UoiIjFJgf8LAwSDCIMogwMCcmFxc4BgQ4ANUwgCjUcG3awyMIPqyLsis7PPOq3QdDFcvjV3jOD1boQVTPQrgSkktTgbSf4A4LbmgqISBgTEFyFYuLykAsTuAbJEioKOA7DkgdjqEvQHEToKwj4DVhAQ5A9k3gGyB5IxEoBmML4BsnSQk8XQkNtReEOBxcfXxUQg1Mjc0dyHgXNJBSWpFCYh2zi+oLMpMzyhRcASGUqqCZ16yno6CkYGRAQMDKMwhqj/fAIcloxgHQqxAjIHBEugw5sUIsSQpBobtQPdLciLEVJYzMPBHMDBsayhILEqEO4DxG0txmrERhM29nYGBddr//5/DGRjYNRkY/l7////39v///y4Dmn+LgeHANwDrkl1AuO+pmgAAADhlWElmTU0AKgAAAAgAAYdpAAQAAAABAAAAGgAAAAAAAqACAAQAAAABAAAAwqADAAQAAAABAAAAwwAAAAD9b/HnAAAHlklEQVR4Ae3dP3Ik1RnG4W+FgYxN"
          />
        ) : (
          <span style={{ color: "#999" }}>无图片</span>
        ),
    },
    {
      title: "操作",
      key: "action",
      render: (_, record) => (
        <Space size="middle">
          <Button type="link" onClick={() => showProductDetail(record)}>
            查看
          </Button>
          <Button type="link" onClick={() => showDrawer(record)}>
            编辑
          </Button>
          <Button type="link" danger onClick={() => handleDelete(record.id)}>
            删除
          </Button>
        </Space>
      ),
    },
  ];

  if (error) {
    return <Alert message="错误" description={error} type="error" showIcon />;
  }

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
              placeholder="搜索产品编号或名称"
              allowClear
              value={searchText}
              onChange={(e) => handleSearchChange(e.target.value)}
              onSearch={handleSearch}
            />
          </Col>
          <Col span={8} style={{ textAlign: "right" }}>
            <Space>
              <Button onClick={handleReset}>重置</Button>
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => showDrawer(null)}
              >
                添加产品
              </Button>
            </Space>
          </Col>
        </Row>
      </div>
      <Spin spinning={isLoading}>
        <Table
          columns={columns}
          dataSource={products}
          rowKey="id"
          pagination={{
            current: queryParams.page,
            pageSize: queryParams.size,
            total: count,
            showSizeChanger: true,
          }}
          onChange={handleTableChange}
        />
      </Spin>
      <Drawer
        title={editingProduct ? "编辑产品" : "添加产品"}
        width={720}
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
          <Tabs defaultActiveKey="1">
            <TabPane tab="基本信息" key="1">
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item
                    name="product_number"
                    label="产品编号"
                    rules={[
                      {
                        required: true,
                        message: "请输入产品编号",
                      },
                    ]}
                  >
                    <Input placeholder="请输入产品编号" />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item
                    name="product_name"
                    label="产品名称"
                    rules={[{ required: true, message: "请输入产品名称" }]}
                  >
                    <Input placeholder="请输入产品名称" />
                  </Form.Item>
                </Col>
              </Row>
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item
                    name="customer_id"
                    label="客户"
                    rules={[{ required: true, message: "请选择客户" }]}
                  >
                    <Select placeholder="请选择客户">
                      {customers.map((customer) => (
                        <Option key={customer.id} value={customer.id}>
                          {customer.name}
                        </Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item
                    name="product_type"
                    label="产品类型"
                    rules={[{ required: true, message: "请输入产品类型" }]}
                  >
                    <Input placeholder="例如：电子零件、外壳" />
                  </Form.Item>
                </Col>
              </Row>
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="mold_id" label="模具">
                    <Select placeholder="选择模具">
                      {molds.map((mold) => (
                        <Option key={mold.id} value={mold.id}>
                          {mold.mold_name} ({mold.mold_number})
                        </Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="plastic_id" label="塑料材料">
                    <Select placeholder="选择塑料材料">
                      {plastics.map((plastic) => (
                        <Option key={plastic.id} value={plastic.id}>
                          {plastic.material_name} ({plastic.material_code})
                        </Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
              </Row>
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="status" label="状态">
                    <Select placeholder="选择状态">
                      {Object.entries(productStatuses).map(([key, value]) => (
                        <Option key={key} value={value}>
                          {key}
                        </Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="image_data" label="产品图片">
                    <div
                      style={{ display: "flex", alignItems: "center", gap: 8 }}
                    >
                      {imageUrl ? (
                        <>
                          <Image
                            width={80}
                            height={80}
                            src={imageUrl}
                            style={{ objectFit: "cover", borderRadius: 4 }}
                            fallback="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAMIAAADDCAYAAADQvc6UAAABRWlDQ1BJQ0MgUHJvZmlsZQAAKJFjYGASSSwoyGFhYGDIzSspCnJ3UoiIjFJgf8LAwSDCIMogwMCcmFxc4BgQ4ANUwgCjUcG3awyMIPqyLsis7PPOq3QdDFcvjV3jOD1boQVTPQrgSkktTgbSf4A4LbmgqISBgTEFyFYuLykAsTuAbJEioKOA7DkgdjqEvQHEToKwj4DVhAQ5A9k3gGyB5IxEoBmML4BsnSQk8XQkNtReEOBxcfXxUQg1Mjc0dyHgXNJBSWpFCYh2zi+oLMpMzyhRcASGUqqCZ16yno6CkYGRAQMDKMwhqj/fAIcloxgHQqxAjIHBEugw5sUIsSQpBobtQPdLciLEVJYzMPBHMDBsayhILEqEO4DxG0txmrERhM29nYGBddr//5/DGRjYNRkY/l7////39v///y4Dmn+LgeHANwDrkl1AuO+pmgAAADhlWElmTU0AKgAAAAgAAYdpAAQAAAABAAAAGgAAAAAAAqACAAQAAAABAAAAwqADAAQAAAABAAAAwwAAAAD9b/HnAAAHlklEQVR4Ae3dP3Ik1RnG4W+FgYxN"
                          />
                          <Button
                            type="text"
                            icon={<DeleteOutlined />}
                            onClick={handleRemoveImage}
                            danger
                          >
                            删除
                          </Button>
                        </>
                      ) : (
                        <Upload
                          beforeUpload={handleImageUpload}
                          showUploadList={false}
                          accept="image/*"
                        >
                          <Button icon={<UploadOutlined />}>上传图片</Button>
                        </Upload>
                      )}
                    </div>
                  </Form.Item>
                </Col>
              </Row>
            </TabPane>
            <TabPane tab="生产与成本" key="2">
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="production_cycle" label="生产周期（天）">
                    <InputNumber
                      style={{ width: "100%" }}
                      placeholder="e.g., 30"
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="min_order_quantity" label="最小订单数量">
                    <InputNumber
                      style={{ width: "100%" }}
                      placeholder="e.g., 1000"
                    />
                  </Form.Item>
                </Col>
              </Row>
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="annual_demand" label="年需求量">
                    <InputNumber
                      style={{ width: "100%" }}
                      placeholder="e.g., 100000"
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="unit_cost" label="单位成本">
                    <InputNumber
                      style={{ width: "100%" }}
                      placeholder="e.g., 12.50"
                    />
                  </Form.Item>
                </Col>
              </Row>
              <Row>
                <Col span={12}>
                  <Form.Item name="target_price" label="目标价格">
                    <InputNumber
                      style={{ width: "100%" }}
                      placeholder="e.g., 15.00"
                    />
                  </Form.Item>
                </Col>
              </Row>
            </TabPane>
            <TabPane tab="规格说明" key="3">
              <Form.Item name="quality_requirements" label="质量要求">
                <Input.TextArea rows={4} />
              </Form.Item>
              <Form.Item name="notes" label="备注">
                <Input.TextArea rows={4} />
              </Form.Item>
            </TabPane>
          </Tabs>
        </Form>
      </Drawer>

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
        width={800}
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
