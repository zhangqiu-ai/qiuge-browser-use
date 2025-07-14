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
} from "antd";
import type { TableProps } from "antd";
import { usePlasticsStore } from "../../stores/slice/usePlasticsStore";
import { Plastic } from "../../api/slice/plastic/types";

const { Option } = Select;
const { confirm } = Modal;

export const Plastics = memo(() => {
  const {
    plastics,
    count,
    isLoading,
    error,
    fetchPlastics,
    createPlastic,
    updatePlastic,
    deletePlastic,
    queryParams,
  } = usePlasticsStore();
  const [isDrawerVisible, setIsDrawerVisible] = useState(false);
  const [editingPlastic, setEditingPlastic] = useState<Plastic | null>(null);
  const [form] = Form.useForm();

  useEffect(() => {
    fetchPlastics(queryParams);
  }, [fetchPlastics, queryParams]);

  const handleTableChange = (pagination: any) => {
    fetchPlastics({
      ...queryParams,
      page: pagination.current,
      size: pagination.pageSize,
    });
  };

  const showDrawer = (plastic: Plastic | null) => {
    setEditingPlastic(plastic);
    if (plastic) {
      form.setFieldsValue(plastic);
    } else {
      form.resetFields();
    }
    setIsDrawerVisible(true);
  };

  const onDrawerClose = () => {
    setIsDrawerVisible(false);
    setEditingPlastic(null);
    form.resetFields();
  };

  const onFinish = async (values: any) => {
    try {
      if (editingPlastic) {
        await updatePlastic({ ...values, id: editingPlastic.id });
      } else {
        await createPlastic(values);
      }
      onDrawerClose();
    } catch (e) {
      // Error is already handled by the store
    }
  };

  const handleDelete = (id: string) => {
    confirm({
      title: "Are you sure you want to delete this plastic?",
      content: "This action cannot be undone.",
      onOk: async () => {
        try {
          await deletePlastic(id);
        } catch (e) {
          // Error is already handled by the store
        }
      },
    });
  };

  const columns: TableProps<Plastic>["columns"] = [
    {
      title: "Material Code",
      dataIndex: "material_code",
      key: "material_code",
    },
    {
      title: "Material Name",
      dataIndex: "material_name",
      key: "material_name",
    },
    { title: "Plastic Type", dataIndex: "plastic_type", key: "plastic_type" },
    { title: "Status", dataIndex: "status", key: "status" },
    { title: "Unit Price", dataIndex: "unit_price", key: "unit_price" },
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
        Create Plastic
      </Button>
      <Spin spinning={isLoading}>
        <Table
          columns={columns}
          dataSource={plastics}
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
        title={editingPlastic ? "Edit Plastic" : "Create Plastic"}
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
                name="material_code"
                label="Material Code"
                rules={[
                  { required: true, message: "Please enter material code" },
                ]}
              >
                <Input placeholder="Please enter material code" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="material_name"
                label="Material Name"
                rules={[
                  { required: true, message: "Please enter material name" },
                ]}
              >
                <Input placeholder="Please enter material name" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="plastic_type" label="Plastic Type">
                <Input placeholder="e.g., PP, PE, ABS" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="color" label="Color">
                <Input placeholder="Please enter color" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="density" label="Density">
                <InputNumber
                  style={{ width: "100%" }}
                  placeholder="e.g., 0.9"
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="unit_price" label="Unit Price">
                <InputNumber
                  style={{ width: "100%" }}
                  placeholder="e.g., 10.5"
                />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="material_standard" label="Material Standard">
                <Input placeholder="Please enter material standard" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="status" label="Status">
                <Select placeholder="Please select a status">
                  <Option value="available">Available</Option>
                  <Option value="reserved">Reserved</Option>
                  <Option value="scrapped">Scrapped</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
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
