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
  Upload,
  Image,
} from "antd";
import type { TableProps } from "antd";
import {
  PlusOutlined,
  UploadOutlined,
  DeleteOutlined,
} from "@ant-design/icons";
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
  const [searchText, setSearchText] = useState("");
  const [searchTimeout, setSearchTimeout] = useState<NodeJS.Timeout | null>(
    null,
  );
  const [imageUrl, setImageUrl] = useState<string | null>(null);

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
      // 设置图片预览
      if (mold.image_data) {
        setImageUrl(`data:image/jpeg;base64,${mold.image_data}`);
      } else {
        setImageUrl(null);
      }
    } else {
      form.resetFields();
      setImageUrl(null);
    }
    setIsDrawerVisible(true);
  };

  const onDrawerClose = () => {
    setIsDrawerVisible(false);
    setEditingMold(null);
    form.resetFields();
    setImageUrl(null);
  };

  const onFinish = async (values: any) => {
    try {
      // 处理图片数据
      let imageData = null;
      if (imageUrl && imageUrl.startsWith("data:")) {
        // 从 base64 数据 URL 中提取 base64 字符串
        imageData = imageUrl.split(",")[1];
      }

      const submitData = {
        ...values,
        image_data: imageData,
      };

      if (editingMold) {
        await updateMold({ ...submitData, id: editingMold.id });
      } else {
        await createMold(submitData);
      }
      onDrawerClose();
    } catch (e) {
      // Error is already handled and displayed by the store
    }
  };

  // 处理图片上传
  const handleImageUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      setImageUrl(result);
      form.setFieldsValue({ image_data: result.split(",")[1] });
    };
    reader.readAsDataURL(file);
    return false; // 阻止默认上传行为
  };

  // 删除图片
  const handleRemoveImage = () => {
    setImageUrl(null);
    form.setFieldsValue({ image_data: null });
  };

  const handleDelete = (id: string) => {
    confirm({
      title: "确定要删除此模具吗？",
      content: "此操作无法撤销。",
      onOk: async () => {
        try {
          await deleteMold(id);
        } catch (e) {
          // Error is already handled and displayed by the store
        }
      },
    });
  };

  const handleSearch = useCallback(() => {
    fetchMolds({
      ...queryParams,
      q: searchText || undefined,
    });
  }, [searchText, queryParams, fetchMolds]);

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
    fetchMolds(queryParams);
  };

  const columns: TableProps<Mold>["columns"] = [
    {
      title: "模具编号",
      dataIndex: "mold_number",
      key: "mold_number",
    },
    {
      title: "模具名称",
      dataIndex: "mold_name",
      key: "mold_name",
    },
    {
      title: "状态",
      dataIndex: "status",
      key: "status",
    },
    {
      title: "位置",
      dataIndex: "location",
      key: "location",
    },
    {
      title: "模具图片",
      key: "image",
      render: (_, record) =>
        record.image_data ? (
          <Image
            width={50}
            height={50}
            src={`data:image/jpeg;base64,${record.image_data}`}
            style={{ objectFit: "cover", borderRadius: 4 }}
            fallback="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAMIAAADDCAYAAADQvc6UAAABRWlDQ1BJQ0MgUHJvZmlsZQAAKJFjYGASSSwoyGFhYGDIzSspCnJ3UoiIjFJgf8LAwSDCIMogwMCcmFxc4BgQ4ANUwgCjUcG3awyMIPqyLsis7PPOq3QdDFcvjV3jOD1boQVTPQrgSkktTgbSf4A4LbmgqISBgTEFyFYuLykAsTuAbJEioKOA7DkgdjqEvQHEToKwj4DVhAQ5A9k3gGyB5IxEoBmML4BsnSQk8XQkNtReEOBxcfXxUQg1Mjc0dyHgXNJBSWpFCYh2zi+oLMpMzyhRcASGUqqCZ16yno6CkYGRAQMDKMwhqj/fAIcloxgHQqxAjIHBEugw5sUIsSQpBobtQPdLciLEVJYzMPBHMDBsayhILEqEO4DxG0txmrERhM29nYGBddr//5/DGRjYNRkY/l7////39v///y4Dmn+LgeHANwDrkl1AuO+pmgAAADhlWElmTU0AKgAAAAgAAYdpAAQAAAABAAAAGgAAAAAAAqACAAQAAAABAAAAwqADAAQAAAABAAAAwwAAAAD9b/HnAAAHlklEQVR4Ae3dP3Ik1RnG4W+FgYxN"
          />
        ) : (
          <span style={{ color: "#999" }}>无图片</span>
        ),
    },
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
              placeholder="搜索模具编号或名称"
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
                添加模具
              </Button>
            </Space>
          </Col>
        </Row>
      </div>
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
        title={editingMold ? "编辑模具" : "添加模具"}
        width={720}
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
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="customer_id"
                label="客户"
                rules={[{ required: true, message: "请选择客户" }]}
              >
                <Select placeholder="请选择客户">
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
                label="模具名称"
                rules={[{ required: true, message: "请输入模具名称" }]}
              >
                <Input placeholder="请输入模具名称" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="mold_number"
                label="模具编号"
                rules={[{ required: true, message: "请输入模具编号" }]}
              >
                <Input placeholder="请输入模具编号" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="status"
                label="状态"
                rules={[{ required: true, message: "请选择状态" }]}
              >
                <Select placeholder="请选择状态">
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
              <Form.Item name="location" label="位置">
                <Input placeholder="请输入位置" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="mold_type" label="模具类型">
                <Input placeholder="例如：注塑模具" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="cavity_number" label="腔数">
                <Input placeholder="例如：4" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="mold_material" label="模具材料">
                <Input placeholder="例如：P20, H13" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="mold_size" label="模具尺寸">
                <Input placeholder="例如：500x300x400 mm" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="image_data" label="模具图片">
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  {imageUrl ? (
                    <>
                      <Image
                        width={80}
                        height={80}
                        src={imageUrl}
                        style={{ objectFit: "cover", borderRadius: 4 }}
                        fallback="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAMIAAADDCAYAAADQvc6UAAABRWlDQ1BJQ0MgUHJvZmlsZQAAKJFjYGASSSwoyGFhYGDIzSspCnJ3UoiIjFJgf8LAwSDCIMogwMCcmFxc4BgQ4ANUwgCjUcG3awyMIPqyLsis7PPOq3QdDFcvjV3jOD1boQVTPQrgSkktTgbSf4A4LbmgqISBgTEFyFYuLykAsTuAbJEioKOA7DkgdjqEvQHEToKwj4DVhAQ5A9k3gGyB5IxEoBmML4BsnSQk8XQkNtReEOBxcfXxUQg1Mjc0dyHgXNJBSWpFCYh2zi+oLMpMzyhRcASGUqqCZ16yno6CkYGRAQMDKMwhqj/fAIcloxgHQqxAjIHBEugw5sUIsSQpBobtQPdLciLEVJYzMPBHMDBsayhILEqEO4DxG0txmrERhM29nYGBddr//5/DGRjYNRkY/l7////39v///y4Dmn+LgeHANwDrkl1AuO+pmgAAADhlWElmTU0AKgAAAAgAAYdpAAQAAAABAAAAGgAAAAAAAqACAAQAAAABAAAAwqADAAQAAAABAAAAwwAAAAD9b/HnAAAHlklEQVR4Ae3dP3Ik1RnG4W+FgYxN"
                      />
                      <Button
                        type="text"
                        icon={<DeleteOutlined />}
                        onClick={handleRemoveImage}
                        danger
                      >
                        删除
                      </Button>
                    </>
                  ) : (
                    <Upload
                      beforeUpload={handleImageUpload}
                      showUploadList={false}
                      accept="image/*"
                    >
                      <Button icon={<UploadOutlined />}>上传图片</Button>
                    </Upload>
                  )}
                </div>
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
