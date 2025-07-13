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
} from "antd";
import type { TableProps } from "antd";
import { useMoldsStore } from "../../stores/slice/useMoldsStore";
import { Mold } from "../../api/slice/mold/types";

const { Option } = Select;

export const Molds = memo(() => {
  const { molds, count, isLoading, error, fetchMolds } = useMoldsStore();
  const [isDrawerVisible, setIsDrawerVisible] = useState(false);
  const [editingMold, setEditingMold] = useState<Mold | null>(null);
  const [form] = Form.useForm();

  useEffect(() => {
    fetchMolds({ page: 1, size: 10 });
  }, [fetchMolds]);

  const handleTableChange = (pagination: any) => {
    fetchMolds({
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

  const onFinish = (values: any) => {
    console.log("Form values: ", values);
    // Here you would call the store action to create or update a mold
    onDrawerClose();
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
          <Button
            type="link"
            danger
            onClick={() => console.log("Delete", record.id)}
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
                name="mold_name"
                label="Mold Name"
                rules={[{ required: true, message: "Please enter mold name" }]}
              >
                <Input placeholder="Please enter mold name" />
              </Form.Item>
            </Col>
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
          </Row>
          <Row gutter={16}>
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
            <Col span={12}>
              <Form.Item name="location" label="Location">
                <Input placeholder="Please enter location" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Drawer>
    </div>
  );
});
