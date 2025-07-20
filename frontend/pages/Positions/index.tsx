export { PositionsManagement } from "./PositionsManagement";
export { PositionTypesManagement } from "./PositionTypesManagement";

// 保持原有的完整Positions组件导出作为后向兼容
import { useEffect, useState, memo } from "react";
import {
  Tabs,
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
  Select,
  Tag,
  Switch,
  InputNumber,
} from "antd";
import type { TableProps } from "antd";
import { PlusOutlined, EditOutlined, DeleteOutlined } from "@ant-design/icons";
import { usePositionsStore } from "../../stores/slice/usePositionsStore";
import { usePositionTypesStore } from "../../stores/slice/usePositionTypesStore";
import type { Position, PositionCreate } from "../../api/slice/position/types";
import type {
  PositionType,
  PositionTypeCreate,
} from "../../api/slice/position-type/types";

const { confirm } = Modal;
const { TabPane } = Tabs;
const { TextArea } = Input;

// 职务管理组件
const PositionsTab = memo(() => {
  const {
    positions,
    isLoading,
    error,
    pagination,
    fetchPositions,
    createPosition,
    updatePosition,
    deletePosition,
    setPage,
    setPageSize,
  } = usePositionsStore();

  const { positionTypes, fetchPositionTypes } = usePositionTypesStore();

  const [isDrawerVisible, setIsDrawerVisible] = useState(false);
  const [editingPosition, setEditingPosition] = useState<Position | null>(null);
  const [form] = Form.useForm();

  useEffect(() => {
    fetchPositions();
    fetchPositionTypes();
  }, [fetchPositions, fetchPositionTypes]);

  const showDrawer = (position: Position | null) => {
    setEditingPosition(position);
    if (position) {
      form.setFieldsValue({
        ...position,
        responsibilities: position.responsibilities?.join("\n") || "",
        requirements: position.requirements?.join("\n") || "",
      });
    } else {
      form.resetFields();
    }
    setIsDrawerVisible(true);
  };

  const onDrawerClose = () => {
    setIsDrawerVisible(false);
    setEditingPosition(null);
    form.resetFields();
  };

  const onFinish = async (values: any) => {
    try {
      const formData: PositionCreate = {
        ...values,
        responsibilities: values.responsibilities
          ? values.responsibilities
              .split("\n")
              .filter((item: string) => item.trim())
          : [],
        requirements: values.requirements
          ? values.requirements
              .split("\n")
              .filter((item: string) => item.trim())
          : [],
      };

      if (editingPosition) {
        await updatePosition(editingPosition.id, formData);
      } else {
        await createPosition(formData);
      }
      onDrawerClose();
    } catch (error) {
      console.error("Error saving position:", error);
    }
  };

  const handleDelete = (id: string) => {
    confirm({
      title: "Are you sure you want to delete this position?",
      content: "This action cannot be undone.",
      okText: "Yes",
      okType: "danger",
      cancelText: "No",
      onOk() {
        deletePosition(id);
      },
    });
  };

  const columns: TableProps<Position>["columns"] = [
    {
      title: "Name",
      dataIndex: "name",
      key: "name",
    },
    {
      title: "Type",
      dataIndex: "type_id",
      key: "type_id",
      render: (typeId: string) => {
        const type = positionTypes.find((t) => t.id === typeId);
        return type ? <Tag color="blue">{type.name}</Tag> : <Tag>Unknown</Tag>;
      },
    },
    {
      title: "Department",
      dataIndex: "department",
      key: "department",
    },
    {
      title: "Status",
      dataIndex: "is_active",
      key: "is_active",
      render: (isActive: boolean) => (
        <Tag color={isActive ? "green" : "red"}>
          {isActive ? "Active" : "Inactive"}
        </Tag>
      ),
    },
    {
      title: "Actions",
      key: "actions",
      render: (_, record) => (
        <Space size="middle">
          <Button
            type="link"
            icon={<EditOutlined />}
            onClick={() => showDrawer(record)}
          >
            Edit
          </Button>
          <Button
            type="link"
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
    <div>
      <div style={{ marginBottom: 16 }}>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => showDrawer(null)}
        >
          Add Position
        </Button>
      </div>

      <Table
        columns={columns}
        dataSource={positions}
        loading={isLoading}
        rowKey="id"
        pagination={{
          current: pagination.current,
          pageSize: pagination.pageSize,
          total: pagination.total,
          showSizeChanger: true,
          showQuickJumper: true,
          onChange: setPage,
          onShowSizeChange: (size) => setPageSize(size),
        }}
      />

      <Drawer
        title={editingPosition ? "Edit Position" : "Add Position"}
        width={600}
        onClose={onDrawerClose}
        open={isDrawerVisible}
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
                label="Position Name"
                rules={[
                  { required: true, message: "Please enter position name" },
                ]}
              >
                <Input placeholder="Please enter position name" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="type_id"
                label="Position Type"
                rules={[
                  { required: true, message: "Please select position type" },
                ]}
              >
                <Select placeholder="Please select position type">
                  {positionTypes.map((type) => (
                    <Select.Option key={type.id} value={type.id}>
                      {type.name}
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="department" label="Department">
                <Input placeholder="Please enter department" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="is_active"
                label="Status"
                valuePropName="checked"
                initialValue={true}
              >
                <Switch checkedChildren="Active" unCheckedChildren="Inactive" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="description" label="Description">
                <TextArea rows={3} placeholder="Please enter description" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="responsibilities"
                label="Responsibilities (one per line)"
              >
                <TextArea
                  rows={4}
                  placeholder="Enter responsibilities, one per line"
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="requirements"
                label="Requirements (one per line)"
              >
                <TextArea
                  rows={4}
                  placeholder="Enter requirements, one per line"
                />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="notes" label="Notes">
                <TextArea rows={2} placeholder="Please enter notes" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Drawer>
    </div>
  );
});

// 职务类型管理组件
const PositionTypesTab = memo(() => {
  const {
    positionTypes,
    isLoading,
    error,
    pagination,
    fetchPositionTypes,
    createPositionType,
    updatePositionType,
    deletePositionType,
    initializePositionTypes,
    setPage,
    setPageSize,
  } = usePositionTypesStore();

  const [isDrawerVisible, setIsDrawerVisible] = useState(false);
  const [editingPositionType, setEditingPositionType] =
    useState<PositionType | null>(null);
  const [form] = Form.useForm();

  useEffect(() => {
    fetchPositionTypes();
  }, [fetchPositionTypes]);

  const showDrawer = (positionType: PositionType | null) => {
    setEditingPositionType(positionType);
    if (positionType) {
      form.setFieldsValue(positionType);
    } else {
      form.resetFields();
    }
    setIsDrawerVisible(true);
  };

  const onDrawerClose = () => {
    setIsDrawerVisible(false);
    setEditingPositionType(null);
    form.resetFields();
  };

  const onFinish = async (values: PositionTypeCreate) => {
    try {
      if (editingPositionType) {
        await updatePositionType(editingPositionType.id, values);
      } else {
        await createPositionType(values);
      }
      onDrawerClose();
    } catch (error) {
      console.error("Error saving position type:", error);
    }
  };

  const handleDelete = (id: string) => {
    confirm({
      title: "Are you sure you want to delete this position type?",
      content: "This action cannot be undone.",
      okText: "Yes",
      okType: "danger",
      cancelText: "No",
      onOk() {
        deletePositionType(id);
      },
    });
  };

  const handleInitialize = () => {
    confirm({
      title: "Initialize system position types?",
      content: "This will create default position types if they don't exist.",
      okText: "Yes",
      cancelText: "No",
      onOk() {
        initializePositionTypes();
      },
    });
  };

  const columns: TableProps<PositionType>["columns"] = [
    {
      title: "Code",
      dataIndex: "code",
      key: "code",
    },
    {
      title: "Name",
      dataIndex: "name",
      key: "name",
    },
    {
      title: "Category",
      dataIndex: "category",
      key: "category",
      render: (category: string) => <Tag color="blue">{category}</Tag>,
    },
    {
      title: "System",
      dataIndex: "is_system",
      key: "is_system",
      render: (isSystem: boolean) => (
        <Tag color={isSystem ? "orange" : "default"}>
          {isSystem ? "System" : "Custom"}
        </Tag>
      ),
    },
    {
      title: "Status",
      dataIndex: "is_active",
      key: "is_active",
      render: (isActive: boolean) => (
        <Tag color={isActive ? "green" : "red"}>
          {isActive ? "Active" : "Inactive"}
        </Tag>
      ),
    },
    {
      title: "Sort Order",
      dataIndex: "sort_order",
      key: "sort_order",
    },
    {
      title: "Actions",
      key: "actions",
      render: (_, record) => (
        <Space size="middle">
          <Button
            type="link"
            icon={<EditOutlined />}
            onClick={() => showDrawer(record)}
            disabled={record.is_system}
          >
            Edit
          </Button>
          <Button
            type="link"
            danger
            icon={<DeleteOutlined />}
            onClick={() => handleDelete(record.id)}
            disabled={record.is_system}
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
    <div>
      <div style={{ marginBottom: 16 }}>
        <Space>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => showDrawer(null)}
          >
            Add Position Type
          </Button>
          <Button onClick={handleInitialize}>Initialize System Types</Button>
        </Space>
      </div>

      <Table
        columns={columns}
        dataSource={positionTypes}
        loading={isLoading}
        rowKey="id"
        pagination={{
          current: pagination.current,
          pageSize: pagination.pageSize,
          total: pagination.total,
          showSizeChanger: true,
          showQuickJumper: true,
          onChange: setPage,
          onShowSizeChange: (size) => setPageSize(size),
        }}
      />

      <Drawer
        title={editingPositionType ? "Edit Position Type" : "Add Position Type"}
        width={500}
        onClose={onDrawerClose}
        open={isDrawerVisible}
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
                name="code"
                label="Code"
                rules={[{ required: true, message: "Please enter code" }]}
              >
                <Input placeholder="Please enter code" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="name"
                label="Name"
                rules={[{ required: true, message: "Please enter name" }]}
              >
                <Input placeholder="Please enter name" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="category"
                label="Category"
                rules={[{ required: true, message: "Please enter category" }]}
              >
                <Select placeholder="Please select category">
                  <Select.Option value="technical">Technical</Select.Option>
                  <Select.Option value="management">Management</Select.Option>
                  <Select.Option value="sales">Sales</Select.Option>
                  <Select.Option value="logistics">Logistics</Select.Option>
                  <Select.Option value="finance">Finance</Select.Option>
                  <Select.Option value="other">Other</Select.Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="sort_order" label="Sort Order" initialValue={0}>
                <InputNumber
                  min={0}
                  placeholder="Sort order"
                  style={{ width: "100%" }}
                />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="description" label="Description">
                <TextArea rows={3} placeholder="Please enter description" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="is_active"
                label="Status"
                valuePropName="checked"
                initialValue={true}
              >
                <Switch checkedChildren="Active" unCheckedChildren="Inactive" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="is_system"
                label="System Type"
                valuePropName="checked"
                initialValue={false}
              >
                <Switch checkedChildren="System" unCheckedChildren="Custom" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Drawer>
    </div>
  );
});

// 主组件
export const Positions = memo(() => {
  return (
    <div style={{ padding: 24 }}>
      <Tabs defaultActiveKey="positions" type="card">
        <TabPane tab="Positions" key="positions">
          <PositionsTab />
        </TabPane>
        <TabPane tab="Position Types" key="position-types">
          <PositionTypesTab />
        </TabPane>
      </Tabs>
    </div>
  );
});
