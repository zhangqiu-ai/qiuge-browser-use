import { useEffect, useState, memo, useCallback } from "react";
import type { CSSProperties } from "react";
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
import { useTranslation } from "react-i18next";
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
  const { t } = useTranslation();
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
        message.error(
          t("common.validation.pleaseEnter", {
            field: `${t("common.fields.materialCode")} / ${t("common.fields.materialName")}`,
          }),
        );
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
      title: t("steels.deleteTitle"),
      content: t("steels.deleteContent"),
      okText: t("common.status.yes"),
      okType: "danger",
      cancelText: t("common.status.no"),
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
      title: t("common.fields.materialCode"),
      dataIndex: "material_code",
      key: "material_code",
      width: 120,
    },
    {
      title: t("common.fields.materialName"),
      dataIndex: "material_name",
      key: "material_name",
      width: 200,
    },
    {
      title: t("common.fields.steelType"),
      dataIndex: "steel_type",
      key: "steel_type",
      width: 120,
      render: (steelType: string) =>
        steelType ? <Tag color="blue">{steelType}</Tag> : "-",
    },
    {
      title: t("common.fields.materialStandard"),
      dataIndex: "material_standard",
      key: "material_standard",
      width: 120,
    },
    {
      title: t("common.fields.density"),
      dataIndex: "density",
      key: "density",
      width: 100,
      render: (density: number) => (density ? `${density} g/cm³` : "-"),
    },
    {
      title: t("common.fields.unitPrice"),
      dataIndex: "unit_price",
      key: "unit_price",
      width: 120,
      render: (price: number) => (price ? `¥${price.toFixed(2)}` : "-"),
    },
    {
      title: t("common.fields.status"),
      dataIndex: "status",
      key: "status",
      width: 100,
      render: (status: string) => {
        const statusConfig: Record<string, { color: string; textKey: string }> =
          {
            available: { color: "green", textKey: "common.status.available" },
            reserved: { color: "orange", textKey: "common.status.reserved" },
            used: { color: "red", textKey: "common.status.used" },
            scrapped: { color: "default", textKey: "common.status.scrapped" },
            maintenance: {
              color: "blue",
              textKey: "common.status.maintenance",
            },
          };
        const config = statusConfig[status] || {
          color: "default",
          textKey: status,
        };
        return (
          <Tag color={config.color}>
            {config.textKey.includes(".") ? t(config.textKey) : config.textKey}
          </Tag>
        );
      },
    },
    {
      title: t("common.status.active"),
      dataIndex: "is_active",
      key: "is_active",
      width: 80,
      render: (isActive: boolean) => (
        <Tag color={isActive ? "green" : "red"}>
          {isActive ? t("common.status.yes") : t("common.status.no")}
        </Tag>
      ),
    },
    {
      title: t("common.fields.actions"),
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
            {t("common.actions.edit")}
          </Button>
          <Button
            type="link"
            danger
            icon={<DeleteOutlined />}
            onClick={() => handleDelete(record.id)}
          >
            {t("common.actions.delete")}
          </Button>
        </Space>
      ),
    },
  ];

  if (error) {
    return (
      <Alert
        message={t("backendCronTask.error")}
        description={error}
        type="error"
        showIcon
      />
    );
  }

  const toolbarColStyle: CSSProperties = { textAlign: "right" };

  return (
    <div className="theme-page theme-page--management">
      <div className="theme-page-toolbar">
        <Row gutter={16} align="middle">
          <Col span={8}>
            <Input
              placeholder={t("steels.searchPlaceholder")}
              value={searchText}
              onChange={(e) => handleSearchChange(e.target.value)}
              onPressEnter={handleSearch}
            />
          </Col>
          <Col span={4}>
            <Select
              placeholder={t("common.fields.steelType")}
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
              placeholder={t("common.fields.status")}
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
          <Col span={8} style={toolbarColStyle}>
            <Space>
              <Button type="primary" onClick={handleSearch}>
                {t("common.actions.search")}
              </Button>
              <Button onClick={handleReset}>{t("common.actions.reset")}</Button>
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => showDrawer(null)}
              >
                {t("steels.addSteel")}
              </Button>
            </Space>
          </Col>
        </Row>
      </div>

      <Table
        className="theme-page-panel theme-entity-table"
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
          showTotal: (total, range) => `${range[0]}-${range[1]} / ${total}`,
          onChange: setPage,
          onShowSizeChange: (size) => setPageSize(size),
        }}
      />

      <Drawer
        title={
          <div style={formOverlayTitleTextStyle}>
            {editingSteel ? t("steels.editSteel") : t("steels.addSteel")}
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
              {t("common.actions.cancel")}
            </Button>
            <Button
              onClick={() => form.submit()}
              type="primary"
              style={overlayActionButtonStyle}
            >
              {t("common.actions.submit")}
            </Button>
          </Space>
        }
      >
        <Form layout="vertical" form={form} onFinish={onFinish}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="material_code"
                label={t("common.fields.materialCode")}
                rules={[
                  {
                    required: true,
                    message: t("common.validation.pleaseEnter", {
                      field: t("common.fields.materialCode"),
                    }),
                  },
                ]}
              >
                <Input
                  placeholder={t("common.validation.pleaseEnter", {
                    field: t("common.fields.materialCode"),
                  })}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="material_name"
                label={t("common.fields.materialName")}
                rules={[
                  {
                    required: true,
                    message: t("common.validation.pleaseEnter", {
                      field: t("common.fields.materialName"),
                    }),
                  },
                ]}
              >
                <Input
                  placeholder={t("common.validation.pleaseEnter", {
                    field: t("common.fields.materialName"),
                  })}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="steel_type" label={t("common.fields.steelType")}>
                <Select
                  placeholder={t("steels.selectSteelType")}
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
              <Form.Item
                name="material_standard"
                label={t("common.fields.materialStandard")}
              >
                <Input
                  placeholder={t("common.validation.pleaseEnter", {
                    field: t("common.fields.materialStandard"),
                  })}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="density" label={t("steels.densityUnit")}>
                <InputNumber
                  placeholder={t("common.validation.pleaseEnter", {
                    field: t("common.fields.density"),
                  })}
                  style={{ width: "100%" }}
                  min={0}
                  step={0.01}
                  precision={2}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="unit_price" label={t("steels.unitPriceUnit")}>
                <InputNumber
                  placeholder={t("common.validation.pleaseEnter", {
                    field: t("common.fields.unitPrice"),
                  })}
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
              <Form.Item
                name="surface_treatment"
                label={t("common.fields.surfaceTreatment")}
              >
                <Input placeholder={t("steels.surfaceTreatmentPlaceholder")} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="status"
                label={t("common.fields.status")}
                initialValue="available"
              >
                <Select placeholder={t("steels.selectStatus")} allowClear>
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
              <Form.Item name="supplier_id" label={t("common.fields.supplier")}>
                <Select
                  placeholder={t("steels.selectSupplier")}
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
              <Form.Item name="notes" label={t("common.fields.notes")}>
                <TextArea
                  rows={3}
                  placeholder={t("common.validation.pleaseEnter", {
                    field: t("common.fields.notes"),
                  })}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="is_active"
                label={t("common.status.active")}
                valuePropName="checked"
                initialValue={true}
              >
                <Switch
                  checkedChildren={t("common.status.active")}
                  unCheckedChildren={t("common.status.inactive")}
                />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Drawer>
    </div>
  );
});
