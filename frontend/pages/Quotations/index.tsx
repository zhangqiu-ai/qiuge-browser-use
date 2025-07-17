import { useEffect, useState, memo } from "react";
import {
  Table,
  Spin,
  Alert,
  Button,
  Space,
  Drawer,
  Form,
  Select,
  Row,
  Col,
  Modal,
  Input,
  InputNumber,
  Tag,
  message,
} from "antd";
import type { TableProps } from "antd";
import { useQuotationsStore, useCustomersStore } from "../../stores";
import type { Quotation } from "../../api/slice/quotation/types";
import type { Customer } from "../../api/slice/customer/types";

const { Option } = Select;
const { confirm } = Modal;

export const Quotations = memo(() => {
  const {
    quotations,
    count,
    isLoading,
    error,
    fetchQuotations,
    createQuotation,
    updateQuotation,
    deleteQuotation,
    approveQuotation,
    rejectQuotation,
    acceptQuotation,
    queryParams,
  } = useQuotationsStore();
  const { customers, fetchCustomers } = useCustomersStore();

  const [isDrawerVisible, setIsDrawerVisible] = useState(false);
  const [editingRecord, setEditingRecord] = useState<Quotation | null>(null);
  const [form] = Form.useForm();

  useEffect(() => {
    fetchQuotations(queryParams);
    fetchCustomers({ page: 1, size: 999 });
  }, [fetchQuotations, queryParams, fetchCustomers]);

  const handleTableChange = (pagination: any) => {
    fetchQuotations({
      ...queryParams,
      page: pagination.current,
      size: pagination.pageSize,
    });
  };

  const showDrawer = (record: Quotation | null) => {
    setEditingRecord(record);
    if (record) {
      form.setFieldsValue({
        customer_id: record.customer_id,
        title: record.title,
        status: record.status,
        currency: record.currency || "CNY",
        quotation_type: record.quotation_type,
        plastic_type: record.plastic_type,
        steel_type: record.steel_type,
        total: record.total,
        notes: record.notes,
        terms_and_conditions: record.terms_and_conditions,
        items: record.items || [],
        // 模具技术参数
        mold_type: record.mold_type,
        requirement_level: record.requirement_level,
        mold_life_shots: record.mold_life_shots,
        runner_type: record.runner_type,
        gate_type: record.gate_type,
        gate_count: record.gate_count,
        hot_runner_type: record.hot_runner_type,
      });
    } else {
      form.resetFields();
      // 设置默认值
      form.setFieldsValue({
        status: "draft",
        currency: "CNY",
      });
    }
    setIsDrawerVisible(true);
  };

  const onDrawerClose = () => {
    setIsDrawerVisible(false);
    setEditingRecord(null);
    form.resetFields();
  };

  const onFinish = async (values: any) => {
    try {
      // 确保所有必填字段都存在
      if (!values.customer_id || !values.title || !values.total) {
        message.error("请填写所有必填字段");
        return;
      }

      const transformedValues = {
        customer_id: values.customer_id,
        title: values.title,
        total: values.total,
        quotation_number:
          values.quotation_number || `QT-${Date.now().toString().slice(-6)}`,
        status: values.status || "draft",
        currency: values.currency || "CNY",
        quotation_type: values.quotation_type,
        plastic_type: values.plastic_type,
        steel_type: values.steel_type,
        notes: values.notes,
        terms_and_conditions: values.terms_and_conditions,
        items: values.items || [],
        attributes: values.attributes || {},
        // 添加模具技术参数
        mold_type: values.mold_type,
        requirement_level: values.requirement_level,
        mold_life_shots: values.mold_life_shots,
        runner_type: values.runner_type,
        gate_type: values.gate_type,
        gate_count: values.gate_count,
        hot_runner_type: values.hot_runner_type,
      };

      if (editingRecord) {
        await updateQuotation({
          ...transformedValues,
          id: editingRecord.id,
        });
      } else {
        await createQuotation(transformedValues);
      }
      onDrawerClose();
      await fetchQuotations(queryParams);
    } catch (e) {
      // Error is already handled by the store
    }
  };

  const handleDelete = (id: string) => {
    confirm({
      title: "确认删除",
      content: "此操作不可撤销，是否继续？",
      onOk: async () => {
        try {
          await deleteQuotation(id);
        } catch (e) {
          // Error is already handled by the store
        }
      },
    });
  };

  const handleStatusChange = async (record: Quotation, action: string) => {
    try {
      switch (action) {
        case "approve":
          await approveQuotation(record.id);
          break;
        case "reject": {
          const reason = await new Promise<string>((resolve) => {
            Modal.confirm({
              title: "拒绝原因",
              content: (
                <Input.TextArea
                  placeholder="请输入拒绝原因"
                  onChange={(e) => resolve(e.target.value)}
                />
              ),
              onOk: () => resolve(""),
            });
          });
          if (reason) {
            await rejectQuotation(record.id, reason);
          }
          break;
        }
        case "accept":
          await acceptQuotation(record.id);
          break;
        default:
          break;
      }
      await fetchQuotations(queryParams);
    } catch (e) {
      // Error is already handled by the store
    }
  };

  const columns: TableProps<Quotation>["columns"] = [
    {
      title: "报价单号",
      dataIndex: "quotation_number",
      key: "quotation_number",
      width: 150,
    },
    {
      title: "标题",
      dataIndex: "title",
      key: "title",
      ellipsis: true,
    },
    {
      title: "客户",
      dataIndex: ["customer", "name"],
      key: "customer_name",
      width: 200,
    },
    {
      title: "总金额",
      dataIndex: "total",
      key: "total",
      width: 120,
      render: (total: number, record) => `${record.currency || "CNY"} ${total}`,
    },
    {
      title: "状态",
      dataIndex: "status",
      key: "status",
      width: 120,
      render: (status: string) => {
        const statusMap: Record<string, { text: string; color: string }> = {
          draft: { text: "草稿", color: "default" },
          pending: { text: "待审核", color: "processing" },
          approved: { text: "已审核", color: "success" },
          rejected: { text: "已拒绝", color: "error" },
          expired: { text: "已过期", color: "warning" },
          accepted: { text: "已接受", color: "success" },
          cancelled: { text: "已取消", color: "default" },
        };
        const { text, color } = statusMap[status] || {
          text: status,
          color: "default",
        };
        return <Tag color={color}>{text}</Tag>;
      },
    },
    {
      title: "操作",
      key: "action",
      width: 200,
      render: (_, record) => (
        <Space size="middle">
          <Button type="link" onClick={() => showDrawer(record)}>
            编辑
          </Button>
          {record.status === "pending" && (
            <>
              <Button
                type="link"
                onClick={() => handleStatusChange(record, "approve")}
              >
                审核
              </Button>
              <Button
                type="link"
                danger
                onClick={() => handleStatusChange(record, "reject")}
              >
                拒绝
              </Button>
            </>
          )}
          {record.status === "approved" && (
            <Button
              type="link"
              onClick={() => handleStatusChange(record, "accept")}
            >
              接受
            </Button>
          )}
          <Button type="link" danger onClick={() => handleDelete(record.id)}>
            删除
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
      <Button
        type="primary"
        onClick={() => showDrawer(null)}
        style={{ marginBottom: 16 }}
      >
        新建报价单
      </Button>
      <Spin spinning={isLoading}>
        <Table
          columns={columns}
          dataSource={quotations}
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
        title={editingRecord ? "编辑报价单" : "新建报价单"}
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
                  {customers.map((customer: Customer) => (
                    <Option key={customer.id} value={customer.id}>
                      {customer.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="title"
                label="标题"
                rules={[{ required: true, message: "请输入标题" }]}
              >
                <Input placeholder="请输入标题" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="quotation_type"
                label="报价类型"
                rules={[{ required: true, message: "请选择报价类型" }]}
              >
                <Select placeholder="请选择报价类型">
                  <Option value="plastic_mold">塑料模具</Option>
                  <Option value="silicone_mold">硅胶模具</Option>
                  <Option value="other">其他</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="status"
                label="状态"
                rules={[{ required: true, message: "请选择状态" }]}
              >
                <Select placeholder="请选择状态">
                  <Option value="draft">草稿</Option>
                  <Option value="pending">待审核</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="plastic_type" label="塑料类型">
                <Select placeholder="请选择塑料类型" allowClear>
                  <Option value="PP">PP</Option>
                  <Option value="PE">PE</Option>
                  <Option value="ABS">ABS</Option>
                  <Option value="PC">PC</Option>
                  <Option value="other">其他</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="steel_type" label="钢材类型">
                <Select placeholder="请选择钢材类型" allowClear>
                  <Option value="SUS304">SUS304</Option>
                  <Option value="SUS316">SUS316</Option>
                  <Option value="other">其他</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="currency"
                label="币种"
                rules={[{ required: true, message: "请选择币种" }]}
              >
                <Select placeholder="请选择币种">
                  <Option value="CNY">人民币 (CNY)</Option>
                  <Option value="USD">美元 (USD)</Option>
                  <Option value="EUR">欧元 (EUR)</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="total"
                label="总金额"
                rules={[{ required: true, message: "请输入总金额" }]}
              >
                <InputNumber
                  style={{ width: "100%" }}
                  precision={2}
                  min={0}
                  placeholder="请输入总金额"
                />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="notes" label="备注">
                <Input.TextArea rows={4} placeholder="请输入备注" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="terms_and_conditions" label="条款和条件">
                <Input.TextArea rows={4} placeholder="请输入条款和条件" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Drawer>
    </div>
  );
});
