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
} from "@/components/ui/antCompat";
import type { TableProps } from "@/components/ui/antCompat";
import { PlusOutlined, EditOutlined, DeleteOutlined } from "@/components/ui/antIconsCompat";
import { useTranslation } from "react-i18next";
import { usePositionTypesStore } from "../../stores/slice/usePositionTypesStore";
import type {
  PositionType,
  PositionTypeCreate,
} from "../../api/slice/position-type/types";
import {
  constrainedFormDrawerStyles,
  formOverlayTitleTextStyle,
  overlayActionButtonStyle,
} from "../../components/slice/modalViewport";
const { confirm } = Modal;
const { TextArea } = Input;

export const PositionTypesManagement = memo(() => {
  const { t } = useTranslation();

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
      title: t("positions.confirmDeletePositionType"),
      content: "This action cannot be undone.",
      okText: t("backendCronTask.yes"),
      okType: "danger",
      cancelText: t("backendCronTask.no"),
      onOk() {
        deletePositionType(id);
      },
    });
  };

  const handleInitialize = () => {
    confirm({
      title: t("positions.confirmInitializeTypes"),
      content: t("positions.initializeTypesMessage"),
      okText: t("backendCronTask.yes"),
      cancelText: t("backendCronTask.no"),
      onOk() {
        initializePositionTypes();
      },
    });
  };

  const columns: TableProps<PositionType>["columns"] = [
    {
      title: t("positions.code"),
      dataIndex: "code",
      key: "code",
    },
    {
      title: t("positions.name"),
      dataIndex: "name",
      key: "name",
    },
    {
      title: t("positions.category"),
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
          {isSystem ? t("positions.system") : t("positions.custom")}
        </Tag>
      ),
    },
    {
      title: "Status",
      dataIndex: "is_active",
      key: "is_active",
      render: (isActive: boolean) => (
        <Tag color={isActive ? "green" : "red"}>
          {isActive ? t("positions.active") : t("positions.inactive")}
        </Tag>
      ),
    },
    {
      title: t("positions.sortOrder"),
      dataIndex: "sort_order",
      key: "sort_order",
    },
    {
      title: t("backendCronTask.actions"),
      key: "actions",
      render: (_, record) => (
        <Space size="middle">
          <Button
            type="link"
            icon={<EditOutlined />}
            onClick={() => showDrawer(record)}
            disabled={record.is_system}
          >
            {t("edit")}
          </Button>
          <Button
            type="link"
            danger
            icon={<DeleteOutlined />}
            onClick={() => handleDelete(record.id)}
            disabled={record.is_system}
          >
            {t("positions.deletePositionType")}
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div className="theme-page theme-page--management">
      <div className="theme-page-toolbar">
        <Space>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => showDrawer(null)}
          >
            {t("positions.addPositionType")}
          </Button>
          <Button onClick={handleInitialize}>
            {t("positions.initializeSystemTypes")}
          </Button>
        </Space>
      </div>
      {error ? (
        <Alert message="错误" description={error} type="error" showIcon />
      ) : null}

      <Table
        className="theme-page-panel theme-entity-table"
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
        title={
          <div style={formOverlayTitleTextStyle}>
            {editingPositionType
              ? t("positions.editPositionType")
              : t("positions.addPositionType")}
          </div>
        }
        width={500}
        onClose={onDrawerClose}
        open={isDrawerVisible}
        maskClosable={false}
        getContainer={false}
        styles={constrainedFormDrawerStyles}
        extra={
          <Space>
            <Button onClick={onDrawerClose} style={overlayActionButtonStyle}>
              {t("cancel")}
            </Button>
            <Button
              onClick={() => form.submit()}
              type="primary"
              style={overlayActionButtonStyle}
            >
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
                label={t("positions.code")}
                rules={[
                  { required: true, message: t("positions.pleaseEnterCode") },
                ]}
              >
                <Input placeholder={t("positions.pleaseEnterCode")} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="name"
                label={t("positions.name")}
                rules={[
                  { required: true, message: t("positions.pleaseEnterName") },
                ]}
              >
                <Input placeholder={t("positions.pleaseEnterName")} />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="category"
                label={t("positions.category")}
                rules={[
                  {
                    required: true,
                    message: t("positions.pleaseSelectCategory"),
                  },
                ]}
              >
                <Select placeholder={t("positions.pleaseSelectCategory")}>
                  <Select.Option value="technical">
                    {t("positions.technical")}
                  </Select.Option>
                  <Select.Option value="management">
                    {t("positions.management")}
                  </Select.Option>
                  <Select.Option value="sales">
                    {t("positions.sales")}
                  </Select.Option>
                  <Select.Option value="logistics">
                    {t("positions.logistics")}
                  </Select.Option>
                  <Select.Option value="finance">
                    {t("positions.finance")}
                  </Select.Option>
                  <Select.Option value="other">
                    {t("positions.other")}
                  </Select.Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="sort_order"
                label={t("positions.sortOrder")}
                initialValue={0}
              >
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
              <Form.Item name="description" label={t("positions.description")}>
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
                <Switch
                  checkedChildren={t("positions.active")}
                  unCheckedChildren={t("positions.inactive")}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="is_system"
                label={t("positions.systemType")}
                valuePropName="checked"
                initialValue={false}
              >
                <Switch
                  checkedChildren={t("positions.system")}
                  unCheckedChildren={t("positions.custom")}
                />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Drawer>
    </div>
  );
});
