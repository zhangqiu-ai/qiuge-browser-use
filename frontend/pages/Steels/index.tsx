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
  Select,
  Tag,
  Switch,
  InputNumber,
  message,
} from "antd";
import type { TableProps } from "antd";
import { PlusOutlined, EditOutlined, DeleteOutlined } from "@ant-design/icons";
import { useSteelsStore } from "../../stores/slice/useSteelsStore";
import type { Steel, SteelCreate } from "../../api/slice/steel/types";

const { confirm } = Modal;
const { TextArea } = Input;

export const Steels = memo(() => {
  const {
    steels,
    isLoading,
    error,
    pagination,
    steelTypes,
    steelStatuses,
    suppliers,
    isLoadingTypes,
    isLoadingStatuses,
    isLoadingSuppliers,
    fetchSteels,
    createSteel,
    updateSteel,
    deleteSteel,
    fetchSteelTypes,
    fetchSteelStatuses,
    fetchSuppliers,
    setPage,
    setPageSize,
  } = useSteelsStore();

  const [isDrawerVisible, setIsDrawerVisible] = useState(false);
  const [editingSteel, setEditingSteel] = useState<Steel | null>(null);
  const [form] = Form.useForm();
  const [searchText, setSearchText] = useState("");
  const [filterStatus, setFilterStatus] = useState<string | undefined>();
  const [filterSteelType, setFilterSteelType] = useState<string | undefined>();

  useEffect(() => {
    fetchSteels();
    fetchSteelTypes();
    fetchSteelStatuses();
    fetchSuppliers();
  }, [fetchSteels, fetchSteelTypes, fetchSteelStatuses, fetchSuppliers]);

  const showDrawer = (steel: Steel | null) => {
    setEditingSteel(steel);
    if (steel) {
      form.setFieldsValue({
        ...steel,
        unit_price: steel.unit_price ? Number(steel.unit_price) : undefined,
        density: steel.density ? Number(steel.density) : undefined,
      });
    } else {
      form.resetFields();
      // 设置新建时的默认值
      form.setFieldsValue({
        is_active: true,
        status: "available",
      });
    }
    setIsDrawerVisible(true);
  };

  const onDrawerClose = () => {
    setIsDrawerVisible(false);
    setEditingSteel(null);
    form.resetFields();
  };

  const onFinish = async (values: any) => {
    try {
      const formData: SteelCreate = {
        ...values,
        is_active: values.is_active ?? true,
        status: values.status || "available", // 设置默认状态
        attributes: values.attributes || {}, // 确保attributes字段存在
        // 确保数字字段的正确类型
        density: values.density ? Number(values.density) : undefined,
        unit_price: values.unit_price ? Number(values.unit_price) : undefined,
        // 处理steel_type字段：如果是数组，取第一个元素
        steel_type: Array.isArray(values.steel_type)
          ? values.steel_type[0]
          : values.steel_type,
      };

      // 清理未定义的字段和前端不应该发送的字段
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
      if (!cleanData.material_code || !cleanData.material_name) {
        message.error("Material code and name are required");
        return;
      }

      // 删除前端不应该发送的系统字段
      delete cleanData.id;
      delete cleanData.created_at;
      delete cleanData.updated_at;

      console.log("准备发送的数据:", cleanData);

      if (editingSteel) {
        await updateSteel(editingSteel.id, cleanData);
      } else {
        await createSteel(cleanData);
      }
      onDrawerClose();
    } catch (error) {
      console.error("Error saving steel:", error);
    }
  };

  const handleDelete = (id: string) => {
    confirm({
      title: "Are you sure you want to delete this steel?",
      content: "This action cannot be undone.",
      okText: "Yes",
      okType: "danger",
      cancelText: "No",
      onOk() {
        deleteSteel(id);
      },
    });
  };

  const handleSearch = () => {
    const params: any = {};
    if (searchText) params.search = searchText;
    if (filterStatus) params.status = filterStatus;
    if (filterSteelType) params.steel_type = filterSteelType;
    fetchSteels(params);
  };

  const handleReset = () => {
    setSearchText("");
    setFilterStatus(undefined);
    setFilterSteelType(undefined);
    fetchSteels();
  };

  const columns: TableProps<Steel>["columns"] = [
    {
      title: "Material Code",
      dataIndex: "material_code",
      key: "material_code",
      width: 120,
    },
    {
      title: "Material Name",
      dataIndex: "material_name",
      key: "material_name",
      width: 200,
    },
    {
      title: "Steel Type",
      dataIndex: "steel_type",
      key: "steel_type",
      width: 120,
      render: (steelType: string) =>
        steelType ? <Tag color="blue">{steelType}</Tag> : "-",
    },
    {
      title: "Standard",
      dataIndex: "material_standard",
      key: "material_standard",
      width: 120,
    },
    {
      title: "Density",
      dataIndex: "density",
      key: "density",
      width: 100,
      render: (density: number) => (density ? `${density} g/cm³` : "-"),
    },
    {
      title: "Unit Price",
      dataIndex: "unit_price",
      key: "unit_price",
      width: 120,
      render: (price: number) => (price ? `¥${price.toFixed(2)}` : "-"),
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      width: 100,
      render: (status: string) => {
        const statusConfig: Record<string, { color: string; text: string }> = {
          available: { color: "green", text: "Available" },
          reserved: { color: "orange", text: "Reserved" },
          used: { color: "red", text: "Used" },
          scrapped: { color: "gray", text: "Scrapped" },
          maintenance: { color: "blue", text: "Maintenance" },
        };
        const config = statusConfig[status] || {
          color: "default",
          text: status,
        };
        return <Tag color={config.color}>{config.text}</Tag>;
      },
    },
    {
      title: "Active",
      dataIndex: "is_active",
      key: "is_active",
      width: 80,
      render: (isActive: boolean) => (
        <Tag color={isActive ? "green" : "red"}>{isActive ? "Yes" : "No"}</Tag>
      ),
    },
    {
      title: "Actions",
      key: "actions",
      width: 150,
      fixed: "right",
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
    <div style={{ padding: 24 }}>
      {/* Search and Filter */}
      <div
        style={{
          marginBottom: 16,
          background: "#fafafa",
          padding: 16,
          borderRadius: 6,
        }}
      >
        <Row gutter={16} align="middle">
          <Col span={6}>
            <Input
              placeholder="Search material code or name"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onPressEnter={handleSearch}
            />
          </Col>
          <Col span={4}>
            <Select
              placeholder="Steel Type"
              value={filterSteelType}
              onChange={setFilterSteelType}
              allowClear
              loading={isLoadingTypes}
              style={{ width: "100%" }}
            >
              {steelTypes.map((type) => (
                <Select.Option key={type} value={type}>
                  {type}
                </Select.Option>
              ))}
            </Select>
          </Col>
          <Col span={4}>
            <Select
              placeholder="Status"
              value={filterStatus}
              onChange={setFilterStatus}
              allowClear
              loading={isLoadingStatuses}
              style={{ width: "100%" }}
            >
              {steelStatuses.map((status) => (
                <Select.Option key={status.value} value={status.value}>
                  {status.label}
                </Select.Option>
              ))}
            </Select>
          </Col>
          <Col span={6}>
            <Space>
              <Button type="primary" onClick={handleSearch}>
                Search
              </Button>
              <Button onClick={handleReset}>Reset</Button>
            </Space>
          </Col>
          <Col span={4} style={{ textAlign: "right" }}>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => showDrawer(null)}
            >
              Add Steel
            </Button>
          </Col>
        </Row>
      </div>

      <Table
        columns={columns}
        dataSource={steels}
        loading={isLoading}
        rowKey="id"
        scroll={{ x: 1200 }}
        pagination={{
          current: pagination.current,
          pageSize: pagination.pageSize,
          total: pagination.total,
          showSizeChanger: true,
          showQuickJumper: true,
          showTotal: (total, range) =>
            `${range[0]}-${range[1]} of ${total} items`,
          onChange: setPage,
          onShowSizeChange: (size) => setPageSize(size),
        }}
      />

      <Drawer
        title={editingSteel ? "Edit Steel" : "Add Steel"}
        width={600}
        onClose={onDrawerClose}
        open={isDrawerVisible}
        maskClosable={false}
        getContainer={false}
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
                <Input placeholder="Enter material code" />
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
                <Input placeholder="Enter material name" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="steel_type" label="Steel Type">
                <Select
                  placeholder="Select or enter steel type"
                  allowClear
                  showSearch
                  mode="tags"
                  maxTagCount={1}
                  filterOption={false}
                  tokenSeparators={[","]}
                >
                  {steelTypes.map((type) => (
                    <Select.Option key={type} value={type}>
                      {type}
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="material_standard" label="Material Standard">
                <Input placeholder="Enter material standard" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="density" label="Density (g/cm³)">
                <InputNumber
                  placeholder="Enter density"
                  style={{ width: "100%" }}
                  min={0}
                  step={0.01}
                  precision={2}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="unit_price" label="Unit Price (¥)">
                <InputNumber
                  placeholder="Enter unit price"
                  style={{ width: "100%" }}
                  min={0}
                  step={0.01}
                  precision={2}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="surface_treatment" label="Surface Treatment">
                <Input placeholder="Enter surface treatment" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="status" label="Status" initialValue="available">
                <Select placeholder="Select status" allowClear>
                  {steelStatuses.map((status) => (
                    <Select.Option key={status.value} value={status.value}>
                      {status.label}
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="supplier_id" label="Supplier">
                <Select
                  placeholder="Select supplier"
                  allowClear
                  showSearch
                  loading={isLoadingSuppliers}
                  filterOption={(input, option) =>
                    (option?.children as unknown as string)
                      ?.toLowerCase()
                      .includes(input.toLowerCase())
                  }
                >
                  {suppliers.map((supplier) => (
                    <Select.Option key={supplier.id} value={supplier.id}>
                      {supplier.name}
                    </Select.Option>
                  ))}
                </Select>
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
            <Col span={12}>
              <Form.Item
                name="is_active"
                label="Active"
                valuePropName="checked"
                initialValue={true}
              >
                <Switch checkedChildren="Active" unCheckedChildren="Inactive" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Drawer>
    </div>
  );
});
