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
  Switch,
  Pagination,
  message,
} from "@/components/ui/antCompat";
import type { TableProps } from "@/components/ui/antCompat";
import { PlusOutlined, EditOutlined, DeleteOutlined } from "@/components/ui/antIconsCompat";
import { useSuppliersStore } from "../../stores/slice/useSuppliersStore";
import type { Supplier, SupplierCreate } from "../../api/slice/supplier/types";
import { HighlightText } from "../../components/HighlightText";
import {
  constrainedFormDrawerStyles,
  formOverlayTitleTextStyle,
  overlayActionButtonStyle,
} from "../../components/slice/modalViewport";

const { confirm } = Modal;
const { TextArea } = Input;

export const Suppliers = memo(() => {
  const {
    suppliers,
    isLoading,
    error,
    pagination,
    fetchSuppliers,
    createSupplier,
    updateSupplier,
    deleteSupplier,
    setPage,
    setPageSize,
  } = useSuppliersStore();

  const [isDrawerVisible, setIsDrawerVisible] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [form] = Form.useForm();
  const [searchText, setSearchText] = useState("");
  const [searchTimeout, setSearchTimeout] = useState<NodeJS.Timeout | null>(
    null,
  );

  useEffect(() => {
    fetchSuppliers();
  }, [fetchSuppliers]);

  const showDrawer = (supplier: Supplier | null) => {
    setEditingSupplier(supplier);
    setIsDrawerVisible(true);
    if (supplier) {
      form.setFieldsValue({
        ...supplier,
      });
    } else {
      form.resetFields();
    }
  };

  const onDrawerClose = () => {
    setIsDrawerVisible(false);
    setEditingSupplier(null);
    form.resetFields();
  };

  const onFinish = async (values: any) => {
    try {
      const formData: SupplierCreate = {
        ...values,
        is_active: values.is_active ?? true,
        attributes: values.attributes || {},
      };

      // 清理未定义的字段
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
      if (!cleanData.name) {
        message.error("Supplier name is required");
        return;
      }

      // 删除前端不应该发送的系统字段
      delete cleanData.id;
      delete cleanData.created_at;
      delete cleanData.updated_at;

      console.log("准备发送的供应商数据:", cleanData);

      if (editingSupplier) {
        await updateSupplier(editingSupplier.id, cleanData);
      } else {
        await createSupplier(cleanData);
      }
      onDrawerClose();
    } catch (error) {
      console.error("保存供应商失败:", error);
    }
  };

  const handleEdit = (supplier: Supplier) => {
    showDrawer(supplier);
  };

  const handleDelete = (id: string) => {
    confirm({
      title: "确定要删除此供应商吗？",
      content: "删除后无法恢复",
      onOk: () => deleteSupplier(id),
    });
  };

  const handleSearch = useCallback(() => {
    fetchSuppliers({ search: searchText || undefined });
  }, [searchText, fetchSuppliers]);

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
    fetchSuppliers();
  };

  const columns: TableProps<Supplier>["columns"] = [
    {
      title: "供应商名称",
      dataIndex: "name",
      key: "name",
      sorter: true,
      render: (text: string) => (
        <strong>
          <HighlightText text={text || ""} keyword={searchText} />
        </strong>
      ),
    },
    {
      title: "联系人",
      dataIndex: "contact_name",
      key: "contact_name",
      render: (text: string) =>
        text ? <HighlightText text={text} keyword={searchText} /> : "-",
    },
    {
      title: "邮箱",
      dataIndex: "email",
      key: "email",
      render: (text: string) =>
        text ? <HighlightText text={text} keyword={searchText} /> : "-",
    },
    {
      title: "电话",
      dataIndex: "phone",
      key: "phone",
      render: (text: string) =>
        text ? <HighlightText text={text} keyword={searchText} /> : "-",
    },
    {
      title: "地址",
      dataIndex: "address",
      key: "address",
      render: (text: string) => {
        if (!text) return "-";
        const displayText =
          text.length > 50 ? `${text.substring(0, 50)}...` : text;
        return <HighlightText text={displayText} keyword={searchText} />;
      },
    },
    {
      title: "状态",
      dataIndex: "is_active",
      key: "is_active",
      render: (is_active: boolean) => (
        <Switch checked={is_active} disabled size="small" />
      ),
    },
    {
      title: "操作",
      key: "action",
      render: (_, record) => (
        <Space size="middle">
          <Button
            type="link"
            size="small"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
          >
            编辑
          </Button>
          <Button
            type="link"
            size="small"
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
    <div className="theme-page theme-page--management">
      <div className="theme-page-toolbar">
        <Row gutter={16} align="middle">
          <Col span={16}>
            <Input.Search
              placeholder="搜索供应商名称或联系人"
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
                添加供应商
              </Button>
            </Space>
          </Col>
        </Row>
      </div>

      {/* 数据表格 */}
      <Table
        className="theme-page-panel theme-entity-table"
        columns={columns}
        dataSource={suppliers}
        rowKey="id"
        loading={isLoading}
        pagination={false}
        size="middle"
      />

      {/* 分页 */}
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          marginTop: 16,
        }}
      >
        <Pagination
          current={pagination.current}
          total={pagination.total}
          pageSize={pagination.pageSize}
          showSizeChanger
          showQuickJumper
          showTotal={(total, range) =>
            `${range[0]}-${range[1]} of ${total} items`
          }
          onChange={(page, pageSize) => {
            if (pageSize !== pagination.pageSize) {
              setPageSize(pageSize);
            } else {
              setPage(page);
            }
          }}
        />
      </div>

      {/* 编辑/新增抽屉 */}
      <Drawer
        title={
          <div style={formOverlayTitleTextStyle}>
            {editingSupplier ? "编辑供应商" : "添加供应商"}
          </div>
        }
        width={600}
        onClose={onDrawerClose}
        open={isDrawerVisible}
        styles={constrainedFormDrawerStyles}
        getContainer={false}
        extra={
          <Space>
            <Button onClick={onDrawerClose} style={overlayActionButtonStyle}>
              取消
            </Button>
            <Button
              type="primary"
              onClick={() => form.submit()}
              style={overlayActionButtonStyle}
            >
              提交
            </Button>
          </Space>
        }
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={onFinish}
          initialValues={{ is_active: true }}
        >
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item
                name="name"
                label="供应商名称"
                rules={[{ required: true, message: "请输入供应商名称！" }]}
              >
                <Input placeholder="请输入供应商名称" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="contact_name" label="联系人">
                <Input placeholder="请输入联系人姓名" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="email"
                label="邮箱地址"
                rules={[{ type: "email", message: "请输入有效的邮箱地址！" }]}
              >
                <Input placeholder="请输入邮箱地址" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="phone" label="联系电话">
                <Input placeholder="请输入联系电话" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="tax_id" label="税务登记号">
                <Input placeholder="请输入税务登记号" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="address" label="公司地址">
                <TextArea rows={2} placeholder="请输入公司地址" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="bank_name" label="开户银行">
                <Input placeholder="请输入开户银行名称" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="bank_account" label="银行账号">
                <Input placeholder="请输入银行账号" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="payment_terms" label="付款条件">
                <Input placeholder="请输入付款条件" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="notes" label="备注信息">
                <TextArea rows={3} placeholder="请输入备注信息" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={24}>
              <Form.Item
                name="is_active"
                label="启用状态"
                valuePropName="checked"
              >
                <Switch />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Drawer>
    </div>
  );
});
