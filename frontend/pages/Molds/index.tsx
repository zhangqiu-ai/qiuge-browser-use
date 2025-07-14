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
} from "antd";
import type { TableProps } from "antd";
import { useMoldsStore } from "../../stores/slice/useMoldsStore";
import { useCustomerStore } from "../../stores/slice/useCustomerStore";
import { Mold } from "../../api/slice/mold/types";

const { Option } = Select;
const { confirm } = Modal;

export const Molds = memo(() => {
  const {
    molds,
    count,
    isLoading,
    error,
    fetchMolds,
    createMold,
    updateMold,
    deleteMold,
    queryParams,
  } = useMoldsStore();
  const { customers, fetchCustomers } = useCustomerStore();
  const [isDrawerVisible, setIsDrawerVisible] = useState(false);
  const [editingMold, setEditingMold] = useState<Mold | null>(null);
  const [form] = Form.useForm();

  useEffect(() => {
    fetchMolds(queryParams);
    fetchCustomers({ page: 1, size: 999 });
  }, [fetchMolds, fetchCustomers, queryParams]);

  const handleTableChange = (pagination: any) => {
    fetchMolds({
      ...queryParams,
      page: pagination.current,
      size: pagination.pageSize,
    });
  };

  const showDrawer = (mold: Mold | null) => {
    setEditingMold(mold);
    if (mold) {
      form.setFieldsValue(mold);
    } else {
      form.resetFields();
    }
    setIsDrawerVisible(true);
  };

  const onDrawerClose = () => {
    setIsDrawerVisible(false);
    setEditingMold(null);
    form.resetFields();
  };

  const onFinish = async (values: any) => {
    try {
      if (editingMold) {
        await updateMold({ ...values, id: editingMold.id });
      } else {
        await createMold(values);
      }
      onDrawerClose();
    } catch (e) {
      // Error is already handled and displayed by the store
    }
  };

  const handleDelete = (id: string) => {
    confirm({
      title: "Are you sure you want to delete this mold?",
      content: "This action cannot be undone.",
      onOk: async () => {
        try {
          await deleteMold(id);
        } catch (e) {
          // Error is already handled and displayed by the store
        }
      },
    });
  };

  const columns: TableProps<Mold>["columns"] = [
    {
      title: "Mold Number",
      dataIndex: "mold_number",
      key: "mold_number",
    },
    {
      title: "Mold Name",
      dataIndex: "mold_name",
      key: "mold_name",
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
    },
    {
      title: "Location",
      dataIndex: "location",
      key: "location",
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
        Create Mold
      </Button>
      <Spin spinning={isLoading}>
        <Table
          columns={columns}
          dataSource={molds}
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
        title={editingMold ? "Edit Mold" : "Create Mold"}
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
                name="mold_name"
                label="Mold Name"
                rules={[{ required: true, message: "Please enter mold name" }]}
              >
                <Input placeholder="Please enter mold name" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="mold_number"
                label="Mold Number"
                rules={[
                  { required: true, message: "Please enter mold number" },
                ]}
              >
                <Input placeholder="Please enter mold number" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="status"
                label="Status"
                rules={[{ required: true, message: "Please select a status" }]}
              >
                <Select placeholder="Please select a status">
                  <Option value="planning">Planning</Option>
                  <Option value="in_progress">In Progress</Option>
                  <Option value="in_use">In Use</Option>
                  <Option value="maintenance">Maintenance</Option>
                  <Option value="retired">Retired</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="location" label="Location">
                <Input placeholder="Please enter location" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="mold_type" label="Mold Type">
                <Input placeholder="e.g., Injection Mold" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="cavity_number" label="Cavity Number">
                <Input type="number" placeholder="e.g., 4" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="mold_material" label="Mold Material">
                <Input placeholder="e.g., P20, H13" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="mold_size" label="Mold Size">
                <Input placeholder="e.g., 500x300x400 mm" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="notes" label="Notes">
                <Input.TextArea rows={4} placeholder="Additional notes" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Drawer>
    </div>
  );
});
