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
  InputNumber,
  Modal,
  Select,
  Row,
  Col,
} from "antd";
import type { TableProps } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { useAssemblyStore } from "../../stores/slice/useAssemblyStore";
import { useProductsStore } from "../../stores/slice/useProductsStore";
import { Assembly } from "../../api/slice/assembly/types";

const { Option } = Select;
const { confirm } = Modal;

export const AssemblyManagement = memo(() => {
  const {
    assemblies,
    count,
    isLoading,
    error,
    fetchAssemblies,
    createAssembly,
    updateAssembly,
    deleteAssembly,
    queryParams,
  } = useAssemblyStore();
  const { products, fetchProducts } = useProductsStore();

  const [isDrawerVisible, setIsDrawerVisible] = useState(false);
  const [editingAssembly, setEditingAssembly] = useState<Assembly | null>(null);
  const [form] = Form.useForm();
  const [searchParent, setSearchParent] = useState("");
  const [searchChild, setSearchChild] = useState("");

  useEffect(() => {
    fetchAssemblies(queryParams);
    fetchProducts({ page: 1, size: 999 });
  }, [fetchAssemblies, fetchProducts, queryParams]);

  const showDrawer = (assembly: Assembly | null) => {
    setEditingAssembly(assembly);
    if (assembly) {
      form.setFieldsValue(assembly);
    } else {
      form.resetFields();
    }
    setIsDrawerVisible(true);
  };

  const onDrawerClose = () => {
    setIsDrawerVisible(false);
    setEditingAssembly(null);
    form.resetFields();
  };

  const onFinish = async (values: any) => {
    try {
      if (editingAssembly) {
        await updateAssembly({ ...values, id: editingAssembly.id });
      } else {
        await createAssembly(values);
      }
      onDrawerClose();
    } catch (e) {
      // Error is already handled by the store
    }
  };

  const handleDelete = (id: string) => {
    confirm({
      title: "确定要删除此组装关系吗？",
      content: "此操作无法撤销。",
      onOk: async () => {
        try {
          await deleteAssembly(id);
        } catch (e) {
          // Error is already handled by the store
        }
      },
    });
  };

  const handleReset = () => {
    setSearchParent("");
    setSearchChild("");
    fetchAssemblies(queryParams);
  };

  const columns: TableProps<Assembly>["columns"] = [
    {
      title: "父产品",
      dataIndex: "parent_product_id",
      key: "parent_product_id",
      render: (id) => products.find((p) => p.id === id)?.product_name || id,
    },
    {
      title: "子产品",
      dataIndex: "child_product_id",
      key: "child_product_id",
      render: (id) => products.find((p) => p.id === id)?.product_name || id,
    },
    { title: "数量", dataIndex: "quantity", key: "quantity" },
    { title: "装配位置", dataIndex: "position", key: "position" },
    { title: "备注", dataIndex: "notes", key: "notes" },
    {
      title: "操作",
      key: "action",
      render: (_, record) => (
        <Space size="middle">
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
          <Col span={8}>
            <Select
              showSearch
              allowClear
              placeholder="选择父产品"
              value={searchParent || undefined}
              onChange={(v) => setSearchParent(v || "")}
              style={{ width: "100%" }}
              optionFilterProp="children"
            >
              {products.map((product) => (
                <Option key={product.id} value={product.id}>
                  {product.product_name}
                </Option>
              ))}
            </Select>
          </Col>
          <Col span={8}>
            <Select
              showSearch
              allowClear
              placeholder="选择子产品"
              value={searchChild || undefined}
              onChange={(v) => setSearchChild(v || "")}
              style={{ width: "100%" }}
              optionFilterProp="children"
            >
              {products.map((product) => (
                <Option key={product.id} value={product.id}>
                  {product.product_name}
                </Option>
              ))}
            </Select>
          </Col>
          <Col span={8} style={{ textAlign: "right" }}>
            <Space>
              <Button onClick={handleReset}>重置</Button>
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => showDrawer(null)}
              >
                添加组装关系
              </Button>
            </Space>
          </Col>
        </Row>
      </div>
      <Spin spinning={isLoading}>
        <Table
          columns={columns}
          dataSource={assemblies}
          rowKey="id"
          pagination={{
            current: queryParams.page,
            pageSize: queryParams.size,
            total: count,
            showSizeChanger: true,
          }}
        />
      </Spin>
      <Drawer
        title={editingAssembly ? "编辑组装关系" : "添加组装关系"}
        width={520}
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
            name="parent_product_id"
            label="父产品"
            rules={[{ required: true, message: "请选择父产品" }]}
          >
            <Select placeholder="请选择父产品">
              {products.map((product) => (
                <Option key={product.id} value={product.id}>
                  {product.product_name}
                </Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item
            name="child_product_id"
            label="子产品"
            rules={[{ required: true, message: "请选择子产品" }]}
          >
            <Select placeholder="请选择子产品">
              {products.map((product) => (
                <Option key={product.id} value={product.id}>
                  {product.product_name}
                </Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item
            name="quantity"
            label="组装数量"
            rules={[{ required: true, message: "请输入组装数量" }]}
          >
            <InputNumber min={1} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item name="position" label="装配位置">
            <Input placeholder="如：A1、B2" />
          </Form.Item>
          <Form.Item name="notes" label="备注">
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Drawer>
    </div>
  );
});
