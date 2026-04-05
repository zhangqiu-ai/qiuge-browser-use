import { useEffect, useState, memo, useCallback } from "react";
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
import {
  constrainedFormDrawerStyles,
  formOverlayTitleTextStyle,
  overlayActionButtonStyle,
} from "../../components/slice/modalViewport";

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
  const [searchTimeout, setSearchTimeout] = useState<NodeJS.Timeout | null>(
    null,
  );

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

  const handleSearch = useCallback(() => {
    const params: any = {};
    if (searchText) params.search = searchText;
    if (filterStatus) params.status = filterStatus;
    if (filterSteelType) params.steel_type = filterSteelType;
    fetchSteels(params);
  }, [searchText, filterStatus, filterSteelType, fetchSteels]);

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
    setFilterStatus(undefined);
    setFilterSteelType(undefined);
    fetchSteels();
  };

  const columns: TableProps<Steel>["columns"] = [
    {
      title: "材料编码",
      dataIndex: "material_code",
      key: "material_code",
      width: 120,
    },
    {
      title: "材料名称",
      dataIndex: "material_name",
      key: "material_name",
      width: 200,
    },
    {
      title: "钢材类型",
      dataIndex: "steel_type",
      key: "steel_type",
      width: 120,
      render: (steelType: string) =>
        steelType ? <Tag color="blue">{steelType}</Tag> : "-",
    },
    {
      title: "材质标准",
      dataIndex: "material_standard",
      key: "material_standard",
      width: 120,
    },
    {
      title: "密度",
      dataIndex: "density",
      key: "density",
      width: 100,
      render: (density: number) => (density ? `${density} g/cm³` : "-"),
    },
    {
      title: "单价",
      dataIndex: "unit_price",
      key: "unit_price",
      width: 120,
      render: (price: number) => (price ? `¥${price.toFixed(2)}` : "-"),
    },
    {
      title: "状态",
      dataIndex: "status",
      key: "status",
      width: 100,
      render: (status: string) => {
        const statusConfig: Record<string, { color: string; text: string }> = {
          available: { color: "green", text: "可用" },
          reserved: { color: "orange", text: "预留" },
          used: { color: "red", text: "已使用" },
          scrapped: { color: "gray", text: "报废" },
          maintenance: { color: "blue", text: "维护中" },
        };
        const config = statusConfig[status] || {
          color: "default",
          text: status,
        };
        return <Tag color={config.color}>{config.text}</Tag>;
      },
    },
    {
      title: "启用状态",
      dataIndex: "is_active",
      key: "is_active",
      width: 80,
      render: (isActive: boolean) => (
        <Tag color={isActive ? "green" : "red"}>{isActive ? "是" : "否"}</Tag>
      ),
    },
    {
      title: "操作",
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
            编辑
          </Button>
          <Button
            type="link"
            danger
            icon={<DeleteOutlined />}
            onClick={() => handleDelete(record.id)}
          >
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
          <Col span={8}>
            <Input
              placeholder="搜索材料编码或名称"
              value={searchText}
              onChange={(e) => handleSearchChange(e.target.value)}
              onPressEnter={handleSearch}
            />
          </Col>
          <Col span={4}>
            <Select
              placeholder="钢材类型"
              value={filterSteelType}
              onChange={(value) => {
                setFilterSteelType(value);
                setTimeout(handleSearch, 100);
              }}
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
              placeholder="状态"
              value={filterStatus}
              onChange={(value) => {
                setFilterStatus(value);
                setTimeout(handleSearch, 100);
              }}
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
          <Col span={8} style={{ textAlign: "right" }}>
            <Space>
              <Button type="primary" onClick={handleSearch}>
                搜索
              </Button>
              <Button onClick={handleReset}>重置</Button>
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => showDrawer(null)}
              >
                添加钢料
              </Button>
            </Space>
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
        title={
          <div style={formOverlayTitleTextStyle}>
            {editingSteel ? "编辑钢料" : "添加钢料"}
          </div>
        }
        width={600}
        onClose={onDrawerClose}
        open={isDrawerVisible}
        maskClosable={false}
        getContainer={false}
        styles={constrainedFormDrawerStyles}
        extra={
          <Space>
            <Button onClick={onDrawerClose} style={overlayActionButtonStyle}>
              取消
            </Button>
            <Button
              onClick={() => form.submit()}
              type="primary"
              style={overlayActionButtonStyle}
            >
              提交
            </Button>
          </Space>
        }
      >
        <Form layout="vertical" form={form} onFinish={onFinish}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="material_code"
                label="材料编码"
                rules={[{ required: true, message: "请输入材料编码" }]}
              >
                <Input placeholder="请输入材料编码" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="material_name"
                label="材料名称"
                rules={[{ required: true, message: "请输入材料名称" }]}
              >
                <Input placeholder="请输入材料名称" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="steel_type" label="钢材类型">
                <Select
                  placeholder="选择或输入钢材类型"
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
              <Form.Item name="material_standard" label="材质标准">
                <Input placeholder="请输入材质标准" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="density" label="密度 (g/cm³)">
                <InputNumber
                  placeholder="请输入密度"
                  style={{ width: "100%" }}
                  min={0}
                  step={0.01}
                  precision={2}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="unit_price" label="单价 (¥)">
                <InputNumber
                  placeholder="请输入单价"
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
              <Form.Item name="surface_treatment" label="表面处理">
                <Input placeholder="请输入表面处理方式" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="status" label="状态" initialValue="available">
                <Select placeholder="请选择状态" allowClear>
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
              <Form.Item name="supplier_id" label="供应商">
                <Select
                  placeholder="请选择供应商"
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
              <Form.Item name="notes" label="备注">
                <TextArea rows={3} placeholder="请输入备注信息" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="is_active"
                label="启用状态"
                valuePropName="checked"
                initialValue={true}
              >
                <Switch checkedChildren="启用" unCheckedChildren="停用" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Drawer>
    </div>
  );
});
