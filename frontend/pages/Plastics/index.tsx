import { useEffect, useState, memo, useCallback } from "react";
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
import { PlusOutlined } from "@ant-design/icons";
import { usePlasticsStore } from "../../stores/slice/usePlasticsStore";
import { Plastic } from "../../api/slice/plastic/types";
import {
  constrainedFormDrawerStyles,
  formOverlayTitleTextStyle,
  overlayActionButtonStyle,
} from "../../components/slice/modalViewport";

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
  const [searchText, setSearchText] = useState("");
  const [searchTimeout, setSearchTimeout] = useState<NodeJS.Timeout | null>(
    null,
  );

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
      title: "确定要删除此塑料吗？",
      content: "此操作无法撤销。",
      onOk: async () => {
        try {
          await deletePlastic(id);
        } catch (e) {
          // Error is already handled by the store
        }
      },
    });
  };

  const handleSearch = useCallback(() => {
    fetchPlastics({
      ...queryParams,
      material_code: searchText || undefined,
      material_name: searchText || undefined,
    });
  }, [searchText, queryParams, fetchPlastics]);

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
    fetchPlastics(queryParams);
  };

  const columns: TableProps<Plastic>["columns"] = [
    {
      title: "材料编码",
      dataIndex: "material_code",
      key: "material_code",
    },
    {
      title: "材料名称",
      dataIndex: "material_name",
      key: "material_name",
    },
    { title: "塑料类型", dataIndex: "plastic_type", key: "plastic_type" },
    { title: "状态", dataIndex: "status", key: "status" },
    { title: "单价", dataIndex: "unit_price", key: "unit_price" },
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
          <Col span={16}>
            <Input.Search
              placeholder="搜索材料编码或名称"
              allowClear
              value={searchText}
              onChange={(e) => handleSearchChange(e.target.value)}
              onSearch={handleSearch}
            />
          </Col>
          <Col span={8} style={{ textAlign: "right" }}>
            <Space>
              <Button onClick={handleReset}>重置</Button>
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => showDrawer(null)}
              >
                添加塑料
              </Button>
            </Space>
          </Col>
        </Row>
      </div>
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
        title={
          <div style={formOverlayTitleTextStyle}>
            {editingPlastic ? "编辑塑料" : "添加塑料"}
          </div>
        }
        width={720}
        onClose={onDrawerClose}
        open={isDrawerVisible}
        styles={constrainedFormDrawerStyles}
        getContainer={false}
        maskClosable={false}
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
              <Form.Item name="plastic_type" label="塑料类型">
                <Input placeholder="例如：PP, PE, ABS" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="color" label="颜色">
                <Input placeholder="请输入颜色" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="density" label="密度">
                <InputNumber
                  style={{ width: "100%" }}
                  placeholder="例如：0.9"
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="unit_price" label="单价">
                <InputNumber
                  style={{ width: "100%" }}
                  placeholder="例如：10.5"
                />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="material_standard" label="材料标准">
                <Input placeholder="请输入材料标准" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="status" label="状态">
                <Select placeholder="请选择状态">
                  <Option value="available">Available</Option>
                  <Option value="reserved">Reserved</Option>
                  <Option value="scrapped">Scrapped</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="notes" label="备注">
                <Input.TextArea rows={4} placeholder="附加说明" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Drawer>
    </div>
  );
});
