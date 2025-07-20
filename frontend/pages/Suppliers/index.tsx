import { useEffect, useState, memo } from "react";
import {
  Table,
  Alert,
  Button,
  Space,
  Drawer,
  Form,
  Input,
  Row,
  Col,
  Modal,
  Switch,
  Pagination,
  Card,
  message,
} from "antd";
import type { TableProps } from "antd";
import { PlusOutlined, EditOutlined, DeleteOutlined } from "@ant-design/icons";
import { useSuppliersStore } from "../../stores/slice/useSuppliersStore";
import type { Supplier, SupplierCreate } from "../../api/slice/supplier/types";

const { confirm } = Modal;
const { TextArea } = Input;

export const Suppliers = memo(() => {
  const {
    suppliers,
    isLoading,
    error,
    pagination,
    fetchSuppliers,
    createSupplier,
    updateSupplier,
    deleteSupplier,
    setPage,
    setPageSize,
  } = useSuppliersStore();

  const [isDrawerVisible, setIsDrawerVisible] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [form] = Form.useForm();
  const [searchText, setSearchText] = useState("");

  useEffect(() => {
    fetchSuppliers();
  }, [fetchSuppliers]);

  const showDrawer = (supplier: Supplier | null) => {
    setEditingSupplier(supplier);
    setIsDrawerVisible(true);
    if (supplier) {
      form.setFieldsValue({
        ...supplier,
      });
    } else {
      form.resetFields();
    }
  };

  const onDrawerClose = () => {
    setIsDrawerVisible(false);
    setEditingSupplier(null);
    form.resetFields();
  };

  const onFinish = async (values: any) => {
    try {
      const formData: SupplierCreate = {
        ...values,
        is_active: values.is_active ?? true,
        attributes: values.attributes || {},
      };

      // 清理未定义的字段
      const cleanData: any = { ...formData };
      Object.keys(cleanData).forEach((key) => {
        if (
          cleanData[key] === undefined ||
          cleanData[key] === "" ||
          cleanData[key] === null
        ) {
          delete cleanData[key];
        }
      });

      // 确保必需字段存在
      if (!cleanData.name) {
        message.error("Supplier name is required");
        return;
      }

      // 删除前端不应该发送的系统字段
      delete cleanData.id;
      delete cleanData.created_at;
      delete cleanData.updated_at;

      console.log("准备发送的供应商数据:", cleanData);

      if (editingSupplier) {
        await updateSupplier(editingSupplier.id, cleanData);
      } else {
        await createSupplier(cleanData);
      }
      onDrawerClose();
    } catch (error) {
      console.error("保存供应商失败:", error);
    }
  };

  const handleEdit = (supplier: Supplier) => {
    showDrawer(supplier);
  };

  const handleDelete = (id: string) => {
    confirm({
      title: "确定要删除此供应商吗？",
      content: "删除后无法恢复",
      onOk: () => deleteSupplier(id),
    });
  };

  const handleSearch = () => {
    fetchSuppliers({ search: searchText || undefined });
  };

  const handleReset = () => {
    setSearchText("");
    fetchSuppliers();
  };

  const columns: TableProps<Supplier>["columns"] = [
    {
      title: "Name",
      dataIndex: "name",
      key: "name",
      sorter: true,
      render: (text: string) => <strong>{text}</strong>,
    },
    {
      title: "Contact Person",
      dataIndex: "contact_name",
      key: "contact_name",
      render: (text: string) => text || "-",
    },
    {
      title: "Email",
      dataIndex: "email",
      key: "email",
      render: (text: string) => text || "-",
    },
    {
      title: "Phone",
      dataIndex: "phone",
      key: "phone",
      render: (text: string) => text || "-",
    },
    {
      title: "Address",
      dataIndex: "address",
      key: "address",
      render: (text: string) =>
        text ? (text.length > 50 ? `${text.substring(0, 50)}...` : text) : "-",
    },
    {
      title: "Status",
      dataIndex: "is_active",
      key: "is_active",
      render: (is_active: boolean) => (
        <Switch checked={is_active} disabled size="small" />
      ),
    },
    {
      title: "Actions",
      key: "action",
      render: (_, record) => (
        <Space size="middle">
          <Button
            type="link"
            size="small"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
          >
            Edit
          </Button>
          <Button
            type="link"
            size="small"
            danger
            icon={<DeleteOutlined />}
            onClick={() => handleDelete(record.id)}
          >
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
      {/* 搜索和操作区域 */}
      <Card style={{ marginBottom: 16 }}>
        <Row gutter={16} align="middle">
          <Col flex="auto">
            <Input.Search
              placeholder="Search supplier name or contact"
              allowClear
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onSearch={handleSearch}
              style={{ maxWidth: 400 }}
            />
          </Col>
          <Col>
            <Space>
              <Button onClick={handleReset}>Reset</Button>
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => showDrawer(null)}
              >
                Add Supplier
              </Button>
            </Space>
          </Col>
        </Row>
      </Card>

      {/* 数据表格 */}
      <Table
        columns={columns}
        dataSource={suppliers}
        rowKey="id"
        loading={isLoading}
        pagination={false}
        size="middle"
      />

      {/* 分页 */}
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          marginTop: 16,
        }}
      >
        <Pagination
          current={pagination.current}
          total={pagination.total}
          pageSize={pagination.pageSize}
          showSizeChanger
          showQuickJumper
          showTotal={(total, range) =>
            `${range[0]}-${range[1]} of ${total} items`
          }
          onChange={(page, pageSize) => {
            if (pageSize !== pagination.pageSize) {
              setPageSize(pageSize);
            } else {
              setPage(page);
            }
          }}
        />
      </div>

      {/* 编辑/新增抽屉 */}
      <Drawer
        title={editingSupplier ? "Edit Supplier" : "Add Supplier"}
        width={600}
        onClose={onDrawerClose}
        open={isDrawerVisible}
        getContainer={false}
        extra={
          <Space>
            <Button onClick={onDrawerClose}>Cancel</Button>
            <Button type="primary" onClick={() => form.submit()}>
              Submit
            </Button>
          </Space>
        }
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={onFinish}
          initialValues={{ is_active: true }}
        >
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item
                name="name"
                label="Supplier Name"
                rules={[
                  { required: true, message: "Please enter supplier name!" },
                ]}
              >
                <Input placeholder="Enter supplier name" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="contact_name" label="Contact Person">
                <Input placeholder="Enter contact person" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="email"
                label="Email"
                rules={[
                  { type: "email", message: "Please enter a valid email!" },
                ]}
              >
                <Input placeholder="Enter email address" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="phone" label="Phone">
                <Input placeholder="Enter phone number" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="tax_id" label="Tax ID">
                <Input placeholder="Enter tax ID" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="address" label="Address">
                <TextArea rows={2} placeholder="Enter address" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="bank_name" label="Bank Name">
                <Input placeholder="Enter bank name" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="bank_account" label="Bank Account">
                <Input placeholder="Enter bank account" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="payment_terms" label="Payment Terms">
                <Input placeholder="Enter payment terms" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="notes" label="Notes">
                <TextArea rows={3} placeholder="Enter notes" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={24}>
              <Form.Item
                name="is_active"
                label="Active"
                valuePropName="checked"
              >
                <Switch />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Drawer>
    </div>
  );
});
