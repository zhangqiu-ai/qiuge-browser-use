import { useEffect, useState, memo } from "react";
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
} from "antd";
import type { TableProps } from "antd";
import { useProductsStore } from "../../stores/slice/useProductsStore";
import { useCustomerStore } from "../../stores/slice/useCustomerStore";
import { useMoldsStore } from "../../stores/slice/useMoldsStore";
import { usePlasticsStore } from "../../stores/slice/usePlasticsStore";
import { Product } from "../../api/slice/product/types";

const { Option } = Select;
const { confirm } = Modal;
const { TabPane } = Tabs;

export const Products = memo(() => {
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
    } else {
      form.resetFields();
    }
    setIsDrawerVisible(true);
  };

  const onDrawerClose = () => {
    setIsDrawerVisible(false);
    setEditingProduct(null);
    form.resetFields();
  };

  const onFinish = async (values: any) => {
    try {
      if (editingProduct) {
        await updateProduct({ ...values, id: editingProduct.id });
      } else {
        await createProduct(values);
      }
      onDrawerClose();
    } catch (e) {
      // Error is already handled by the store
    }
  };

  const handleDelete = (id: string) => {
    confirm({
      title: "Are you sure you want to delete this product?",
      content: "This action cannot be undone.",
      onOk: async () => {
        try {
          await deleteProduct(id);
        } catch (e) {
          // Error is already handled by the store
        }
      },
    });
  };

  const columns: TableProps<Product>["columns"] = [
    {
      title: "Product Number",
      dataIndex: "product_number",
      key: "product_number",
    },
    { title: "Product Name", dataIndex: "product_name", key: "product_name" },
    { title: "Product Type", dataIndex: "product_type", key: "product_type" },
    { title: "Status", dataIndex: "status", key: "status" },
    {
      title: "Action",
      key: "action",
      render: (_, record) => (
        <Space size="middle">
          <Button type="link" onClick={() => showDrawer(record)}>
            Edit
          </Button>
          <Button type="link" danger onClick={() => handleDelete(record.id)}>
            Delete
          </Button>
        </Space>
      ),
    },
  ];

  if (error) {
    return <Alert message="Error" description={error} type="error" showIcon />;
  }

  return (
    <div style={{ padding: 24 }}>
      <Button
        type="primary"
        onClick={() => showDrawer(null)}
        style={{ marginBottom: 16 }}
      >
        Create Product
      </Button>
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
        title={editingProduct ? "Edit Product" : "Create Product"}
        width={720}
        onClose={onDrawerClose}
        open={isDrawerVisible}
        styles={{ body: { paddingBottom: 80 } }}
        getContainer={false}
        maskClosable={false}
        extra={
          <Space>
            <Button onClick={onDrawerClose}>Cancel</Button>
            <Button onClick={() => form.submit()} type="primary">
              Submit
            </Button>
          </Space>
        }
      >
        <Form layout="vertical" form={form} onFinish={onFinish}>
          <Tabs defaultActiveKey="1">
            <TabPane tab="Basic Info" key="1">
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item
                    name="product_number"
                    label="Product Number"
                    rules={[
                      {
                        required: true,
                        message: "Please enter product number",
                      },
                    ]}
                  >
                    <Input placeholder="Please enter product number" />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item
                    name="product_name"
                    label="Product Name"
                    rules={[
                      { required: true, message: "Please enter product name" },
                    ]}
                  >
                    <Input placeholder="Please enter product name" />
                  </Form.Item>
                </Col>
              </Row>
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item
                    name="customer_id"
                    label="Customer"
                    rules={[
                      { required: true, message: "Please select a customer" },
                    ]}
                  >
                    <Select placeholder="Please select a customer">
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
                    label="Product Type"
                    rules={[
                      { required: true, message: "Please enter product type" },
                    ]}
                  >
                    <Input placeholder="e.g., Electronic Part, Housing" />
                  </Form.Item>
                </Col>
              </Row>
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="mold_id" label="Mold">
                    <Select placeholder="Select a mold">
                      {molds.map((mold) => (
                        <Option key={mold.id} value={mold.id}>
                          {mold.name} ({mold.code})
                        </Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="plastic_id" label="Plastic Material">
                    <Select placeholder="Select a plastic material">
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
                  <Form.Item name="status" label="Status">
                    <Select placeholder="Select a status">
                      {Object.entries(productStatuses).map(([key, value]) => (
                        <Option key={key} value={value}>
                          {key}
                        </Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
              </Row>
            </TabPane>
            <TabPane tab="Production & Cost" key="2">
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item
                    name="production_cycle"
                    label="Production Cycle (days)"
                  >
                    <InputNumber
                      style={{ width: "100%" }}
                      placeholder="e.g., 30"
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item
                    name="min_order_quantity"
                    label="Min Order Quantity"
                  >
                    <InputNumber
                      style={{ width: "100%" }}
                      placeholder="e.g., 1000"
                    />
                  </Form.Item>
                </Col>
              </Row>
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="annual_demand" label="Annual Demand">
                    <InputNumber
                      style={{ width: "100%" }}
                      placeholder="e.g., 100000"
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="unit_cost" label="Unit Cost">
                    <InputNumber
                      style={{ width: "100%" }}
                      placeholder="e.g., 12.50"
                    />
                  </Form.Item>
                </Col>
              </Row>
              <Row>
                <Col span={12}>
                  <Form.Item name="target_price" label="Target Price">
                    <InputNumber
                      style={{ width: "100%" }}
                      placeholder="e.g., 15.00"
                    />
                  </Form.Item>
                </Col>
              </Row>
            </TabPane>
            <TabPane tab="Specifications" key="3">
              <Form.Item
                name="quality_requirements"
                label="Quality Requirements"
              >
                <Input.TextArea rows={4} />
              </Form.Item>
              <Form.Item name="notes" label="Notes">
                <Input.TextArea rows={4} />
              </Form.Item>
            </TabPane>
          </Tabs>
        </Form>
      </Drawer>
    </div>
  );
});
