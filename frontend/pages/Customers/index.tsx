import { useEffect, useState, memo, useCallback } from "react";
import type { CSSProperties } from "react";
import {
  Table,
  Spin,
  Alert,
  Button,
  Space,
  Drawer,
  Form,
  Input,
  Row,
  Col,
  Modal,
} from "@/components/ui/antCompat";
import type { TableProps } from "@/components/ui/antCompat";
import { PlusOutlined } from "@/components/ui/antIconsCompat";
import { useTranslation } from "react-i18next";
import { useCustomerStore } from "../../stores/slice/useCustomerStore";
import { Customer } from "../../api/slice/customer/types";
import { HighlightText } from "../../components/HighlightText";
import {
  constrainedFormDrawerStyles,
  formOverlayTitleTextStyle,
  overlayActionButtonStyle,
} from "../../components/slice/modalViewport";

const { confirm } = Modal;

export const Customers = memo(() => {
  const { t } = useTranslation();
  const {
    customers,
    count,
    isLoading,
    error,
    fetchCustomers,
    createCustomer,
    updateCustomer,
    deleteCustomer,
    queryParams,
  } = useCustomerStore();
  const [isDrawerVisible, setIsDrawerVisible] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [form] = Form.useForm();
  const [searchText, setSearchText] = useState("");
  const [searchTimeout, setSearchTimeout] = useState<NodeJS.Timeout | null>(
    null,
  );

  useEffect(() => {
    fetchCustomers(queryParams);
  }, [fetchCustomers, queryParams]);

  const handleTableChange = (pagination: any) => {
    fetchCustomers({
      ...queryParams,
      page: pagination.current,
      size: pagination.pageSize,
    });
  };

  const showDrawer = (customer: Customer | null) => {
    setEditingCustomer(customer);
    if (customer) {
      form.setFieldsValue(customer);
    } else {
      form.resetFields();
    }
    setIsDrawerVisible(true);
  };

  const onDrawerClose = () => {
    setIsDrawerVisible(false);
    setEditingCustomer(null);
    form.resetFields();
  };

  const onFinish = async (values: any) => {
    try {
      if (editingCustomer) {
        await updateCustomer({ ...values, id: editingCustomer.id });
      } else {
        await createCustomer(values);
      }
      onDrawerClose();
    } catch {
      return;
    }
  };

  const handleDelete = (id: string) => {
    confirm({
      title: t("customers.deleteTitle"),
      content: t("customers.deleteContent"),
      onOk: async () => {
        try {
          await deleteCustomer(id);
        } catch {
          return;
        }
      },
    });
  };

  const handleSearch = useCallback(() => {
    fetchCustomers({
      ...queryParams,
      keyword: searchText || undefined,
    });
  }, [searchText, queryParams, fetchCustomers]);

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
    fetchCustomers(queryParams);
  };

  const columns: TableProps<Customer>["columns"] = [
    {
      title: t("common.fields.customerName"),
      dataIndex: "name",
      key: "name",
      render: (value: string) => (
        <HighlightText text={value || ""} keyword={searchText} />
      ),
    },
    {
      title: t("common.fields.contactName"),
      dataIndex: "contact_name",
      key: "contact_name",
      render: (value: string) => (
        <HighlightText text={value || ""} keyword={searchText} />
      ),
    },
    {
      title: t("common.fields.email"),
      dataIndex: "email",
      key: "email",
      render: (value: string) => (
        <HighlightText text={value || ""} keyword={searchText} />
      ),
    },
    {
      title: t("common.fields.phone"),
      dataIndex: "phone",
      key: "phone",
      render: (value: string) => (
        <HighlightText text={value || ""} keyword={searchText} />
      ),
    },
    {
      title: t("common.fields.actions"),
      key: "action",
      render: (_, record) => (
        <Space size="middle">
          <Button type="link" onClick={() => showDrawer(record)}>
            {t("common.actions.edit")}
          </Button>
          <Button type="link" danger onClick={() => handleDelete(record.id)}>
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
          <Col span={16}>
            <Input.Search
              placeholder={t("customers.searchPlaceholder")}
              allowClear
              value={searchText}
              onChange={(e) => handleSearchChange(e.target.value)}
              onSearch={handleSearch}
            />
          </Col>
          <Col span={8} style={toolbarColStyle}>
            <Space>
              <Button onClick={handleReset}>{t("common.actions.reset")}</Button>
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => showDrawer(null)}
              >
                {t("customers.addCustomer")}
              </Button>
            </Space>
          </Col>
        </Row>
      </div>
      <Spin spinning={isLoading}>
        <Table
          className="theme-page-panel theme-entity-table"
          columns={columns}
          dataSource={customers}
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
            {editingCustomer
              ? t("customers.editCustomer")
              : t("customers.addCustomer")}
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
                name="name"
                label={t("common.fields.customerName")}
                rules={[
                  {
                    required: true,
                    message: t("common.validation.pleaseEnter", {
                      field: t("common.fields.customerName"),
                    }),
                  },
                ]}
              >
                <Input
                  placeholder={t("common.validation.pleaseEnter", {
                    field: t("common.fields.customerName"),
                  })}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="contact_name"
                label={t("common.fields.contactName")}
                rules={[
                  {
                    required: true,
                    message: t("common.validation.pleaseEnter", {
                      field: t("common.fields.contactName"),
                    }),
                  },
                ]}
              >
                <Input
                  placeholder={t("common.validation.pleaseEnter", {
                    field: t("common.fields.contactName"),
                  })}
                />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="email"
                label={t("common.fields.email")}
                rules={[{ type: "email", message: t("invalidEmail") }]}
              >
                <Input
                  placeholder={t("common.validation.pleaseEnter", {
                    field: t("common.fields.email"),
                  })}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="phone" label={t("common.fields.phone")}>
                <Input
                  placeholder={t("common.validation.pleaseEnter", {
                    field: t("common.fields.phone"),
                  })}
                />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="address" label={t("common.fields.address")}>
                <Input.TextArea
                  rows={4}
                  placeholder={t("common.validation.pleaseEnter", {
                    field: t("common.fields.address"),
                  })}
                />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="notes" label={t("common.fields.notes")}>
                <Input.TextArea
                  rows={4}
                  placeholder={t("common.validation.pleaseEnter", {
                    field: t("common.fields.notes"),
                  })}
                />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Drawer>
    </div>
  );
});
