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
} from "@/components/ui/antCompat";
import type { TableProps } from "@/components/ui/antCompat";
import { PlusOutlined, EditOutlined, DeleteOutlined } from "@/components/ui/antIconsCompat";
import { useTranslation } from "react-i18next";
import { usePositionsStore } from "../../stores/slice/usePositionsStore";
import { usePositionTypesStore } from "../../stores/slice/usePositionTypesStore";
import type { Position, PositionCreate } from "../../api/slice/position/types";
import {
  constrainedFormDrawerStyles,
  formOverlayTitleTextStyle,
  overlayActionButtonStyle,
} from "../../components/slice/modalViewport";

const { confirm } = Modal;
const { TextArea } = Input;

export const PositionsManagement = memo(() => {
  const { t } = useTranslation();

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
      title: t("positions.confirmDeletePosition"),
      content: "此操作无法撤销。",
      okText: t("backendCronTask.yes"),
      okType: "danger",
      cancelText: t("backendCronTask.no"),
      onOk() {
        deletePosition(id);
      },
    });
  };

  const columns: TableProps<Position>["columns"] = [
    {
      title: t("positions.positionName"),
      dataIndex: "name",
      key: "name",
    },
    {
      title: t("positions.positionType"),
      dataIndex: "type_id",
      key: "type_id",
      render: (typeId: string) => {
        const type = positionTypes.find((t) => t.id === typeId);
        return type ? (
          <Tag color="blue">{type.name}</Tag>
        ) : (
          <Tag>{t("positions.unknown")}</Tag>
        );
      },
    },
    {
      title: t("positions.department"),
      dataIndex: "department",
      key: "department",
    },
    {
      title: "状态",
      dataIndex: "is_active",
      key: "is_active",
      render: (isActive: boolean) => (
        <Tag color={isActive ? "green" : "red"}>
          {isActive ? t("positions.active") : t("positions.inactive")}
        </Tag>
      ),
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
          >
            {t("edit")}
          </Button>
          <Button
            type="link"
            danger
            icon={<DeleteOutlined />}
            onClick={() => handleDelete(record.id)}
          >
            {t("positions.deletePosition")}
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div className="theme-page theme-page--management">
      <div className="theme-page-toolbar">
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => showDrawer(null)}
        >
          {t("positions.addPosition")}
        </Button>
      </div>
      {error ? (
        <Alert message="错误" description={error} type="error" showIcon />
      ) : null}

      <Table
        className="theme-page-panel theme-entity-table"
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
        title={
          <div style={formOverlayTitleTextStyle}>
            {editingPosition
              ? t("positions.editPosition")
              : t("positions.addPosition")}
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
                name="name"
                label={t("positions.positionName")}
                rules={[
                  {
                    required: true,
                    message: t("positions.pleaseEnterPositionName"),
                  },
                ]}
              >
                <Input placeholder={t("positions.pleaseEnterPositionName")} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="type_id"
                label={t("positions.positionType")}
                rules={[
                  {
                    required: true,
                    message: t("positions.pleaseSelectPositionType"),
                  },
                ]}
              >
                <Select placeholder={t("positions.pleaseSelectPositionType")}>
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
              <Form.Item name="department" label={t("positions.department")}>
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
                <Switch
                  checkedChildren={t("positions.active")}
                  unCheckedChildren={t("positions.inactive")}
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
                name="responsibilities"
                label={t("positions.responsibilitiesOnePerLine")}
              >
                <TextArea
                  rows={4}
                  placeholder={t("positions.enterResponsibilities")}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="requirements"
                label={t("positions.requirementsOnePerLine")}
              >
                <TextArea
                  rows={4}
                  placeholder={t("positions.enterRequirements")}
                />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="notes" label={t("positions.notes")}>
                <TextArea rows={2} placeholder="Please enter notes" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Drawer>
    </div>
  );
});
