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
  Row,
  Col,
  Modal,
} from "antd";
import type { TableProps } from "antd";
import { useCustomerStore } from "../../stores/slice/useCustomerStore";
import { Customer } from "../../api/slice/customer/types";

const { confirm } = Modal;

export const Customers = memo(() => {
  const {
    customers,
    count,
    isLoading,
    error,
    fetchCustomers,
    createCustomer,
    updateCustomer,
    deleteCustomer,
    queryParams,
  } = useCustomerStore();
  const [isDrawerVisible, setIsDrawerVisible] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [form] = Form.useForm();

  useEffect(() => {
    fetchCustomers(queryParams);
  }, [fetchCustomers, queryParams]);

  const handleTableChange = (pagination: any) => {
    fetchCustomers({
      ...queryParams,
      page: pagination.current,
      size: pagination.pageSize,
    });
  };

  const showDrawer = (customer: Customer | null) => {
    setEditingCustomer(customer);
    if (customer) {
      form.setFieldsValue(customer);
    } else {
      form.resetFields();
    }
    setIsDrawerVisible(true);
  };

  const onDrawerClose = () => {
    setIsDrawerVisible(false);
    setEditingCustomer(null);
    form.resetFields();
  };

  const onFinish = async (values: any) => {
    try {
      if (editingCustomer) {
        await updateCustomer({ ...values, id: editingCustomer.id });
      } else {
        await createCustomer(values);
      }
      onDrawerClose();
    } catch (e) {
      // Error is already handled by the store
    }
  };

  const handleDelete = (id: string) => {
    confirm({
      title: "Are you sure you want to delete this customer?",
      content: "This action cannot be undone.",
      onOk: async () => {
        try {
          await deleteCustomer(id);
        } catch (e) {
          // Error is already handled by the store
        }
      },
    });
  };

  const columns: TableProps<Customer>["columns"] = [
    {
      title: "Name",
      dataIndex: "name",
      key: "name",
    },
    {
      title: "Contact Name",
      dataIndex: "contact_name",
      key: "contact_name",
    },
    {
      title: "Email",
      dataIndex: "email",
      key: "email",
    },
    {
      title: "Phone",
      dataIndex: "phone",
      key: "phone",
    },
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
        Create Customer
      </Button>
      <Spin spinning={isLoading}>
        <Table
          columns={columns}
          dataSource={customers}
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
        title={editingCustomer ? "Edit Customer" : "Create Customer"}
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
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="name"
                label="Customer Name"
                rules={[
                  { required: true, message: "Please enter customer name" },
                ]}
              >
                <Input placeholder="Please enter customer name" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="contact_name"
                label="Contact Name"
                rules={[
                  { required: true, message: "Please enter contact name" },
                ]}
              >
                <Input placeholder="Please enter contact name" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="email"
                label="Email"
                rules={[{ type: "email", message: "Invalid email format" }]}
              >
                <Input placeholder="Please enter email" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="phone" label="Phone">
                <Input placeholder="Please enter phone number" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="address" label="Address">
                <Input.TextArea rows={4} placeholder="Please enter address" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="notes" label="Notes">
                <Input.TextArea rows={4} placeholder="Please enter notes" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Drawer>
    </div>
  );
});
